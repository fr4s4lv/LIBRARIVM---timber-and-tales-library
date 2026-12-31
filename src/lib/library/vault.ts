// The hidden books: encrypted stores of their own, opened with a password, the recovery key or
// Face ID. See vault-crypto.ts for the cryptography.
//
// There can be up to eight independent sections ("slots"), each with its own password: "cover"
// sections, created from inside another one, hold harmless books to show if someone insists on
// seeing the hidden books; "Hide" with a password that opens nothing creates a new one. From
// inside, every section looks the same and nothing tells whether others exist. A password opens
// only its own section, except for the main one (the first created): it can open all the others,
// whose keys are sealed for it (see sealForMain), and so the owner keeps control of every section.
//
// Nothing tells whether hidden books exist: a wrong password, a wrong recovery key and an empty
// section all look the same ("no hidden books"), every password is tried against every slot (so
// it takes the same time), and the help with the recovery key appears after 10 wrong tries in any case.
import { fetchIfRemote } from "@/lib/sync/ondemand";
import { useSyncExternalStore } from "react";
import { clear, createStore, del, entries, get, set, type UseStore } from "idb-keyval";
import { biometry } from "./biometry";
import { getBookFile, getCover, putBookFile, putBookMeta, putCollection, putCover } from "./db";
import {
  addRestoredBook,
  coverKey,
  getLibrarySnapshot,
  initLibrary,
  removeBook,
  setHiddenBooks,
  setHiddenHooks,
} from "./store";
import type { BookMeta } from "./types";
import {
  b64,
  boxKey,
  changePassword,
  createVault,
  decryptPart,
  fillerForMain,
  importPrivate,
  importPublic,
  newRecovery,
  newKeyPair,
  newRecoveryKey,
  normalizeRecoveryKey,
  openBookKey,
  openFromMain,
  openWithPassword,
  openWithRecoveryKey,
  PASSWORD_ROUNDS,
  randomHead,
  readMeta,
  RECOVERY_ROUNDS,
  rewriteMeta,
  rewriteFile,
  rewrapBook,
  sealBook,
  sealForMain,
  sealHead,
  unb64,
  type VaultConfig,
  type VaultItem,
} from "./vault-crypto";

export type Slot = "a" | "b" | "c" | "d" | "e" | "f" | "g" | "h";
export const SLOTS: Slot[] = ["a", "b", "c", "d", "e", "f", "g", "h"];

/** the first slot keeps the names of before (no migration needed) */
const k = (name: string, slot: Slot) =>
  slot === "a" ? `librarium:vault:${name}` : `librarium:vault:${name}:${slot}`;
const ATTEMPTS = "librarium:vault:attempts";
/** wrong tries after which the recovery key is offered */
export const RECOVERY_AFTER = 5;

const stores = new Map<Slot, UseStore>();
function store(slot: Slot): UseStore {
  let s = stores.get(slot);
  if (!s) {
    s = createStore(slot === "a" ? "librarium-vault" : `librarium-vault-${slot}`, "items");
    stores.set(slot, s);
  }
  return s;
}

/** the vault data of a slot; `child` is the cover section created from inside it */
type SlotConfig = VaultConfig & { child?: Slot | undefined };

function readConfig(slot: Slot): SlotConfig | null {
  try {
    const raw = localStorage.getItem(k("v1", slot));
    return raw ? (JSON.parse(raw) as SlotConfig) : null;
  } catch {
    return null;
  }
}
function writeConfig(slot: Slot, c: SlotConfig | null, at = Date.now()) {
  if (c) {
    localStorage.setItem(k("v1", slot), JSON.stringify(c));
    localStorage.setItem(k("configAt", slot), String(at));
  } else {
    localStorage.removeItem(k("v1", slot));
    localStorage.removeItem(k("configAt", slot));
  }
  vaultChanged();
}
const existing = () => SLOTS.filter((s) => readConfig(s));

/** The main section here: the one marked as such (the oldest, if two were, e.g. on two devices). */
export function mainSlot(): Slot | null {
  let best: Slot | null = null;
  for (const s of existing()) {
    const c = readConfig(s)!;
    if (c.main && (!best || (c.born ?? 0) < (readConfig(best)!.born ?? 0))) best = s;
  }
  return best;
}

/** every slot at once (each try is slow on purpose): the first that answers, in slot order */
async function trySlots<T>(fn: (slot: Slot, c: SlotConfig | null) => Promise<T | null>) {
  const results = await Promise.all(SLOTS.map((s) => fn(s, readConfig(s)).catch(() => null)));
  const i = results.findIndex((r, n) => r && readConfig(SLOTS[n]!));
  return i < 0 ? null : { slot: SLOTS[i]!, value: results[i]! };
}

// ---- synchronisation of the hidden books (see sync/engine.ts) --------------------------------

export interface HiddenStamp {
  at: number;
  deleted?: true | undefined;
}

/** when each hidden book of a slot last changed here (and which were deleted or shown again) */
export function hiddenStamps(slot: Slot): Record<string, HiddenStamp> {
  try {
    return (
      (JSON.parse(localStorage.getItem(k("stamps", slot)) ?? "{}") as Record<
        string,
        HiddenStamp
      >) ?? {}
    );
  } catch {
    return {};
  }
}
function saveStamps(slot: Slot, m: Record<string, HiddenStamp>) {
  const limit = Date.now() - 120 * 86_400_000;
  for (const [id, st] of Object.entries(m)) if (st.deleted && st.at < limit) delete m[id];
  localStorage.setItem(k("stamps", slot), JSON.stringify(m));
}
function stamp(slot: Slot, id: string, deleted = false) {
  const m = hiddenStamps(slot);
  m[id] = deleted ? { at: Date.now(), deleted: true } : { at: Date.now() };
  saveStamps(slot, m);
  vaultChanged();
}
export function setHiddenStamp(slot: Slot, id: string, st: HiddenStamp) {
  const m = hiddenStamps(slot);
  m[id] = st;
  saveStamps(slot, m);
}

