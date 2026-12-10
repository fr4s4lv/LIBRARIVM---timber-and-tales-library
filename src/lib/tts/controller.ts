// Read-aloud player: speaks a book sentence by sentence with the voices of the device.
import { useSyncExternalStore } from "react";
import { t as translateNow } from "@/lib/i18n";
import { getSettingsSnapshot } from "@/lib/settings";
import type { SpeechChunk, SpeechSource } from "./types";
import {
  nativePause,
  nativeRate,
  nativeResume,
  nativeSpeak,
  nativeSpeaking,
  nativeStop,
  setNativeHandlers,
} from "./native";
import {
  initNativeVoices,
  loadVoices,
  pickVoice,
  primaryLang,
  speechSupported,
  usingNativeVoices,
  webSpeechSupported,
} from "./voices";

export type ReadStatus = "idle" | "loading" | "playing" | "paused";
export type SleepSetting =
  { kind: "off" } | { kind: "minutes"; minutes: number } | { kind: "chapter" };
export type ReadNotice = "ended" | "empty" | "unsupported";

export interface ReadSnapshot {
  status: ReadStatus;
  /** sentence being read */
  sentence: string;
  sleep: SleepSetting;
  /** when the minutes timer expires (ms since epoch) */
  sleepEndsAt: number | null;
  notice: ReadNotice | null;
}

const IDLE: ReadSnapshot = {
  status: "idle",
  sentence: "",
  sleep: { kind: "off" },
  sleepEndsAt: null,
  notice: null,
};

type WakeSentinel = { release: () => Promise<void> };

