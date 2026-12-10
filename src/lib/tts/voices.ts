import { useEffect, useState } from "react";
import { loadNativeVoices, type NativeVoice } from "./native";

export type VoiceQuality = "premium" | "enhanced" | "standard";
/** The kind of voice the person prefers when none is chosen explicitly. */
export type VoiceGender = "auto" | "female" | "male";
export type VoiceSex = "female" | "male" | "unknown";

/** What the speech engines tell about a voice (SpeechSynthesisVoice has the same fields). */
export interface VoiceLike {
  name: string;
  lang: string;
  voiceURI: string;
  localService: boolean;
  default: boolean;
}

export interface VoiceInfo {
  voice: VoiceLike;
  /** a voice of the phone itself (not of the web engine) */
  native: boolean;
  uri: string;
  /** name without the "(Enhanced)" / "(Premium)" suffix */
  name: string;
  lang: string;
  quality: VoiceQuality;
  /** female / male when the voice is a known one (iOS and macOS name their voices) */
  sex: VoiceSex;
  score: number;
}

export function webSpeechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

// voices of the phone itself, when the app can reach them (loaded once, a moment after the start)
let nativeVoices: VoiceInfo[] | null = null;
let nativeLoading: Promise<void> | null = null;
const nativeListeners = new Set<() => void>();

/** Looks for the native voices (once). Resolves when it is known whether they are there. */
export function initNativeVoices(): Promise<void> {
  nativeLoading ??= loadNativeVoices().then((list) => {
    if (list)
      nativeVoices = list
        .map(describeNative)
        .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    nativeListeners.forEach((l) => l());
  });
  return nativeLoading;
}

export const usingNativeVoices = () => !!nativeVoices?.length;

export function speechSupported(): boolean {
  return usingNativeVoices() || webSpeechSupported();
}

// joke / novelty voices of iOS and macOS: offered too, but at the very end and never picked automatically
const NOVELTY =
  /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Deranged|Good News|Hysterical|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Fred|Junior|Kathy|Ralph)\b/i;
// "Eloquence" voices: understandable but clearly synthetic, so they come last
const ROBOTIC = /^(Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/i;

const FEMALE_NAMES = new Set(
  "alice allison amelie amélie anna audrey aurelie aurélie ava carmit catherine claire damayanti ellen elsa emma ewa federica fiona giulia helena ioana isabella joana kanya karen kyoko laura lekha luciana mariska marie mei-jia melina milena moira monica mónica montse nora paola paulina samantha sara satu sin-ji sinji susan tessa ting-ting veena victoria yelda yuna zosia zuzana angelica angélica kate serena stephanie".split(
    " ",
  ),
);
const MALE_NAMES = new Set(
  "aaron alex arthur carlos daniel diego felipe felix gordon henrik jacques jorge juan lee luca luciano maged magnus markus martin nicolas oliver otoya rishi stefan tarik thomas xander yannick google-uk-male".split(
    " ",
  ),
);

/** Whether a voice is a female or a male one (by its name, or by the "male"/"female" in its identifier). */
export function voiceSex(v: Pick<SpeechSynthesisVoice, "name" | "voiceURI">): VoiceSex {
  const id = `${v.voiceURI} ${v.name}`.toLowerCase();
  if (/\bfemale\b|_female|\.female|femminile|femenin|féminin|weiblich/.test(id)) return "female";
  if (/\bmale\b|_male|\.male|maschile|masculin|männlich/.test(id)) return "male";
  const first = v.name
    .toLowerCase()
    .replace(/\s*\((enhanced|premium|compact)\)\s*$/i, "")
    .trim()
    .split(/\s+/)[0];
  if (first && FEMALE_NAMES.has(first)) return "female";
  if (first && MALE_NAMES.has(first)) return "male";
  return "unknown";
}

function classify(v: VoiceLike): VoiceQuality {
  const id = `${v.voiceURI} ${v.name}`.toLowerCase();
  if (/premium|neural|natural|\.siri|siri /.test(id)) return "premium";
  if (/enhanced|improved|migliorata|am[ée]lior[ée]e|erweitert|mejorada|aprimorada/.test(id))
    return "enhanced";
  return "standard";
}

export function describeVoice(v: VoiceLike): VoiceInfo {
  const quality = classify(v);
  const base = quality === "premium" ? 300 : quality === "enhanced" ? 200 : 0;
  const score =
    base +
    (v.localService ? 5 : 0) -
    (ROBOTIC.test(v.name) ? 150 : 0) -
    (NOVELTY.test(v.name) ? 600 : 0);
  return {
    voice: v,
    native: false,
    uri: v.voiceURI,
    name: v.name.replace(/\s*\((enhanced|premium|compact)\)\s*$/i, "").trim() || v.name,
    lang: v.lang,
    quality,
    sex: voiceSex(v),
    score,
  };
}

function describeNative(n: NativeVoice): VoiceInfo {
  const name = n.name.replace(/\s*\([^)]*\)\s*$/, "").trim() || n.name;
  const quality: VoiceQuality =
    n.quality >= 3 ? "premium" : n.quality === 2 ? "enhanced" : "standard";
  const voice: VoiceLike = {
    name: n.name,
    lang: n.lang,
    voiceURI: n.id,
    localService: true,
    default: false,
  };
  const sex: VoiceSex =
    n.gender === 2 ? "female" : n.gender === 1 ? "male" : voiceSex({ name, voiceURI: n.id });
  const base = quality === "premium" ? 300 : quality === "enhanced" ? 200 : 0;
  const score = base + 5 - (ROBOTIC.test(name) ? 150 : 0) - (NOVELTY.test(name) ? 600 : 0);
  return { voice, native: true, uri: n.id, name, lang: n.lang, quality, sex, score };
}

