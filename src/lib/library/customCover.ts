// Manual cover change: the image is shrunk like an imported cover and stored beside the original.
import { deleteCover, getCover, putCover } from "./db";
import { normalizeCover } from "./import";
import { coverKey, dropCoverUrl, updateBook } from "./store";
import type { BookMeta } from "./types";

/** "lib" = the main library, otherwise the id of the collection being viewed. */
export const LIBRARY_SCOPE = "lib";

/** Whether the cover shown in this view was chosen by the person. */
export function hasCustomCover(book: BookMeta, scope: string): boolean {
  return !!book.coverOverrides?.[scope] || !!book.customCover;
}

/**
 * Sets a new cover.
 * - everywhere (`everywhere` = true): the book gets this cover in the library and in every collection;
 * - only here: the cover is kept for this view alone, the others keep theirs.
 */
export async function applyCustomCover(
  book: BookMeta,
  image: Blob,
  scope: string,
  everywhere: boolean,
): Promise<boolean> {
  const cover = await normalizeCover(image);
  if (!cover) return false;
  const rev = (book.coverRev ?? 0) + 1;
  if (everywhere) {
    // keep the automatic cover once, so that it can be restored
    if (!book.customCover && book.hasCover) {
      const original = await getCover(book.id);
      if (original) await putCover(coverKey(book.id, "orig"), original);
    }
    await putCover(book.id, cover.blob);
    dropCoverUrl(book.id);
    for (const sc of Object.keys(book.coverOverrides ?? {})) {
      await deleteCover(coverKey(book.id, sc));
      dropCoverUrl(coverKey(book.id, sc));
    }
    await updateBook(book.id, {
      hasCover: true,
      coverRatio: cover.ratio,
      customCover: true,
      coverRev: rev,
      origCoverRatio: book.customCover ? book.origCoverRatio : book.coverRatio,
      coverOverrides: undefined,
    });
  } else {
    const key = coverKey(book.id, scope);
    await putCover(key, cover.blob);
    dropCoverUrl(key);
    await updateBook(book.id, {
      coverRev: rev,
      coverOverrides: { ...book.coverOverrides, [scope]: cover.ratio },
    });
  }
  return true;
}

/** Back to the previous cover: first the one chosen for this view only, then the automatic one. */
export async function resetCustomCover(book: BookMeta, scope: string): Promise<void> {
  const rev = (book.coverRev ?? 0) + 1;
  if (book.coverOverrides?.[scope]) {
    const key = coverKey(book.id, scope);
    await deleteCover(key);
    dropCoverUrl(key);
    const rest = { ...book.coverOverrides };
    delete rest[scope];
    await updateBook(book.id, {
      coverRev: rev,
      coverOverrides: Object.keys(rest).length ? rest : undefined,
    });
    return;
  }
  if (!book.customCover) return;
  const origKey = coverKey(book.id, "orig");
  const original = await getCover(origKey);
  if (original) {
    await putCover(book.id, original);
    await deleteCover(origKey);
    dropCoverUrl(book.id);
    await updateBook(book.id, {
      customCover: false,
      coverRev: rev,
      coverRatio: book.origCoverRatio ?? book.coverRatio,
      origCoverRatio: undefined,
    });
  } else {
    // no saved original (the book had no cover): the book goes back to the generated one
    await deleteCover(book.id);
    dropCoverUrl(book.id);
    await updateBook(book.id, {
      hasCover: false,
      customCover: false,
      coverRev: rev,
      coverRatio: undefined,
    });
  }
}
