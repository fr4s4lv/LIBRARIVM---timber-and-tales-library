import { useEffect, useRef } from "react";
import { t as translateNow } from "@/lib/i18n";
import { fontStack, marginAttrs, WEB_FONTS_URL, type ReaderMargin } from "@/lib/reader-options";
import { getSettingsSnapshot } from "@/lib/settings";
import { trackSwipe } from "@/lib/swipe";
import { readAloud } from "@/lib/tts/controller";
import { createFoliateSpeech, type TtsView } from "@/lib/tts/foliate-speech";
import type { SpeechSource } from "@/lib/tts/types";
import { readerColors, type EngineProps, type ReaderPrefs, type TocEntry } from "./types";

function buildCss(prefs: ReaderPrefs) {
  const c = readerColors(prefs.theme);
  const font = fontStack(prefs.font);
  // many ebooks add their own padding on top of the page margins: top and bottom are always
  // handled by the reader's margin setting, the sides too except with the widest margins
  const trimSides =
    prefs.margin === "wide" ? "" : "padding-left: 0 !important; padding-right: 0 !important;";
  const trim = `body { ${trimSides} padding-top: 0 !important; padding-bottom: 0 !important; }`;
  return `
@import url('${WEB_FONTS_URL}');
@namespace epub "http://www.idpf.org/2007/ops";
html { color-scheme: ${c.dark ? "dark" : "light"}; font-size: ${prefs.fontScale}% !important; }
html, body { background: ${c.bg} !important; color: ${c.fg} !important; }
${trim}
${prefs.theme !== "paper" ? `body *:not(img):not(svg):not(svg *) { color: inherit !important; background-color: transparent !important; }` : ""}
${font ? `body, body p, body div, body span, body li, body blockquote, body td, body h1, body h2, body h3, body h4, body h5, body h6 { font-family: ${font} !important; }` : ""}
p, li, blockquote, dd {
  line-height: ${prefs.lineHeight} !important;
  text-align: ${prefs.justify ? "justify" : "start"};
  -webkit-hyphens: auto; hyphens: auto;
  widows: 2; orphans: 2;
}
[align="left"] { text-align: left; } [align="right"] { text-align: right; } [align="center"] { text-align: center; }
a:link, a:visited { color: ${c.link} !important; }
::highlight(foliate-tts) { background-color: color-mix(in srgb, ${c.link} 32%, transparent); color: inherit; }
img, svg, video { max-width: 100%; }
${c.dark ? "img { filter: brightness(0.88); }" : ""}
pre { white-space: pre-wrap !important; }
aside[epub|type~="endnote"], aside[epub|type~="footnote"], aside[epub|type~="note"], aside[epub|type~="rearnote"] { display: none; }
`;
}

type FoliateViewEl = HTMLElement & {
  book: FoliateBook;
  isFixedLayout: boolean;
  renderer: HTMLElement & { setStyles?: (s: string) => void; next: () => void };
  lastLocation?: { range?: Range };
  open: (f: File) => Promise<void>;
  init: (o: { lastLocation?: string | undefined; showTextStart?: boolean }) => Promise<void>;
  close: () => void;
  goTo: (t: string | number) => Promise<unknown>;
  goToFraction: (f: number) => Promise<void>;
  goLeft: () => void;
  goRight: () => void;
  next: () => void;
  prev: () => void;
};

function mapToc(items: FoliateTocItem[] | undefined): TocEntry[] {
  return (items ?? []).map((i) => ({
    label: (i.label ?? "").trim() || "—",
    target: i.href,
    subitems: i.subitems?.length ? mapToc(i.subitems) : undefined,
  }));
}

/** Sets side, top and bottom margins on foliate's paginator (top/bottom follow the reading height). */
function applyMargins(renderer: HTMLElement, margin: ReaderMargin, area: HTMLElement | null) {
  const width = area?.clientWidth || window.innerWidth;
  const height = area?.clientHeight || window.innerHeight;
  const m = marginAttrs(margin, width, height);
  const set = (name: string, value: string) => {
    if (renderer.getAttribute(name) !== value) renderer.setAttribute(name, value);
  };
  set("margin", m.margin);
  set("gap", m.gap);
  set("max-inline-size", m.maxInline);
  return m.margin;
}

/** the page margins, known to the book's CSS too (a diary rules its pages down to the bottom one) */
const pageVars = (block: string) => `:root { --page-block: ${block}; }`;

