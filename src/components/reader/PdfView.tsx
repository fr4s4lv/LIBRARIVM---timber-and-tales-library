import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { t as translateNow } from "@/lib/i18n";
import type { PDFDocumentProxy } from "@/lib/library/pdf";
import {
  contentBox,
  FULL_PAGE,
  pageTrim,
  samplePages,
  typicalBox,
  type TrimBox,
} from "@/lib/library/pdf-trim";
import { getSettingsSnapshot } from "@/lib/settings";
import { readAloud } from "@/lib/tts/controller";
import { verticalSwipe } from "@/lib/swipe";
import { createPdfSpeech } from "@/lib/tts/pdf-speech";
import { desktop } from "@/lib/desktop";
import { toast } from "sonner";
import {
  applyEdits,
  pageAnnotations,
  type Edit,
  type PageAnnotation,
  type Rgb,
} from "@/lib/library/pdf-annotate";
import {
  fold,
  matchBoxes,
  pageText,
  pointToPdf,
  selectionBoxes,
  viewportOf,
} from "@/lib/library/pdf-geom";
import type { Box } from "@/lib/library/pdf-annotate";
import { correctionPicture } from "@/lib/library/pdf-correct";
import { AnnotationBar, SelectionBar, TextDialog } from "./PdfAnnotate";
import type { EngineProps, PdfTools, SearchHit, TocEntry } from "./types";

const MAX_ZOOM = 5;
const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(1, Math.round(z * 100) / 100));

type RenderTask = { promise: Promise<void>; cancel: () => void };

/** the cut grown around its middle, within the page, until it has the shape w/h of the screen */
function fillShape(t: TrimBox, pw: number, ph: number, shape: number): TrimBox {
  const w = (t.right - t.left) * pw;
  const h = (t.bottom - t.top) * ph;
  const grow = (a: number, b: number, want: number): [number, number] => {
    const extra = Math.max(0, want - (b - a)) / 2;
    let lo = a - extra;
    let hi = b + extra;
    if (lo < 0) [hi, lo] = [Math.min(1, hi - lo), 0];
    if (hi > 1) [lo, hi] = [Math.max(0, lo - (hi - 1)), 1];
    return [lo, hi];
  };
  if (w / h < shape) {
    const [left, right] = grow(t.left, t.right, (h * shape) / pw);
    return { ...t, left, right };
  }
  const [top, bottom] = grow(t.top, t.bottom, w / shape / ph);
  return { ...t, top, bottom };
}
type Drawn = RenderTask & { scale: number; trim: TrimBox };

async function renderPage(
  pdf: PDFDocumentProxy,
  n: number,
  canvas: HTMLCanvasElement,
  maxW: number,
  maxH: number,
  trim: TrimBox = FULL_PAGE,
  fill = false,
): Promise<Drawn | null> {
  const page = await pdf.getPage(n);
  const base = page.getViewport({ scale: 1 });
  // fit to screen: the cut widened (or lengthened) with the page's own margins to the shape of the
  // screen, so the page fills it edge to edge instead of leaving two empty bands
  if (fill) trim = fillShape(trim, base.width, base.height, maxW / maxH);
  // only the part of the page inside `trim` is drawn (the whole page by default)
  const cw = base.width * (trim.right - trim.left);
  const ch = base.height * (trim.bottom - trim.top);
  const scale = Math.min(maxW / cw, maxH / ch);
  let dpr = Math.min(window.devicePixelRatio || 1, 3);
  // a zoomed page can get huge: keep the drawing within what iPhone/iPad canvases allow
  const MAX_PIXELS = 16_000_000;
  if (cw * ch * scale * scale * dpr * dpr > MAX_PIXELS)
    dpr = Math.sqrt(MAX_PIXELS / (cw * ch)) / scale;
  const s = scale * dpr;
  const viewport = page.getViewport({
    scale: s,
    offsetX: -trim.left * base.width * s,
    offsetY: -trim.top * base.height * s,
  });
  canvas.width = Math.floor(cw * s);
  canvas.height = Math.floor(ch * s);
  canvas.style.width = `${Math.floor((cw * s) / dpr)}px`;
  canvas.style.height = `${Math.floor((ch * s) / dpr)}px`;
  const task = page.render({ canvas, viewport }) as unknown as RenderTask;
  return Object.assign(task, { scale, trim });
}

/**
 * The text of the page as invisible letters laid exactly over the drawing (pdf.js text layer): it
 * can be selected, and iOS then offers its own menu (Copy, Look Up, Translate, Search the Web…).
 * With "fit to screen" the page is cut: the layer is the whole page, moved by the cut margins.
 */
async function renderTextLayer(
  pdf: PDFDocumentProxy,
  n: number,
  el: HTMLDivElement,
  scale: number,
  trim: TrimBox,
): Promise<() => void> {
  const { loadPdfjs } = await import("@/lib/library/pdf");
  const pdfjs = await loadPdfjs();
  const page = await pdf.getPage(n);
  const viewport = page.getViewport({ scale });
  const base = page.getViewport({ scale: 1 });
  el.replaceChildren();
  el.style.setProperty("--total-scale-factor", String(scale));
  el.style.setProperty("--scale-round-x", "1px");
  el.style.setProperty("--scale-round-y", "1px");
  el.style.left = `${-trim.left * base.width * scale}px`;
  el.style.top = `${-trim.top * base.height * scale}px`;
  const layer = new pdfjs.TextLayer({
    textContentSource: page.streamTextContent(),
    container: el,
    viewport,
  });
  let done = false;
  await layer.render().catch(() => undefined);
  done = true;
  return () => {
    if (!done) layer.cancel();
  };
}

/** a long press or a selection in progress: not a tap that turns the page */
const selecting = () => {
  const sel = window.getSelection();
  return !!sel && !sel.isCollapsed && sel.toString().trim().length > 0;
};

