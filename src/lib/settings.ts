import { useSyncExternalStore } from "react";
import { migrateVariantId, type ShelfStyle } from "@/lib/bookcase/catalog";
import type { VoiceGender } from "@/lib/tts/voices";
import { BOOKS_PER_SHELF_RANGE, clampBooksPerShelf, type DeviceClass } from "@/lib/bookcase/shelf";
import type { ShelfView } from "@/lib/bookcase/spines";

export type ToolbarMode = "always" | "manual" | "hidden";
import { touchSettings } from "@/lib/sync/journal";
import { detectLanguage, isLang, type Lang } from "@/lib/i18n/languages";
import {
  clampFontScale,
  FONT_SCALE_DEFAULT,
  isReaderFont,
  isReaderMargin,
  isReaderPaper,
  type ReaderFont,
  type ReaderMargin,
  type ReaderPaper,
} from "@/lib/reader-options";

export type { ReaderFont, ReaderMargin, ReaderPaper };
export type ReaderFlow = "paginated" | "scrolled";
/** PDF pages: whole page with a frame around it, or trimmed of their white margins to fill the screen */
export type PdfFit = "page" | "screen";
export type ReaderTheme =
  "paper" | "sepia" | "gray" | "night" | "sage" | "blush" | "lavender" | "sky";
/** PDF: the colour of the page: white, the same as the background, or another theme's */
export type PdfPaper = "white" | "same" | ReaderTheme;
export const READER_THEMES: ReaderTheme[] = [
  "paper",
  "sepia",
  "sage",
  "blush",
  "lavender",
  "sky",
  "gray",
  "night",
];
export const isReaderTheme = (v: unknown): v is ReaderTheme =>
  typeof v === "string" && (READER_THEMES as string[]).includes(v);

export type LibrarySort = "recent" | "added" | "title" | "author" | "manual";

export interface Settings {
  /** the text size default was raised once (100% was too small): already done for these settings */
  sizeMigrated?: boolean | undefined;
  /** the classical variants were reorganised once (old "barocco" → "dorato", old "dorato" → "ionico-dorato") */
  variantsMigrated?: boolean | undefined;
  language: Lang;
  style: ShelfStyle;
  variant: Record<ShelfStyle, string>;
  finish: Record<ShelfStyle, string>;
  booksPerShelf: Record<DeviceClass, number>;
  /** books per shelf chosen for one bookcase (style/model/wood); the others keep booksPerShelf */
  perShelfFor?: Record<string, Partial<Record<DeviceClass, number>>> | undefined;
  /** how the books stand on the shelves: covers facing out, or upright showing the spines */
  shelfView: ShelfView;
  /**
   * the bar of commands above the bookcase: always there; hidden while scrolling down the shelves
   * (back when scrolling up, as in Safari); or hidden, the bookcase on the whole screen (a touch on
   * the title of the architrave brings it back for a moment)
   */
  toolbar?: ToolbarMode | undefined;
  /** the bar above the bookcase light or dark; "auto" (or unset): as the device's theme */
  barTheme?: "auto" | "light" | "dark" | undefined;
  /** around the bookcase: wood (default) or a plain colour in tone, light or dark with the bar */
  wall?: "wood" | "solid" | undefined;
  /** computers: the Realistico bookcases two side by side, when the window is wide */
  doubleBay?: boolean | undefined;
  /** Realistico: the photographed bookcase stretched a little to fill the window */
  fitScreen?: boolean | undefined;
  /** order of the books in the library and in the collections */
  librarySort?: LibrarySort | undefined;
  reader: {
    flow: ReaderFlow;
    theme: ReaderTheme;
    font: ReaderFont;
    fontScale: number; // percent
    lineHeight: number;
    justify: boolean;
    paper: ReaderPaper;
    margin: ReaderMargin;
    /** swipe down closes the book, swipe up shows the controls */
    swipe: boolean;
    pdfFit: PdfFit;
    /** PDF: the colour of the paper of the page (the background is the theme) */
    pdfPaper?: PdfPaper | undefined;
    /** the bar to move through the book: a line, or a strip of page previews (PDF) */
    pageScrubber?: "linear" | "thumbs" | undefined;
    /** two pages side by side when the screen is wider than tall (EPUB and PDF) */
    spread?: boolean | undefined;
  };
  /** read-aloud (audiobook) */
  tts: {
    /** 1 = the natural pace of the voice */
    rate: number;
    pitch: number;
    /** chosen voice for each language (primary language code → voice id); none = best available */
    voices: Record<string, string>;
    /** which kind of voice to prefer when none is chosen: any, female or male */
    gender: VoiceGender;
    /** do not read note numbers, superscripts, subscripts and the notes themselves */
    skipNotes: boolean;
  };
}

export const DEFAULT_SETTINGS: Settings = {
  sizeMigrated: true,
  language: "it",
  style: "antico",
  variant: {
    classico: "ionico",
    antico: "ionico",
    moderno: "cornice",
    fotorealistico: "ionico-semplice-foto",
  },
  variantsMigrated: true,
  finish: {
    classico: "noce",
    antico: "noce",
    moderno: "tortora",
    fotorealistico: "noce-nazionale",
  },
  booksPerShelf: {
    phone: BOOKS_PER_SHELF_RANGE.phone.default,
    tablet: BOOKS_PER_SHELF_RANGE.tablet.default,
  },
  shelfView: "covers",
  reader: {
    flow: "paginated",
    theme: "paper",
    font: "original",
    fontScale: FONT_SCALE_DEFAULT,
    lineHeight: 1.5,
    justify: true,
    paper: "plain",
    margin: "narrow",
    swipe: true,
    pdfFit: "page",
    spread: true,
  },
  tts: { rate: 1, pitch: 1, voices: {}, gender: "auto", skipNotes: true },
};