const changeListeners = new Set<() => void>();
/** a hidden book or a password changed here */
export function onVaultChange(l: () => void) {
  changeListeners.add(l);
  return () => changeListeners.delete(l);
}
function vaultChanged() {
  changeListeners.forEach((l) => l());
}

/** this device synchronises the hidden books of a slot (off by default) */
export const hiddenSyncOn = (slot: Slot = activeSlot() ?? "a") =>
  localStorage.getItem(k("sync", slot)) === "1";
export function setHiddenSync(on: boolean, slot: Slot | null = activeSlot()) {
  if (!slot) return;
  if (on) localStorage.setItem(k("sync", slot), "1");
  else localStorage.removeItem(k("sync", slot));
  vaultChanged();
}

/** an encrypted item as bytes, for the folder: header (JSON) + the encrypted parts */
export async function exportItem(slot: Slot, id: string): Promise<Blob | null> {
  const item = await get<VaultItem>(id, store(slot));
  if (!item) return null;
  const parts = [item.key, item.meta.data, item.file.data, ...item.covers.map((c) => c.part.data)];
  const header = JSON.stringify({
    v: 1,
    sizes: parts.map((p) => p.byteLength),
    meta: item.meta.iv,
    file: item.file.iv,
    covers: item.covers.map((c) => ({ name: c.name, type: c.type, iv: c.part.iv })),
  });
  const head = new TextEncoder().encode(header);
  const len = new Uint8Array(4);
  new DataView(len.buffer).setUint32(0, head.length);
  return new Blob([len, head, ...parts] as BlobPart[], { type: "application/octet-stream" });
}

/** stores an item that came from the folder (it stays encrypted) */
export async function importItem(slot: Slot, id: string, blob: Blob): Promise<void> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const headLen = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0);
  const h = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + headLen))) as {
    sizes: number[];
    meta: string;
    file: string;
    covers: { name: string; type: string; iv: string }[];
  };
  let at = 4 + headLen;
  const take = (n: number) => {
    const out = bytes.slice(at, at + n).buffer;
    at += n;
    return out;
  };
  const [kk, m, f, ...cs] = h.sizes;
  const item: VaultItem = {
    key: take(kk!),
    meta: { iv: h.meta, data: take(m!) },
    file: { iv: h.file, data: take(f!) },
    covers: h.covers.map((c, i) => ({
      name: c.name,
      type: c.type,
      part: { iv: c.iv, data: take(cs[i]!) },
    })),
  };
  await set(id, item, store(slot));
}

export async function dropItem(slot: Slot, id: string): Promise<void> {
  await del(id, store(slot));
}

/** after the synchronisation changed the hidden books: the open section shows them again */
export async function reloadOpenSection() {
  const slot = activeSlot();
  if (session.view === "open" && privateBytes && slot) await openSession(slot, privateBytes);
}

/** Some hidden section exists here. Used only where it reveals nothing. */
export const vaultExists = () => existing().length > 0;

export function wrongAttempts(): number {
  return Number(localStorage.getItem(ATTEMPTS) ?? 0) || 0;
}
function countWrong() {
  localStorage.setItem(ATTEMPTS, String(wrongAttempts() + 1));
}
function resetWrong() {
  localStorage.removeItem(ATTEMPTS);
}

// ---- session ------------------------------------------------------------------------------------

export type VaultView = "closed" | "open" | "empty";

interface Session {
  /** what the library shows: the normal books, the hidden ones, or the "no hidden books" page */
  view: VaultView;
  /** the open section */
  slot?: Slot | undefined;
}
let session: Session = { view: "closed" };
const listeners = new Set<() => void>();
function emit(next: Session) {
  session = next;
  listeners.forEach((l) => l());
}
export function useVault() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => session,
    () => session,
  );
}
export const activeSlot = (): Slot | null =>
  session.view === "open" ? (session.slot ?? null) : null;

/** in memory while the section is open */
let privateKey: CryptoKey | null = null;
let privateBytes: Uint8Array | null = null;
const bookKeys = new Map<string, CryptoKey>();
const covers = new Map<string, Blob>();

setHiddenHooks({
  async saveMeta(meta) {
    const slot = activeSlot();
    const key = bookKeys.get(meta.id);
    if (!slot || !key) return;
    const item = await get<VaultItem>(meta.id, store(slot));
    if (!item) return;
    await set(meta.id, await rewriteMeta(key, item, meta), store(slot));
    stamp(slot, meta.id);
  },
  async remove(id) {
    const slot = activeSlot();
    if (!slot) return;
    bookKeys.delete(id);
    await del(id, store(slot));
    stamp(slot, id, true);
  },
  async saveFile(id, bytes) {
    const slot = activeSlot();
    const key = bookKeys.get(id);
    if (!slot || !key) return;
    const item = await get<VaultItem>(id, store(slot));
    if (!item) return;
    await set(id, await rewriteFile(key, item, bytes), store(slot));
    stamp(slot, id);
  },
  cover: (key) => covers.get(key),
  async file(id) {
    const slot = activeSlot();
    const key = bookKeys.get(id);
    if (!slot || !key) return undefined;
    const item = await get<VaultItem>(id, store(slot));
    if (!item) return undefined;
    const meta = await readMeta<BookMeta>(key, item);
    return new Blob([(await decryptPart(key, item.file)) as BlobPart], {
      type: mimeOf(meta.fileName),
    });
  },
});

