import type { Settings } from "@/lib/settings";
import type { PageAnnotation } from "@/lib/library/pdf-annotate";
import type { SpeechSource } from "@/lib/tts/types";

export type ReaderPrefs = Settings["reader"];

export interface TocEntry {
  label: string;
  /** href / cfi for reflowable books, page number for PDF */
  target: string | number;
  subitems?: TocEntry[] | undefined;
}

export interface Location {
  fraction: number;
  label?: string | undefined;
  cfi?: string | undefined;
  page?: number | undefined;
  totalPages?: number | undefined;
  excerpt?: string | undefined;
  tocTarget?: string | number | undefined;
  /** whether a stored bookmark position falls on the visible page */
  contains: (bm: { cfi?: string | undefined; page?: number | undefined }) => boolean;
}

export interface ReaderHandle {
  next(): void;
  prev(): void;
  goTo(target: string | number): void;
  goToFraction(f: number): void;
  /** PDF only: bigger, smaller, back to the whole page */
  zoom?: ((action: "in" | "out" | "reset") => void) | undefined;
  excerpt(): Promise<string>;
  /** text of the book for the read-aloud (audiobook) player */
  speech?: SpeechSource | undefined;
  /** PDF only: search, and the annotations saved in the file */
  pdfTools?: PdfTools | undefined;
}

export interface SearchHit {
  page: number;
  /** the words around the match */
  before: string;
  match: string;
  after: string;
  /** which match on its page (0 = the first) */
  index: number;
}

export interface PdfTools {
  /** every match of the words in the book (accents and capitals ignored) */
  search(query: string, onProgress?: (done: number, total: number) => void): Promise<SearchHit[]>;
  /** goes to the page of a match and marks it */
  showHit(hit: SearchHit, query: string): void;
  clearSearch(): void;
  annotations(): Promise<PageAnnotation[]>;
  remove(a: PageAnnotation): Promise<void>;
  /** the last change of this reading undone */
  canUndo(): boolean;
  undo(): Promise<void>;
  /** the file as it was before all the changes made in the app */
  hasOriginal(): Promise<boolean>;
  restore(): Promise<boolean>;
  /** a small picture of a page (for the page selector with previews) */
  thumbnail(page: number, width: number): Promise<string | null>;
}

export interface EngineReady {
  toc: TocEntry[];
  fixedLayout: boolean;
  totalPages?: number | undefined;
}

export type TapZone = "left" | "center" | "right";

export interface EngineProps {
  blob: Blob;
  fileName: string;
  initial?:
    | {
        cfi?: string | undefined;
        page?: number | undefined;
        fraction?: number | undefined;
        /** open at this chapter (a diary page just written) */
        href?: string | undefined;
      }
    | undefined;
  prefs: ReaderPrefs;
  /** paper texture as a data: URL (null = plain background) */
  paperUrl?: string | null | undefined;
  onReady: (r: EngineReady) => void;
  onRelocate: (l: Location) => void;
  onTap: (z: TapZone) => void;
  /** vertical swipe on the page: down = leave the book, up = show the controls */
  onSwipe?: ((dir: "up" | "down") => void) | undefined;
  onError: (msg: string) => void;
  /** PDF only: the zoom changed (1 = the page fits) */
  onZoom?: ((zoom: number) => void) | undefined;
  /** PDF only: keeps a new version of the file (annotations written into it) */
  onSaveFile?: ((bytes: Uint8Array) => Promise<void>) | undefined;
  /** PDF only: the file as it was before the changes, put back (and returned) */
  onRestoreOriginal?: (() => Promise<Blob | undefined>) | undefined;
  hasOriginal?: (() => Promise<boolean>) | undefined;
  handleRef: React.MutableRefObject<ReaderHandle | null>;
}

export function readerColors(theme: ReaderPrefs["theme"]) {
  const css = getComputedStyle(document.documentElement);
  const v = (n: string) => css.getPropertyValue(n).trim();
  return {
    bg: v(`--reader-${theme}-bg`),
    fg: v(`--reader-${theme}-fg`),
    link: v("--reader-link"),
    dark: theme === "night" || theme === "gray",
  };
}
