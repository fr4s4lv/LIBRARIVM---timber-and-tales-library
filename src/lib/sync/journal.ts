// When each thing last changed on this device, so that the synchronisation knows which copy is
// the newest. Deleted books and collections leave a "tombstone" (when they were deleted), so the
// other devices delete them too instead of bringing them back.
// No imports on purpose: the library store and the settings write here.

const KEY = "librarium:sync:journal:v1";
/** tombstones older than this are forgotten */
const TOMBSTONE_DAYS = 120;

export interface Stamp {
  at: number;
  deleted?: true | undefined;
}

export interface Journal {
  books: Record<string, Stamp>;
  collections: Record<string, Stamp>;
  /** settings (style, reading, language…) */
  settings: number;
}

let cache: Journal | null = null;
const listeners = new Set<() => void>();

function load(): Journal {
  if (cache) return cache;
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
    const j = raw ? (JSON.parse(raw) as Journal) : null;
    cache = {
      books: j?.books ?? {},
      collections: j?.collections ?? {},
      settings: j?.settings ?? 0,
    };
  } catch {
    cache = { books: {}, collections: {}, settings: 0 };
  }
  return cache;
}

function save() {
  const j = load();
  const limit = Date.now() - TOMBSTONE_DAYS * 86_400_000;
  for (const map of [j.books, j.collections])
    for (const [id, s] of Object.entries(map)) if (s.deleted && s.at < limit) delete map[id];
  try {
    localStorage.setItem(KEY, JSON.stringify(j));
  } catch {
    /* storage full or unavailable: the next change tries again */
  }
  listeners.forEach((l) => l());
}

/** strictly increasing on this device, even for two changes in the same millisecond */
let last = 0;
export function now(): number {
  last = Math.max(Date.now(), last + 1);
  return last;
}

export function getJournal(): Journal {
  return load();
}

/** Something changed here: listeners (the synchronisation) are told. */
export function onJournalChange(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

let quiet = 0;
/** Changes that come FROM the synchronisation must not look like new local changes. */
export async function withoutTouching<T>(fn: () => Promise<T>): Promise<T> {
  quiet++;
  try {
    return await fn();
  } finally {
    quiet--;
  }
}

export function touchBook(id: string) {
  if (quiet) return;
  load().books[id] = { at: now() };
  save();
}
export function deleteBookStamp(id: string) {
  if (quiet) return;
  load().books[id] = { at: now(), deleted: true };
  save();
}
export function touchCollection(id: string) {
  if (quiet) return;
  load().collections[id] = { at: now() };
  save();
}
export function deleteCollectionStamp(id: string) {
  if (quiet) return;
  load().collections[id] = { at: now(), deleted: true };
  save();
}
export function touchSettings() {
  if (quiet) return;
  load().settings = now();
  save();
}

/** Used by the synchronisation: records the stamp of a copy it took from another device. */
export function setStamps(update: {
  books?: Record<string, Stamp>;
  collections?: Record<string, Stamp>;
  settings?: number;
}) {
  const j = load();
  Object.assign(j.books, update.books ?? {});
  Object.assign(j.collections, update.collections ?? {});
  if (update.settings !== undefined) j.settings = update.settings;
  // not a local change: no listeners
  const limit = Date.now() - TOMBSTONE_DAYS * 86_400_000;
  for (const map of [j.books, j.collections])
    for (const [id, s] of Object.entries(map)) if (s.deleted && s.at < limit) delete map[id];
  try {
    localStorage.setItem(KEY, JSON.stringify(j));
  } catch {
    /* ignore */
  }
}

/** Tests only. */
export function _resetJournal() {
  cache = { books: {}, collections: {}, settings: 0 };
  last = 0;
}