const mimeOf = (name: string) =>
  name.toLowerCase().endsWith(".pdf")
    ? "application/pdf"
    : name.toLowerCase().endsWith(".epub")
      ? "application/epub+zip"
      : "application/octet-stream";

async function openSession(slot: Slot, pkcs8: Uint8Array) {
  await initLibrary();
  rememberSection(slot);
  localStorage.setItem(LAST_KEY, slot);
  await adoptWaiting(slot);
  privateBytes = pkcs8;
  privateKey = await importPrivate(pkcs8);
  bookKeys.clear();
  covers.clear();
  const books: BookMeta[] = [];
  for (const [id, item] of await entries<string, VaultItem>(store(slot))) {
    try {
      const key = await openBookKey(privateKey, item);
      const meta = await readMeta<BookMeta & { collections?: string[] }>(key, item);
      bookKeys.set(String(id), key);
      for (const c of item.covers) {
        const name = c.name ? `${c.name}::${meta.id}` : meta.id;
        covers.set(
          name,
          new Blob([(await decryptPart(key, c.part)) as BlobPart], { type: c.type }),
        );
      }
      const { collections: _c, ...plain } = meta;
      books.push(plain);
    } catch (e) {
      console.warn("hidden book unreadable", e);
    }
  }
  setHiddenBooks(books);
  resetWrong();
  // whoever knows a password is the owner: a reset asked in the meantime is cancelled
  if (cancelReset()) resetCancelledListener?.();
  emit({ view: "open", slot });
}

let flush: { slot: Slot; key: Uint8Array } | null = null;
/** the key of the open section, or once right after closing it (for the synchronisation) */
export function openPrivateKey(): { slot: Slot; key: Uint8Array } | null {
  const slot = activeSlot();
  if (slot && privateBytes) return { slot, key: privateBytes };
  const f = flush;
  flush = null;
  return f;
}

/** Leaves the section: the hidden books disappear from memory. */
export function lockVault() {
  // one last synchronisation with the key, so that what changed inside reaches the other devices
  const slot = activeSlot();
  if (slot && privateBytes && hiddenSyncOn(slot)) {
    flush = { slot, key: privateBytes };
    remoteSource?.changed();
  }
  privateKey = null;
  privateBytes = null;
  bookKeys.clear();
  covers.clear();
  setHiddenBooks([]);
  if (session.view !== "closed") emit({ view: "closed" });
}

// ---- "Hide" without typing the password again, for a few minutes -------------------------------
// After the password has been given (to enter or to hide), "Hide" acts at once for a while: handy
// while tidying up the library. It is forgotten when the app goes to the background.
const REMEMBER_MS = 5 * 60 * 1000;
let remembered: { slot: Slot; until: number } | null = null;

export function rememberSection(slot: Slot) {
  remembered = { slot, until: Date.now() + REMEMBER_MS };
}

/** the section given a password a moment ago, if any (each use gives a few more minutes) */
export function rememberedSection(): Slot | null {
  if (!remembered || Date.now() > remembered.until || !readConfig(remembered.slot)) {
    remembered = null;
    return null;
  }
  remembered.until = Date.now() + REMEMBER_MS;
  return remembered.slot;
}

// the section closes by itself when the app goes to the background
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "hidden") return;
    remembered = null;
    lockKeys.clear();
    if (session.view !== "closed") lockVault();
  });
}

function showEmpty() {
  privateKey = null;
  privateBytes = null;
  emit({ view: "empty" });
}

/**
 * Tries a password against every section. Right: that section opens (true). Wrong, or no section
 * set up: false, the same answer either way (the page then offers to create a new section).
 */
export async function unlockWithPassword(password: string): Promise<boolean> {
  await settlePendingReset();
  // every slot is tried, existing or not: the time does not tell how many there are
  const hit = await trySlots((_s, c) => openWithPassword(c ?? FAKE, password || "x"));
  const found = hit && password ? { slot: hit.slot, pkcs8: hit.value } : null;
  if (found) {
    await openSession(found.slot, found.pkcs8);
    await ensureHead(found.slot, "pw", password);
    remoteSource?.changed();
    return true;
  }
  // a section created on another device: it opens with the same password
  const remote = password ? await remoteSource?.tryOpen(password, "pw").catch(() => null) : null;
  if (remote) {
    await joinFromBox(remote);
    return true;
  }
  return false;
}

/**
 * A password that opened nothing, then «Annulla» (no new section): one wrong attempt. Creating a
 * section with it counts neither way; only a right password starts the count again.
 */
export function noteWrong() {
  countWrong();
}

/** As above, with the recovery key; when right, the caller asks for a new password next. */
export async function unlockWithRecoveryKey(key: string): Promise<boolean> {
  await settlePendingReset();
  const hit = await trySlots((_s, c) => openWithRecoveryKey(c ?? FAKE, key));
  const found = hit ? { slot: hit.slot, pkcs8: hit.value } : null;
  if (found) {
    await openSession(found.slot, found.pkcs8);
    await ensureHead(found.slot, "rk", key);
    remoteSource?.changed();
    return true;
  }
  const remote = await remoteSource?.tryOpen(key, "rk").catch(() => null);
  if (remote) {
    await joinFromBox(remote);
    return true;
  }
  countWrong();
  return false;
}

