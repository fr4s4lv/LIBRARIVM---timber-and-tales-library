// Synchronisation through a shared folder (iCloud Drive, Google Drive, OneDrive, Mega…).
//
// Folder layout:
//   devices/<device id>.json   what each device knows (books, collections, settings) — see plan.ts
//   books/<book id>.<ext>      the files of the books
//   covers/<…>.img             the covers (their names change whenever a cover changes)
// It runs when the app starts, when it comes back to the front, and a few seconds after a change.
import { useSyncExternalStore } from "react";
import {
  deleteBookFile,
  getBookFile,
  getCover,
  getOriginalFile,
  putBookFile,
  putCover,
} from "@/lib/library/db";
import {
  evictable,
  getOnDemand,
  isRemote,
  markRemote,
  pruneOnDemand,
  setDownloading,
  setRemoteFetcher,
} from "./ondemand";
import {
  applySyncedBook,
  applySyncedBookDelete,
  applySyncedCollection,
  applySyncedCollectionDelete,
  collectionCoverKey,
  coverKey,
  dropCoverUrl,
  getLibrarySnapshot,
  initLibrary,
  refreshCovers,
} from "@/lib/library/store";
import type { BookMeta } from "@/lib/library/types";
import { replaceSyncedSettings, syncedSettingsValue } from "@/lib/settings";
import {
  adoptNewer,
  boxHeadsLocal,
  configAt,
  configForBox,
  SLOTS,
  type Slot,
  dropItem,
  exportItem,
  hiddenItemIds,
  hiddenStamps,
  hiddenSyncOn,
  importItem,
  itemNames,
  onVaultChange,
  openPrivateKey,
  reloadOpenSection,
  setHiddenStamp,
  setItemNames,
  setRemoteVaultSource,
  type BoxContent,
} from "@/lib/library/vault";
import {
  b64,
  BOX_SIZE,
  boxHeads,
  boxKey,
  makeBox,
  openBox,
  openBoxWithSecret,
  randomBytes,
  unwrapFile,
  wrapFile,
} from "@/lib/library/vault-crypto";
import { sharedFolder, type SharedFolder } from "./folder";
import { getJournal, onJournalChange, setStamps, withoutTouching } from "./journal";
import {
  collectionCoverFile,
  coverFile,
  coverSignature,
  planHidden,
  planSync,
  type DeviceState,
  type LocalState,
} from "./plan";

const DEVICE_KEY = "librarium:sync:device";
const PUBLISHED_KEY = "librarium:sync:published";
const LAST_KEY = "librarium:sync:last";

// ---- status shown in Options ------------------------------------------------------------------

export interface SyncStatus {
  available: boolean;
  linked: boolean;
  folderName?: string | undefined;
  busy: boolean;
  lastAt?: number | undefined;
  error?: string | undefined;
  /** other devices that share the folder */
  devices: { name: string; savedAt: number }[];
  /** the hidden books here have their own password, different from the folder's */
  hiddenConflict?: boolean | undefined;
}

let status: SyncStatus = { available: false, linked: false, busy: false, devices: [] };
const listeners = new Set<() => void>();
function setStatus(patch: Partial<SyncStatus>) {
  status = { ...status, ...patch };
  listeners.forEach((l) => l());
}
export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => status,
    () => status,
  );
}

// ---- this device ------------------------------------------------------------------------------

function guessName(): string {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iPad";
  if (/iPhone/.test(ua)) return "iPhone";
  if (/Macintosh/.test(ua)) return "Mac";
  if (/Android/.test(ua)) return "Android";
  return "Browser";
}

function device(): { id: string; name: string } {
  try {
    const saved = JSON.parse(localStorage.getItem(DEVICE_KEY) ?? "null") as {
      id: string;
      name: string;
    } | null;
    if (saved?.id) return saved;
  } catch {
    /* new one below */
  }
  const d = { id: crypto.randomUUID(), name: guessName() };
  localStorage.setItem(DEVICE_KEY, JSON.stringify(d));
  return d;
}

