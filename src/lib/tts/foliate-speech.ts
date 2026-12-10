// Read-aloud source for EPUB, MOBI, FB2, comics… opened with foliate-js: uses its text-to-speech module
// to cut the book in sentences, and follows the sentence on screen with a highlight and page turns.
import type { SpeechChunk, SpeechSource } from "./types";

interface FoliateTts {
  highlight: (range: Range) => void;
  start(): string | undefined;
  next(paused?: boolean): string | undefined;
  prev(paused?: boolean): string | undefined;
  from(range: Range): string | undefined;
  setMark(mark: string): void;
}

export type TtsView = HTMLElement & {
  book: FoliateBook;
  tts?: FoliateTts;
  initTTS(granularity?: "word" | "sentence"): Promise<void>;
  lastLocation?: { range?: Range };
  renderer: HTMLElement & {
    getContents(): { index: number; doc: Document }[];
    goTo(target: { index: number; anchor?: unknown }): Promise<void>;
  };
};

interface Sentence {
  mark?: string | undefined;
  text: string;
}

const XML_NS = "http://www.w3.org/XML/1998/namespace";
const HIGHLIGHT = "foliate-tts";

/** foliate gives each paragraph as SSML with a <mark> before every sentence: turn it into plain sentences. */
export function parseSsml(ssml: string): { lang?: string | undefined; sentences: Sentence[] } {
  const xml = new DOMParser().parseFromString(ssml, "application/xml");
  if (xml.getElementsByTagName("parsererror").length) return { sentences: [] };
  const root = xml.documentElement;
  const lang = root.getAttributeNS(XML_NS, "lang") || root.getAttribute("xml:lang") || undefined;
  const out: Sentence[] = [];
  let cur: Sentence = { text: "" };
  const push = () => {
    const text = cur.text.replace(/\s+/g, " ").trim();
    if (text && /[\p{L}\p{N}]/u.test(text)) out.push({ mark: cur.mark, text });
  };
  const walk = (n: Node) => {
    if (n.nodeType === 3 || n.nodeType === 4) {
      cur.text += n.nodeValue ?? "";
      return;
    }
    if (n.nodeType !== 1) return;
    const el = n as Element;
    const name = el.localName.toLowerCase();
    if (name === "mark") {
      push();
      cur = { mark: el.getAttribute("name") ?? undefined, text: "" };
      return;
    }
    if (name === "break") {
      cur.text += " ";
      return;
    }
    // note numbers, superscripts, subscripts and notes: not read
    if (name === "phoneme" && el.getAttribute("ph") === SKIP) return;
    for (let c = el.firstChild; c; c = c.nextSibling) walk(c);
  };
  walk(root);
  push();
  return { lang, sentences: out };
}

type HighlightWindow = Window & {
  Highlight?: new (...ranges: Range[]) => unknown;
  CSS?: { highlights?: Map<string, unknown> };
};

function paint(range: Range) {
  const win = range.startContainer.ownerDocument?.defaultView as HighlightWindow | null | undefined;
  if (win?.Highlight && win.CSS?.highlights)
    win.CSS.highlights.set(HIGHLIGHT, new win.Highlight(range));
}

const SSML_NS = "http://www.w3.org/2001/10/synthesis";
/** Marks text that must not be read aloud (foliate keeps `ssml:ph` as a <phoneme>, which parseSsml drops). */
const SKIP = "\u200b";

const NOTE_REF = 'a[role="doc-noteref"], a[role="doc-biblioref"]';
const NOTE_BODY =
  '[role="doc-footnote"], [role="doc-endnote"], [role="doc-endnotes"], [role="doc-footnotes"]';

const looksLikeNoteMark = (text: string) =>
  /^[\s\[(]*(\d{1,4}|[*†‡§¶]+|[ivxlcdm]{1,6})[\s\])]*\.?$/i.test(text.trim());

/** Marks, in a chapter, the note numbers, superscripts, subscripts and the notes themselves. */
export function markSkipped(doc: Document) {
  const mark = (el: Element) => el.setAttributeNS(SSML_NS, "ssml:ph", SKIP);
  doc.querySelectorAll("sup, sub").forEach(mark);
  doc.querySelectorAll(NOTE_REF).forEach(mark);
  // epub:type is a namespaced attribute: read it as a plain one
  doc.querySelectorAll("a[href]").forEach((a) => {
    const type =
      a.getAttribute("epub:type") ?? a.getAttributeNS("http://www.idpf.org/2007/ops", "type") ?? "";
    if (/\b(noteref|biblioref)\b/.test(type)) return mark(a);
    const href = a.getAttribute("href") ?? "";
    if (href.includes("#") && looksLikeNoteMark(a.textContent ?? "")) mark(a);
  });
  doc.querySelectorAll(`${NOTE_BODY}, aside`).forEach((el) => {
    const type =
      el.getAttribute("epub:type") ??
      el.getAttributeNS("http://www.idpf.org/2007/ops", "type") ??
      "";
    if (el.matches(NOTE_BODY) || /\b(footnote|endnote|rearnote|note)s?\b/.test(type)) {
      mark(el);
      el.querySelectorAll("*").forEach(mark);
    }
  });
}