/** Face ID, when it was turned on (for one section). False when off, not available, or cancelled. */
export async function unlockWithFaceId(reason: string): Promise<boolean> {
  await settlePendingReset();
  if (!existing().some((s) => readConfig(s)?.bio)) return false;
  const secret = await biometry.load(reason);
  if (!secret) return false;
  try {
    const parsed = secret.startsWith("{")
      ? (JSON.parse(secret) as { slot: Slot; key: string })
      : { slot: "a" as Slot, key: secret };
    const pkcs8 = unb64(parsed.key);
    if (!readConfig(parsed.slot) || !(await importPrivate(pkcs8).catch(() => null))) return false;
    await openSession(parsed.slot, pkcs8);
    return true;
  } catch {
    return false;
  }
}

export const faceIdOn = () => existing().some((s) => readConfig(s)?.bio);

// ---- keys for the diaries with the padlock ------------------------------------------------------
// A diary with the padlock is sealed with the public key of a section (the one whose password was
// given when it was locked). Opening it needs that section's private key: from its password, from
// Face ID, or from the section itself while it is open. The section is not opened for this, and
// the key is kept a few minutes in memory (forgotten when the app goes to the background).

/** public key of the section a password opens (to lock a diary with it), or null */
export function sectionPublicKey(slot: Slot): string | null {
  return readConfig(slot)?.pub ?? null;
}

const lockKeys = new Map<string, { pkcs8: Uint8Array; until: number }>();

/** the private key for a public key, if it is at hand without asking (open section, a moment ago) */
export function keyAtHand(pub: string): Uint8Array | null {
  const slot = activeSlot();
  if (slot && privateBytes && readConfig(slot)?.pub === pub) return privateBytes;
  const hit = lockKeys.get(pub);
  if (!hit || Date.now() > hit.until) {
    lockKeys.delete(pub);
    return null;
  }
  hit.until = Date.now() + REMEMBER_MS;
  return hit.pkcs8;
}

function keepLockKey(pub: string, pkcs8: Uint8Array) {
  lockKeys.set(pub, { pkcs8, until: Date.now() + REMEMBER_MS });
}

/** the private key for a public key from a password (null when it is not that section's) */
export async function keyForPassword(pub: string, password: string): Promise<Uint8Array | null> {
  if (!password) return null;
  const hit = await trySlots(async (_s, c) =>
    c && c.pub === pub ? openWithPassword(c, password) : null,
  );
  if (hit) {
    keepLockKey(pub, hit.value);
    resetWrong();
    return hit.value;
  }
  countWrong();
  return null;
}

/** the private key for a public key from Face ID (only for the section that has it) */
export async function keyFromFaceId(pub: string, reason: string): Promise<Uint8Array | null> {
  const slot = existing().find((s) => readConfig(s)?.pub === pub && readConfig(s)?.bio);
  if (!slot) return null;
  const secret = await biometry.load(reason);
  if (!secret) return null;
  try {
    const parsed = secret.startsWith("{")
      ? (JSON.parse(secret) as { slot: Slot; key: string })
      : { slot: "a" as Slot, key: secret };
    if (parsed.slot !== slot) return null;
    const pkcs8 = unb64(parsed.key);
    keepLockKey(pub, pkcs8);
    return pkcs8;
  } catch {
    return null;
  }
}

/** Face ID can open what is sealed for this public key */
export const faceIdFor = (pub: string) =>
  existing().some((s) => readConfig(s)?.pub === pub && readConfig(s)?.bio);
/** Face ID opens the section that is open now */
export const faceIdOnHere = () => {
  const slot = activeSlot();
  return !!slot && !!readConfig(slot)?.bio;
};

/** what a device publishes in its box (see sync/engine.ts) */
export interface BoxContent {
  v: 1;
  /** when the password data last changed */
  at: number;
  config: VaultConfig;
  /** the private key (the box is itself protected) */
  key: string;
  items: Record<string, HiddenStamp & { name?: string | undefined }>;
}

/** the shared folder, as seen by the synchronisation (set by sync/engine.ts) */
let remoteSource: {
  /** a box of the folder opened with the password (or recovery key): this device joins */
  tryOpen: (
    secret: string,
    kind: "pw" | "rk",
  ) => Promise<{ content: BoxContent; heads: { pw: Uint8Array; rk: Uint8Array } } | null>;
  changed: () => void;
} | null = null;
export function setRemoteVaultSource(src: typeof remoteSource) {
  remoteSource = src;
}

/**
 * This device takes a section of the folder (same password, same key): into the slot that has the
 * same vault (its password was changed elsewhere), or into a free one.
 */
async function joinFromBox(remote: {
  content: BoxContent;
  heads: { pw: Uint8Array; rk: Uint8Array };
}) {
  const same = SLOTS.find((s) => readConfig(s)?.pub === remote.content.config.pub);
  const slot = same ?? SLOTS.find((s) => !readConfig(s));
  if (!slot) {
    countWrong();
    return showEmpty();
  }
  const keep = readConfig(slot);
  writeConfig(
    slot,
    { ...remote.content.config, bio: keep?.bio ?? false, child: keep?.child },
    remote.content.at,
  );
  setBoxHeads(slot, remote.heads);
  setHiddenSync(true, slot);
  await openSession(slot, unb64(remote.content.key));
  remoteSource?.changed();
}

