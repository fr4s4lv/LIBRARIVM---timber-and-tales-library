// Browser-only PDF engine loader (pdf.js legacy build for older iOS Safari).
import type { PDFDocumentProxy } from "pdfjs-dist/legacy/build/pdf.mjs";

export type { PDFDocumentProxy };

let pdfjsPromise: Promise<typeof import("pdfjs-dist/legacy/build/pdf.mjs")> | null = null;

export function loadPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = (async () => {
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      const worker = (await import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url")).default;
      pdfjs.GlobalWorkerOptions.workerSrc = worker;
      return pdfjs;
    })();
  }
  return pdfjsPromise;
}

export async function openPdf(blob: Blob): Promise<PDFDocumentProxy> {
  const pdfjs = await loadPdfjs();
  const data = new Uint8Array(await blob.arrayBuffer());
  // Decoders for JPEG 2000 / JBIG2 images (many scanned or photo PDFs) and the CJK / standard font
  // data are separate files: scripts/copy-pdfjs-assets.mjs copies them to public/pdfjs.
  const base = `${window.location.origin}/pdfjs/`;
  const options = {
    data,
    isEvalSupported: false,
    wasmUrl: `${base}wasm/`,
    cMapUrl: `${base}cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${base}standard_fonts/`,
    iccUrl: `${base}iccs/`,
    // custom schemes (capacitor://) cannot be fetched from the worker; the page loads them instead
    useWorkerFetch: false,
  };
  return pdfjs.getDocument(options as Parameters<typeof pdfjs.getDocument>[0]).promise;
}

export async function renderPdfPageToBlob(
  pdf: PDFDocumentProxy,
  pageNumber: number,
  width: number,
) {
  const page = await pdf.getPage(pageNumber);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: width / base.width });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  await page.render({ canvas, viewport }).promise;
  return new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.85));
}

/** Version of the PDF cover method: 2 = first page on white, landscape pages turned upright. */
export const PDF_COVER_VERSION = 2;

/**
 * Cover for a PDF: its first page on a white sheet. A landscape first page is turned 90° clockwise,
 * so the cover is always a portrait image like the other books on the shelf.
 */
export async function renderPdfCover(
  pdf: PDFDocumentProxy,
  width = 420,
): Promise<{ blob: Blob; ratio: number } | null> {
  const page = await pdf.getPage(1);
  const natural = page.getViewport({ scale: 1 });
  const landscape = natural.width > natural.height * 1.02;
  const rotation = landscape ? (page.rotate + 90) % 360 : page.rotate;
  const base = page.getViewport({ scale: 1, rotation });
  const viewport = page.getViewport({ scale: width / base.width, rotation });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  // PDF pages are transparent unless they paint their own background: without this they came out black as JPEG
  await page.render({ canvas, viewport, background: "#ffffff" }).promise;
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.88));
  page.cleanup();
  return blob && blob.size ? { blob, ratio: canvas.height / canvas.width } : null;
}
