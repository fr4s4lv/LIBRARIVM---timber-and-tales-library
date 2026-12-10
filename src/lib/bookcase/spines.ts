// "Spines" view of the library: the books stand upright and show their spines, as on a real shelf.
import type { Lang } from "@/lib/i18n/languages";
import type { ShelfStyle } from "./catalog";

export type ShelfView = "covers" | "spines";

/**
 * Styles where the spines do not fit: the modern cubes and the staggered shelving are built
 * around one book per compartment. There the library keeps showing the covers.
 */
export function spinesSupported(style: ShelfStyle, variant: string): boolean {
  return !(style === "moderno" && (variant === "cubi" || variant === "asimmetrica"));
}

/**
 * Which way the title runs on the spine: continental European books read from the bottom up,
 * English, Dutch and Scandinavian ones from the top down; Chinese stands upright.
 */
export type SpineDirection = "up" | "down" | "upright";
export function spineDirection(lang: Lang): SpineDirection {
  if (lang === "zh") return "upright";
  if (lang === "en" || lang === "nl" || lang === "sv" || lang === "da") return "down";
  return "up";
}

/** Stable pseudo-random number in [0, 1) from a text (the same book always looks the same). */
export function hash01(s: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

export type SpineLook = "cloth" | "leather" | "paperback";

export interface SpineSize {
  /** px */
  width: number;
  /** px */
  height: number;
  look: SpineLook;
}

/**
 * Size of a spine on a shelf whose books are at most `maxH` px tall. Thickness grows a little
 * with the size of the file (a fuller book), the rest varies from book to book.
 */
export function spineSize(id: string, sizeBytes: number, maxH: number): SpineSize {
  const r1 = hash01(id, 1);
  const r2 = hash01(id, 2);
  const r3 = hash01(id, 3);
  const mb = Math.max(0, sizeBytes) / 1048576;
  const fullness = Math.min(1, Math.log10(1 + mb) / 1.3); // ~0 for a tiny file, 1 from ~20 MB
  const ratio = 0.115 + 0.075 * r1 + 0.04 * fullness;
  const width = Math.max(18, Math.round(maxH * ratio));
  const height = Math.round(maxH * (0.84 + 0.16 * r2));
  const look: SpineLook = r3 < 0.38 ? "cloth" : r3 < 0.68 ? "leather" : "paperback";
  return { width, height, look };
}

/** Height of the tallest books: the same as a cover in the covers view, so the shelves keep their size. */
export function spineShelfHeight(innerWidth: number, perShelf: number, gap: number): number {
  const cell = (innerWidth - gap * (perShelf - 1)) / Math.max(1, perShelf);
  return Math.round(Math.min(300, Math.max(96, cell * 1.5)));
}

/**
 * Puts the books on shelves in order, as many as fit on each one; then adds empty shelves up to
 * `minRows`. Returns the indexes of the books on each shelf.
 */
export function packSpines(
  widths: number[],
  innerWidth: number,
  gap: number,
  minRows: number,
): number[][] {
  const rows: number[][] = [];
  let row: number[] = [];
  let used = 0;
  widths.forEach((w, i) => {
    const need = row.length ? used + gap + w : w;
    if (row.length && need > innerWidth) {
      rows.push(row);
      row = [];
      used = 0;
    }
    used = row.length ? used + gap + w : w;
    row.push(i);
  });
  if (row.length) rows.push(row);
  while (rows.length < minRows) rows.push([]);
  return rows;
}

/** On a spine only the surname of the (first) author fits, as on real books. */
export function spineAuthor(author: string | undefined): string {
  const first = (author ?? "").split(/[;&,]| e | and | und /)[0]?.trim() ?? "";
  const words = first.split(/\s+/).filter(Boolean);
  return words.length ? words[words.length - 1]! : "";
}