/** the two sealed copies of the box key (written in every box of this slot) */
export function boxHeadsLocal(slot: Slot): { pw: Uint8Array; rk: Uint8Array } | null {
  try {
    const h = JSON.parse(localStorage.getItem(k("heads", slot)) ?? "null") as {
      pw?: string;
      rk?: string;
    } | null;
    return h?.pw && h.rk ? { pw: unb64(h.pw), rk: unb64(h.rk) } : null;
  } catch {
    return null;
  }
}
function setBoxHeads(slot: Slot, h: { pw: Uint8Array; rk: Uint8Array }) {
  localStorage.setItem(k("heads", slot), JSON.stringify({ pw: b64(h.pw), rk: b64(h.rk) }));
}
/** writes the copy of the box key sealed with a secret the person just typed (older vaults lack it) */
async function ensureHead(slot: Slot, kind: "pw" | "rk", secret: string, force = false) {
  if (!privateBytes) return;
  const cur = boxHeadsLocal(slot);
  const marked = localStorage.getItem(`${k("heads", slot)}:${kind}`) === "1";
  if (!force && cur && marked) return;
  const key = await boxKey(privateBytes);
  const head =
    kind === "pw"
      ? await sealHead(secret, PASSWORD_ROUNDS, key)
      : await sealHead(normalizeRecoveryKey(secret), RECOVERY_ROUNDS, key);
  setBoxHeads(slot, {
    pw: kind === "pw" ? head : (cur?.pw ?? randomHead()),
    rk: kind === "rk" ? head : (cur?.rk ?? randomHead()),
  });
  localStorage.setItem(`${k("heads", slot)}:${kind}`, "1");
}

/** names of the files of the hidden books in the shared folder (random, chosen once) */
export function itemNames(slot: Slot): Record<string, string> {
  try {
    return (
      (JSON.parse(localStorage.getItem(k("names", slot)) ?? "{}") as Record<string, string>) ?? {}
    );
  } catch {
    return {};
  }
}
export function setItemNames(slot: Slot, m: Record<string, string>) {
  localStorage.setItem(k("names", slot), JSON.stringify(m));
}

/** when the password data of a slot last changed */
export const configAt = (slot: Slot) => Number(localStorage.getItem(k("configAt", slot))) || 0;
/** the vault data of a slot as published (without what belongs to this device) */
export function configForBox(slot: Slot): VaultConfig | null {
  const c = readConfig(slot);
  if (!c) return null;
  const { child: _child, ...rest } = c;
  return { ...rest, bio: false };
}

/** the password was changed on another device: same vault, newer data */
export function adoptNewer(
  slot: Slot,
  content: BoxContent,
  heads: { pw: Uint8Array; rk: Uint8Array },
) {
  const mine = readConfig(slot);
  if (!mine || mine.pub !== content.config.pub || content.at <= configAt(slot)) return;
  localStorage.setItem(
    k("v1", slot),
    JSON.stringify({ ...content.config, bio: mine.bio, child: mine.child }),
  );
  localStorage.setItem(k("configAt", slot), String(content.at));
  setBoxHeads(slot, heads);
}

/** ids of the hidden books of a slot stored here */
export async function hiddenItemIds(slot: Slot): Promise<string[]> {
  return (await entries<string, VaultItem>(store(slot))).map(([id]) => String(id));
}

// a vault that belongs to nobody: wrong tries take as long with or without a real one
const FAKE: VaultConfig = {
  v: 1,
  pub: "",
  pw: {
    salt: b64(new Uint8Array(16)),
    iv: b64(new Uint8Array(12)),
    data: b64(new Uint8Array(32)),
    iter: 600_000,
  },
  rk: {
    salt: b64(new Uint8Array(16)),
    iv: b64(new Uint8Array(12)),
    data: b64(new Uint8Array(32)),
    iter: 100_000,
  },
  bio: false,
};

// ---- set up and settings ---------------------------------------------------------------------

async function createIn(
  slot: Slot,
  password: string,
): Promise<{ recoveryKey: string; pk: Uint8Array }> {
  const created = await createVault(password);
  const { recoveryKey, privateKey: pk } = created;
  // sealed for the main section, if there is one; the first section ever becomes the main one
  const main = mainSlot();
  const first = existing().length === 0;
  const config: SlotConfig = {
    ...created.config,
    born: Date.now(),
    main: first || undefined,
    up: main
      ? await sealForMain(readConfig(main)!.pub, pk)
      : await fillerForMain(created.config.pub),
  };
  const key = await boxKey(pk);
  setBoxHeads(slot, {
    pw: await sealHead(password, PASSWORD_ROUNDS, key),
    rk: await sealHead(normalizeRecoveryKey(recoveryKey), RECOVERY_ROUNDS, key),
  });
  localStorage.setItem(`${k("heads", slot)}:pw`, "1");
  localStorage.setItem(`${k("heads", slot)}:rk`, "1");
  writeConfig(slot, config);
  return { recoveryKey, pk };
}

/** First time: creates the section with its password; returns the recovery key to show once. */
export async function setUpVault(password: string): Promise<string> {
  const slot = SLOTS.find((s) => !readConfig(s)) ?? "a";
  const { recoveryKey } = await createIn(slot, password);
  resetWrong();
  return recoveryKey;
}

/**
 * "Hide": the section a password opens (also one created on another device and not yet here),
 * or null. Every slot is tried, as for entering: nothing tells whether sections exist.
 */
export async function sectionForPassword(password: string): Promise<Slot | null> {
  await settlePendingReset();
  const hit = await trySlots((_s, c) => openWithPassword(c ?? FAKE, password || "x"));
  if (hit && password) return hit.slot;
  const remote = password ? await remoteSource?.tryOpen(password, "pw").catch(() => null) : null;
  if (!remote) return null;
  await joinFromBox(remote);
  const slot = activeSlot();
  lockVault();
  return slot;
}