/** Content box of a page, from a small rendering of it (for "fit to screen"). */
async function measurePage(pdf: PDFDocumentProxy, n: number): Promise<TrimBox> {
  try {
    const page = await pdf.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: 220 / base.width });
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.floor(viewport.width));
    c.height = Math.max(1, Math.floor(viewport.height));
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return FULL_PAGE;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    await (page.render({ canvas: c, viewport }) as unknown as RenderTask).promise;
    return contentBox(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
  } catch {
    return FULL_PAGE;
  }
}

async function buildOutline(pdf: PDFDocumentProxy): Promise<TocEntry[]> {
  const outline = await pdf.getOutline().catch(() => null);
  if (!outline) return [];
  type Node = { title: string; dest: unknown; items?: Node[] };
  const walk = async (items: Node[]): Promise<TocEntry[]> => {
    const out: TocEntry[] = [];
    for (const it of items) {
      let page: number | null = null;
      try {
        let dest = it.dest as unknown;
        if (typeof dest === "string") dest = await pdf.getDestination(dest);
        if (Array.isArray(dest) && dest[0]) {
          const ref = dest[0];
          page = typeof ref === "number" ? ref + 1 : (await pdf.getPageIndex(ref)) + 1;
        }
      } catch {
        page = null;
      }
      const subitems = it.items?.length ? await walk(it.items) : undefined;
      if (page != null || subitems?.length)
        out.push({
          label: it.title.trim() || "—",
          target: page ?? subitems?.[0]?.target ?? 1,
          subitems,
        });
    }
    return out;
  };
  return walk(outline as Node[]);
}