/** cover files this device put in the folder, per book (and per collection) */
interface Published {
  books: Record<string, { sig: string; covers: string[] }>;
  collections: Record<string, { rev: number; covers: string[] }>;
  /** hidden book → change time of the copy put in the folder */
  hidden?: Record<string, number>;
}
function published(): Published {
  try {
    const p = JSON.parse(localStorage.getItem(PUBLISHED_KEY) ?? "null") as Published | null;
    return { books: p?.books ?? {}, collections: p?.collections ?? {}, hidden: p?.hidden ?? {} };
  } catch {
    return { books: {}, collections: {} };
  }
}
function savePublished(p: Published) {
  localStorage.setItem(PUBLISHED_KEY, JSON.stringify(p));
}

// ---- helpers ----------------------------------------------------------------------------------

const ext = (meta: BookMeta) => {
  const m = /\.([A-Za-z0-9]{1,8})$/.exec(meta.fileName);
  return m ? m[1]!.toLowerCase() : "bin";
};
const bookPath = (meta: BookMeta) => `books/${meta.id}.${ext(meta)}`;
const MIME: Record<string, string> = {
  epub: "application/epub+zip",
  pdf: "application/pdf",
  txt: "text/plain",
  html: "text/html",
  fb2: "application/x-fictionbook+xml",
  cbz: "application/vnd.comicbook+zip",
};

/** the cover keys a book may have here: main, saved original, per-view choices */
function coverScopes(meta: BookMeta): { scope: string; key: string }[] {
  return [
    { scope: "main", key: meta.id },
    { scope: "orig", key: coverKey(meta.id, "orig") },
    ...Object.keys(meta.coverOverrides ?? {}).map((sc) => ({
      scope: sc,
      key: coverKey(meta.id, sc),
    })),
  ];
}
/** cover file name → the key it is stored under here */
function keyOfCoverFile(meta: BookMeta, file: string): string | null {
  const scope = file.split(".")[2];
  const found = coverScopes(meta).find((s) => s.scope.replace(/[^A-Za-z0-9_-]/g, "_") === scope);
  return found?.key ?? null;
}

function buildLocal(pub: Published): LocalState {
  const { books, collections } = getLibrarySnapshot();
  const j = getJournal();
  const local: LocalState = { books: {}, collections: {} };
  for (const meta of books) {
    if (meta.hidden) continue;
    const p = pub.books[meta.id];
    local.books[meta.id] = {
      at: j.books[meta.id]?.at ?? meta.addedAt,
      meta,
      covers: p && p.sig === coverSignature(meta) ? p.covers : undefined,
    };
  }
  for (const [id, s] of Object.entries(j.books))
    if (s.deleted && !local.books[id]) local.books[id] = { at: s.at, deleted: true };
  for (const c of collections) {
    const p = pub.collections[c.id];
    local.collections[c.id] = {
      at: j.collections[c.id]?.at ?? c.createdAt,
      data: c,
      covers: p && p.rev === (c.coverRev ?? 0) ? p.covers : undefined,
    };
  }
  for (const [id, s] of Object.entries(j.collections))
    if (s.deleted && !local.collections[id]) local.collections[id] = { at: s.at, deleted: true };
  local.settings = { at: j.settings, value: syncedSettingsValue() };
  return local;
}

async function readDevices(f: SharedFolder, me: string): Promise<DeviceState[]> {
  const out: DeviceState[] = [];
  for (const e of await f.list("devices")) {
    if (e.dir || !e.name.endsWith(".json") || e.name === `${me}.json`) continue;
    try {
      const text = await f.readText(`devices/${e.name}`);
      const d = text ? (JSON.parse(text) as DeviceState) : null;
      if (d?.v === 1 && d.books && d.collections) out.push(d);
    } catch {
      /* a file being written right now: next time */
    }
  }
  return out;
}

