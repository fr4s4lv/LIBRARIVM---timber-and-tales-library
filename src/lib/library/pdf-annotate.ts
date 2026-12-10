import type { PDFDocumentProxy } from "./pdf";

/**
 * Annotations written into the PDF itself (standard PDF annotations, visible in any PDF app),
 * through pdf.js: the changes go into its annotation storage, then `saveDocument` gives back the
 * file with them added (or removed). Coordinates are PDF points, origin at the bottom left.
 */

/** pdf.js AnnotationEditorType */
const FREETEXT = 3;
const HIGHLIGHT = 9;
const INK = 15;
const STAMP = 13;

export type Rgb = [number, number, number];

export const HIGHLIGHT_COLORS: { id: string; rgb: Rgb }[] = [
  { id: "yellow", rgb: [255, 222, 89] },
  { id: "green", rgb: [140, 220, 120] },
  { id: "blue", rgb: [130, 190, 255] },
  { id: "pink", rgb: [255, 150, 190] },
  { id: "orange", rgb: [255, 170, 90] },
];

/** an annotation already in the file (from this app or from another one) */
export interface PageAnnotation {
  id: string;
  page: number;
  kind:
    | "highlight"
    | "underline"
    | "strike"
    | "squiggly"
    | "note"
    | "text"
    | "ink"
    | "shape"
    | "correction";
  /** [x1, y1, x2, y2] in PDF points */
  rect: number[];
  color: Rgb | null;
  contents: string;
  popupRef: string | null;
  /** the lines of a highlight, if it has them */
  boxes?: Box[] | undefined;
}

const KINDS: Record<string, PageAnnotation["kind"]> = {
  Highlight: "highlight",
  Underline: "underline",
  StrikeOut: "strike",
  Squiggly: "squiggly",
  Text: "note",
  FreeText: "text",
  Ink: "ink",
  Square: "shape",
  Stamp: "correction",
  Circle: "shape",
  Polygon: "shape",
  PolyLine: "shape",
  Line: "shape",
};

export async function pageAnnotations(pdf: PDFDocumentProxy, n: number): Promise<PageAnnotation[]> {
  const page = await pdf.getPage(n);
  const list = (await page.getAnnotations()) as {
    id: string;
    subtype: string;
    rect: number[];
    color: Uint8ClampedArray | null;
    contentsObj?: { str?: string };
    popupRef?: string | null;
    quadPoints?: ArrayLike<number> | null;
  }[];
  return list
    .filter((a) => KINDS[a.subtype] && a.id)
    .map((a) => ({
      id: a.id,
      page: n,
      kind: KINDS[a.subtype]!,
      rect: a.rect,
      color: a.color ? ([a.color[0], a.color[1], a.color[2]] as Rgb) : null,
      contents: a.contentsObj?.str ?? "",
      popupRef: a.popupRef ?? null,
      boxes: a.quadPoints ? quadBoxes(a.quadPoints) : undefined,
    }));
}

function quadBoxes(q: ArrayLike<number>): Box[] {
  const out: Box[] = [];
  for (let i = 0; i + 7 < q.length; i += 8) {
    const xs = [q[i]!, q[i + 2]!, q[i + 4]!, q[i + 6]!];
    const ys = [q[i + 1]!, q[i + 3]!, q[i + 5]!, q[i + 7]!];
    out.push({
      x1: Math.min(...xs),
      y1: Math.min(...ys),
      x2: Math.max(...xs),
      y2: Math.max(...ys),
    });
  }
  return out;
}

export async function allAnnotations(pdf: PDFDocumentProxy): Promise<PageAnnotation[]> {
  const out: PageAnnotation[] = [];
  for (let n = 1; n <= pdf.numPages; n++) out.push(...(await pageAnnotations(pdf, n)));
  return out;
}