function LazyPage({
  pdf,
  n,
  width,
  ratio,
  getTrim,
  onText,
}: {
  pdf: PDFDocumentProxy;
  n: number;
  width: number;
  ratio: number;
  /** null = whole page */
  getTrim: ((n: number) => Promise<TrimBox>) | null;
  /** the text layer is there: marks (search) can be drawn over it */
  onText: () => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = wrap.current!;
    const io = new IntersectionObserver(([e]) => setVisible(!!e?.isIntersecting), {
      rootMargin: "900px 0px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!visible || !canvas.current) return;
    let task: RenderTask | null = null;
    let stopText: (() => void) | null = null;
    let alive = true;
    const el = canvas.current;
    void (async () => {
      const trim = getTrim ? await getTrim(n) : FULL_PAGE;
      if (!alive) return;
      const t = await renderPage(pdf, n, el, width, width * 4, trim);
      if (!alive) return t?.cancel();
      task = t;
      task?.promise.catch(() => undefined);
      if (t && text.current) {
        const stop = await renderTextLayer(pdf, n, text.current, t.scale, t.trim);
        if (alive) {
          stopText = stop;
          onText();
        } else stop();
      }
    })();
    return () => {
      alive = false;
      task?.cancel();
      stopText?.();
    };
  }, [visible, pdf, n, width, getTrim, onText]);
  return (
    <div
      ref={wrap}
      data-page={n}
      className={`pdf-page relative mx-auto overflow-hidden ${getTrim ? "mb-1.5" : "mb-4"}`}
      style={{ width, minHeight: width * ratio }}
    >
      {visible ? (
        <>
          <canvas ref={canvas} className="block" />
          <div ref={text} className="textLayer pdf-text" />
          <div className="pdf-marks" aria-hidden />
        </>
      ) : null}
    </div>
  );
}

/** the first page of the pair a page belongs to: the cover alone, then 2–3, 4–5… */
const spreadStart = (p: number) => (p <= 1 ? 1 : p % 2 === 0 ? p : p - 1);

export default function PdfView(props: EngineProps) {
  const { blob, initial, prefs, handleRef } = props;
  const cb = useRef(props);
  cb.current = props;
  const container = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const textEl = useRef<HTMLDivElement>(null);
  const canvas2 = useRef<HTMLCanvasElement>(null);
  const textEl2 = useRef<HTMLDivElement>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  // the file shown: the book's, or the one just saved with new annotations
  const [file, setFile] = useState<Blob>(blob);
  useEffect(() => setFile(blob), [blob]);
  // zoom (1 = the page fits): fingers apart, Ctrl + wheel / touchpad, Ctrl +/−, the buttons
  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(1);
  zoomRef.current = zoom;
  const pager = useRef<HTMLDivElement>(null);
  // fit to screen: the paper of the page around it, where the page cannot reach the edges
  const fillEl = useRef<HTMLDivElement>(null); // paginated: the box that scrolls a zoomed page
  const pagerLayer = useRef<HTMLDivElement>(null);
  const scrollLayer = useRef<HTMLDivElement>(null);
  const pinching = useRef(false);
  const pinchEnd = useRef(0);
  const [ratio, setRatio] = useState(1.414);
  const [page, setPage] = useState(Math.max(1, initial?.page ?? 1));
  const [dir, setDir] = useState<1 | -1>(1);
  const [size, setSize] = useState({ w: 0, h: 0 });
  // "fit to screen": the area free of the notch and the home bar, and the white margins to trim
  const fitBox = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ w: 0, h: 0 });
  const screenFit = prefs.pdfFit === "screen";
  const [typical, setTypical] = useState<TrimBox | null>(null);
  const ownBoxes = useRef(new Map<number, Promise<TrimBox>>());
  const total = pdf?.numPages ?? 0;
  const pageRef = useRef(page);
  pageRef.current = page;
  // two pages side by side, as an open book: on a screen wider than tall, if chosen (the cover alone,
  // then 2–3, 4–5…)
  const twoUp =
    prefs.flow === "paginated" && prefs.spread !== false && size.w > size.h * 1.1 && total > 2;
  const twoUpRef = useRef(twoUp);
  twoUpRef.current = twoUp;

  const leftPage = twoUp ? spreadStart(page) : page;
  const rightPage = twoUp && leftPage > 1 && leftPage + 1 <= total ? leftPage + 1 : null;
  /** the page after / before the one shown (or the pair shown) */
  const stepFrom = useCallback((p: number, d: 1 | -1) => {
    if (!twoUpRef.current) return p + d;
    const s = spreadStart(p);
    if (d > 0) return s === 1 ? 2 : s + 2;
    return s <= 2 ? 1 : s - 2;
  }, []);

  useEffect(() => {
    let alive = true;
    let doc: PDFDocumentProxy | null = null;
    (async () => {
      try {
        const { openPdf } = await import("@/lib/library/pdf");
        doc = await openPdf(file);
        if (!alive) return void doc.destroy();
        const p1 = await doc.getPage(1);
        const vp = p1.getViewport({ scale: 1 });
        setRatio(vp.height / vp.width);
        setPdf(doc);
        setPage((p) => Math.min(p, doc!.numPages));
        cb.current.onReady({
          toc: await buildOutline(doc),
          fixedLayout: true,
          totalPages: doc.numPages,
        });
      } catch (e) {
        console.error(e);
        cb.current.onError(translateNow("reader.errOpenPdf"));
      }
    })();
    return () => {
      alive = false;
      void doc?.destroy();
    };
  }, [file]);

  useEffect(() => {
    const el = container.current!;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = fitBox.current!;
    const ro = new ResizeObserver(() => setFit({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const ownBox = useCallback(
    (n: number) => {
      const map = ownBoxes.current;
      let p = map.get(n);
      if (!p && pdf) {
        p = measurePage(pdf, n);
        map.set(n, p);
      }
      return p ?? Promise.resolve(FULL_PAGE);
    },
    [pdf],
  );

  // the typical text block of the book, from a dozen pages spread over it (once per book)
  useEffect(() => {
    if (!pdf || !screenFit || typical) return;
    let alive = true;
    void Promise.all(samplePages(pdf.numPages).map((n) => ownBox(n))).then((boxes) => {
      if (alive) setTypical(typicalBox(boxes));
    });
    return () => {
      alive = false;
    };
  }, [pdf, screenFit, typical, ownBox]);

  const getTrim = useMemo(
    () => (screenFit && typical ? async (n: number) => pageTrim(typical, await ownBox(n)) : null),
    [screenFit, typical, ownBox],
  );
  const trimReady = !screenFit || !!getTrim;

  const goToPage = useCallback(
    (n: number, smooth = true) => {
      if (!total) return;
      const p = Math.min(total, Math.max(1, Math.round(n)));
      setDir(p >= pageRef.current ? 1 : -1);
      setPage(p);
      if (prefs.flow === "scrolled") {
        const el = scroller.current?.querySelector<HTMLElement>(`[data-page="${p}"]`);
        el?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
      }
    },
    [total, prefs.flow],
  );

  // ---- zoom ----
  // While the fingers move, the page is only stretched (fast); when they let go it is drawn again,
  // sharp, at the new size, keeping the point under the fingers where it was.
  const zoomer = useMemo(() => {
    let live: { fx: number; fy: number; cx: number; cy: number; r: number } | null = null;
    let anchor: { fx: number; fy: number; cx: number; cy: number } | null = null;
    const paged = () => cb.current.prefs.flow === "paginated";
    const box = () => (paged() ? pager.current : scroller.current);
    const layer = () => (paged() ? pagerLayer.current : scrollLayer.current);
    /** the page(s) themselves, without the empty space around them */
    const content = () =>
      paged() ? (pagerLayer.current?.firstElementChild as HTMLElement | null) : scrollLayer.current;
    const start = (cx: number, cy: number) => {
      const L = layer();
      if (!L) return;
      L.style.transform = "";
      const r = L.getBoundingClientRect();
      const c = content()?.getBoundingClientRect();
      if (!c || !c.width || !c.height) return;
      live = { fx: (cx - c.left) / c.width, fy: (cy - c.top) / c.height, cx, cy, r: 1 };
      L.style.transformOrigin = `${cx - r.left}px ${cy - r.top}px`;
    };
    const update = (r: number) => {
      const L = layer();
      if (!live || !L) return;
      const z = zoomRef.current;
      live.r = Math.min(MAX_ZOOM * 1.15, Math.max(0.75, z * r)) / z;
      L.style.transform = `scale(${live.r})`;
    };
    const end = () => {
      if (!live) return;
      const z = clampZoom(zoomRef.current * live.r);
      anchor = { fx: live.fx, fy: live.fy, cx: live.cx, cy: live.cy };
      live = null;
      if (z === zoomRef.current) settle();
      else setZoom(z);
    };
    /** the new size is laid out: drop the stretch, put the anchored point back under the fingers */
    const settle = () => {
      const L = layer();
      const B = box();
      if (!L || !B) return;
      L.style.transform = "";
      const a = anchor;
      anchor = null;
      const C = content();
      if (!a || !C) return;
      const r = C.getBoundingClientRect();
      B.scrollLeft += r.left + a.fx * r.width - a.cx;
      B.scrollTop += r.top + a.fy * r.height - a.cy;
    };
    const by = (k: number) => {
      const B = box();
      if (!B) return;
      const r = B.getBoundingClientRect();
      start(r.left + r.width / 2, r.top + r.height / 2);
      update(k);
      end();
    };
    return {
      start,
      update,
      end,
      settle,
      by,
      live: () => live,
      reset: () => by(1 / zoomRef.current),
    };
  }, []);

  useEffect(() => {
    cb.current.onZoom?.(zoom);
  }, [zoom]);
  // scrolled pages: their new width is laid out at once
  useLayoutEffect(() => {
    if (prefs.flow === "scrolled") zoomer.settle();
  }, [zoom, prefs.flow, zoomer]);

  // two fingers (iPhone, iPad, Windows touch screens); Ctrl + wheel and touchpad pinch on Windows
  useEffect(() => {
    const el = container.current!;
    let d0 = 0;
    let wheelTimer = 0;
    const dist = (t: TouchList) =>
      Math.hypot(t[0]!.clientX - t[1]!.clientX, t[0]!.clientY - t[1]!.clientY);
    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      pinching.current = true;
      d0 = dist(e.touches) || 1;
      zoomer.start(
        (e.touches[0]!.clientX + e.touches[1]!.clientX) / 2,
        (e.touches[0]!.clientY + e.touches[1]!.clientY) / 2,
      );
      if (e.cancelable) e.preventDefault();
    };
    const onMove = (e: TouchEvent) => {
      if (!pinching.current || e.touches.length < 2) return;
      if (e.cancelable) e.preventDefault();
      zoomer.update(dist(e.touches) / d0);
    };
    const onEnd = (e: TouchEvent) => {
      if (!pinching.current || e.touches.length >= 2) return;
      pinching.current = false;
      pinchEnd.current = Date.now();
      zoomer.end();
    };
    const noNativeZoom = (e: Event) => e.preventDefault();
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      if (!zoomer.live()) zoomer.start(e.clientX, e.clientY);
      const r = zoomer.live()?.r ?? 1;
      zoomer.update(r * Math.exp(-e.deltaY / 250));
      window.clearTimeout(wheelTimer);
      wheelTimer = window.setTimeout(zoomer.end, 200);
    };
    el.addEventListener("touchstart", onStart, { passive: false });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    el.addEventListener("gesturestart", noNativeZoom);
    el.addEventListener("gesturechange", noNativeZoom);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      window.clearTimeout(wheelTimer);
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
      el.removeEventListener("gesturestart", noNativeZoom);
      el.removeEventListener("gesturechange", noNativeZoom);
      el.removeEventListener("wheel", onWheel);
    };
  }, [zoomer]);

  // Windows: while a PDF is open, Ctrl +/−/0 zoom the page instead of the whole window
  useEffect(() => {
    desktop()?.reader?.pdfOpen(true);
    return () => desktop()?.reader?.pdfOpen(false);
  }, []);

  // report location
  useEffect(() => {
    if (!total) return;
    cb.current.onRelocate({
      fraction: total > 1 ? (page - 1) / (total - 1) : 1,
      page,
      totalPages: total,
      label: translateNow("reader.pageOfTotal", {
        page: rightPage ? `${leftPage}–${rightPage}` : leftPage,
        total,
      }),
      contains: (bm) => bm.page === leftPage || bm.page === rightPage,
    });
  }, [page, total, leftPage, rightPage]);

  // read-aloud (audiobook): one source for the whole life of the view, always seeing the latest state
  const pdfRef = useRef(pdf);
  pdfRef.current = pdf;
  const goToPageRef = useRef(goToPage);
  goToPageRef.current = goToPage;
  const speech = useMemo(
    () =>
      createPdfSpeech({
        getPdf: () => pdfRef.current,
        getPage: () => pageRef.current,
        goTo: (n) => goToPageRef.current(n),
        language: () => getSettingsSnapshot().language,
        skipNotes: () => getSettingsSnapshot().tts.skipNotes,
      }),
    [],
  );
  useEffect(() => () => readAloud.detach(speech), [speech]);

  // ---- annotations: highlights, corrections, notes, written into the file ----
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<Range | null>(null);
  const [picked, setPicked] = useState<PageAnnotation | null>(null);
  const [writing, setWriting] = useState<{ mode: "correct" | "note"; text: string } | null>(null);
  const annCache = useRef(new Map<number, Promise<PageAnnotation[]>>());
  useEffect(() => {
    annCache.current = new Map();
  }, [pdf]);
  const annotationsOf = useCallback(
    (n: number) => {
      let p = annCache.current.get(n);
      if (!p && pdf) {
        p = pageAnnotations(pdf, n).catch(() => []);
        annCache.current.set(n, p);
      }
      return p ?? Promise.resolve([]);
    },
    [pdf],
  );
  const canSave = !!props.onSaveFile;

  useEffect(() => {
    const on = () => {
      const s = window.getSelection();
      if (!s || s.isCollapsed || !s.rangeCount || !s.toString().trim()) return setSel(null);
      const r = s.getRangeAt(0);
      if (!container.current?.contains(r.commonAncestorContainer)) return setSel(null);
      setSel(r.cloneRange());
      setPicked(null);
    };
    document.addEventListener("selectionchange", on);
    return () => document.removeEventListener("selectionchange", on);
  }, []);

  // page previews (page selector): kept while the same file is shown
  const thumbs = useRef(new Map<string, Promise<string | null>>());
  useEffect(() => {
    const m = thumbs.current;
    return () => {
      for (const p of m.values()) void p.then((u) => u && URL.revokeObjectURL(u));
      m.clear();
    };
  }, [pdf]);

  // the versions of the file before each change of this reading: to undo them one by one
  const history = useRef<Blob[]>([]);
  const fileRef = useRef(file);
  fileRef.current = file;
  const [, setHistoryLen] = useState(0);
  const undo = useCallback(async () => {
    const save = cb.current.onSaveFile;
    const prev = history.current.pop();
    setHistoryLen(history.current.length);
    if (!prev || !save) return;
    setBusy(true);
    try {
      await save(new Uint8Array(await prev.arrayBuffer()));
      setFile(prev);
    } finally {
      setBusy(false);
    }
  }, []);
  const apply = useCallback(
    async (edits: Edit[]) => {
      const save = cb.current.onSaveFile;
      if (!pdf || !save || !edits.length) return;
      setBusy(true);
      try {
        const before = fileRef.current;
        const bytes = await applyEdits(pdf, edits);
        await save(bytes.slice());
        history.current.push(before);
        setHistoryLen(history.current.length);
        setFile(new Blob([bytes as BlobPart], { type: "application/pdf" }));
        toast(translateNow("pdf.changed"), {
          action: { label: translateNow("pdf.undo"), onClick: () => void undo() },
          duration: 6000,
        });
      } catch (e) {
        console.error(e);
        toast.error(translateNow("pdf.saveError"));
      } finally {
        setBusy(false);
      }
    },
    [pdf, undo],
  );

  /** the highlights under the selected words, removed */
  const unhighlight = async () => {
    if (!pdf || !sel) return;
    const pages = await selectionBoxes(pdf, sel);
    clearSelection();
    const edits: Edit[] = [];
    for (const [page, boxes] of pages) {
      const list = await annotationsOf(page);
      for (const a of list) {
        if (!["highlight", "underline", "strike", "squiggly"].includes(a.kind)) continue;
        const own = a.boxes?.length
          ? a.boxes
          : [{ x1: a.rect[0]!, y1: a.rect[1]!, x2: a.rect[2]!, y2: a.rect[3]! }];
        const touches = own.some((o) =>
          boxes.some((b) => o.x1 < b.x2 && o.x2 > b.x1 && o.y1 < b.y2 && o.y2 > b.y1),
        );
        if (touches) edits.push({ type: "remove", annotation: a });
      }
    }
    if (edits.length) await apply(edits);
    else toast(translateNow("pdf.noHighlightHere"));
  };

  const clearSelection = () => {
    window.getSelection()?.removeAllRanges();
    setSel(null);
  };

  const highlight = async (color: Rgb) => {
    if (!pdf || !sel) return;
    const pages = await selectionBoxes(pdf, sel);
    clearSelection();
    await apply(
      [...pages].map(([page, boxes]) => ({ type: "highlight" as const, page, boxes, color })),
    );
  };

  /** the colour of the paper around the words, and of their ink (from the drawn page) */
  const sampleColors = (range: Range): { paper: Rgb; ink: Rgb } => {
    const fallback = { paper: [255, 255, 255] as Rgb, ink: [20, 20, 20] as Rgb };
    const rect = range.getBoundingClientRect();
    const pageEl = (range.startContainer.parentElement ?? null)?.closest<HTMLElement>(".pdf-page");
    const cv = pageEl?.querySelector("canvas");
    const ctx = cv?.getContext("2d", { willReadFrequently: true });
    if (!cv || !ctx) return fallback;
    const cr = cv.getBoundingClientRect();
    const k = cv.width / cr.width;
    const grab = (x: number, y: number, w: number, h: number) => {
      const X = Math.max(0, Math.floor((x - cr.left) * k));
      const Y = Math.max(0, Math.floor((y - cr.top) * k));
      const W = Math.max(1, Math.min(cv.width - X, Math.floor(w * k)));
      const H = Math.max(1, Math.min(cv.height - Y, Math.floor(h * k)));
      try {
        return ctx.getImageData(X, Y, W, H).data;
      } catch {
        return null;
      }
    };
    const px = (d: Uint8ClampedArray) => {
      const out: Rgb[] = [];
      for (let i = 0; i < d.length; i += 4) out.push([d[i]!, d[i + 1]!, d[i + 2]!]);
      return out.sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]));
    };
    const avg = (l: Rgb[]) =>
      l
        .reduce<Rgb>(
          (s, c) => [s[0] + c[0] / l.length, s[1] + c[1] / l.length, s[2] + c[2] / l.length],
          [0, 0, 0],
        )
        .map(Math.round) as Rgb;
    const inside = grab(rect.left, rect.top, rect.width, rect.height);
    const above = grab(rect.left, rect.top - 4, rect.width, 3);
    const below = grab(rect.left, rect.bottom + 1, rect.width, 3);
    const around = [...(above ? px(above) : []), ...(below ? px(below) : [])];
    const ink = inside ? px(inside) : [];
    return {
      paper: around.length ? avg(around.slice(Math.floor(around.length / 2))) : fallback.paper,
      ink: ink.length
        ? avg(ink.slice(0, Math.max(1, Math.floor(ink.length * 0.06))))
        : fallback.ink,
    };
  };
  const writingRange = useRef<Range | null>(null);
  const startWriting = (mode: "correct" | "note") => {
    if (!sel) return;
    writingRange.current = sel;
    setWriting({
      mode,
      text: mode === "correct" ? sel.toString().replace(/\s+/g, " ").trim() : "",
    });
  };
  const finishWriting = async (text: string) => {
    const range = writingRange.current;
    const mode = writing?.mode;
    setWriting(null);
    if (!pdf || !range || !mode) return;
    const pages = await selectionBoxes(pdf, range);
    const first = [...pages][0];
    if (!first) return;
    const [page, boxes] = first;
    const colors = sampleColors(range);
    clearSelection();
    const union: Box = {
      x1: Math.min(...boxes.map((b) => b.x1)),
      y1: Math.min(...boxes.map((b) => b.y1)),
      x2: Math.max(...boxes.map((b) => b.x2)),
      y2: Math.max(...boxes.map((b) => b.y2)),
    };
    const lineH = Math.max(4, Math.min(...boxes.map((b) => b.y2 - b.y1)));
    if (mode === "correct") {
      // the first line rewritten in the font of the book, on its baseline; the others covered
      setBusy(true);
      const edits: Edit[] = [];
      try {
        // the rest of the last selected line moves with the new words (on one line only)
        let tail = "";
        let tailBox: Box | null = null;
        const end = range.endContainer;
        if (boxes.length === 1 && end.nodeType === Node.TEXT_NODE) {
          const rest = (end.textContent ?? "").slice(range.endOffset);
          if (rest.trim()) {
            const r = document.createRange();
            r.setStart(end, range.endOffset);
            r.setEnd(end, (end.textContent ?? "").length);
            const tb = (await selectionBoxes(pdf, r)).get(page)?.[0];
            if (tb) {
              tail = rest;
              tailBox = tb;
            }
          }
        }
        for (const [i, box] of boxes.entries()) {
          const first = i === 0;
          const area = first && tailBox ? { ...box, x2: Math.max(box.x2, tailBox.x2) } : box;
          const pic = await correctionPicture(
            pdf,
            page,
            area,
            first ? text + tail : "",
            colors,
            first && !!tailBox,
          );
          edits.push({ type: "image", page, box: pic.box, bitmap: pic.bitmap });
        }
      } catch (e) {
        console.error(e);
      } finally {
        setBusy(false);
      }
      await apply(edits);
    } else {
      const size = Math.max(7, Math.round(lineH * 0.7));
      const lines = text.split("\n").length;
      const top = union.y1 - 2;
      await apply([
        {
          type: "text",
          page,
          box: { x1: union.x1, x2: union.x2, y2: top, y1: top - lines * size * 1.3 },
          text,
          fontSize: size,
          ink: [176, 36, 36],
        },
      ]);
    }
  };

  /** a tap on an annotation: its bar (remove, another colour) */
  const tapAnnotation = async (x: number, y: number) => {
    if (!pdf) return false;
    const at = await pointToPdf(pdf, x, y);
    if (!at) return false;
    const list = await annotationsOf(at.page);
    const m = 3;
    const hit = list.find((a) => {
      const boxes = a.boxes?.length
        ? a.boxes
        : [{ x1: a.rect[0]!, y1: a.rect[1]!, x2: a.rect[2]!, y2: a.rect[3]! }];
      return boxes.some(
        (b) => at.x >= b.x1 - m && at.x <= b.x2 + m && at.y >= b.y1 - m && at.y <= b.y2 + m,
      );
    });
    if (!hit) return false;
    setPicked(hit);
    return true;
  };

  // ---- search marks ----
  const [marks, setMarks] = useState<{ page: number; boxes: Box[] } | null>(null);
  const marksRef = useRef(marks);
  marksRef.current = marks;
  const paintMarks = useCallback(() => {
    const doc = pdfRef.current;
    const root = container.current;
    if (!doc || !root) return;
    for (const pageEl of Array.from(root.querySelectorAll<HTMLElement>(".pdf-page[data-page]"))) {
      const layer = pageEl.querySelector<HTMLElement>(".pdf-marks");
      const text = pageEl.querySelector<HTMLElement>(".textLayer");
      if (!layer || !text) continue;
      layer.replaceChildren();
      const m = marksRef.current;
      const n = Number(pageEl.dataset["page"]);
      if (!m || m.page !== n) continue;
      const scale = parseFloat(text.style.getPropertyValue("--total-scale-factor"));
      if (!scale) continue;
      void viewportOf(doc, n, scale).then((v) => {
        for (const b of m.boxes) {
          const [a, c, d, e] = v.convertToViewportRectangle([b.x1, b.y1, b.x2, b.y2]) as [
            number,
            number,
            number,
            number,
          ];
          const el = document.createElement("div");
          el.className = "pdf-mark";
          el.style.left = `${text.offsetLeft + Math.min(a, d)}px`;
          el.style.top = `${text.offsetTop + Math.min(c, e)}px`;
          el.style.width = `${Math.abs(d - a)}px`;
          el.style.height = `${Math.abs(e - c)}px`;
          layer.append(el);
        }
      });
    }
  }, []);
  useEffect(() => paintMarks(), [marks, paintMarks]);

  const tools = useMemo<PdfTools>(
    () => ({
      async search(query, onProgress) {
        const doc = pdfRef.current;
        const q = fold(query.trim());
        if (!doc || !q) return [];
        const hits: SearchHit[] = [];
        for (let n = 1; n <= doc.numPages; n++) {
          const { text } = await pageText(doc, n).catch(() => ({ text: "" }));
          const t = fold(text);
          let from = 0;
          let k = 0;
          for (;;) {
            const i = t.indexOf(q, from);
            if (i < 0) break;
            from = i + q.length;
            hits.push({
              page: n,
              index: k++,
              before: (i > 40 ? "…" : "") + text.slice(Math.max(0, i - 40), i),
              match: text.slice(i, i + q.length),
              after: text.slice(i + q.length, i + q.length + 50) + "…",
            });
          }
          if (n % 10 === 0 || n === doc.numPages) onProgress?.(n, doc.numPages);
        }
        return hits;
      },
      showHit(hit, query) {
        const doc = pdfRef.current;
        if (!doc) return;
        goToPageRef.current(hit.page);
        void matchBoxes(doc, hit.page, query, hit.index).then((boxes) =>
          setMarks({ page: hit.page, boxes }),
        );
      },
      clearSearch: () => setMarks(null),
      async annotations() {
        const doc = pdfRef.current;
        if (!doc) return [];
        const out: PageAnnotation[] = [];
        for (let n = 1; n <= doc.numPages; n++) out.push(...(await annotationsOf(n)));
        return out;
      },
      remove: (a) => apply([{ type: "remove", annotation: a }]),
      canUndo: () => history.current.length > 0,
      undo,
      async restore() {
        const orig = await cb.current.onRestoreOriginal?.();
        if (!orig) return false;
        history.current = [];
        setHistoryLen(0);
        setFile(orig);
        return true;
      },
      hasOriginal: async () => !!(await cb.current.hasOriginal?.()),
      async thumbnail(n, width) {
        const doc = pdfRef.current;
        if (!doc) return null;
        const key = `${n}@${width}`;
        let p = thumbs.current.get(key);
        if (!p) {
          p = import("@/lib/library/pdf")
            .then(({ renderPdfPageToBlob }) => renderPdfPageToBlob(doc, n, width))
            .then((b) => (b ? URL.createObjectURL(b) : null))
            .catch(() => null);
          thumbs.current.set(key, p);
        }
        return p;
      },
    }),
    [annotationsOf, apply, undo],
  );

  useEffect(() => {
    handleRef.current = {
      speech,
      pdfTools: tools,
      next: () => goToPage(stepFrom(pageRef.current, 1)),
      prev: () => goToPage(stepFrom(pageRef.current, -1)),
      goTo: (t) => goToPage(typeof t === "number" ? t : parseInt(String(t), 10) || 1),
      goToFraction: (f) => goToPage(1 + f * (Math.max(1, total) - 1)),
      zoom: (action) => {
        if (action === "reset") zoomer.reset();
        else zoomer.by(action === "in" ? 1.25 : 0.8);
      },
      excerpt: async () => {
        if (!pdf) return "";
        const pg = await pdf.getPage(pageRef.current);
        const tc = await pg.getTextContent();
        return (tc.items as { str?: string }[])
          .map((i) => i.str ?? "")
          .join(" ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 160);
      },
    };
  }, [goToPage, stepFrom, total, pdf, handleRef, speech, zoomer, tools]);

  // keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        const k = e.key;
        if (k === "+" || k === "=" || k === "-" || k === "0") {
          e.preventDefault();
          if (k === "0") zoomer.reset();
          else zoomer.by(k === "-" ? 0.8 : 1.25);
        }
        return;
      }
      if (e.key === "ArrowRight" || e.key === "PageDown") goToPage(stepFrom(pageRef.current, 1));
      if (e.key === "ArrowLeft" || e.key === "PageUp") goToPage(stepFrom(pageRef.current, -1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goToPage, stepFrom, zoomer]);

  // paginated render
  const shownPage = useRef(0);
  useEffect(() => {
    if (!pdf || prefs.flow !== "paginated" || !canvas.current || !size.w || !trimReady) return;
    const tasks: RenderTask[] = [];
    const stops: (() => void)[] = [];
    let alive = true;
    const pages: [number, HTMLCanvasElement | null, HTMLDivElement | null][] = [
      [leftPage, canvas.current, textEl.current],
    ];
    if (rightPage) pages.push([rightPage, canvas2.current, textEl2.current]);
    // whole page: room for the bars; fit to screen: up to the edges of the safe area
    const W = (getTrim ? fit.w || size.w : size.w - 24) * zoom;
    const H = (getTrim ? fit.h || size.h : size.h - 120) * zoom;
    const w = twoUp ? W / 2 : W;
    // another page while zoomed: start reading it from the top left
    const turned = shownPage.current !== leftPage;
    shownPage.current = leftPage;
    void (async () => {
      const drawn = await Promise.all(
        pages.map(async ([n, el]) => {
          if (!el) return null;
          const trim = getTrim ? await getTrim(n) : FULL_PAGE;
          if (!alive) return null;
          return renderPage(pdf, n, el, w, H, trim, !!getTrim);
        }),
      );
      if (!alive) return drawn.forEach((t) => t?.cancel());
      // the canvases have their new size now
      if (turned) pager.current?.scrollTo(0, 0);
      // fit to screen: if the page itself is narrower than the screen, the bands at its sides take
      // the colour of its paper (as if the page went on), not the background of the reader
      if (fillEl.current) fillEl.current.style.background = "";
      if (getTrim && drawn[0]) {
        const el = pages[0]![1]!;
        void drawn[0].promise
          .then(() => {
            const ctx = el.getContext("2d", { willReadFrequently: true });
            if (!ctx || !alive || !fillEl.current) return;
            const h = el.height;
            const at = (x: number) =>
              ctx.getImageData(x, Math.floor(h / 2), 1, Math.floor(h / 4)).data;
            const px = [...at(0), ...at(el.width - 1)];
            let r = 0,
              g = 0,
              b = 0,
              k = 0;
            for (let i = 0; i < px.length; i += 4) {
              r += px[i]!;
              g += px[i + 1]!;
              b += px[i + 2]!;
              k++;
            }
            if (k)
              fillEl.current.style.background = `rgb(${Math.round(r / k)} ${Math.round(g / k)} ${Math.round(b / k)})`;
          })
          .catch(() => undefined);
      }
      zoomer.settle();
      await Promise.all(
        drawn.map(async (t, i) => {
          if (!t) return;
          tasks.push(t);
          t.promise.catch(() => undefined);
          const text = pages[i]![2];
          if (text) {
            const stop = await renderTextLayer(pdf, pages[i]![0], text, t.scale, t.trim);
            if (alive) {
              stops.push(stop);
              paintMarks();
            } else stop();
          }
        }),
      );
    })();
    return () => {
      alive = false;
      tasks.forEach((t) => t.cancel());
      stops.forEach((s) => s());
    };
  }, [
    pdf,
    leftPage,
    rightPage,
    twoUp,
    prefs.flow,
    size,
    fit,
    getTrim,
    trimReady,
    zoom,
    zoomer,
    paintMarks,
  ]);

  // scrolled: jump to stored page once, then track the page in view
  const jumped = useRef(false);
  useEffect(() => {
    // with "fit to screen" the pages appear only once the margins are known
    if (!pdf || prefs.flow !== "scrolled" || !trimReady) return;
    const sc = scroller.current;
    if (!sc) return;
    requestAnimationFrame(() => {
      sc.querySelector<HTMLElement>(`[data-page="${pageRef.current}"]`)?.scrollIntoView({
        block: "start",
      });
      jumped.current = true;
    });
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        if (!jumped.current) return;
        const mid = sc.scrollTop + sc.clientHeight / 3;
        const pages = sc.querySelectorAll<HTMLElement>("[data-page]");
        for (const el of Array.from(pages)) {
          if (el.offsetTop + el.offsetHeight > mid) {
            const n = Number(el.dataset["page"]);
            if (n !== pageRef.current) setPage(n);
            break;
          }
        }
      });
    };
    sc.addEventListener("scroll", onScroll, { passive: true });
    return () => sc.removeEventListener("scroll", onScroll);
  }, [pdf, prefs.flow, size.w, trimReady]);

  // swipe + tap (paginated)
  const touch = useRef<{ x: number; y: number; t: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if (!e.isPrimary) return;
    touch.current = { x: e.clientX, y: e.clientY, t: Date.now() };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const s = touch.current;
    touch.current = null;
    if (!s || !e.isPrimary) return;
    // two fingers zooming: not a swipe, not a tap
    if (pinching.current || Date.now() - pinchEnd.current < 400) return;
    // choosing text (long press, handles, a selection to dismiss): no page turn, no tap
    if (selecting() || Date.now() - s.t > 450) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    // zoomed in: the finger moves around the page; only taps turn it
    const zoomed = zoomRef.current > 1;
    if (zoomed && (Math.abs(dx) >= 10 || Math.abs(dy) >= 10)) return;
    if (cb.current.prefs.swipe) {
      const dir = verticalSwipe(s, { x: e.clientX, y: e.clientY, t: Date.now() });
      if (dir) return cb.current.onSwipe?.(dir);
    }
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) goToPage(stepFrom(pageRef.current, 1));
      else goToPage(stepFrom(pageRef.current, -1));
      return;
    }
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) {
      if (picked) return setPicked(null);
      if (marksRef.current) setMarks(null);
      const x = e.clientX;
      const y = e.clientY;
      void tapAnnotation(x, y).then((hit) => {
        if (hit) return;
        const w = window.innerWidth;
        const zone = x < w * 0.3 ? "left" : x > w * 0.7 ? "right" : "center";
        if (zone === "left") goToPage(stepFrom(pageRef.current, -1));
        else if (zone === "right") goToPage(stepFrom(pageRef.current, 1));
        else cb.current.onTap("center");
      });
      return;
    }
  };

  const colW = screenFit ? size.w : Math.min(size.w - 24, 920);
  const pageRatio =
    getTrim && typical
      ? (ratio * (typical.bottom - typical.top)) / (typical.right - typical.left)
      : ratio;

  return (
    <div ref={container} className="absolute inset-0">
      <div
        ref={fitBox}
        aria-hidden="true"
        className="pointer-events-none invisible absolute"
        style={{
          top: "env(safe-area-inset-top)",
          bottom: "env(safe-area-inset-bottom)",
          left: "env(safe-area-inset-left)",
          right: "env(safe-area-inset-right)",
        }}
      />
      {prefs.flow === "paginated" ? (
        <div
          ref={pager}
          className={`relative h-full w-full ${zoom > 1 ? "overflow-auto" : "overflow-hidden"}`}
          style={{ touchAction: zoom > 1 ? "pan-x pan-y" : "none" }}
          data-fill={getTrim ? "" : undefined}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
        >
          {getTrim ? <div ref={fillEl} className="pdf-fill" aria-hidden /> : null}
          <div
            ref={pagerLayer}
            className="flex min-h-full w-max min-w-full items-center justify-center"
          >
            <div
              key={`${leftPage}-${rightPage ?? ""}`}
              className={`flex items-center animate-in fade-in-0 duration-300 ${dir > 0 ? "slide-in-from-right-8" : "slide-in-from-left-8"} ${rightPage ? "pdf-spread" : ""}`}
            >
              <div className="pdf-page relative overflow-hidden" data-page={leftPage}>
                <canvas ref={canvas} className="block select-none" />
                <div ref={textEl} className="textLayer pdf-text" />
                <div className="pdf-marks" aria-hidden />
              </div>
              {rightPage ? (
                <div className="pdf-page relative overflow-hidden" data-page={rightPage}>
                  <canvas ref={canvas2} className="block select-none" />
                  <div ref={textEl2} className="textLayer pdf-text" />
                  <div className="pdf-marks" aria-hidden />
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : (
        <div
          ref={scroller}
          className={`h-full overflow-auto ${screenFit ? "px-0 pt-[env(safe-area-inset-top)] pb-24" : "px-3 pt-16 pb-24"}`}
          onClick={(e) => {
            if (selecting()) return;
            if (picked) return setPicked(null);
            if (marksRef.current) setMarks(null);
            void tapAnnotation(e.clientX, e.clientY).then((hit) => {
              if (!hit) cb.current.onTap("center");
            });
          }}
        >
          <div ref={scrollLayer} className="mx-auto" style={{ width: colW * zoom }}>
            {pdf && colW > 0 && trimReady
              ? Array.from({ length: total }, (_, i) => (
                  <LazyPage
                    key={i}
                    pdf={pdf}
                    n={i + 1}
                    width={colW * zoom}
                    ratio={pageRatio}
                    getTrim={getTrim}
                    onText={paintMarks}
                  />
                ))
              : null}
          </div>
        </div>
      )}
      {canSave && sel && !writing ? (
        <SelectionBar
          busy={busy}
          onHighlight={(c) => void highlight(c)}
          onClear={() => void unhighlight()}
          onCorrect={() => startWriting("correct")}
          onNote={() => startWriting("note")}
        />
      ) : null}
      {canSave && picked && !sel ? (
        <AnnotationBar
          annotation={picked}
          busy={busy}
          onClose={() => setPicked(null)}
          onRemove={() => {
            const a = picked;
            setPicked(null);
            void apply([{ type: "remove", annotation: a }]);
          }}
          onRecolor={(color) => {
            const a = picked;
            setPicked(null);
            if (!a.boxes?.length) return;
            void apply([
              { type: "remove", annotation: a },
              { type: "highlight", page: a.page, boxes: a.boxes, color },
            ]);
          }}
        />
      ) : null}
      {writing ? (
        <TextDialog
          mode={writing.mode}
          initial={writing.text}
          onClose={() => setWriting(null)}
          onSave={(t) => void finishWriting(t)}
        />
      ) : null}
    </div>
  );
}