/** All usable voices of the device, best first. */
export function loadVoices(): VoiceInfo[] {
  if (nativeVoices?.length) return nativeVoices;
  if (!webSpeechSupported()) return [];
  return window.speechSynthesis
    .getVoices()
    .map(describeVoice)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}

const norm = (l: string) => l.toLowerCase().replace("_", "-");
export const primaryLang = (l: string) => norm(l).split("-")[0] ?? "";

export function voicesForLang(all: VoiceInfo[], lang: string): VoiceInfo[] {
  const p = primaryLang(lang);
  return all.filter((v) => primaryLang(v.lang) === p);
}

/**
 * The voice to use: the one chosen for this language, otherwise the most natural one available
 * (of the preferred kind, female or male, when the device has one).
 */
export function pickVoice(
  all: VoiceInfo[],
  lang: string,
  savedUri?: string,
  gender: VoiceGender = "auto",
): VoiceInfo | undefined {
  if (savedUri) {
    const saved = all.find((v) => v.uri === savedUri);
    if (saved) return saved;
  }
  const same = voicesForLang(all, lang);
  const wanted = gender === "auto" ? same : same.filter((v) => v.sex === gender);
  const pool = wanted.length ? wanted : same;
  const exact = pool.filter((v) => norm(v.lang) === norm(lang));
  return exact[0] ?? pool[0];
}

/** Voices of the device (they can arrive a moment after the page opens). */
export function useVoices(): VoiceInfo[] {
  const [list, setList] = useState<VoiceInfo[]>(() => loadVoices());
  useEffect(() => {
    const update = () => setList(loadVoices());
    nativeListeners.add(update);
    void initNativeVoices();
    update();
    const synth = webSpeechSupported() ? window.speechSynthesis : null;
    synth?.addEventListener?.("voiceschanged", update);
    // some WebViews never fire the event: look again shortly
    const timers = [400, 1200, 3000].map((ms) => window.setTimeout(update, ms));
    return () => {
      nativeListeners.delete(update);
      timers.forEach((t) => window.clearTimeout(t));
      synth?.removeEventListener?.("voiceschanged", update);
    };
  }, []);
  return list;
}