/** the covers of a book from the folder; false if one of them is not there (yet) */
async function downloadCovers(f: SharedFolder, meta: BookMeta, files: string[]): Promise<boolean> {
  let all = true;
  for (const file of files) {
    const key = keyOfCoverFile(meta, file);
    if (!key) continue;
    const blob = await f.readFile(`covers/${file}`, "image/jpeg").catch(() => null);
    if (blob) {
      await putCover(key, blob);
      dropCoverUrl(key);
    } else all = false;
  }
  return all;
}

// A cover can arrive after the details of its book (the cloud copies the small files first):
// the book is updated at once, and its cover is asked for again at the next synchronisations,
// until it is there (or after a good number of tries, if it was removed from the folder).
const PENDING_COVERS_KEY = "librarium:sync:pending-covers";
type PendingCovers = Record<string, { sig: string; files: string[]; tries: number }>;
function pendingCovers(): PendingCovers {
  try {
    return (JSON.parse(localStorage.getItem(PENDING_COVERS_KEY) ?? "null") as PendingCovers) ?? {};
  } catch {
    return {};
  }
}
function savePendingCovers(p: PendingCovers) {
  try {
    if (Object.keys(p).length) localStorage.setItem(PENDING_COVERS_KEY, JSON.stringify(p));
    else localStorage.removeItem(PENDING_COVERS_KEY);
  } catch {
    /* pazienza */
  }
}
function markCovers(meta: BookMeta, files: string[], ok: boolean) {
  const p = pendingCovers();
  if (ok || !files.length) delete p[meta.id];
  else p[meta.id] = { sig: coverSignature(meta), files, tries: 0 };
  savePendingCovers(p);
}
async function retryPendingCovers(f: SharedFolder, coverFiles: Set<string>) {
  const p = pendingCovers();
  const ids = Object.keys(p);
  if (!ids.length) return;
  const books = getLibrarySnapshot().books;
  for (const id of ids) {
    const want = p[id]!;
    const meta = books.find((b) => b.id === id);
    // the book changed cover again, or is gone: nothing to wait for
    if (!meta || coverSignature(meta) !== want.sig || want.tries >= 20) {
      delete p[id];
      continue;
    }
    if (!want.files.every((n) => coverFiles.has(n))) {
      want.tries++;
      continue;
    }
    if (await downloadCovers(f, meta, want.files)) {
      delete p[id];
      // the same cover again, now complete: the shelves draw it again
      refreshCovers(coverScopes(meta).map((s) => s.key));
    } else want.tries++;
  }
  savePendingCovers(p);
}

async function uploadCovers(
  f: SharedFolder,
  meta: BookMeta,
  coverFiles: Set<string>,
): Promise<string[]> {
  const sig = coverSignature(meta);
  const names: string[] = [];
  for (const { scope, key } of coverScopes(meta)) {
    const blob = await getCover(key);
    if (!blob) continue;
    const name = coverFile(meta.id, sig, scope);
    if (!coverFiles.has(name)) await f.writeFile(`covers/${name}`, blob);
    names.push(name);
  }
  // older covers of this book are no longer needed
  for (const old of coverFiles)
    if (old.startsWith(`${meta.id}.`) && !names.includes(old))
      await f.remove(`covers/${old}`).catch(() => undefined);
  return names;
}

// ---- hidden books ----------------------------------------------------------------------------
//
// They live in "cache.rtfd": Mac, iPhone and iPad show it as a single document that cannot be
// opened. Inside, only files of random bytes with random names: one "box" per device (the list of
// its hidden books and the password data, encrypted) and the encrypted books. EVERY device linked
// to the folder writes a box and a few decoy files, also when it has no hidden books, so the
// folder looks the same for everybody. Nothing about the hidden books is in "devices".
// The hidden books are synchronised only while their section is open (the key is needed).

const HIDDEN_DIR = "cache.rtfd";
const OWN_BOX = "librarium:sync:boxName";
const DECOYS = "librarium:sync:decoys";

const randomName = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("") + ".dat";

