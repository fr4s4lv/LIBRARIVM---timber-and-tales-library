// Books on request: on this device the books of the shared folder can stay in the folder until
// they are opened (only their details and covers arrive), and a download can be removed again,
// by hand or by itself after a while. All of this belongs to this device only: it never travels.
import { useSyncExternalStore } from "react";

export type DownloadMode = "all" | "demand";
export type EvictAfter = "1d" | "3d" | "1w" | "1m" | "never";
export const EVICT_CHOICES: EvictAfter[] = ["1d", "3d", "1w", "1m", "never"];

const DAY = 24 * 60 * 60 * 1000;
export const EVICT_MS: Record<EvictAfter, number> = {
  "1d": DAY,
  "3d": 3 * DAY,
  "1w": 7 * DAY,
  "1m": 30 * DAY,
  never: Infinity,
};

export interface OnDemandState {
  mode: DownloadMode;
  evictAfter: EvictAfter;
  /** books whose file is only in the shared folder */
  remote: string[];
  /** books kept on this device whatever happens */
  pinned: string[];
  /** books lightened by hand: they stay in the folder even when this device downloads all */
  manual: string[];
  /** when the file of a book was last downloaded here */
  fetchedAt: Record<string, number>;
  /** books being downloaded now (not saved) */
  downloading: string[];
}

const KEY = "librarium:ondemand:v1";
const EMPTY: OnDemandState = {
  mode: "all",
  evictAfter: "1w",
  remote: [],
  pinned: [],
  manual: [],
  fetchedAt: {},
  downloading: [],
};

function load(): OnDemandState {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<OnDemandState> | null;
    if (!raw) return EMPTY;
    return {
      mode: raw.mode === "demand" ? "demand" : "all",
      evictAfter: EVICT_CHOICES.includes(raw.evictAfter as EvictAfter)
        ? (raw.evictAfter as EvictAfter)
        : "1w",
      remote: Array.isArray(raw.remote) ? raw.remote : [],
      pinned: Array.isArray(raw.pinned) ? raw.pinned : [],
      manual: Array.isArray(raw.manual) ? raw.manual : [],
      fetchedAt: raw.fetchedAt && typeof raw.fetchedAt === "object" ? raw.fetchedAt : {},
      downloading: [],
    };
  } catch {
    return EMPTY;
  }
}

let state: OnDemandState | null = null;
const listeners = new Set<() => void>();

function current(): OnDemandState {
  if (!state) state = typeof localStorage === "undefined" ? EMPTY : load();
  return state;
}

function save(next: OnDemandState) {
  state = next;
  try {
    const { downloading: _d, ...kept } = next;
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    /* storage full or unavailable: kept in memory */
  }
  for (const l of listeners) l();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function getOnDemand(): OnDemandState {
  return current();
}

export function useOnDemand(): OnDemandState {
  return useSyncExternalStore(subscribe, current, () => EMPTY);
}

const toggle = (list: string[], id: string, on: boolean) =>
  on ? (list.includes(id) ? list : [...list, id]) : list.filter((x) => x !== id);

export function setDownloadMode(mode: DownloadMode) {
  save({ ...current(), mode });
}

export function setEvictAfter(evictAfter: EvictAfter) {
  save({ ...current(), evictAfter });
}

export function isRemote(id: string): boolean {
  return current().remote.includes(id);
}

export function isPinned(id: string): boolean {
  return current().pinned.includes(id);
}

export function setPinned(id: string, on: boolean) {
  const s = current();
  save({ ...s, pinned: toggle(s.pinned, id, on) });
}

/**
 * The file of the book is now only in the folder (true) or here too (false); `byHand`: removed
 * by the user, so it stays in the folder even when this device downloads all.
 */
export function markRemote(id: string, on: boolean, byHand = false) {
  const s = current();
  const fetchedAt = { ...s.fetchedAt };
  if (on) delete fetchedAt[id];
  else fetchedAt[id] = Date.now();
  const manual = on
    ? byHand
      ? toggle(s.manual, id, true)
      : s.manual
    : toggle(s.manual, id, false);
  save({ ...s, remote: toggle(s.remote, id, on), manual, fetchedAt });
}

export function setDownloading(id: string, on: boolean) {
  const s = current();
  save({ ...s, downloading: toggle(s.downloading, id, on) });
}

/** forgets the books that are no longer in the library */
export function pruneOnDemand(known: Set<string>) {
  const s = current();
  const keep = (l: string[]) => l.filter((id) => known.has(id));
  const fetchedAt = Object.fromEntries(Object.entries(s.fetchedAt).filter(([id]) => known.has(id)));
  if (
    keep(s.remote).length === s.remote.length &&
    keep(s.pinned).length === s.pinned.length &&
    keep(s.manual).length === s.manual.length &&
    Object.keys(fetchedAt).length === Object.keys(s.fetchedAt).length
  )
    return;
  save({
    ...s,
    remote: keep(s.remote),
    pinned: keep(s.pinned),
    manual: keep(s.manual),
    fetchedAt,
  });
}

// ---- the download itself, done by the synchronisation (registered by engine.ts) ----------------

type Fetcher = (id: string) => Promise<Blob | null>;
let fetcher: Fetcher | null = null;
export function setRemoteFetcher(f: Fetcher) {
  fetcher = f;
}

/** The file of a book that is only in the folder, downloaded now (null: not possible now). */
export async function fetchIfRemote(id: string): Promise<Blob | null> {
  if (!isRemote(id)) return null;
  // the synchronisation registers the download when it loads
  if (!fetcher) await import("./engine");
  return fetcher ? fetcher(id) : null;
}

/** the book open in the reader: never removed while it is read */
let openNow: string | null = null;
export function setOpenBook(id: string | null) {
  openNow = id;
}
export function openBook(): string | null {
  return openNow;
}

/**
 * Whether the download of a book may go by itself: on request, after the chosen time since it
 * was last opened (or downloaded), unless it is kept here, being read (begun and not finished)
 * or open now. `inFolder` and `changedHere` are checked by the caller.
 */
export function evictable(
  book: {
    id: string;
    addedAt: number;
    lastOpenedAt?: number | undefined;
    progress?: { fraction?: number | undefined } | undefined;
  },
  s: OnDemandState,
  now: number,
): boolean {
  if (s.mode !== "demand" || s.evictAfter === "never") return false;
  if (s.remote.includes(book.id) || s.pinned.includes(book.id) || openNow === book.id) return false;
  const f = book.progress?.fraction ?? 0;
  if (f > 0 && f < 0.99) return false;
  const last = Math.max(book.lastOpenedAt ?? 0, s.fetchedAt[book.id] ?? 0, book.addedAt);
  return now - last >= EVICT_MS[s.evictAfter];
}
