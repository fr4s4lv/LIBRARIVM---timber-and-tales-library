// Background refresh of PDF covers: books imported with the old method get the first page as cover.
import { getBookFile, putCover } from "./db";
import { dropCoverUrl, getLibrarySnapshot, updateBook } from "./store";

let running = false;

/** Regenerates the cover of every PDF that does not have the current one yet. Safe to call repeatedly. */
export async function refreshPdfCovers(): Promise<void> {
  if (running) return;
  const { PDF_COVER_VERSION, openPdf, renderPdfCover } = await import("./pdf");
  const todo = getLibrarySnapshot().books.filter(
    (b) =>
      !b.hidden && b.engine === "pdf" && !b.customCover && b.coverVersion !== PDF_COVER_VERSION,
  );
  if (!todo.length) return;
  running = true;
  try {
    for (const book of todo) {
      try {
        const file = await getBookFile(book.id);
        if (!file) continue;
        const pdf = await openPdf(file);
        try {
          const cover = await renderPdfCover(pdf);
          if (!cover) continue;
          await putCover(book.id, cover.blob);
          dropCoverUrl(book.id);
          await updateBook(book.id, {
            hasCover: true,
            coverRatio: cover.ratio,
            coverVersion: PDF_COVER_VERSION,
          });
        } finally {
          void pdf.destroy();
        }
      } catch (e) {
        console.warn("PDF cover refresh failed", book.title, e);
      }
      // let the interface breathe between two heavy pages
      await new Promise((r) => setTimeout(r, 50));
    }
  } finally {
    running = false;
  }
}