/** every device keeps one box per slot (eight), real or random, so all devices look the same */
function ownBoxName(slot: Slot): string {
  const key = slot === "a" ? OWN_BOX : `${OWN_BOX}:${slot}`;
  let n = localStorage.getItem(key);
  if (!n) {
    n = randomName();
    localStorage.setItem(key, n);
  }
  return n;
}
const ownBoxNames = () => new Set(SLOTS.map(ownBoxName));

const asBlob = (b: Uint8Array) => new Blob([b as BlobPart], { type: "application/octet-stream" });

/** the boxes and the decoys of this device */
async function ensureDecoys(f: SharedFolder, present: Set<string>) {
  for (const slot of SLOTS) {
    const name = ownBoxName(slot);
    const unused = !hiddenSyncOn(slot) || !configForBox(slot);
    if (!present.has(name) || (unused && Math.random() < 0.25))
      await f.writeFile(`${HIDDEN_DIR}/${name}`, asBlob(randomBytes(BOX_SIZE)));
  }
  if (!localStorage.getItem(DECOYS)) {
    for (let i = 0; i < 3; i++) {
      const size = 150_000 + Math.floor(Math.random() * 3_500_000);
      await f.writeFile(`${HIDDEN_DIR}/${randomName()}`, asBlob(randomBytes(size)));
    }
    localStorage.setItem(DECOYS, "1");
  }
}

async function readBytes(f: SharedFolder, path: string): Promise<Uint8Array | null> {
  const blob = await f.readFile(path, "application/octet-stream");
  return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
}

/** the boxes of the other devices (files whose size is a multiple of BOX_SIZE) */
async function boxFiles(f: SharedFolder): Promise<string[]> {
  const own = ownBoxNames();
  return (await f.list(HIDDEN_DIR))
    .filter(
      (e) =>
        !e.dir &&
        e.size > 0 &&
        e.size % BOX_SIZE === 0 &&
        e.size <= 16 * BOX_SIZE &&
        !own.has(e.name),
    )
    .map((e) => e.name);
}

