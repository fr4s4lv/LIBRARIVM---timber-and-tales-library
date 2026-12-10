// Native voices of the phone (AVSpeechSynthesizer), through a small plugin of the app (see SceneDelegate.swift).
// The web speech engine of the iOS web view gives a wrong list of voices and ignores the chosen one,
// so on the phone the app speaks through the system directly. In a browser it falls back to the web engine.
import { Capacitor, registerPlugin } from "@capacitor/core";

export interface NativeVoice {
  id: string;
  name: string;
  lang: string;
  /** 1 standard, 2 enhanced, 3 premium */
  quality: number;
  /** 0 unknown, 1 male, 2 female (iOS 17 and later) */
  gender: number;
}

interface Handle {
  remove: () => Promise<void>;
}
interface VoicePlugin {
  voices(): Promise<{ voices: NativeVoice[] }>;
  speak(o: {
    id: number;
    text: string;
    lang?: string;
    voice?: string;
    rate: number;
    pitch: number;
  }): Promise<void>;
  stop(): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  isSpeaking(): Promise<{ speaking: boolean }>;
  addListener(
    event: "start" | "end",
    cb: (e: { id: number; cancelled?: boolean }) => void,
  ): Promise<Handle>;
}

const Voice = registerPlugin<VoicePlugin>("Voice");

export interface NativeHandlers {
  onStart: (id: number) => void;
  onEnd: (id: number, cancelled: boolean) => void;
}
let handlers: NativeHandlers | null = null;
let listening = false;

/** Web speech rate (1 = natural) → AVSpeechUtterance rate (0…1, 0.5 = natural). */
export const nativeRate = (r: number) =>
  Math.min(1, Math.max(0.05, r <= 1 ? 0.5 * r : 0.5 + (r - 1) * 0.25));

export function nativePossible(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/** All the voices installed on the phone, or null when the native plugin is not there. */
export async function loadNativeVoices(): Promise<NativeVoice[] | null> {
  if (!nativePossible()) return null;
  try {
    const { voices } = await Voice.voices();
    if (!Array.isArray(voices) || !voices.length) return null;
    if (!listening) {
      listening = true;
      await Voice.addListener("start", (e) => handlers?.onStart(e.id));
      await Voice.addListener("end", (e) => handlers?.onEnd(e.id, !!e.cancelled));
    }
    return voices;
  } catch {
    return null;
  }
}

export function setNativeHandlers(h: NativeHandlers) {
  handlers = h;
}
export const nativeSpeak = (o: Parameters<VoicePlugin["speak"]>[0]) => Voice.speak(o);
export const nativeStop = () => Voice.stop().catch(() => undefined);
export const nativePause = () => Voice.pause().catch(() => undefined);
export const nativeResume = () => Voice.resume().catch(() => undefined);
export const nativeSpeaking = () =>
  Voice.isSpeaking()
    .then((r) => !!r.speaking)
    .catch(() => false);