/** "Hide" with Face ID: the section it opens (only one can have it), or null. */
export async function sectionFromFaceId(reason: string): Promise<Slot | null> {
  await settlePendingReset();
  if (!faceIdOn()) return null;
  const secret = await biometry.load(reason);
  if (!secret) return null;
  try {
    const slot = secret.startsWith("{") ? (JSON.parse(secret) as { slot: Slot }).slot : "a";
    return readConfig(slot) ? slot : null;
  } catch {
    return null;
  }
}

/** A new, separate section (when hiding with a password that opens none). */
export async function createSection(
  password: string,
): Promise<{ ok: true; slot: Slot; recoveryKey: string } | { ok: false }> {
  const slot = SLOTS.find((s) => !readConfig(s));
  if (!slot) return { ok: false };
  const { recoveryKey } = await createIn(slot, password);
  return { ok: true, slot, recoveryKey };
}

/**
 * Entering with a password that opens nothing, confirmed: a new section, opened at once (books
 * hidden while no section existed go into it). All 8 places taken: an empty section that is not
 * kept, with a recovery key that opens nothing; the same to see as a real one.
 */
export async function createAndOpen(password: string): Promise<string> {
  const slot = SLOTS.find((s) => !readConfig(s));
  if (!slot) {
    showEmpty();
    return newRecoveryKey();
  }
  const { recoveryKey, pk } = await createIn(slot, password);
  await openSession(slot, pk);
  remoteSource?.changed();
  return recoveryKey;
}

/** a password already opens one of the sections (two sections cannot share one) */
async function passwordTaken(password: string): Promise<boolean> {
  return !!(await trySlots((_s, c) => (c ? openWithPassword(c, password) : Promise.resolve(null))));
}

export type CoverResult =
  { ok: true; recoveryKey: string } | { ok: false; reason: "taken" | "full" };

/** Inside a section: creates its cover section, with another password. */
export async function createCoverSection(password: string): Promise<CoverResult> {
  const parent = activeSlot();
  if (!parent) return { ok: false, reason: "full" };
  if (await passwordTaken(password)) return { ok: false, reason: "taken" };
  const slot = SLOTS.find((s) => !readConfig(s));
  if (!slot) return { ok: false, reason: "full" };
  const { recoveryKey } = await createIn(slot, password);
  if (hiddenSyncOn(parent)) localStorage.setItem(k("sync", slot), "1");
  const pc = readConfig(parent)!;
  writeConfig(parent, { ...pc, child: slot }, configAt(parent) || Date.now());
  return { ok: true, recoveryKey };
}

/** the cover section created from inside the open one, if it still exists */
export function coverOfOpenSection(): Slot | null {
  const parent = activeSlot();
  const child = parent ? readConfig(parent)?.child : undefined;
  return child && readConfig(child) ? child : null;
}

/** Inside a section: deletes its cover section and its books (on this device). */
export async function deleteCoverSection(): Promise<void> {
  const parent = activeSlot();
  const child = coverOfOpenSection();
  if (!parent || !child) return;
  await wipeSlot(child);
  const pc = readConfig(parent)!;
  writeConfig(parent, { ...pc, child: undefined }, configAt(parent) || Date.now());
}

async function wipeSlot(slot: Slot) {
  await clear(store(slot));
  for (const name of ["stamps", "sync", "heads", "names"]) localStorage.removeItem(k(name, slot));
  localStorage.removeItem(`${k("heads", slot)}:pw`);
  localStorage.removeItem(`${k("heads", slot)}:rk`);
  if (readConfig(slot)?.bio) await biometry.remove();
  writeConfig(slot, null);
}

/** Inside the section: new password. */
export async function setPassword(password: string): Promise<boolean> {
  const slot = activeSlot();
  const config = slot ? readConfig(slot) : null;
  if (!slot || !config || !privateBytes) throw new Error("locked");
  // the password of another section cannot be reused
  const other = await trySlots((s, c) =>
    c && s !== slot ? openWithPassword(c, password) : Promise.resolve(null),
  );
  if (other) return false;
  writeConfig(slot, {
    ...(await changePassword(config, privateBytes, password)),
    child: config.child,
  });
  await ensureHead(slot, "pw", password, true);
  return true;
}

/** Inside the section: a new recovery key (the old one stops working). */
export async function renewRecoveryKey(): Promise<string> {
  const slot = activeSlot();
  const config = slot ? readConfig(slot) : null;
  if (!slot || !config || !privateBytes) throw new Error("locked");
  const { config: next, recoveryKey } = await newRecovery(config, privateBytes);
  writeConfig(slot, { ...next, child: config.child });
  await ensureHead(slot, "rk", recoveryKey, true);
  return recoveryKey;
}

/** Inside the section: Face ID on or off (it can open one section only). */
export async function setFaceId(on: boolean): Promise<boolean> {
  const slot = activeSlot();
  const config = slot ? readConfig(slot) : null;
  if (!slot || !config || !privateBytes) return false;
  if (on) {
    if (!(await biometry.save(JSON.stringify({ slot, key: b64(privateBytes) })))) return false;
    for (const s of existing()) {
      const c = readConfig(s)!;
      if (s !== slot && c.bio) writeConfig(s, { ...c, bio: false }, configAt(s));
    }
  } else if (config.bio) await biometry.remove();
  // Face ID belongs to this device: it does not make the password data "newer"
  writeConfig(slot, { ...config, bio: on }, configAt(slot) || Date.now());
  return true;
}

// ---- the main section ----------------------------------------------------------------------------

/** the open section is the main one */
export const isMainOpen = () => {
  const slot = activeSlot();
  return !!slot && slot === mainSlot();
};