async function syncHidden(f: SharedFolder, pub: Published): Promise<void> {
  const entries = (await f.list(HIDDEN_DIR)).filter((e) => !e.dir);
  const present = new Set(entries.map((e) => e.name));
  await ensureDecoys(f, present);
  const open = openPrivateKey();
  if (!open || !hiddenSyncOn(open.slot)) return;
  const { slot, key: pk } = open;

  const key = await boxKey(pk);
  const remotes: BoxContent[] = [];
  for (const name of await boxFiles(f)) {
    const bytes = await readBytes(f, `${HIDDEN_DIR}/${name}`);
    const content = bytes ? await openBox<BoxContent>(key, bytes) : null;
    if (!content || !bytes) continue; // a decoy, or the box of another section
    remotes.push(content);
    adoptNewer(slot, content, boxHeads(bytes));
  }

  // hidden books from before the synchronisation have no change time yet
  const local = hiddenStamps(slot);
  for (const id of await hiddenItemIds(slot))
    if (!local[id]) {
      const first = { at: 1 };
      local[id] = first;
      setHiddenStamp(slot, id, first);
    }
  // a book both in the library and among the hidden ones (shown again on another device while
  // this one was not told): the newer of the two wins
  const journal = getJournal();
  let reconciled = false;
  for (const b of getLibrarySnapshot().books) {
    const st = local[b.id];
    const libAt = journal.books[b.id]?.at ?? 0;
    if (b.hidden || !st || st.deleted || libAt <= st.at) continue;
    await dropItem(slot, b.id);
    reconciled = true;
    const gone = { at: libAt, deleted: true as const };
    local[b.id] = gone;
    setHiddenStamp(slot, b.id, gone);
  }
  const names = itemNames(slot);
  for (const r of remotes)
    for (const [id, it] of Object.entries(r.items)) if (it.name && !names[id]) names[id] = it.name;
  const inFolder = new Set(Object.keys(names).filter((id) => present.has(names[id]!)));
  const all = pub.hidden ?? (pub.hidden = {});
  const uploaded: Record<string, number> = {};
  for (const [kk, v] of Object.entries(all))
    if (kk.startsWith(`${slot}:`)) uploaded[kk.slice(2)] = v;
  const plan = planHidden(
    local,
    remotes.map((r) =>
      Object.fromEntries(
        Object.entries(r.items).map(([id, it]) => [id, { at: it.at, deleted: it.deleted }]),
      ),
    ),
    inFolder,
    uploaded,
  );
  for (const id of plan.download) {
    const bytes = await readBytes(f, `${HIDDEN_DIR}/${names[id]}`);
    const plain = bytes ? await unwrapFile(key, bytes) : null;
    if (!plain) continue;
    await importItem(slot, id, asBlob(plain));
    setHiddenStamp(slot, id, plan.merged[id]!);
    all[`${slot}:${id}`] = plan.merged[id]!.at;
  }
  for (const id of plan.deleteLocal) {
    await dropItem(slot, id);
    setHiddenStamp(slot, id, plan.merged[id]!);
  }
  for (const id of plan.upload) {
    const blob = await exportItem(slot, id);
    if (!blob) continue;
    const name = names[id] ?? (names[id] = randomName());
    await f.writeFile(
      `${HIDDEN_DIR}/${name}`,
      asBlob(await wrapFile(key, new Uint8Array(await blob.arrayBuffer()))),
    );
    all[`${slot}:${id}`] = local[id]!.at;
  }
  for (const id of plan.removeRemote) {
    if (names[id]) await f.remove(`${HIDDEN_DIR}/${names[id]}`).catch(() => undefined);
    delete all[`${slot}:${id}`];
  }
  setItemNames(slot, names);

  // this device's box for this section: the list (with the file names) and the password data
  const config = configForBox(slot);
  const heads = boxHeadsLocal(slot);
  if (config && heads) {
    const items: BoxContent["items"] = {};
    for (const [id, st] of Object.entries(plan.merged))
      items[id] = { ...st, name: st.deleted ? undefined : names[id] };
    const content: BoxContent = { v: 1, at: configAt(slot), config, key: b64(pk), items };
    await f.writeFile(
      `${HIDDEN_DIR}/${ownBoxName(slot)}`,
      asBlob(await makeBox(key, heads, content)),
    );
  }

  // the older layout (before update 24) had readable names: it goes
  for (const e of await f.list("hidden")) await f.remove(`hidden/${e.name}`).catch(() => undefined);

  if (reconciled || plan.download.length || plan.deleteLocal.length) await reloadOpenSection();
}

// ---- the synchronisation ----------------------------------------------------------------------

let running: Promise<void> | null = null;
let again = false;

/** Synchronises now (or right after the one in progress). */
export function syncNow(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await syncOnce();
      } while (again);
    } finally {
      running = null;
    }
  })();
  return running;
}

