export type Lang =
  "it" | "en" | "fr" | "de" | "es" | "nl" | "pt" | "sv" | "da" | "pl" | "ro" | "el" | "zh" | "ru";

/** Languages offered in the options, named in their own language. */
export const LANGUAGES: { id: Lang; name: string; locale: string }[] = [
  { id: "it", name: "Italiano", locale: "it-IT" },
  { id: "en", name: "English", locale: "en-GB" },
  { id: "fr", name: "Français", locale: "fr-FR" },
  { id: "de", name: "Deutsch", locale: "de-DE" },
  { id: "es", name: "Español", locale: "es-ES" },
  { id: "nl", name: "Nederlands", locale: "nl-NL" },
  { id: "pt", name: "Português", locale: "pt-PT" },
  { id: "sv", name: "Svenska", locale: "sv-SE" },
  { id: "da", name: "Dansk", locale: "da-DK" },
  { id: "pl", name: "Polski", locale: "pl-PL" },
  { id: "ro", name: "Română", locale: "ro-RO" },
  { id: "el", name: "Ελληνικά", locale: "el-GR" },
  { id: "zh", name: "中文", locale: "zh-CN" },
  { id: "ru", name: "Русский", locale: "ru-RU" },
];

export function isLang(v: unknown): v is Lang {
  return typeof v === "string" && LANGUAGES.some((l) => l.id === v);
}

export function localeOf(lang: Lang): string {
  return LANGUAGES.find((l) => l.id === lang)?.locale ?? "it-IT";
}

/** Pick a supported language from the device language, falling back to Italian. */
export function detectLanguage(): Lang {
  if (typeof navigator === "undefined") return "it";
  const candidates = [...(navigator.languages ?? []), navigator.language];
  for (const c of candidates) {
    const base = (c ?? "").toLowerCase().split("-")[0];
    if (isLang(base)) return base;
  }
  return "it";
}
