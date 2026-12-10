import { describe, expect, it } from "vitest";
import { da } from "@/lib/i18n/da";
import { de } from "@/lib/i18n/de";
import { el } from "@/lib/i18n/el";
import { en } from "@/lib/i18n/en";
import { es } from "@/lib/i18n/es";
import { fr } from "@/lib/i18n/fr";
import { it as itDict } from "@/lib/i18n/it";
import { nl } from "@/lib/i18n/nl";
import { pl } from "@/lib/i18n/pl";
import { pt } from "@/lib/i18n/pt";
import { ro } from "@/lib/i18n/ro";
import { ru } from "@/lib/i18n/ru";
import { sv } from "@/lib/i18n/sv";
import { zh } from "@/lib/i18n/zh";
import { translate, translatePlural } from "@/lib/i18n";

const source = itDict as Record<string, string>;
const dictionaries: Record<string, Record<string, string>> = {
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
// plural variants are optional (a language only needs the categories it uses); ".other" is required
const required = Object.keys(source).filter((k) => !/\.(one|few|many|zero|two)$/.test(k));
const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");

describe("translations", () => {
  for (const [lang, dict] of Object.entries(dictionaries)) {
    it(`${lang} has every key, with the same placeholders`, () => {
      for (const key of required) {
        expect(dict[key], `${lang}: ${key}`).toBeTruthy();
        expect(placeholders(dict[key] ?? ""), `${lang}: ${key}`).toBe(
          placeholders(source[key] ?? ""),
        );
      }
    });
  }

  it("falls back to the key name for unknown keys", () => {
    expect(translate("en", "does.not.exist")).toBe("does.not.exist");
  });

  it("picks the right plural form", () => {
    expect(translatePlural("it", "n.books", 1)).toBe("1 libro");
    expect(translatePlural("it", "n.books", 4)).toBe("4 libri");
    expect(translatePlural("pl", "n.books", 3)).toBe("3 książki");
    expect(translatePlural("pl", "n.books", 5)).toBe("5 książek");
    expect(translatePlural("ru", "n.books", 22)).toBe("22 книги");
  });
});