async function syncOnce() {
  const f = sharedFolder();
  if (!f) return setStatus({ available: false });
  const st = await f.status().catch(() => ({ linked: false, name: undefined }));
  setStatus({ available: true, linked: st.linked, folderName: st.name });
  if (!st.linked) return;
  setStatus({ busy: true, error: undefined });
  try {
    await initLibrary();
    const me = device();
    const pub = published();
    const remotes = await readDevices(f, me.id);
    const bookEntries = await f.list("books");
    const bookFileName = new Map<string, string>();
    for (const e of bookEntries)
      if (!e.dir) bookFileName.set(e.name.replace(/\.[^.]+$/, ""), e.name);
    const coverFiles = new Set((await f.list("covers")).filter((e) => !e.dir).map((e) => e.name));
    await retryPendingCovers(f, coverFiles);
    const local = buildLocal(pub);
    const plan = planSync(local, remotes, { bookFiles: new Set(bookFileName.keys()), coverFiles });

    // settings
    if (plan.settings) {
      const s = plan.settings;
      await withoutTouching(async () => replaceSyncedSettings(s.value));
      setStamps({ settings: s.at });
    }

    // collections
    for (const { id, at } of plan.deleteCollections) {
      await applySyncedCollectionDelete(id);
      setStamps({ collections: { [id]: { at, deleted: true } } });
    }

    // books
    for (const { id, at } of plan.deleteBooks) {
      await applySyncedBookDelete(id);
      setStamps({ books: { [id]: { at, deleted: true } } });
    }
    for (const { id, record, covers } of plan.updateBooks) {
      const meta = record.meta!;
      if (covers)
        markCovers(meta, record.covers ?? [], await downloadCovers(f, meta, record.covers ?? []));
      await applySyncedBook({ ...meta, hidden: undefined });
      setStamps({ books: { [id]: { at: record.at } } });
      if (record.covers) pub.books[id] = { sig: coverSignature(meta), covers: record.covers };
    }
    const onRequest = getOnDemand().mode === "demand";
    for (const { id, record } of plan.importBooks) {
      const meta = record.meta!;
      const name = bookFileName.get(id);
      if (!name) continue;
      if (onRequest) {
        // only the details and the covers: the file stays in the folder until the book is opened
        markRemote(id, true);
      } else {
        const blob = await f.readFile(
          `books/${name}`,
          MIME[ext(meta)] ?? "application/octet-stream",
        );
        if (!blob) continue;
        await putBookFile(id, blob);
      }
      markCovers(meta, record.covers ?? [], await downloadCovers(f, meta, record.covers ?? []));
      await applySyncedBook({ ...meta, hidden: undefined });
      setStamps({ books: { [id]: { at: record.at } } });
      if (record.covers) pub.books[id] = { sig: coverSignature(meta), covers: record.covers };
    }

    // collections after the books, so that their book lists find them
    for (const { id, record, covers } of plan.applyCollections) {
      const data = record.data!;
      if (covers && record.covers?.[0]) {
        const blob = await f.readFile(`covers/${record.covers[0]}`, "image/jpeg");
        if (blob) {
          await putCover(collectionCoverKey(id), blob);
          dropCoverUrl(collectionCoverKey(id));
        }
      }
      await applySyncedCollection(data);
      setStamps({ collections: { [id]: { at: record.at } } });
    }

    // what this device brings: files, then covers
    const snapshot = getLibrarySnapshot();
    for (const id of plan.uploadBooks) {
      const meta = snapshot.books.find((b) => b.id === id);
      const blob = meta ? await getBookFile(id) : undefined;
      if (meta && blob) await f.writeFile(bookPath(meta), blob);
    }
    for (const id of plan.uploadCovers) {
      const meta = snapshot.books.find((b) => b.id === id);
      if (!meta) continue;
      const names = await uploadCovers(f, meta, coverFiles);
      pub.books[id] = { sig: coverSignature(meta), covers: names };
      const rec = plan.merged.books[id];
      if (rec) rec.covers = names;
    }
    for (const id of plan.uploadCollectionCovers) {
      const c = snapshot.collections.find((x) => x.id === id);
      const blob = c ? await getCover(collectionCoverKey(id)) : undefined;
      if (!c || !blob) continue;
      const name = collectionCoverFile(id, c.coverRev ?? 0);
      await f.writeFile(`covers/${name}`, blob);
      pub.collections[id] = { rev: c.coverRev ?? 0, covers: [name] };
      const rec = plan.merged.collections[id];
      if (rec) rec.covers = [name];
    }

    // books on request: everything here again when this device downloads all; otherwise the
    // downloads not opened for the chosen time go (the file stays in the folder)
    await settleDownloads(f, new Set(bookFileName.keys()));

    // files of books deleted everywhere
    for (const id of plan.removeBookFiles) {
      const name = bookFileName.get(id);
      if (name) await f.remove(`books/${name}`).catch(() => undefined);
      for (const c of coverFiles)
        if (c.startsWith(`${id}.`)) await f.remove(`covers/${c}`).catch(() => undefined);
      delete pub.books[id];
    }
    await syncHidden(f, pub);
    savePublished(pub);

    // what this device knows now, for the others
    const state: DeviceState = {
      v: 1,
      device: me.id,
      name: me.name,
      savedAt: Date.now(),
      books: plan.merged.books,
      collections: plan.merged.collections,
      settings: plan.merged.settings,
    };
    // strip what does not need to travel
    for (const r of Object.values(state.books))
      if (r.meta) r.meta = { ...r.meta, hidden: undefined };
    // written only when it says something new (the regular looks at the folder write nothing)
    const sum = checksum(JSON.stringify({ ...state, savedAt: 0 }));
    const there = (await f.list("devices")).some((e) => e.name === `${me.id}.json`);
    if (!there || localStorage.getItem(WRITTEN_KEY) !== sum) {
      await f.writeText(`devices/${me.id}.json`, JSON.stringify(state));
      localStorage.setItem(WRITTEN_KEY, sum);
    }

    const lastAt = Date.now();
    localStorage.setItem(LAST_KEY, String(lastAt));
    setStatus({
      busy: false,
      lastAt,
      devices: remotes.map((r) => ({ name: r.name, savedAt: r.savedAt })),
    });
  } catch (e) {
    console.warn("sync failed", e);
    setStatus({ busy: false, error: e instanceof Error ? e.message : String(e) });
  }
}