/**
 * Sections made before there was a main one: none is marked yet. Then, from inside the real one,
 * the person can make it the main section (offered only while there is none).
 */
export const canMakeMain = () => !!activeSlot() && !mainSlot();

export async function makeMain(): Promise<void> {
  const slot = activeSlot();
  const config = slot ? readConfig(slot) : null;
  if (!slot || !config || mainSlot()) return;
  // born 0: it wins over a main section made later on another device
  writeConfig(slot, { ...config, main: true, born: 0 });
  remoteSource?.changed();
}

export interface OtherSection {
  slot: Slot;
  born: number | undefined;
  /** the cover section made from inside the main one */
  cover: boolean;
  books: number;
  /** its key is sealed for the main section: it can be opened and managed from there */
  linked: boolean;
}

/** From inside the main section: every other section of this device. */
export async function otherSections(): Promise<OtherSection[]> {
  const main = mainSlot();
  if (!main || activeSlot() !== main || !privateBytes) return [];
  const child = readConfig(main)?.child;
  const out: OtherSection[] = [];
  for (const slot of existing()) {
    if (slot === main) continue;
    const c = readConfig(slot)!;
    const key = c.up ? await openFromMain(privateBytes, c.up) : null;
    out.push({
      slot,
      born: c.born,
      cover: slot === child,
      books: (await hiddenItemIds(slot)).length,
      linked: !!key,
    });
  }
  return out.sort((x, y) => (x.born ?? 0) - (y.born ?? 0));
}

async function keyFromMain(slot: Slot): Promise<Uint8Array | null> {
  const c = readConfig(slot);
  const main = mainSlot();
  const mk = activeSlot() === main ? privateBytes : null;
  return c?.up && mk ? openFromMain(mk, c.up) : null;
}

/** From the main section: enters another section (its books show, as if opened with its password). */
export async function openFromMainSection(slot: Slot): Promise<boolean> {
  const key = await keyFromMain(slot);
  if (!key) return false;
  lockVault();
  await openSession(slot, key);
  return true;
}

/** From the main section: deletes another section and its books (on this device). */
export async function deleteFromMainSection(slot: Slot): Promise<void> {
  const main = mainSlot();
  if (!main || activeSlot() !== main || slot === main) return;
  await wipeSlot(slot);
  const mc = readConfig(main)!;
  if (mc.child === slot)
    writeConfig(main, { ...mc, child: undefined }, configAt(main) || Date.now());
}

/** From the main section: a section made before (not sealed for it) is linked with its password. */
export async function linkToMain(slot: Slot, password: string): Promise<boolean> {
  const main = mainSlot();
  const c = readConfig(slot);
  if (!main || activeSlot() !== main || !c) return false;
  const key = await openWithPassword(c, password);
  if (!key) return false;
  writeConfig(slot, { ...c, up: await sealForMain(readConfig(main)!.pub, key) });
  remoteSource?.changed();
  return true;
}

/** Deletes every hidden section and its password, for good (forgotten passwords and recovery keys). */
let resetCancelledListener: (() => void) | null = null;
/** called when opening a section cancels a reset asked earlier (the page says so) */
export function onResetCancelled(fn: () => void) {
  resetCancelledListener = fn;
}

export async function resetVault() {
  lockVault();
  for (const s of SLOTS) await wipeSlot(s);
  await clearWaiting();
  resetWrong();
  await biometry.remove();
}

// ---- reset with a waiting period ---------------------------------------------------------------
// «Azzera libri nascosti» does not delete at once: the sections that exist when it is asked are
// deleted after RESET_WAIT, unless a section is opened in the meantime (the right password, the
// recovery key or Face ID), which cancels it. Sections created during the wait are not touched.
// Asked with or without sections, it behaves the same (nothing tells whether any exist).

export const RESET_WAIT = 7 * 24 * 60 * 60 * 1000;
const RESET_KEY = "librarium:vault:reset";

interface PendingReset {
  at: number;
  /** the public keys of the sections to delete */
  pubs: string[];
  /** books were waiting for a section when it was asked */
  waiting?: boolean | undefined;
}

function readPendingReset(): PendingReset | null {
  try {
    const raw = JSON.parse(localStorage.getItem(RESET_KEY) ?? "null") as PendingReset | null;
    return raw && typeof raw.at === "number" && Array.isArray(raw.pubs) ? raw : null;
  } catch {
    return null;
  }
}

/** when the hidden books will be deleted (null: no reset asked) */
export function pendingResetAt(): number | null {
  return readPendingReset()?.at ?? null;
}

/** Asks for the reset: returns the moment of the deletion. */
export function scheduleReset(now = Date.now()): number {
  lockVault();
  const pubs = existing().map((s) => readConfig(s)!.pub);
  const at = now + RESET_WAIT;
  const waitingNow = !!localStorage.getItem(WAIT_KEY);
  localStorage.setItem(
    RESET_KEY,
    JSON.stringify({ at, pubs, waiting: waitingNow } satisfies PendingReset),
  );
  vaultChanged();
  return at;
}

/** Cancels the reset (by hand, or by opening a section). */
export function cancelReset(): boolean {
  if (!readPendingReset()) return false;
  localStorage.removeItem(RESET_KEY);
  vaultChanged();
  return true;
}

/** When the time has come, deletes the sections that existed when the reset was asked. */
export async function settlePendingReset(now = Date.now()): Promise<boolean> {
  const p = readPendingReset();
  if (!p || now < p.at) return false;
  lockVault();
  for (const s of SLOTS) {
    const c = readConfig(s);
    if (c && p.pubs.includes(c.pub)) await wipeSlot(s);
  }
  if (p.waiting) await clearWaiting();
  if (!existing().length) await biometry.remove();
  resetWrong();
  localStorage.removeItem(RESET_KEY);
  vaultChanged();
  return true;
}

