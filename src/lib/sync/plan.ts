// What a synchronisation has to do, worked out without touching anything (pure, tested).
//
// The shared folder holds, besides the files of the books and of the covers, one small state file
// per device ("devices/<id>.json"): each device writes only its own, so two devices never write the
// same file. For every book and collection the newest copy wins (by its change time); a deletion
// is a copy too (a tombstone), so a deleted book is deleted everywhere instead of coming back.
import type { BookMeta, Collection } from "@/lib/library/types";

export interface BookRecord {
  at: number;
  deleted?: true | undefined;
  meta?: BookMeta | undefined;
  /** cover files of this book in the folder (see coverFile) */
  covers?: string[] | undefined;
}

export interface CollectionRecord {
  at: number;
  deleted?: true | undefined;
  data?: Collection | undefined;
  covers?: string[] | undefined;
}

export interface SyncedSettings {
  at: number;
  value: unknown;
}

export interface DeviceState {
  v: 1;
  device: string;
  /** shown in the app: "iPhone", "iPad"… */
  name: string;
  savedAt: number;
  books: Record<string, BookRecord>;
  collections: Record<string, CollectionRecord>;
  settings?: SyncedSettings | undefined;
  /** hidden books (encrypted), only from devices that synchronise them */
  hidden?: Record<string, HiddenStamp> | undefined;
}

export interface LocalState {
  books: Record<string, BookRecord>;
  collections: Record<string, CollectionRecord>;
  settings?: SyncedSettings | undefined;
}

/** what is in the folder */
export interface FolderContent {
  /** ids of the books whose file is in the folder */
  bookFiles: Set<string>;
  /** names of the cover files */
  coverFiles: Set<string>;
}

export interface Plan {
  /** books to bring here (their file is in the folder) */
  importBooks: { id: string; record: BookRecord }[];
  /** books that are here: take the newer details (and covers) */
  updateBooks: { id: string; record: BookRecord; covers: boolean }[];
  deleteBooks: { id: string; at: number }[];
  /** books of this device whose file is not yet in the folder */
  uploadBooks: string[];
  /** books whose covers this device has to put in the folder */
  uploadCovers: string[];
  /** files in the folder of books deleted everywhere */
  removeBookFiles: string[];
  applyCollections: { id: string; record: CollectionRecord; covers: boolean }[];
  deleteCollections: { id: string; at: number }[];
  uploadCollectionCovers: string[];
  settings?: SyncedSettings | undefined;
  /** what this device publishes after the synchronisation */
  merged: LocalState;
}

/** The "signature" of the covers of a book: it changes whenever one of them changes. */
export function coverSignature(m: BookMeta): string {
  return `${m.coverRev ?? 0}-${m.coverVersion ?? 0}-${m.hasCover ? 1 : 0}`;
}

/** Name of a cover file: book, signature, and which cover ("main", "orig" or a view id). */
export function coverFile(bookId: string, signature: string, scope: string): string {
  return `${bookId}.${signature}.${scope.replace(/[^A-Za-z0-9_-]/g, "_")}.img`;
}

export function collectionCoverFile(id: string, rev: number): string {
  return `col.${id}.${rev}.img`;
}

const pick = <T extends { at: number }>(local: T | undefined, remotes: (T | undefined)[]) => {
  let best: T | undefined = local;
  let fromRemote = false;
  for (const r of remotes) {
    if (r && (!best || r.at > best.at)) {
      best = r;
      fromRemote = true;
    }
  }
  return { best, fromRemote };
};

const sameCovers = (a?: BookMeta, b?: BookMeta) =>
  !!a && !!b && coverSignature(a) === coverSignature(b);