export default function FoliateView(props: EngineProps) {
  const { blob, fileName, initial, prefs, handleRef } = props;
  const host = useRef<HTMLDivElement>(null);
  const viewRef = useRef<FoliateViewEl | null>(null);
  const cb = useRef(props);
  cb.current = props;
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const block = useRef("0px");

  useEffect(() => {
    let disposed = false;
    let view: FoliateViewEl | null = null;
    let speech: SpeechSource | undefined;
    const onKey = (e: KeyboardEvent) => {
      if (!view) return;
      if (e.key === "ArrowLeft") view.goLeft();
      else if (e.key === "ArrowRight") view.goRight();
      else if (e.key === "PageDown" || e.key === " ") view.next();
      else if (e.key === "PageUp") view.prev();
    };

    (async () => {
      try {
        await import("foliate-js/view.js");
        const CFI = await import("foliate-js/epubcfi.js");
        if (disposed) return;
        view = document.createElement("foliate-view") as FoliateViewEl;
        viewRef.current = view;
        host.current!.append(view);

        view.addEventListener("load", (e: Event) => {
          const { doc } = (e as CustomEvent<{ doc: Document }>).detail;
          doc.addEventListener("keydown", onKey);
          trackSwipe(
            doc,
            (dir) => cb.current.onSwipe?.(dir),
            () => prefsRef.current.swipe && prefsRef.current.flow !== "scrolled",
            () => {
              const sel = doc.getSelection();
              return !!sel && !sel.isCollapsed;
            },
          );
          doc.addEventListener("click", (ev: MouseEvent) => {
            if ((ev.target as Element | null)?.closest?.("a[href]")) return;
            const sel = doc.getSelection();
            if (sel && !sel.isCollapsed) return;
            if (prefsRef.current.flow === "scrolled") return cb.current.onTap("center");
            const frame = doc.defaultView?.frameElement as HTMLElement | null;
            const left = frame?.getBoundingClientRect().left ?? 0;
            const x = left + ev.clientX;
            const w = window.innerWidth;
            cb.current.onTap(x < w * 0.3 ? "left" : x > w * 0.7 ? "right" : "center");
          });
        });

        view.addEventListener("relocate", (e: Event) => {
          const d = (e as CustomEvent).detail as {
            fraction: number;
            cfi: string;
            tocItem?: { label?: string; href?: string };
            range?: Range;
          };
          const start = d.cfi ? CFI.collapse(d.cfi) : undefined;
          const end = d.cfi ? CFI.collapse(d.cfi, true) : undefined;
          cb.current.onRelocate({
            fraction: d.fraction ?? 0,
            cfi: start,
            label: d.tocItem?.label?.trim(),
            tocTarget: d.tocItem?.href,
            contains: (bm: { cfi?: string | undefined }) => {
              if (!bm.cfi || !start || !end) return false;
              try {
                return CFI.compare(bm.cfi, start) >= 0 && CFI.compare(bm.cfi, end) <= 0;
              } catch {
                return false;
              }
            },
          });
        });

        await view.open(new File([blob], fileName, { type: blob.type }));
        if (disposed) return;
        const r = view.renderer;
        r.setAttribute("flow", view.isFixedLayout ? "paginated" : prefsRef.current.flow);
        r.setAttribute("animated", "");
        block.current = applyMargins(r, prefsRef.current.margin, host.current);
        r.setAttribute("max-column-count", prefsRef.current.spread === false ? "1" : "2");
        r.setStyles?.(buildCss(prefsRef.current) + pageVars(block.current));

        speech = createFoliateSpeech(view as unknown as TtsView, {
          skipNotes: () => getSettingsSnapshot().tts.skipNotes,
        });
        handleRef.current = {
          speech,
          next: () => view?.goRight(),
          prev: () => view?.goLeft(),
          goTo: (t) => void view?.goTo(t),
          goToFraction: (f) => void view?.goToFraction(f),
          excerpt: async () =>
            (view?.lastLocation?.range?.toString() ?? "").replace(/\s+/g, " ").trim().slice(0, 160),
        };
        cb.current.onReady({ toc: mapToc(view.book.toc), fixedLayout: view.isFixedLayout });
        window.addEventListener("keydown", onKey);

        // a diary page just written, or where the reading stopped
        let start = initial?.href ?? initial?.cfi;
        try {
          await view.init({ lastLocation: start, showTextStart: !start });
        } catch {
          start = undefined;
          await view.init({ showTextStart: true });
        }
      } catch (err) {
        console.error(err);
        cb.current.onError(translateNow("reader.errOpenBook"));
      }
    })();

    return () => {
      disposed = true;
      window.removeEventListener("keydown", onKey);
      if (speech) readAloud.detach(speech);
      handleRef.current = null;
      try {
        view?.close();
      } catch {
        /* already closed */
      }
      view?.remove();
      viewRef.current = null;
    };
    // the book is opened once per file
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blob, fileName]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view?.renderer) return;
    if (!view.isFixedLayout && view.renderer.getAttribute("flow") !== prefs.flow) {
      view.renderer.setAttribute("flow", prefs.flow);
    }
    block.current = applyMargins(view.renderer, prefs.margin, host.current);
    // one page or two side by side in landscape
    const cols = prefs.spread === false ? "1" : "2";
    if (view.renderer.getAttribute("max-column-count") !== cols)
      view.renderer.setAttribute("max-column-count", cols);
    view.renderer.setStyles?.(buildCss(prefs) + pageVars(block.current));
  }, [prefs]);

  // top and bottom margins depend on the page size: follow rotation and window resizes
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ro = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const view = viewRef.current;
        if (!view?.renderer) return;
        const m = applyMargins(view.renderer, prefsRef.current.margin, el);
        if (m !== block.current) {
          block.current = m;
          view.renderer.setStyles?.(buildCss(prefsRef.current) + pageVars(m));
        }
      }, 120);
    });
    ro.observe(el);
    return () => {
      clearTimeout(timer);
      ro.disconnect();
    };
  }, []);

  return <div ref={host} className="absolute inset-0" />;
}