/** one rectangle of selected text, in PDF points */
export interface Box {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export type Edit =
  | { type: "highlight"; page: number; boxes: Box[]; color: Rgb; note?: string | undefined }
  | { type: "remove"; annotation: PageAnnotation }
  | {
      /** a correction: the words covered with the colour of the page, the right ones written over */
      type: "correct";
      page: number;
      box: Box;
      paper: Rgb;
      text: string;
      fontSize: number;
      ink: Rgb;
    }
  | { type: "text"; page: number; box: Box; text: string; fontSize: number; ink: Rgb }
  | {
      /** a picture laid on the page: the corrected words drawn in the font of the book, on the
       *  colour of its paper (see PdfView) */
      type: "image";
      page: number;
      box: Box;
      bitmap: ImageBitmap;
    };

const rectOf = (bs: Box[]) => [
  Math.min(...bs.map((b) => b.x1)),
  Math.min(...bs.map((b) => b.y1)),
  Math.max(...bs.map((b) => b.x2)),
  Math.max(...bs.map((b) => b.y2)),
];

/** the file with the edits applied, as bytes */
export async function applyEdits(pdf: PDFDocumentProxy, edits: Edit[]): Promise<Uint8Array> {
  const storage = pdf.annotationStorage as unknown as {
    setValue(key: string, value: unknown): void;
    resetModified?(): void;
  };
  let k = 0;
  // the worker takes as new annotations only the keys with the prefix of its editors
  const key = () => `pdfjs_internal_editor_librarium_${Date.now()}_${k++}`;
  for (const e of edits) {
    if (e.type === "remove") {
      storage.setValue(key(), {
        id: e.annotation.id,
        deleted: true,
        pageIndex: e.annotation.page - 1,
        popupRef: e.annotation.popupRef ?? "",
      });
    } else if (e.type === "image") {
      const id = key();
      storage.setValue(id, {
        annotationType: STAMP,
        bitmapId: id,
        bitmap: e.bitmap,
        isSvg: false,
        pageIndex: e.page - 1,
        rect: [e.box.x1, e.box.y1, e.box.x2, e.box.y2],
        rotation: 0,
        structTreeParentId: null,
      });
    } else if (e.type === "highlight") {
      const quadPoints: number[] = [];
      const outlines: number[][] = [];
      for (const b of e.boxes) {
        // top left, top right, bottom left, bottom right
        quadPoints.push(b.x1, b.y2, b.x2, b.y2, b.x1, b.y1, b.x2, b.y1);
        outlines.push([b.x1, b.y1, b.x1, b.y2, b.x2, b.y2, b.x2, b.y1]);
      }
      storage.setValue(key(), {
        annotationType: HIGHLIGHT,
        color: e.color,
        opacity: 0.45,
        thickness: 0,
        quadPoints,
        outlines,
        pageIndex: e.page - 1,
        rect: rectOf(e.boxes),
        rotation: 0,
        structTreeParentId: null,
        user: e.note || undefined,
      });
    } else {
      const b = e.box;
      if (e.type === "correct") {
        // a stroke as thick as the words, in the colour of the page
        const h = b.y2 - b.y1 + 2;
        const y = (b.y1 + b.y2) / 2;
        const x1 = b.x1 + h / 2 - 1;
        const x2 = Math.max(x1 + 0.1, b.x2 - h / 2 + 1);
        storage.setValue(key(), {
          annotationType: INK,
          color: e.paper,
          opacity: 1,
          thickness: h,
          paths: {
            lines: [[NaN, NaN, NaN, NaN, x1, y, NaN, NaN, NaN, NaN, x2, y]],
            points: [[x1, y, x2, y]],
          },
          pageIndex: e.page - 1,
          rect: [b.x1 - 2, b.y1 - 2, b.x2 + 2, b.y2 + 2],
          rotation: 0,
          structTreeParentId: null,
        });
      }
      if (e.text.trim()) {
        const lines = e.text.split("\n").length;
        const w = Math.max(b.x2 - b.x1, e.text.length * e.fontSize * 0.55);
        const top = b.y2;
        storage.setValue(key(), {
          annotationType: FREETEXT,
          color: e.ink,
          fontSize: e.fontSize,
          value: e.text,
          pageIndex: e.page - 1,
          rect: [b.x1, top - lines * e.fontSize * 1.25, b.x1 + w, top],
          rotation: 0,
          structTreeParentId: null,
        });
      }
    }
  }
  return pdf.saveDocument();
}
