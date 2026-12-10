import type { PDFDocumentProxy } from "./pdf";
import type { Box } from "./pdf-annotate";

/**
 * Between the screen and the PDF: a point or a selection on a page shown in the reader, in PDF
 * points (origin bottom left); and the boxes of words found in the text of a page.
 */

type Viewport = {
  convertToPdfPoint(x: number, y: number): number[];
  convertToViewportRectangle(r: number[]): number[];
};

const viewports = new WeakMap<PDFDocumentProxy, Map<string, Viewport>>();

export async function viewportOf(pdf: PDFDocumentProxy, n: number, scale: number) {
  let m = viewports.get(pdf);
  if (!m) viewports.set(pdf, (m = new Map()));
  const k = `${n}@${scale}`;
  let v = m.get(k);
  if (!v) {
    const page = await pdf.getPage(n);
    v = page.getViewport({ scale }) as unknown as Viewport;
    m.set(k, v);
  }
  return v;
}

/** the text layer of a page shown: its scale, and how much the page is stretched on screen */
function layerOf(pageEl: HTMLElement) {
  const el = pageEl.querySelector<HTMLElement>(".textLayer");
  if (!el || !el.offsetWidth) return null;
  const scale = parseFloat(el.style.getPropertyValue("--total-scale-factor"));
  if (!scale) return null;
  const r = el.getBoundingClientRect();
  return { el, scale, r, k: r.width / el.offsetWidth || 1 };
}

export function pageElAt(x: number, y: number): HTMLElement | null {
  for (const el of document.elementsFromPoint(x, y)) {
    const p = (el as HTMLElement).closest?.<HTMLElement>(".pdf-page[data-page]");
    if (p) return p;
  }
  return null;
}

export async function pointToPdf(pdf: PDFDocumentProxy, x: number, y: number) {
  const pageEl = pageElAt(x, y);
  if (!pageEl) return null;
  const L = layerOf(pageEl);
  if (!L) return null;
  const page = Number(pageEl.dataset["page"]);
  const v = await viewportOf(pdf, page, L.scale);
  const [px, py] = v.convertToPdfPoint((x - L.r.left) / L.k, (y - L.r.top) / L.k);
  return { page, x: px!, y: py!, pageEl };
}

/** the selected text, as boxes per line, per page (PDF points) */
export async function selectionBoxes(pdf: PDFDocumentProxy, range: Range) {
  const pages = Array.from(document.querySelectorAll<HTMLElement>(".pdf-page[data-page]"));
  const out = new Map<number, Box[]>();
  for (const rect of Array.from(range.getClientRects())) {
    if (rect.width < 1 || rect.height < 1) continue;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const pageEl = pages.find((p) => {
      const r = p.getBoundingClientRect();
      return cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom;
    });
    if (!pageEl) continue;
    const L = layerOf(pageEl);
    if (!L) continue;
    const n = Number(pageEl.dataset["page"]);
    const v = await viewportOf(pdf, n, L.scale);
    const a = v.convertToPdfPoint((rect.left - L.r.left) / L.k, (rect.top - L.r.top) / L.k);
    const b = v.convertToPdfPoint((rect.right - L.r.left) / L.k, (rect.bottom - L.r.top) / L.k);
    const box = {
      x1: Math.min(a[0]!, b[0]!),
      y1: Math.min(a[1]!, b[1]!),
      x2: Math.max(a[0]!, b[0]!),
      y2: Math.max(a[1]!, b[1]!),
    };
    const list = out.get(n) ?? [];
    list.push(box);
    out.set(n, list);
  }
  for (const [n, list] of out) out.set(n, mergeLines(list));
  return out;
}

/** the many small boxes of the letters on a line, into one box per line */
export function mergeLines(list: Box[]): Box[] {
  const sorted = [...list].sort((a, b) => b.y2 - a.y2 || a.x1 - b.x1);
  const lines: Box[] = [];
  for (const b of sorted) {
    const h = b.y2 - b.y1;
    const same = lines.find((l) => {
      const overlap = Math.min(l.y2, b.y2) - Math.max(l.y1, b.y1);
      return overlap > Math.min(h, l.y2 - l.y1) * 0.5;
    });
    if (same) {
      same.x1 = Math.min(same.x1, b.x1);
      same.x2 = Math.max(same.x2, b.x2);
      same.y1 = Math.min(same.y1, b.y1);
      same.y2 = Math.max(same.y2, b.y2);
    } else lines.push({ ...b });
  }
  return lines;
}

// ---- search ----

/** lower case, without accents: "Perché" finds "perche" and the reverse */
export const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export type Item = {
  str?: string;
  transform?: number[];
  width?: number;
  height?: number;
  hasEOL?: boolean;
  fontName?: string;
};
export type FontStyle = { fontFamily?: string; ascent?: number; descent?: number };

/** the text of a page as one string, and where each item starts in it */
export async function pageText(pdf: PDFDocumentProxy, n: number) {
  const page = await pdf.getPage(n);
  const tc = await page.getTextContent();
  const items = (tc.items as Item[]).filter((i) => typeof i.str === "string");
  const styles = (tc.styles ?? {}) as Record<string, FontStyle>;
  let text = "";
  const at: number[] = [];
  for (const it of items) {
    at.push(text.length);
    text += it.str!;
    if (it.hasEOL) text += " ";
  }
  return { text, items, at, styles };
}

/** the boxes of the n-th match of the words on a page (all of them without n) */
export async function matchBoxes(
  pdf: PDFDocumentProxy,
  n: number,
  query: string,
  index?: number,
): Promise<Box[]> {
  const q = fold(query.trim());
  if (!q) return [];
  const { text, items, at } = await pageText(pdf, n);
  const t = fold(text);
  const boxes: Box[] = [];
  let from = 0;
  let k = 0;
  for (;;) {
    const i = t.indexOf(q, from);
    if (i < 0) break;
    from = i + q.length;
    if (index !== undefined && k++ !== index) continue;
    const end = i + q.length;
    items.forEach((it, j) => {
      const s0 = at[j]!;
      const len = it.str!.length;
      const s1 = s0 + len;
      if (!len || s1 <= i || s0 >= end || !it.transform) return;
      const [a, b, c, d, e, f] = it.transform as [number, number, number, number, number, number];
      const h = it.height || Math.hypot(c, d) || Math.hypot(a, b);
      const w = it.width ?? 0;
      const p0 = (Math.max(i, s0) - s0) / len;
      const p1 = (Math.min(end, s1) - s0) / len;
      boxes.push({ x1: e + w * p0, y1: f - h * 0.22, x2: e + w * p1, y2: f + h * 0.88 });
    });
    if (index !== undefined) break;
  }
  return boxes;
}
