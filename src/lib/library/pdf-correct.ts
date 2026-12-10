import type { PDFDocumentProxy } from "./pdf";
import type { Box, Rgb } from "./pdf-annotate";
import { pageText, type FontStyle, type Item } from "./pdf-geom";

/**
 * A correction as close as possible to editing the text itself: the corrected words drawn as a
 * picture, in the font of the book (the one pdf.js loaded to show the page, when it has the
 * letters), at its size, on its baseline and with its width, on the colour of the paper. The
 * picture covers the old words; it is laid on the page as a stamp annotation.
 */

const PX_PER_PT = 6;
const MAX_SIDE = 4096;

/** the piece of text of the page on the selected line: its font, size and baseline */
function lineItem(items: Item[], box: Box) {
  const mid = (box.y1 + box.y2) / 2;
  let best: Item | null = null;
  let bestD = Infinity;
  for (const it of items) {
    if (!it.transform || !it.str?.trim()) continue;
    const [, , c, d, e, f] = it.transform as [number, number, number, number, number, number];
    const size = Math.hypot(c, d) || it.height || 0;
    if (!size) continue;
    // on the line: the baseline inside the selected box
    if (f < box.y1 - size * 0.4 || f > box.y2) continue;
    const w = it.width ?? 0;
    if (e > box.x2 || e + w < box.x1) continue;
    const dist = Math.abs(f + size * 0.3 - mid) + Math.max(0, e - box.x1) * 0.01;
    if (dist < bestD) {
      bestD = dist;
      best = it;
    }
  }
  return best;
}

const css = (c: Rgb) => `rgb(${c[0]} ${c[1]} ${c[2]})`;

export async function correctionPicture(
  pdf: PDFDocumentProxy,
  page: number,
  box: Box,
  text: string,
  colors: { paper: Rgb; ink: Rgb },
  /** the words after the correction on the same line, redrawn with it: they move along, and
   *  everything is kept within the line (a little narrower if needed) */
  fit = false,
): Promise<{ box: Box; bitmap: ImageBitmap }> {
  const { items, styles } = await pageText(pdf, page);
  const it = lineItem(items, box);
  const [, , c, d, , f] = (it?.transform ?? [1, 0, 0, box.y2 - box.y1, 0, box.y1]) as number[];
  const size = Math.hypot(c ?? 0, d ?? 0) || (box.y2 - box.y1) * 0.85;
  const style: FontStyle = (it?.fontName && styles[it.fontName]) || {};
  const generic = style.fontFamily || "serif";
  const ascent = style.ascent && style.ascent > 0.5 ? style.ascent : 0.8;
  const descent = style.descent && style.descent < 0 ? -style.descent : 0.22;
  const baseline = it ? f! : box.y1 + (box.y2 - box.y1) * 0.22;

  const probe = document.createElement("canvas").getContext("2d")!;
  // the book's own font, if it draws the letters as they are (some fonts of a PDF use their own
  // codes: then a common font of the same kind)
  const own = it?.fontName ? `"${it.fontName}", ${generic}` : generic;
  let family = generic;
  let stretch = 1;
  if (it?.str && it.width) {
    for (const fam of [own, generic]) {
      probe.font = `${size * 10}px ${fam}`;
      const ratio = it.width / (probe.measureText(it.str).width / 10);
      if (ratio > 0.8 && ratio < 1.25) {
        family = fam;
        stretch = ratio;
        break;
      }
    }
  }
  probe.font = `${size * 10}px ${family}`;
  let textW = (probe.measureText(text).width / 10) * stretch;
  const room = box.x2 - box.x1;
  if (fit && textW > room) {
    const squeeze = Math.max(0.82, room / textW);
    stretch *= squeeze;
    textW *= squeeze;
  }

  // the area: the selected words, the whole height of the letters, the new words if longer
  const out: Box = {
    x1: box.x1 - 0.5,
    x2: Math.max(box.x2, box.x1 + textW) + 0.8,
    y1: Math.min(box.y1, baseline - descent * size) - 0.5,
    y2: Math.max(box.y2, baseline + ascent * size) + 0.5,
  };
  const wPt = out.x2 - out.x1;
  const hPt = out.y2 - out.y1;
  const k = Math.min(PX_PER_PT, MAX_SIDE / wPt, MAX_SIDE / hPt);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(wPt * k));
  canvas.height = Math.max(1, Math.round(hPt * k));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = css(colors.paper);
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (text) {
    ctx.fillStyle = css(colors.ink);
    ctx.font = `${size * k}px ${family}`;
    ctx.textBaseline = "alphabetic";
    ctx.setTransform(stretch, 0, 0, 1, (box.x1 - out.x1) * k, (out.y2 - baseline) * k);
    ctx.fillText(text, 0, 0);
  }
  return { box: out, bitmap: await createImageBitmap(canvas) };
}