export function createFoliateSpeech(
  view: TtsView,
  options: { skipNotes?: () => boolean } = {},
): SpeechSource {
  let tts: FoliateTts | undefined;
  const wrapped = new WeakSet<object>();
  let sentences: Sentence[] = [];
  let i = -1;
  let lang: string | undefined;
  let sectionIndex = -1;
  let newSection = false;

  const bookLang = () => {
    const l = view.book.metadata?.language;
    return Array.isArray(l) ? l[0] : l;
  };

  const ensure = async () => {
    await view.initTTS("sentence");
    tts = view.tts;
    if (tts && !wrapped.has(tts)) {
      wrapped.add(tts);
      const original = tts.highlight;
      // foliate scrolls to the sentence; we also colour it
      tts.highlight = (range: Range) => {
        original(range);
        paint(range);
      };
    }
    sectionIndex = view.renderer.getContents()[0]?.index ?? sectionIndex;
    if (options.skipNotes?.() ?? true) {
      for (const { doc } of view.renderer.getContents()) {
        try {
          markSkipped(doc);
        } catch {
          /* the chapter is not an ordinary document */
        }
      }
    }
  };

  /** Loads a paragraph (SSML) as the current list of sentences. */
  const load = (ssml: string | undefined, atEnd = false): boolean => {
    if (!ssml) return false;
    const p = parseSsml(ssml);
    if (!p.sentences.length) return false;
    sentences = p.sentences;
    lang = p.lang;
    i = atEnd ? sentences.length - 1 : 0;
    return true;
  };

  const chunk = (): SpeechChunk | null => {
    const s = sentences[i];
    if (!s) return null;
    const starts = newSection && i === 0;
    if (i === 0) newSection = false;
    return { text: s.text, lang: lang ?? bookLang(), startsSection: starts, ref: { mark: s.mark } };
  };

  /** First readable paragraph at or after the current one. */
  const firstReadable = (ssml: string | undefined): boolean => {
    let s = ssml;
    while (s && !load(s)) s = tts?.next();
    return !!s;
  };

  /** Moves to the previous or next chapter and returns its first sentence. */
  const crossSection = async (dir: 1 | -1): Promise<SpeechChunk | null> => {
    const sections = view.book.sections;
    let idx = sectionIndex;
    for (let tries = 0; tries < 12; tries++) {
      idx += dir;
      if (idx < 0 || idx >= sections.length) return null;
      if (sections[idx]?.linear === "no") continue;
      await view.renderer.goTo({ index: idx });
      await ensure();
      sectionIndex = view.renderer.getContents()[0]?.index ?? idx;
      newSection = true;
      if (firstReadable(tts?.start())) return chunk();
    }
    return null;
  };

  return {
    hasChapters: true,
    language: bookLang,

    async start() {
      await ensure();
      if (!tts) return null;
      newSection = false;
      let ssml: string | undefined;
      const range = view.lastLocation?.range;
      if (range) {
        try {
          ssml = tts.from(range);
        } catch {
          ssml = undefined;
        }
      }
      if (!ssml) ssml = tts.start();
      if (firstReadable(ssml)) return chunk();
      return crossSection(1);
    },

    async next() {
      if (i + 1 < sentences.length) {
        i++;
        return chunk();
      }
      if (firstReadable(tts?.next())) return chunk();
      return crossSection(1);
    },

    async prev() {
      if (i > 0) {
        i--;
        return chunk();
      }
      const ssml = tts?.prev();
      if (ssml && load(ssml, true)) return chunk();
      return crossSection(-1);
    },

    focus(c) {
      const mark = (c.ref as { mark?: string } | undefined)?.mark;
      if (mark !== undefined) tts?.setMark(mark);
    },

    clear() {
      try {
        for (const { doc } of view.renderer.getContents()) {
          (doc.defaultView as HighlightWindow | null)?.CSS?.highlights?.delete(HIGHLIGHT);
        }
      } catch {
        /* view already closed */
      }
    },
  };
}
