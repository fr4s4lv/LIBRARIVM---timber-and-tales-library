import { useEffect, useState, useSyncExternalStore } from "react";
import {
  deleteBookData,
  deleteCollectionData,
  deleteCover,
  deleteOriginalFile,
  getBookFile,
  getOriginalFile,
  putBookFile,
  putOriginalFile,
  getCover,
  listBookMetas,
  listCollections,
  putBookMeta,
  putCollection,
  putCover,
  requestPersistentStorage,
} from "./db";
import { cleanBookName, renamedFileName } from "./fileinfo";
import {
  deleteBookStamp,
  deleteCollectionStamp,
  touchBook,
  touchCollection,
  withoutTouching,
} from "@/lib/sync/journal";
import { mergeSyncedDiary } from "./diary";
import type { BookMeta, Collection } from "./types";

interface LibraryState {
  books: BookMeta[];
  collections: Collection[];
  ready: boolean;
}

const SERVER_STATE: LibraryState = { books: [], collections: [], ready: false };
let state: LibraryState = SERVER_STATE;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function emit(next: LibraryState) {
  state = next;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function initLibrary(): Promise<void> {
  if (!loading) {
    loading = (async () => {
      const [books, collections] = await Promise.all([listBookMetas(), listCollections()]);
      collections.sort((a, b) => a.createdAt - b.createdAt);
      emit({ books, collections, ready: true });
      void requestPersistentStorage();
    })();
  }
  return loading;
}

export function useLibrary() {
  const snap = useSyncExternalStore(
    subscribe,
    () => state,
    () => SERVER_STATE,
  );
  useEffect(() => {
    void initLibrary();
  }, []);
  return snap;
}

export function getLibrarySnapshot() {
  return state;
}

export function getBookSync(id: string) {
  return state.books.find((b) => b.id === id);
}

/**
 * The hidden books live encrypted in their own store (vault.ts). While their section is open they
 * are decrypted in memory and shown like the others, flagged `hidden`; these hooks route their
 * reads and writes back to the vault, so nothing of them ever reaches the normal storage.
 */
export interface HiddenHooks {
  saveMeta(meta: BookMeta): Promise<void>;
  remove(id: string): Promise<void>;
  cover(key: string): Blob | undefined;
  file(id: string): Promise<Blob | undefined>;
  saveFile(id: string, bytes: Uint8Array): Promise<void>;
}
let hidden: HiddenHooks | null = null;
export function setHiddenHooks(h: HiddenHooks | null) {
  hidden = h;
}

/** Shows (or, with an empty list, takes away) the hidden books. */
export function setHiddenBooks(list: BookMeta[]) {
  const before = state.books.filter((b) => b.hidden);
  if (!list.length) for (const b of before) dropHiddenCovers(b);
  emit({
    ...state,
    books: [...state.books.filter((b) => !b.hidden), ...list.map((b) => ({ ...b, hidden: true }))],
  });
}

function dropHiddenCovers(b: BookMeta) {
  for (const k of [
    b.id,
    coverKey(b.id, "orig"),
    ...Object.keys(b.coverOverrides ?? {}).map((sc) => coverKey(b.id, sc)),
  ])
    dropCoverUrl(k);
}

/** A hidden book is back in the library (see vault.ts: the data is already stored). */
export async function addRestoredBook(meta: BookMeta, collectionIds: string[]) {
  touchBook(meta.id);
  for (const c of state.collections)
    if (collectionIds.includes(c.id) && !c.bookIds.includes(meta.id)) touchCollection(c.id);
  emit({
    ...state,
    books: [...state.books.filter((b) => b.id !== meta.id), meta],
    collections: state.collections.map((c) =>
      collectionIds.includes(c.id) && !c.bookIds.includes(meta.id)
        ? { ...c, bookIds: [...c.bookIds, meta.id] }
        : c,
    ),
  });
}

/** The file of a book, hidden or not. */
export async function getAnyBookFile(id: string): Promise<Blob | undefined> {
  const b = state.books.find((x) => x.id === id);
  if (b?.hidden) return hidden?.file(id);
  return getBookFile(id);
}

/** A new version of a book's file (a PDF with its annotations saved into it). */
export async function saveBookFile(id: string, bytes: Uint8Array, type: string) {
  const b = state.books.find((x) => x.id === id);
  if (!b) return;
  if (b.hidden) await hidden?.saveFile(id, bytes);
  else {
    // the first change keeps the file as it was, to go back to it
    if (!(await getOriginalFile(id))) {
      const first = await getBookFile(id);
      if (first) await putOriginalFile(id, first);
    }
    await putBookFile(id, new Blob([bytes as BlobPart], { type }));
  }
  await updateBook(id, { size: bytes.byteLength });
}

/** the file of the book as it was before the changes made in the app (none for hidden books) */
export async function originalBookFile(id: string): Promise<Blob | undefined> {
  const b = state.books.find((x) => x.id === id);
  if (!b || b.hidden) return undefined;
  return getOriginalFile(id);
}

/** back to the file as it was: the changes are gone */
export async function restoreOriginalFile(id: string): Promise<Blob | undefined> {
  const orig = await originalBookFile(id);
  if (!orig) return undefined;
  await putBookFile(id, orig);
  await deleteOriginalFile(id);
  await updateBook(id, { size: orig.size });
  return orig;
}

export async function addBookMeta(meta: BookMeta) {
  touchBook(meta.id);
  await putBookMeta(meta);
  emit({ ...state, books: [...state.books, meta] });
}

export async function updateBook(
  id: string,
  patch: Partial<BookMeta> | ((b: BookMeta) => Partial<BookMeta>),
) {
  const current = state.books.find((b) => b.id === id);
  if (!current) return;
  const next = { ...current, ...(typeof patch === "function" ? patch(current) : patch) };
  emit({ ...state, books: state.books.map((b) => (b.id === id ? next : b)) });
  if (current.hidden) {
    const { hidden: _h, ...plain } = next;
    await hidden?.saveMeta(plain);
  } else {
    touchBook(id);
    await putBookMeta(next);
  }
}

/** Several books changed at once (e.g. a new order): shown together, then saved one by one. */
export async function updateBooks(changes: Map<string, Partial<BookMeta>>) {
  if (!changes.size) return;
  const before = state.books;
  const books = before.map((b) => {
    const p = changes.get(b.id);
    return p ? { ...b, ...p } : b;
  });
  emit({ ...state, books });
  for (const next of books) {
    if (!changes.has(next.id)) continue;
    if (next.hidden) {
      const { hidden: _h, ...plain } = next;
      await hidden?.saveMeta(plain);
    } else {
      touchBook(next.id);
      await putBookMeta(next);
    }
  }
}

export async function removeBook(id: string) {
  const current = state.books.find((b) => b.id === id);
  if (current?.hidden) {
    emit({ ...state, books: state.books.filter((b) => b.id !== id) });
    dropHiddenCovers(current);
    await hidden?.remove(id);
    return;
  }
  deleteBookStamp(id);
  const touched = state.collections.filter((c) => c.bookIds.includes(id));
  for (const c of touched) touchCollection(c.id);
  const cleaned = touched.map((c) => ({ ...c, bookIds: c.bookIds.filter((b) => b !== id) }));
  emit({
    ...state,
    books: state.books.filter((b) => b.id !== id),
    collections: state.collections.map((c) => cleaned.find((x) => x.id === c.id) ?? c),
  });
  await Promise.all(cleaned.map((c) => putCollection(c)));
  const gone = state.books.find((b) => b.id === id) ?? current;
  const extra = [
    coverKey(id, "orig"),
    ...Object.keys(gone?.coverOverrides ?? {}).map((sc) => coverKey(id, sc)),
  ];
  for (const k of [id, ...extra]) dropCoverUrl(k);
  await deleteBookData(id, extra);
}

/** Rename a book: the title shown in the library and the file name (its extension is kept). */
export async function renameBook(id: string, name: string) {
  const clean = cleanBookName(name);
  const current = state.books.find((b) => b.id === id);
  if (!current || !clean) return;
  await updateBook(id, {
    title: clean,
    originalName: renamedFileName(current.originalName, clean),
  });
}

function newCollectionId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function")
    return crypto.randomUUID();
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

function cleanName(name: string) {
  return name.trim().replace(/\s+/g, " ").slice(0, 60);
}

export async function createCollection(
  name: string,
  bookIds: string[] = [],
): Promise<Collection | undefined> {
  const clean = cleanName(name);
  if (!clean) return undefined;
  const collection: Collection = {
    id: newCollectionId(),
    name: clean,
    createdAt: Date.now(),
    bookIds: Array.from(new Set(bookIds)),
  };
  touchCollection(collection.id);
  emit({ ...state, collections: [...state.collections, collection] });
  await putCollection(collection);
  return collection;
}

export async function renameCollection(id: string, name: string) {
  const clean = cleanName(name);
  const current = state.collections.find((c) => c.id === id);
  if (!current || !clean) return;
  const next = { ...current, name: clean };
  touchCollection(id);
  emit({ ...state, collections: state.collections.map((c) => (c.id === id ? next : c)) });
  await putCollection(next);
}

/** Sets (or, with null, removes) the cover of a collection. */
export async function setCollectionCover(id: string, image: Blob | null) {
  const current = state.collections.find((c) => c.id === id);
  if (!current) return;
  const key = collectionCoverKey(id);
  if (image) await putCover(key, image);
  else await deleteCover(key);
  dropCoverUrl(key);
  const next = { ...current, hasCover: !!image, coverRev: (current.coverRev ?? 0) + 1 };
  touchCollection(id);
  emit({ ...state, collections: state.collections.map((c) => (c.id === id ? next : c)) });
  await putCollection(next);
}

export async function deleteCollection(id: string) {
  deleteCollectionStamp(id);
  dropCoverUrl(collectionCoverKey(id));
  await deleteCover(collectionCoverKey(id));
  emit({ ...state, collections: state.collections.filter((c) => c.id !== id) });
  await deleteCollectionData(id);
}

/** Add or remove one book from one collection. */
export async function setBookInCollection(collectionId: string, bookId: string, inside: boolean) {
  const current = state.collections.find((c) => c.id === collectionId);
  if (!current) return;
  const has = current.bookIds.includes(bookId);
  if (has === inside) return;
  const next = {
    ...current,
    bookIds: inside ? [...current.bookIds, bookId] : current.bookIds.filter((b) => b !== bookId),
  };
  touchCollection(collectionId);
  emit({ ...state, collections: state.collections.map((c) => (c.id === collectionId ? next : c)) });
  await putCollection(next);
}

/** The books of a collection in a new order (the same books). */
export async function setCollectionOrder(collectionId: string, bookIds: string[]) {
  const current = state.collections.find((c) => c.id === collectionId);
  if (!current) return;
  const keep = new Set(current.bookIds);
  const ordered = bookIds.filter((id) => keep.has(id));
  const rest = current.bookIds.filter((id) => !ordered.includes(id));
  const next = { ...current, bookIds: [...ordered, ...rest] };
  touchCollection(collectionId);
  emit({ ...state, collections: state.collections.map((c) => (c.id === collectionId ? next : c)) });
  await putCollection(next);
}

const coverUrls = new Map<string, string>();

/** Storage key of the cover of a collection. */
export function collectionCoverKey(id: string) {
  return `col::${id}`;
}

/** Storage key of a cover chosen for one view only ("lib" or a collection id), or of the saved original ("orig"). */
export function coverKey(id: string, scope: string) {
  return `${scope}::${id}`;
}

/** Forget the cached image of a cover (after it was regenerated). */
export function dropCoverUrl(id: string) {
  const url = coverUrls.get(id);
  if (url) URL.revokeObjectURL(url);
  coverUrls.delete(id);
}

/** covers stored again with the same version (one arrived late from the folder): drawn again */
const coverEpoch = new Map<string, number>();
export function refreshCovers(keys: string[]) {
  for (const k of keys) {
    dropCoverUrl(k);
    coverEpoch.set(k, (coverEpoch.get(k) ?? 0) + 1);
  }
  emit({ ...state, books: [...state.books] });
}

export function useCoverUrl(
  id: string,
  hasCover: boolean,
  version?: number,
  opts?: { key?: string | undefined; rev?: number | undefined },
) {
  const key = opts?.key ?? id;
  const rev = opts?.rev ?? 0;
  const epoch = coverEpoch.get(key) ?? 0;
  const [url, setUrl] = useState<string | undefined>(undefined);
  useEffect(() => {
    if (!hasCover) {
      setUrl(undefined);
      return;
    }
    const cached = coverUrls.get(key);
    if (cached) {
      setUrl(cached);
      return;
    }
    let alive = true;
    const secret = hidden?.cover(key);
    void (secret ? Promise.resolve(secret) : getCover(key)).then((blob) => {
      if (!blob || !alive) return;
      const u = coverUrls.get(key) ?? URL.createObjectURL(blob);
      coverUrls.set(key, u);
      setUrl(u);
    });
    return () => {
      alive = false;
    };
  }, [key, hasCover, version, rev, epoch]);
  return url;
}

// ---- changes coming from the synchronisation (they do not count as local changes) ----------

/** A book added or changed on another device: its file and covers are already stored. */
export async function applySyncedBook(incoming: BookMeta) {
  // a diary written on two devices: the pages of both are kept
  const { meta, changed } = mergeSyncedDiary(
    state.books.find((b) => b.id === incoming.id),
    incoming,
  );
  // what was written here goes to the folder next time (after the synchronisation has stamped
  // the copy it brought)
  if (changed) setTimeout(() => touchBook(meta.id), 0);
  await withoutTouching(async () => {
    await putBookMeta(meta);
    const exists = state.books.some((b) => b.id === meta.id);
    emit({
      ...state,
      books: exists
        ? state.books.map((b) => (b.id === meta.id ? meta : b))
        : [...state.books, meta],
    });
  });
}

export function applySyncedBookDelete(id: string) {
  return withoutTouching(() => removeBook(id));
}

export async function applySyncedCollection(collection: Collection) {
  await withoutTouching(async () => {
    await putCollection(collection);
    const exists = state.collections.some((c) => c.id === collection.id);
    const collections = exists
      ? state.collections.map((c) => (c.id === collection.id ? collection : c))
      : [...state.collections, collection];
    collections.sort((a, b) => a.createdAt - b.createdAt);
    emit({ ...state, collections });
  });
}

export function applySyncedCollectionDelete(id: string) {
  return withoutTouching(() => deleteCollection(id));
}