export function planSync(local: LocalState, remotes: DeviceState[], folder: FolderContent): Plan {
  const plan: Plan = {
    importBooks: [],
    updateBooks: [],
    deleteBooks: [],
    uploadBooks: [],
    uploadCovers: [],
    removeBookFiles: [],
    applyCollections: [],
    deleteCollections: [],
    uploadCollectionCovers: [],
    merged: { books: {}, collections: {} },
  };

  // ---- books
  const ids = new Set([
    ...Object.keys(local.books),
    ...remotes.flatMap((r) => Object.keys(r.books)),
  ]);
  for (const id of ids) {
    const mine = local.books[id];
    const { best, fromRemote } = pick(
      mine,
      remotes.map((r) => r.books[id]),
    );
    if (!best) continue;
    const hasFile = folder.bookFiles.has(id);

    if (!fromRemote) {
      // the copy of this device is the newest
      plan.merged.books[id] = best;
      if (best.deleted) {
        if (hasFile) plan.removeBookFiles.push(id);
        continue;
      }
      if (!hasFile) plan.uploadBooks.push(id);
      const covers = best.covers ?? [];
      if (best.meta?.hasCover && (!covers.length || covers.some((c) => !folder.coverFiles.has(c))))
        plan.uploadCovers.push(id);
      continue;
    }

    // another device has the newest copy
    if (best.deleted) {
      plan.merged.books[id] = best;
      if (mine && !mine.deleted) plan.deleteBooks.push({ id, at: best.at });
      if (hasFile) plan.removeBookFiles.push(id);
      continue;
    }
    if (!mine || mine.deleted) {
      if (hasFile) {
        plan.importBooks.push({ id, record: best });
        plan.merged.books[id] = best;
      } else if (mine) {
        // the file is not there yet: keep what this device knows, try again next time
        plan.merged.books[id] = mine;
      } else plan.merged.books[id] = best;
      continue;
    }
    const covers = !sameCovers(mine.meta, best.meta) && !!best.meta?.hasCover;
    plan.updateBooks.push({ id, record: best, covers });
    plan.merged.books[id] = best;
  }

  // ---- collections
  const cids = new Set([
    ...Object.keys(local.collections),
    ...remotes.flatMap((r) => Object.keys(r.collections)),
  ]);
  for (const id of cids) {
    const mine = local.collections[id];
    const { best, fromRemote } = pick(
      mine,
      remotes.map((r) => r.collections[id]),
    );
    if (!best) continue;
    plan.merged.collections[id] = best;
    if (!fromRemote) {
      const covers = best.covers ?? [];
      if (
        !best.deleted &&
        best.data?.hasCover &&
        (!covers.length || covers.some((c) => !folder.coverFiles.has(c)))
      )
        plan.uploadCollectionCovers.push(id);
      continue;
    }
    if (best.deleted) {
      if (mine && !mine.deleted) plan.deleteCollections.push({ id, at: best.at });
      continue;
    }
    const covers =
      !!best.data?.hasCover && (mine?.data?.coverRev ?? -1) !== (best.data?.coverRev ?? 0);
    plan.applyCollections.push({ id, record: best, covers });
  }

  // ---- settings
  const s = pick(
    local.settings,
    remotes.map((r) => r.settings),
  );
  plan.merged.settings = s.best;
  if (s.fromRemote && s.best) plan.settings = s.best;

  return plan;
}

// ---- hidden books (only between devices that chose to synchronise them) ----------------------

export interface HiddenStamp {
  at: number;
  deleted?: true | undefined;
}

export interface HiddenPlan {
  /** encrypted items to take from the folder (new or newer) */
  download: string[];
  /** items deleted on another device */
  deleteLocal: string[];
  /** items of this device to put in the folder (new or changed since last time) */
  upload: string[];
  /** items deleted everywhere: their file goes */
  removeRemote: string[];
  merged: Record<string, HiddenStamp>;
}

export function planHidden(
  local: Record<string, HiddenStamp>,
  remotes: Record<string, HiddenStamp>[],
  inFolder: Set<string>,
  /** when this device last uploaded each item */
  uploaded: Record<string, number>,
): HiddenPlan {
  const plan: HiddenPlan = {
    download: [],
    deleteLocal: [],
    upload: [],
    removeRemote: [],
    merged: {},
  };
  const ids = new Set([...Object.keys(local), ...remotes.flatMap((r) => Object.keys(r))]);
  for (const id of ids) {
    const mine = local[id];
    const { best, fromRemote } = pick(
      mine,
      remotes.map((r) => r[id]),
    );
    if (!best) continue;
    plan.merged[id] = best;
    if (best.deleted) {
      if (fromRemote && mine && !mine.deleted) plan.deleteLocal.push(id);
      if (inFolder.has(id)) plan.removeRemote.push(id);
      continue;
    }
    if (fromRemote) {
      if (inFolder.has(id)) plan.download.push(id);
      else if (mine && !mine.deleted) plan.merged[id] = mine; // not arrived yet
      continue;
    }
    if (!inFolder.has(id) || (uploaded[id] ?? 0) < best.at) plan.upload.push(id);
  }
  return plan;
}