// ---- books on request -------------------------------------------------------------------------

async function settleDownloads(f: SharedFolder, inFolder: Set<string>) {
  const snapshot = getLibrarySnapshot();
  pruneOnDemand(new Set(snapshot.books.map((b) => b.id)));
  const s = getOnDemand();
  if (s.mode === "all") {
    for (const id of s.remote) {
      // the books lightened by hand stay in the folder until they are opened
      if (!inFolder.has(id) || s.manual.includes(id)) continue;
      await downloadBook(f, id).catch(() => null);
    }
    return;
  }
  const now = Date.now();
  for (const b of snapshot.books) {
    if (b.hidden || b.engine === "diary" || !inFolder.has(b.id)) continue;
    if (!evictable(b, s, now)) continue;
    // a PDF changed on this device (annotations) is not in the folder as it is here: it stays
    if (await getOriginalFile(b.id)) continue;
    await deleteBookFile(b.id);
    markRemote(b.id, true);
  }
}

const inFlight = new Map<string, Promise<Blob | null>>();

function downloadBook(f: SharedFolder, id: string): Promise<Blob | null> {
  const pending = inFlight.get(id);
  if (pending) return pending;
  const run = (async () => {
    const meta = getLibrarySnapshot().books.find((b) => b.id === id);
    if (!meta) return null;
    setDownloading(id, true);
    try {
      const blob = await f.readFile(bookPath(meta), MIME[ext(meta)] ?? "application/octet-stream");
      if (!blob) return null;
      await putBookFile(id, blob);
      markRemote(id, false);
      return blob;
    } finally {
      setDownloading(id, false);
      inFlight.delete(id);
    }
  })();
  inFlight.set(id, run);
  return run;
}

/** Downloads now the file of a book that is only in the shared folder (null: not possible now). */
export async function fetchRemoteBook(id: string): Promise<Blob | null> {
  if (!isRemote(id)) return (await getBookFile(id)) ?? null;
  const f = sharedFolder();
  if (!f || !(await f.status().catch(() => ({ linked: false }))).linked) return null;
  return downloadBook(f, id).catch(() => null);
}
setRemoteFetcher(fetchRemoteBook);

export type RemoveDownloadResult = "done" | "notInFolder" | "changedHere" | "noFolder";

/**
 * Removes the file of a book from this device, keeping the book in the library: only when the
 * file is in the shared folder. A PDF changed here (annotations) needs `force`: the changes go.
 */