// ---- moving books in and out ----------------------------------------------------------------

/**
 * Hides a book: encrypted into a section, then removed from the library. No password needed.
 * From the library the book goes to the first section; from inside a section, into that one.
 */
// ---- where a book hidden without a password goes ------------------------------------------------
// No password is asked to hide: a book is sealed with the public key of a section, which needs
// none. It goes to the main section; without one, to the section opened last here (not a cover
// section). With no section at all, it waits on this device, sealed with a key kept here, and goes
// into the first section opened or created.

const LAST_KEY = "librarium:vault:last";
const WAIT_KEY = "librarium:vault:waiting";
let waitStore: UseStore | null = null;
const waiting = () => (waitStore ??= createStore("librarium-vault-waiting", "items"));

function isCover(slot: Slot) {
  return existing().some((p) => readConfig(p)!.child === slot);
}

/** the section a book hidden from the library goes into (null: none exists, it waits) */
export function hideTarget(): Slot | null {
  const main = mainSlot();
  if (main) return main;
  const last = localStorage.getItem(LAST_KEY) as Slot | null;
  if (last && readConfig(last) && !isCover(last)) return last;
  const all = existing();
  return all.find((s) => !isCover(s)) ?? all[0] ?? null;
}

interface WaitingKeys {
  pub: string;
  pkcs8: string;
}

async function waitingKeys(): Promise<WaitingKeys> {
  try {
    const saved = JSON.parse(localStorage.getItem(WAIT_KEY) ?? "null") as WaitingKeys | null;
    if (saved?.pub && saved.pkcs8) return saved;
  } catch {
    /* made again below */
  }
  const pair = await newKeyPair();
  const keys = { pub: pair.pub, pkcs8: b64(pair.pkcs8) };
  localStorage.setItem(WAIT_KEY, JSON.stringify(keys));
  return keys;
}

/** books hidden while no section existed: they move into this section */
async function adoptWaiting(slot: Slot) {
  const config = readConfig(slot);
  const raw = localStorage.getItem(WAIT_KEY);
  if (!config || !raw) return;
  const items = await entries<string, VaultItem>(waiting());
  if (items.length) {
    const { pkcs8 } = JSON.parse(raw) as WaitingKeys;
    const priv = await importPrivate(unb64(pkcs8));
    const pub = await importPublic(config.pub);
    for (const [id, item] of items) {
      await set(String(id), await rewrapBook(priv, pub, item), store(slot));
      stamp(slot, String(id));
      await del(String(id), waiting());
    }
  }
  localStorage.removeItem(WAIT_KEY);
}

async function clearWaiting() {
  await clear(waiting());
  localStorage.removeItem(WAIT_KEY);
}

export async function hideBook(book: BookMeta, into: Slot | null = null): Promise<void> {
  const slot = into ?? hideTarget();
  const config = slot ? readConfig(slot) : null;
  // a book on request is downloaded from the shared folder first
  const file = (await getBookFile(book.id)) ?? (await fetchIfRemote(book.id));
  if (!file) throw new Error("file missing");
  const names = ["", "orig", ...Object.keys(book.coverOverrides ?? {})];
  const pics: { name: string; type: string; bytes: Uint8Array }[] = [];
  for (const name of names) {
    const blob = await getCover(name ? coverKey(book.id, name) : book.id);
    if (blob) pics.push({ name, type: blob.type, bytes: new Uint8Array(await blob.arrayBuffer()) });
  }
  const collections = getLibrarySnapshot()
    .collections.filter((c) => c.bookIds.includes(book.id))
    .map((c) => c.id);
  const { hidden: _h, ...plain } = book;
  const item = await sealBook(
    await importPublic(config ? config.pub : (await waitingKeys()).pub),
    { ...plain, collections },
    new Uint8Array(await file.arrayBuffer()),
    pics,
  );
  if (slot && config) {
    await set(book.id, item, store(slot));
    stamp(slot, book.id);
  } else {
    await set(book.id, item, waiting());
  }
  // only once it is safely in the vault, the book leaves the library
  await removeBook(book.id);
  // hidden from inside the open section: it appears there at once
  if (slot && activeSlot() === slot) await reloadOpenSection();
}

/** Puts a hidden book back in the library (its section must be open). */
export async function unhideBook(id: string): Promise<void> {
  const slot = activeSlot();
  const key = bookKeys.get(id);
  const item = slot ? await get<VaultItem>(id, store(slot)) : undefined;
  if (!slot || !key || !item) throw new Error("locked");
  const meta = await readMeta<BookMeta & { collections?: string[] }>(key, item);
  const { collections = [], ...plain } = meta;
  await putBookFile(
    id,
    new Blob([(await decryptPart(key, item.file)) as BlobPart], { type: mimeOf(plain.fileName) }),
  );
  for (const c of item.covers) {
    await putCover(
      c.name ? coverKey(id, c.name) : id,
      new Blob([(await decryptPart(key, c.part)) as BlobPart], { type: c.type }),
    );
  }
  await putBookMeta(plain);
  // back in the collections it was in (those that still exist)
  for (const col of getLibrarySnapshot().collections) {
    if (collections.includes(col.id) && !col.bookIds.includes(id))
      await putCollection({ ...col, bookIds: [...col.bookIds, id] });
  }
  await del(id, store(slot));
  bookKeys.delete(id);
  stamp(slot, id, true);
  await addRestoredBook(plain, collections);
}