const KEY = "librarium:settings:v1";
let current: Settings = DEFAULT_SETTINGS;
let loaded = false;
const listeners = new Set<() => void>();

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
}

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Settings>;
      current = {
        ...DEFAULT_SETTINGS,
        ...parsed,
        variant: { ...DEFAULT_SETTINGS.variant, ...parsed.variant },
        finish: { ...DEFAULT_SETTINGS.finish, ...parsed.finish },
        booksPerShelf: {
          phone: clampBooksPerShelf("phone", parsed.booksPerShelf?.phone ?? NaN),
          tablet: clampBooksPerShelf("tablet", parsed.booksPerShelf?.tablet ?? NaN),
        },
        shelfView: parsed.shelfView === "spines" ? "spines" : "covers",
        reader: { ...DEFAULT_SETTINGS.reader, ...parsed.reader },
        tts: {
          rate: clampNum(parsed.tts?.rate, 0.5, 2, 1),
          pitch: clampNum(parsed.tts?.pitch, 0.5, 1.5, 1),
          voices: { ...parsed.tts?.voices },
          skipNotes: parsed.tts?.skipNotes !== false,
          gender:
            parsed.tts?.gender === "female" || parsed.tts?.gender === "male"
              ? parsed.tts.gender
              : "auto",
        },
      };
      // the classical variants were renamed: carry over the saved choice, once
      if (!parsed.variantsMigrated) {
        current.variant.classico = migrateVariantId("classico", current.variant.classico);
        current.variantsMigrated = true;
      }
      // "classico" and "antico" are one style now ("antico"): carry over the classical choice
      if (current.style === "classico") {
        current.style = "antico";
        current.variant = { ...current.variant, antico: current.variant.classico };
        current.finish = { ...current.finish, antico: current.finish.classico };
      }
      current.language = isLang(parsed.language) ? parsed.language : detectLanguage();
      // text at 100% was too small: whoever never changed it moves to the new default, once
      if (!parsed.sizeMigrated) {
        if (current.reader.fontScale === 100) current.reader.fontScale = FONT_SCALE_DEFAULT;
        current.sizeMigrated = true;
      }
      current.reader.fontScale = clampFontScale(current.reader.fontScale);
      if (!isReaderFont(current.reader.font)) current.reader.font = "original";
      if (!isReaderPaper(current.reader.paper)) current.reader.paper = "plain";
      if (!isReaderTheme(current.reader.theme)) current.reader.theme = "paper";
      if (!isReaderMargin(current.reader.margin)) current.reader.margin = "narrow";
    } else {
      current = { ...DEFAULT_SETTINGS, language: detectLanguage() };
    }
  } catch {
    current = DEFAULT_SETTINGS;
  }
}

/** the bookcase the books-per-shelf choice belongs to: style and model (any wood) */
export function perShelfKey(s: Settings): string {
  return `${s.style}/${s.variant[s.style]}`;
}

/** books per shelf for the bookcase in use, on this kind of device */
export function booksPerShelfFor(s: Settings, d: DeviceClass): number {
  // (earlier the choice was kept per wood too: that one still counts until changed)
  const n =
    s.perShelfFor?.[perShelfKey(s)]?.[d] ??
    s.perShelfFor?.[`${perShelfKey(s)}/${s.finish[s.style]}`]?.[d];
  return typeof n === "number" ? clampBooksPerShelf(d, n) : s.booksPerShelf[d];
}

/** Current settings outside React (for non-hook code such as import messages). */
export function getSettingsSnapshot(): Settings {
  load();
  return current;
}

function subscribe(l: () => void) {
  load();
  listeners.add(l);
  // values may differ from the server snapshot once storage is read
  queueMicrotask(l);
  return () => listeners.delete(l);
}

export function useSettings(): Settings {
  return useSyncExternalStore(
    subscribe,
    () => {
      load();
      return current;
    },
    () => DEFAULT_SETTINGS,
  );
}

export function updateSettings(fn: (s: Settings) => Settings) {
  load();
  current = fn(current);
  touchSettings();
  try {
    window.localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* quota or private mode */
  }
  listeners.forEach((l) => l());
}

/**
 * Settings that came from another device (synchronisation): taken as they are, except what
 * belongs to this device only (the voices installed here).
 */
export function replaceSyncedSettings(value: unknown) {
  load();
  if (!value || typeof value !== "object") return;
  const incoming = value as Partial<Settings>;
  current = {
    ...current,
    ...incoming,
    reader: { ...current.reader, ...incoming.reader },
    tts: { ...current.tts, ...incoming.tts, voices: current.tts.voices },
  } as Settings;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* quota or private mode */
  }
  listeners.forEach((l) => l());
}

/** The settings to share with the other devices (without what belongs to this device only). */
export function syncedSettingsValue(): unknown {
  load();
  const { tts, ...rest } = current;
  const { voices: _v, ...ttsRest } = tts;
  return { ...rest, tts: ttsRest };
}

export function setLibrarySort(sort: LibrarySort) {
  updateSettings((s) => ({ ...s, librarySort: sort }));
}

export function updateReader(patch: Partial<Settings["reader"]>) {
  updateSettings((s) => ({ ...s, reader: { ...s.reader, ...patch } }));
}

export function updateTts(patch: Partial<Omit<Settings["tts"], "voices">>) {
  updateSettings((s) => ({ ...s, tts: { ...s.tts, ...patch } }));
}

/** Remember the voice chosen for a language (null = back to the best available). */
export function setTtsVoice(lang: string, uri: string | null) {
  updateSettings((s) => {
    const voices = { ...s.tts.voices };
    if (uri) voices[lang] = uri;
    else delete voices[lang];
    return { ...s, tts: { ...s.tts, voices } };
  });
}