class ReadAloud {
  private snap: ReadSnapshot = IDLE;
  private listeners = new Set<() => void>();
  private source: SpeechSource | null = null;
  private chunk: SpeechChunk | null = null;
  /** bumped at every new utterance or stop: callbacks of older ones are ignored */
  private gen = 0;
  /** keeps the utterance alive until it ends (some engines drop it otherwise) */
  private utterance: SpeechSynthesisUtterance | null = null;
  private sleepTimer: number | undefined;
  private sleepDue = false;
  private dirty = false;
  private wake: WakeSentinel | null = null;
  private started = false;

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };
  getSnapshot = () => this.snap;
  getServerSnapshot = () => IDLE;

  private set(patch: Partial<ReadSnapshot>) {
    this.snap = { ...this.snap, ...patch };
    this.listeners.forEach((l) => l());
  }

  private init() {
    if (this.started || typeof document === "undefined") return;
    this.started = true;
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        // the system drops the lock anyway; forget it, so it is asked again on return
        this.wake = null;
        return;
      }
      // back in the app: if the system silenced the voice meanwhile, go on from the current sentence
      if (this.snap.status === "playing") {
        void this.acquireWake();
        if (!this.chunk) return;
        if (usingNativeVoices()) {
          const chunk = this.chunk;
          void nativeSpeaking().then((on) => {
            if (!on && this.snap.status === "playing" && this.chunk === chunk) this.speak(chunk);
          });
          return;
        }
        const synth = window.speechSynthesis;
        if (!synth.speaking && !synth.pending) this.speak(this.chunk);
      }
    });
  }

  // ---- wake lock: the screen stays on while listening (speech stops when the app is suspended) ----
  private wantWake = false;
  private async acquireWake() {
    this.wantWake = true;
    try {
      const nav = navigator as Navigator & {
        wakeLock?: { request: (t: "screen") => Promise<WakeSentinel> };
      };
      if (this.wake || !nav.wakeLock) return;
      const lock = await nav.wakeLock.request("screen");
      // stopped or paused while the lock was being granted: let the screen sleep again
      if (!this.wantWake || this.wake) void lock.release().catch(() => undefined);
      else this.wake = lock;
    } catch {
      /* not available: the screen may dim */
    }
  }
  private releaseWake() {
    this.wantWake = false;
    void this.wake?.release().catch(() => undefined);
    this.wake = null;
  }

  // ---- transport ----
  async play(source: SpeechSource) {
    await initNativeVoices();
    if (!speechSupported()) return this.set({ notice: "unsupported" });
    this.init();
    if (this.source === source && this.snap.status === "paused") return this.resume();
    if (this.source && this.source !== source) this.stop();
    this.source = source;
    const gen = ++this.gen;
    this.set({ status: "loading", notice: null });
    void this.acquireWake();
    this.armSleep();
    let first: SpeechChunk | null = null;
    try {
      first = await source.start();
    } catch (e) {
      console.warn("read aloud: start failed", e);
    }
    if (gen !== this.gen) return;
    if (!first) return this.finish("empty");
    this.speak(first);
  }

  pause() {
    if (this.snap.status !== "playing") return;
    if (usingNativeVoices()) void nativePause();
    else window.speechSynthesis.pause();
    this.set({ status: "paused" });
    this.releaseWake();
  }

  resume() {
    if (this.snap.status !== "paused") return;
    const native = usingNativeVoices();
    const synth = native ? null : window.speechSynthesis;
    const gen = this.gen;
    this.set({ status: "playing" });
    void this.acquireWake();
    if (this.dirty || !this.chunk) {
      this.dirty = false;
      if (this.chunk) this.speak(this.chunk);
      return;
    }
    if (native) void nativeResume();
    else synth?.resume();
    // a resume that does not restart the voice: say the sentence again
    window.setTimeout(() => {
      if (gen !== this.gen || this.snap.status !== "playing" || !this.chunk) return;
      const chunk = this.chunk;
      if (native) {
        void nativeSpeaking().then((on) => {
          if (!on && gen === this.gen && this.chunk === chunk) this.speak(chunk);
        });
      } else if (synth && !synth.speaking) this.speak(chunk);
    }, 450);
  }

  toggle(source: SpeechSource) {
    const s = this.snap.status;
    if (s === "loading") return;
    if (s === "playing") this.pause();
    else if (s === "paused" && this.source === source) this.resume();
    else void this.play(source);
  }

  stop() {
    this.finish(null);
  }

  /** The engine that owned the source went away (book closed, theme changed…). */
  detach(source: SpeechSource) {
    if (this.source === source) this.finish(null);
  }

  async skip(direction: 1 | -1) {
    const src = this.source;
    if (!src || this.snap.status === "idle") return;
    const gen = ++this.gen;
    this.cancelSpeech();
    this.set({ status: "loading" });
    let c: SpeechChunk | null = null;
    try {
      c = direction > 0 ? await src.next() : await src.prev();
    } catch {
      c = null;
    }
    if (gen !== this.gen) return;
    if (!c) return this.finish(direction > 0 ? "ended" : null);
    this.speak(c);
  }

  // ---- voice settings changed: apply now ----
  refresh() {
    if (this.snap.status === "playing" && this.chunk) this.speak(this.chunk);
    else if (this.snap.status === "paused") this.dirty = true;
  }

  /** Says a short sample with the chosen voice (when nothing is being read). */
  preview(lang: string) {
    if (!speechSupported()) return;
    if (this.snap.status !== "idle") return this.refresh();
    if (usingNativeVoices()) {
      this.speakNative(translateNow("tts.sample"), lang, -1);
      return;
    }
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = this.makeUtterance(translateNow("tts.sample"), lang);
    this.utterance = u;
    synth.speak(u);
  }

  // ---- sleep timer ----
  setSleep(sleep: SleepSetting) {
    window.clearTimeout(this.sleepTimer);
    this.sleepDue = false;
    this.set({ sleep, sleepEndsAt: null });
    if (this.snap.status !== "idle") this.armSleep();
  }

  private armSleep() {
    const { sleep } = this.snap;
    window.clearTimeout(this.sleepTimer);
    if (sleep.kind !== "minutes") return;
    const ms = sleep.minutes * 60_000;
    this.set({ sleepEndsAt: Date.now() + ms });
    this.sleepTimer = window.setTimeout(() => {
      // the sentence being read is finished first
      this.sleepDue = true;
      if (this.snap.status !== "playing") this.finish(null);
    }, ms);
  }

  clearNotice() {
    if (this.snap.notice) this.set({ notice: null });
  }

  // ---- internals ----
  private makeUtterance(text: string, lang: string): SpeechSynthesisUtterance {
    const s = getSettingsSnapshot().tts;
    const u = new SpeechSynthesisUtterance(text);
    const voice = pickVoice(loadVoices(), lang, s.voices[primaryLang(lang)], s.gender)?.voice;
    if (voice) {
      u.voice = voice as SpeechSynthesisVoice;
      u.lang = voice.lang;
    } else {
      u.lang = lang;
    }
    u.rate = s.rate;
    u.pitch = s.pitch;
    u.volume = 1;
    return u;
  }

  /** Stops whatever is being said, with the engine in use. */
  private cancelSpeech() {
    if (usingNativeVoices()) void nativeStop();
    else if (webSpeechSupported()) window.speechSynthesis.cancel();
  }

  /** Says a text with the native voice of the phone; `id` tells which utterance the events belong to. */
  private speakNative(text: string, lang: string, id: number) {
    const s = getSettingsSnapshot().tts;
    const voice = pickVoice(loadVoices(), lang, s.voices[primaryLang(lang)], s.gender)?.voice;
    void nativeStop();
    void nativeSpeak({
      id,
      text,
      lang: voice?.lang ?? lang,
      ...(voice ? { voice: voice.voiceURI } : {}),
      rate: nativeRate(s.rate),
      pitch: s.pitch,
    }).catch((e) => {
      console.warn("read aloud: native voice failed", e);
      if (id === this.gen) this.finish(null);
    });
  }

  private speak(chunk: SpeechChunk) {
    const gen = ++this.gen;
    this.chunk = chunk;
    const lang = chunk.lang || this.source?.language() || getSettingsSnapshot().language;
    if (usingNativeVoices()) {
      setNativeHandlers({
        onStart: (id) => {
          if (id !== this.gen) return;
          this.source?.focus(chunk);
          this.set({ sentence: chunk.text });
        },
        onEnd: (id, cancelled) => {
          if (id === this.gen && !cancelled) void this.advance(id);
        },
      });
      this.dirty = false;
      this.set({ status: "playing", sentence: chunk.text });
      this.speakNative(chunk.text, lang, gen);
      return;
    }
    const synth = window.speechSynthesis;
    const u = this.makeUtterance(chunk.text, lang);
    u.onstart = () => {
      if (gen !== this.gen) return;
      this.source?.focus(chunk);
      this.set({ sentence: chunk.text });
    };
    u.onend = () => {
      if (gen === this.gen) void this.advance(gen);
    };
    u.onerror = (e) => {
      if (gen !== this.gen) return;
      const err = (e as SpeechSynthesisErrorEvent).error;
      if (err === "interrupted" || err === "canceled") return;
      if (err === "not-allowed") return this.finish(null);
      void this.advance(gen);
    };
    this.utterance = u;
    const go = () => {
      if (gen === this.gen) synth.speak(u);
    };
    if (synth.speaking || synth.pending) {
      synth.cancel();
      // iOS can drop an utterance queued in the same instant as a cancel
      window.setTimeout(go, 80);
    } else {
      if (synth.paused) synth.resume();
      go();
    }
    this.dirty = false;
    this.set({ status: "playing", sentence: chunk.text });
  }

  private async advance(gen: number) {
    const src = this.source;
    if (!src) return;
    if (this.sleepDue) return this.finish(null);
    let next: SpeechChunk | null = null;
    try {
      next = await src.next();
    } catch (e) {
      console.warn("read aloud: next failed", e);
    }
    if (gen !== this.gen) return;
    if (!next) return this.finish("ended");
    if (next.startsSection && this.snap.sleep.kind === "chapter") return this.finish(null);
    this.speak(next);
  }

  private finish(notice: ReadNotice | null) {
    this.gen++;
    window.clearTimeout(this.sleepTimer);
    this.sleepDue = false;
    this.dirty = false;
    this.cancelSpeech();
    try {
      this.source?.clear();
    } catch {
      /* the page is already gone */
    }
    this.chunk = null;
    this.utterance = null;
    this.releaseWake();
    this.snap = { ...IDLE, notice };
    this.listeners.forEach((l) => l());
  }
}

export const readAloud = new ReadAloud();

export function useReadAloud(): ReadSnapshot {
  return useSyncExternalStore(
    readAloud.subscribe,
    readAloud.getSnapshot,
    readAloud.getServerSnapshot,
  );
}
