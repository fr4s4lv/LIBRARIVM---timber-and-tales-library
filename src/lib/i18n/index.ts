import { useMemo } from "react";
import { getSettingsSnapshot, useSettings } from "@/lib/settings";
import { da } from "./da";
import { de } from "./de";
import { el } from "./el";
import { en } from "./en";
import { es } from "./es";
import { fr } from "./fr";
import { isLang, localeOf, type Lang } from "./languages";
import { it } from "./it";
import { nl } from "./nl";
import { pl } from "./pl";
import { pt } from "./pt";
import { ro } from "./ro";
import { ru } from "./ru";
import { sv } from "./sv";
import { zh } from "./zh";

export { LANGUAGES, localeOf, type Lang } from "./languages";

export type Key = keyof typeof it;
export type Params = Record<string, string | number>;

const DICTS: Record<Lang, Record<string, string>> = {
  it,
  en,
  fr,
  de,
  es,
  nl,
  pt,
  sv,
  da,
  pl,
  ro,
  el,
  zh,
  ru,
};

function fmt(s: string, params?: Params) {
  return params ? s.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? `{${k}}`)) : s;
}

export function translate(lang: Lang, key: string, params?: Params): string {
  const l = isLang(lang) ? lang : "it";
  const s = DICTS[l][key] ?? DICTS.en[key] ?? DICTS.it[key] ?? key;
  return fmt(s, params);
}

export function translatePlural(lang: Lang, key: string, n: number, params?: Params): string {
  const l = isLang(lang) ? lang : "it";
  let rule = "other";
  try {
    rule = new Intl.PluralRules(localeOf(l)).select(n);
  } catch {
    /* keep "other" */
  }
  const dict = DICTS[l];
  const k = dict[`${key}.${rule}`] !== undefined ? `${key}.${rule}` : `${key}.other`;
  return translate(l, k, { n, ...params });
}

/** Translation helpers bound to the language chosen in the options. */
export function useT() {
  const { language } = useSettings();
  return useMemo(
    () => ({
      language,
      t: (key: Key, params?: Params) => translate(language, key, params),
      /** dynamic key (e.g. `cat.finish.${id}`) */
      td: (key: string, params?: Params) => translate(language, key, params),
      tn: (key: string, n: number, params?: Params) => translatePlural(language, key, n, params),
    }),
    [language],
  );
}

/** Same helpers outside React components (import messages, toasts…). */
export function t(key: Key, params?: Params): string {
  return translate(getSettingsSnapshot().language, key, params);
}
export function tn(key: string, n: number, params?: Params): string {
  return translatePlural(getSettingsSnapshot().language, key, n, params);
}
