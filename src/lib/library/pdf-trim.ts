// "Fit to screen" for PDF pages: find the white margins of the pages so they can be trimmed.
// The pure helpers work on RGBA pixels and on boxes given as fractions (0..1) of the page.

/** Part of the page in use, as fractions of its width and height. */
export interface TrimBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export const FULL_PAGE: TrimBox = { left: 0, top: 0, right: 1, bottom: 1 };

/** A pixel is "ink" when it is clearly darker than the paper. */
const INK_LUMA = 235;

/**
 * Box of the content of a page rendered to RGBA pixels. A row or a column counts only when it
 * has a few ink pixels, so dust, scan specks and very light page edges do not stop the trim.
 * An empty page gives the full page.
 */
export function contentBox(data: Uint8ClampedArray | Uint8Array, w: number, h: number): TrimBox {
  if (w <= 0 || h <= 0) return FULL_PAGE;
  const rows = new Uint32Array(h);
  const cols = new Uint32Array(w);
  for (let y = 0; y < h; y++) {
    let i = y * w * 4;
    for (let x = 0; x < w; x++, i += 4) {
      const a = data[i + 3]! / 255;
      // transparent pixels are paper (white)
      const r = 255 - (255 - data[i]!) * a;
      const g = 255 - (255 - data[i + 1]!) * a;
      const b = 255 - (255 - data[i + 2]!) * a;
      if (0.299 * r + 0.587 * g + 0.114 * b < INK_LUMA) {
        rows[y]!++;
        cols[x]!++;
      }
    }
  }
  const minRow = Math.max(2, Math.floor(w * 0.004));
  const minCol = Math.max(2, Math.floor(h * 0.004));
  let top = 0;
  while (top < h && rows[top]! < minRow) top++;
  if (top >= h) return FULL_PAGE;
  let bottom = h - 1;
  while (bottom > top && rows[bottom]! < minRow) bottom--;
  let left = 0;
  while (left < w && cols[left]! < minCol) left++;
  let right = w - 1;
  while (right > left && cols[right]! < minCol) right--;
  if (left >= w) return FULL_PAGE;
  return { left: left / w, top: top / h, right: (right + 1) / w, bottom: (bottom + 1) / h };
}

const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** The typical text block of the book: the median of the content boxes of sample pages. */
export function typicalBox(boxes: TrimBox[]): TrimBox {
  const real = boxes.filter((b) => b.right - b.left < 0.995 || b.bottom - b.top < 0.995);
  if (!real.length) return FULL_PAGE;
  return {
    left: median(real.map((b) => b.left)),
    top: median(real.map((b) => b.top)),
    right: median(real.map((b) => b.right)),
    bottom: median(real.map((b) => b.bottom)),
  };
}

/**
 * What to show of one page: the typical box widened to everything that page has, plus a small
 * margin. So a page with a single line is not blown up, and nothing of a page is ever cut off.
 */
export function pageTrim(typical: TrimBox, own: TrimBox, pad = 0.02): TrimBox {
  return {
    left: Math.max(0, Math.min(typical.left, own.left) - pad),
    top: Math.max(0, Math.min(typical.top, own.top) - pad),
    right: Math.min(1, Math.max(typical.right, own.right) + pad),
    bottom: Math.min(1, Math.max(typical.bottom, own.bottom) + pad),
  };
}

/** Up to `count` page numbers spread over the book, skipping the cover when there is a choice. */
export function samplePages(total: number, count = 12): number[] {
  if (total <= 0) return [];
  const first = total > 3 ? 2 : 1;
  const span = total - first + 1;
  const n = Math.min(count, span);
  const out = new Set<number>();
  for (let i = 0; i < n; i++) out.add(first + Math.round((i * (span - 1)) / Math.max(1, n - 1)));
  return [...out];
}
