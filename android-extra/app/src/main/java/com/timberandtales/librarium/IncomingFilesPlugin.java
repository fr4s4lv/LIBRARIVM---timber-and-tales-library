package com.timberandtales.librarium;

import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Books other apps send to Librarium ("Open with", "Share", file managers, mail): copied into a
 * queue of the app; the page takes them, imports them and discards the copies.
 */
@CapacitorPlugin(name = "IncomingFiles")
public class IncomingFilesPlugin extends Plugin {

    private static final List<JSObject> queue = new ArrayList<>();
    private static IncomingFilesPlugin instance;

    @Override
    public void load() {
        instance = this;
    }

    /** called by MainActivity for each intent that opens the app */
    public static void receive(Context ctx, Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        List<Uri> uris = new ArrayList<>();
        if (Intent.ACTION_VIEW.equals(action) && intent.getData() != null) {
            uris.add(intent.getData());
        } else if (Intent.ACTION_SEND.equals(action)) {
            Uri u = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (u != null) uris.add(u);
        } else if (Intent.ACTION_SEND_MULTIPLE.equals(action)) {
            ArrayList<Uri> list = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (list != null) uris.addAll(list);
        }
        if (uris.isEmpty()) {
            ClipData clip = intent.getClipData();
            if (clip != null && (Intent.ACTION_SEND.equals(action) || Intent.ACTION_SEND_MULTIPLE.equals(action))) {
                for (int i = 0; i < clip.getItemCount(); i++) {
                    Uri u = clip.getItemAt(i).getUri();
                    if (u != null) uris.add(u);
                }
            }
        }
        if (uris.isEmpty()) return;
        final Context app = ctx.getApplicationContext();
        // the intent is consumed: a rotation must not import the same books again
        intent.setAction(null);
        new Thread(() -> {
            boolean any = false;
            for (Uri u : uris) {
                JSObject f = copy(app, u);
                if (f != null) {
                    synchronized (queue) {
                        queue.add(f);
                    }
                    any = true;
                }
            }
            if (any && instance != null) instance.notifyListeners("files", new JSObject());
        }).start();
    }

    private static JSObject copy(Context ctx, Uri uri) {
        String name = displayName(ctx, uri);
        File dir = new File(ctx.getFilesDir(), "incoming");
        //noinspection ResultOfMethodCallIgnored
        dir.mkdirs();
        File out = new File(dir, UUID.randomUUID().toString().substring(0, 8) + "-" + name.replaceAll("[/\\\\]", "_"));
        try (InputStream in = ctx.getContentResolver().openInputStream(uri); OutputStream o = new FileOutputStream(out)) {
            if (in == null) return null;
            byte[] buf = new byte[64 * 1024];
            int n;
            while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
        } catch (Exception e) {
            //noinspection ResultOfMethodCallIgnored
            out.delete();
            return null;
        }
        JSObject f = new JSObject();
        f.put("name", name);
        f.put("path", out.getAbsolutePath());
        return f;
    }

    private static String displayName(Context ctx, Uri uri) {
        String name = null;
        if ("content".equals(uri.getScheme())) {
            try (Cursor c = ctx.getContentResolver().query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
                if (c != null && c.moveToFirst()) name = c.getString(0);
            } catch (Exception ignored) {}
        }
        if (name == null) name = uri.getLastPathSegment();
        if (name == null || name.isEmpty()) name = "libro";
        int slash = name.lastIndexOf('/');
        return slash >= 0 ? name.substring(slash + 1) : name;
    }

    @PluginMethod
    public void take(PluginCall call) {
        JSArray files = new JSArray();
        synchronized (queue) {
            for (JSObject f : queue) files.put(f);
            queue.clear();
        }
        JSObject r = new JSObject();
        r.put("files", files);
        call.resolve(r);
    }

    /** the Android file field already opens the system picker: nothing to do here */
    @PluginMethod
    public void pick(PluginCall call) {
        JSObject r = new JSObject();
        r.put("count", 0);
        call.resolve(r);
    }

    @PluginMethod
    public void discard(PluginCall call) {
        String path = call.getString("path", "");
        File f = new File(path);
        File dir = new File(getContext().getFilesDir(), "incoming");
        try {
            if (f.getCanonicalPath().startsWith(dir.getCanonicalPath())) {
                //noinspection ResultOfMethodCallIgnored
                f.delete();
            }
        } catch (Exception ignored) {}
        call.resolve();
    }
}
