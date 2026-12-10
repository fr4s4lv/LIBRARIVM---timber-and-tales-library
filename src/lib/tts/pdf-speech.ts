// Read-aloud source for PDF: reads the text layer page by page and turns the page by itself.
import type { PDFDocumentProxy } from "@/lib/library/pdf";
import type { SpeechChunk, SpeechSource } from "./types";

interface Options {
  getPdf: () => PDFDocumentProxy | null;
  getPage: () => number;
  goTo: (page: number) => void;
  language: () => string;
  /** do not read note numbers, superscripts, subscripts and footnotes */
  skipNotes?: () => boolean;
}

export interface PdfTextItem {
  str?: string;
  hasEOL?: boolean;
  /** [a, b, c, d, x, y]: the font size is the length of (c, d), y is the baseline from the page bottom */
  transform?: number[];
}

const NOTE_MARK = /^[\s\[(]*(\d{1,3}|[*†‡§¶]+)[\s\])]*$/;
// superscript and subscript characters (¹ ² ³ ⁰-⁹ ₀-₉)
const SCRIPT_CHARS = /[\u00b2\u00b3\u00b9\u2070-\u2079\u2080-\u2089]+/g;

const fontSize = (it: PdfTextItem) =>
  it.transform ? Math.hypot(it.transform[2] ?? 0, it.transform[3] ?? 0) : 0;

/**
 * The text of a page without note numbers, superscripts, subscripts and footnotes: small, short numbers
 * and symbols are dropped, and so is small text in the bottom part of the page (footnotes).
 * `view` is the page box [x0, y0, x1, y1].
 */
export function pageText(
  items: PdfTextItem[],
  view: number[] = [0, 0, 0, 0],
  skipNotes = true,
): string {
  const lines = items.filter((i) => typeof i.str === "string");
  let sizes: { s: number; w: number }[] = [];
  if (skipNotes) {
    sizes = lines
      .filter((i) => /\p{L}{3,}/u.test(i.str!) && fontSize(i) > 0)
      .map((i) => ({ s: fontSize(i), w: i.str!.length }));
  }
  let median = 0;
  if (sizes.length) {
    sizes.sort((a, b) => a.s - b.s);
    const half = sizes.reduce((n, x) => n + x.w, 0) / 2;
    let acc = 0;
    for (const x of sizes) {
      acc += x.w;
      if (acc >= half) {
        median = x.s;
        break;
      }
    }
  }
  const bottom = (view[1] ?? 0) + ((view[3] ?? 0) - (view[1] ?? 0)) * 0.3;
  let text = "";
  for (const item of lines) {
    let str = item.str!;
    if (skipNotes && median) {
      const small = fontSize(item) > 0 && fontSize(item) < median * 0.82;
      const y = item.transform?.[5] ?? Infinity;
      if (small && NOTE_MARK.test(str)) continue;
      if (small && view[3] && y < bottom) continue;
      str = str.replace(SCRIPT_CHARS, "");
    }
    text += str + (item.hasEOL ? "\n" : " ");
  }
  return text;
}

function splitSentences(text: string, lang: string): string[] {
  let segmenter: Intl.Segmenter;
  try {
    segmenter = new Intl.Segmenter(lang, { granularity: "sentence" });
  } catch {
    segmenter = new Intl.Segmenter("en", { granularity: "sentence" });
  }
  return Array.from(segmenter.segment(text), (s) => s.segment.replace(/\s+/g, " ").trim()).filter(
    (s) => /[\p{L}\p{N}]/u.test(s),
  );
}

async function pageSentences(
  pdf: PDFDocumentProxy,
  n: number,
  lang: string,
  skipNotes: boolean,
): Promise<string[]> {
  const page = await pdf.getPage(n);
  const content = await page.getTextContent();
  const text = pageText(content.items as PdfTextItem[], page.view as number[], skipNotes);
  page.cleanup();
  // words split by a hyphen at the end of a line are joined back
  const clean = text
    .replace(/(\p{L})-\s*\n\s*(?=\p{Ll})/gu, "$1")
    .replace(/\s+/g, " ")
    .trim();
  return clean ? splitSentences(clean, lang) : [];
}

export function createPdfSpeech(o: Options): SpeechSource {
  let page = 1;
  let sentences: string[] = [];
  let i = -1;

  const chunk = (): SpeechChunk | null => {
    const text = sentences[i];
    return text ? { text, ref: { page } } : null;
  };

  /** Loads the first page with text from `from` onwards (or backwards). */
  const loadFrom = async (from: number, dir: 1 | -1, atEnd = false): Promise<boolean> => {
    const pdf = o.getPdf();
    if (!pdf) return false;
    for (let n = from; n >= 1 && n <= pdf.numPages; n += dir) {
      const list = await pageSentences(pdf, n, o.language(), o.skipNotes?.() ?? true);
      if (list.length) {
        page = n;
        sentences = list;
        i = atEnd ? list.length - 1 : 0;
        return true;
      }
    }
    return false;
  };

  return {
    hasChapters: false,
    language: () => o.language(),

    async start() {
      return (await loadFrom(o.getPage(), 1)) ? chunk() : null;
    },

    async next() {
      if (i + 1 < sentences.length) {
        i++;
        return chunk();
      }
      return (await loadFrom(page + 1, 1)) ? chunk() : null;
    },

    async prev() {
      if (i > 0) {
        i--;
        return chunk();
      }
      return (await loadFrom(page - 1, -1, true)) ? chunk() : null;
    },

    focus(c) {
      const p = (c.ref as { page?: number } | undefined)?.page;
      if (p && p !== o.getPage()) o.goTo(p);
    },

    clear() {
      sentences = [];
      i = -1;
    },
  };
}
