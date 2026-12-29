package com.timberandtales.librarium;

import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/**
 * The voices of the phone (TextToSpeech) for reading aloud. Same calls as on iPhone: the rate
 * arrives in the iPhone scale (0.5 natural) and is turned into Android's (1 natural).
 * Android cannot pause a sentence: pause stops it and resume says it again from its beginning.
 */
@CapacitorPlugin(name = "Voice")
public class VoicePlugin extends Plugin {

    private TextToSpeech tts;
    private final CountDownLatch ready = new CountDownLatch(1);
    private boolean ok = false;
    private boolean paused = false;
    /** sentences sent and not finished yet, in order: said again after a pause */
    private final Map<String, JSObject> pending = new LinkedHashMap<>();

    @Override
    public void load() {
        tts = new TextToSpeech(getContext(), status -> {
            ok = status == TextToSpeech.SUCCESS;
            ready.countDown();
        });
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override
            public void onStart(String utteranceId) {
                JSObject e = new JSObject();
                e.put("id", parseId(utteranceId));
                notifyListeners("start", e);
            }

            @Override
            public void onDone(String utteranceId) {
                finished(utteranceId, false);
            }

            @Override
            @Deprecated
            public void onError(String utteranceId) {
                finished(utteranceId, true);
            }

            @Override
            public void onStop(String utteranceId, boolean interrupted) {
                // a pause stops the sentence without ending it for the page
                if (paused) return;
                finished(utteranceId, true);
            }
        });
    }

    private synchronized void finished(String utteranceId, boolean cancelled) {
        if (pending.remove(utteranceId) == null && cancelled) return;
        JSObject e = new JSObject();
        e.put("id", parseId(utteranceId));
        e.put("cancelled", cancelled);
        notifyListeners("end", e);
    }

    private static int parseId(String s) {
        try {
            return Integer.parseInt(s);
        } catch (Exception e) {
            return 0;
        }
    }

    private boolean waitReady() {
        try {
            ready.await(5, TimeUnit.SECONDS);
        } catch (InterruptedException ignored) {}
        return ok;
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) tts.shutdown();
    }

    @PluginMethod
    public void voices(PluginCall call) {
        JSArray list = new JSArray();
        if (waitReady()) {
            Set<Voice> all = null;
            try {
                all = tts.getVoices();
            } catch (Exception ignored) {}
            if (all != null) {
                for (Voice v : all) {
                    if (v.getFeatures() != null && v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
                    Locale l = v.getLocale();
                    JSObject o = new JSObject();
                    o.put("id", v.getName());
                    String place = l.getDisplayCountry();
                    String name = l.getDisplayLanguage() + (place.isEmpty() ? "" : " (" + place + ")");
                    if (v.isNetworkConnectionRequired()) name += " · online";
                    o.put("name", name + " · " + shortName(v.getName()));
                    o.put("lang", l.toLanguageTag());
                    int q = v.getQuality();
                    o.put("quality", q >= Voice.QUALITY_VERY_HIGH ? 3 : q >= Voice.QUALITY_HIGH ? 2 : 1);
                    o.put("gender", 0);
                    list.put(o);
                }
            }
        }
        JSObject r = new JSObject();
        r.put("voices", list);
        call.resolve(r);
    }

    private static String shortName(String id) {
        // e.g. "it-it-x-itd-local" -> "itd"
        String[] parts = id.split("-");
        for (int i = parts.length - 1; i >= 0; i--) {
            String p = parts[i];
            if (!p.equals("local") && !p.equals("network") && !p.equals("x") && p.length() >= 3) return p;
        }
        return id;
    }

    @PluginMethod
    public void speak(PluginCall call) {
        if (!waitReady()) {
            call.reject("no voices");
            return;
        }
        JSObject o = new JSObject();
        o.put("id", call.getInt("id", 0));
        o.put("text", call.getString("text", ""));
        o.put("lang", call.getString("lang"));
        o.put("voice", call.getString("voice"));
        o.put("rate", call.getDouble("rate", 0.5));
        o.put("pitch", call.getDouble("pitch", 1.0));
        synchronized (this) {
            paused = false;
            pending.put(String.valueOf(o.getInteger("id")), o);
        }
        say(o);
        call.resolve();
    }

    private void say(JSObject o) {
        String voiceId = o.getString("voice");
        boolean set = false;
        if (voiceId != null) {
            try {
                for (Voice v : tts.getVoices()) {
                    if (v.getName().equals(voiceId)) {
                        tts.setVoice(v);
                        set = true;
                        break;
                    }
                }
            } catch (Exception ignored) {}
        }
        String lang = o.getString("lang");
        if (!set && lang != null) tts.setLanguage(Locale.forLanguageTag(lang));
        double r = 0.5;
        try {
            r = o.getDouble("rate");
        } catch (Exception ignored) {}
        double p = 1.0;
        try {
            p = o.getDouble("pitch");
        } catch (Exception ignored) {}
        // iPhone scale: 0.5 natural, 1 fastest → Android: 1 natural
        float rate = (float) (r <= 0.5 ? r * 2 : 1 + (r - 0.5) * 4);
        tts.setSpeechRate(Math.max(0.1f, rate));
        tts.setPitch((float) Math.max(0.25, p));
        Bundle params = new Bundle();
        params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, 1f);
        tts.speak(o.getString("text"), TextToSpeech.QUEUE_ADD, params, String.valueOf(o.getInteger("id")));
    }

    @PluginMethod
    public void stop(PluginCall call) {
        List<String> ids;
        synchronized (this) {
            paused = false;
            ids = new ArrayList<>(pending.keySet());
            pending.clear();
        }
        if (tts != null) tts.stop();
        for (String id : ids) {
            JSObject e = new JSObject();
            e.put("id", parseId(id));
            e.put("cancelled", true);
            notifyListeners("end", e);
        }
        call.resolve();
    }

    @PluginMethod
    public void pause(PluginCall call) {
        synchronized (this) {
            paused = true;
        }
        if (tts != null) tts.stop();
        call.resolve();
    }

    @PluginMethod
    public void resume(PluginCall call) {
        List<JSObject> again;
        synchronized (this) {
            if (!paused) {
                call.resolve();
                return;
            }
            paused = false;
            again = new ArrayList<>(pending.values());
        }
        for (JSObject o : again) say(o);
        call.resolve();
    }

    @PluginMethod
    public void isSpeaking(PluginCall call) {
        JSObject r = new JSObject();
        r.put("speaking", tts != null && tts.isSpeaking() && !paused);
        call.resolve(r);
    }
}