export async function removeDownload(id: string, force = false): Promise<RemoveDownloadResult> {
  if (isRemote(id)) return "done";
  const meta = getLibrarySnapshot().books.find((b) => b.id === id);
  if (!meta || meta.hidden || meta.engine === "diary") return "notInFolder";
  const f = sharedFolder();
  if (!f || !(await f.status().catch(() => ({ linked: false }))).linked) return "noFolder";
  const there = (await f.list("books")).some((e) => !e.dir && e.name === bookPath(meta).slice(6));
  if (!there) return "notInFolder";
  if (!force && (await getOriginalFile(id))) return "changedHere";
  await deleteBookFile(id);
  markRemote(id, true, true);
  return "done";
}

/** Downloads now the files of these books (from the selection); how many arrived. */
export async function downloadBooks(ids: string[]): Promise<number> {
  let n = 0;
  for (const id of ids) if (isRemote(id) && (await fetchRemoteBook(id))) n++;
  return n;
}

// ---- linking ----------------------------------------------------------------------------------

export async function chooseFolder(): Promise<boolean> {
  const f = sharedFolder();
  if (!f) return false;
  const picked = await f.pick();
  if (!picked) return false;
  setStatus({ linked: true, folderName: picked.name });
  await syncNow();
  return true;
}

export async function unlinkFolder() {
  const f = sharedFolder();
  await f?.unlink();
  localStorage.removeItem(PUBLISHED_KEY);
  localStorage.removeItem(WRITTEN_KEY);
  setStatus({ linked: false, folderName: undefined, devices: [], lastAt: undefined });
}

// ---- when it runs -----------------------------------------------------------------------------

// a new device opens the hidden books of the folder with the same password (or recovery key)
setRemoteVaultSource({
  tryOpen: async (secret, kind) => {
    const f = sharedFolder();
    if (!f || !(await f.status()).linked) return null;
    // all the boxes at once (each try is slow on purpose); the newest copy of the section wins
    const boxes = (
      await Promise.all(
        (await boxFiles(f)).map((name) => readBytes(f, `${HIDDEN_DIR}/${name}`).catch(() => null)),
      )
    ).filter((b): b is Uint8Array => !!b);
    const opened = await Promise.all(
      boxes.map((bytes) =>
        openBoxWithSecret<BoxContent>(bytes, secret, kind)
          .then((o) =>
            o?.content?.config?.pub ? { content: o.content, heads: boxHeads(bytes) } : null,
          )
          .catch(() => null),
      ),
    );
    let best: { content: BoxContent; heads: ReturnType<typeof boxHeads> } | null = null;
    for (const o of opened) if (o && (!best || o.content.at > best.content.at)) best = o;
    return best;
  },
  changed: () => void syncNow(),
});

const WRITTEN_KEY = "librarium:sync:written";
/** a short fingerprint of a text (FNV-1a), to know whether it changed */
function checksum(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${text.length}:${h.toString(16)}`;
}
let started = false;
let timer: ReturnType<typeof setTimeout> | undefined;

/** Called once the library is loaded. */
export function startSync() {
  if (started) return;
  started = true;
  const f = sharedFolder();
  setStatus({ available: !!f, lastAt: Number(localStorage.getItem(LAST_KEY)) || undefined });
  if (!f) return;
  void syncNow();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void syncNow();
  });
  // Mac and Windows: back to the window (it stays "visible" while another window is in front)
  let lastFocus = 0;
  window.addEventListener("focus", () => {
    if (Date.now() - lastFocus < 20_000) return;
    lastFocus = Date.now();
    void syncNow();
  });
  // with the app open and nothing touched, what the other devices did still arrives:
  // a look at the folder every minute and a half (only small files are read when nothing changed);
  // sooner while a cover is still on its way
  setInterval(() => {
    if (document.visibilityState === "visible") void syncNow();
  }, 90_000);
  setInterval(() => {
    if (document.visibilityState === "visible" && Object.keys(pendingCovers()).length)
      void syncNow();
  }, 20_000);
  // a change here: synchronise a little later (reading moves the progress often)
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void syncNow(), 12_000);
  };
  onJournalChange(later);
  onVaultChange(later);
}
