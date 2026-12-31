// Cryptography of the hidden books (Web Crypto, all on the device).
//
// The vault has a key pair (RSA-OAEP). Each hidden book is encrypted with its own random AES key,
// and that key is sealed with the PUBLIC key: so a book can be hidden at any time, without the
// password. Only the PRIVATE key opens the books, and it is stored encrypted in two ways:
//   · with a key derived from the password (PBKDF2, many rounds);
//   · with a key derived from the recovery key, shown once to the person and never kept by the app.
// With Face ID on, the private key is also kept in the iOS Keychain, behind Face ID.
// Changing the password re-encrypts only the private key, never the books.

const enc = new TextEncoder();
const dec = new TextDecoder();
const subtle = () => globalThis.crypto.subtle;

export const b64 = (buf: ArrayBuffer | Uint8Array) => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
export const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

const random = (n: number) => globalThis.crypto.getRandomValues(new Uint8Array(n));

export interface Sealed {
  /** base64 */
  salt: string;
  iv: string;
  data: string;
  iter: number;
}

export interface VaultConfig {
  v: 1;
  /** public key (SPKI, base64): seals the books */
  pub: string;
  /** private key encrypted with the password */
  pw: Sealed;
  /** private key encrypted with the recovery key */
  rk: Sealed;
  /** Face ID unlocks too (the private key is in the Keychain) */
  bio: boolean;
  /**
   * The private key sealed for the main section (see sealForMain): the main section can open this
   * one. Always present, with random content when there is no main section to seal for.
   */
  up?: string | undefined;
  /** this is the main section (the first one created) */
  main?: boolean | undefined;
  /** when the section was created (the oldest main one wins) */
  born?: number | undefined;
}

/** PBKDF2 rounds: the password is the only thing standing between a thief and the books */
export const PASSWORD_ROUNDS = 600_000;
/** the recovery key is long and random, fewer rounds are enough */
export const RECOVERY_ROUNDS = 100_000;

async function kek(secret: string, salt: Uint8Array, iter: number) {
  const base = await subtle().importKey(
    "raw",
    enc.encode(secret.normalize("NFC")),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return subtle().deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations: iter },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

async function sealWith(secret: string, iter: number, payload: Uint8Array): Promise<Sealed> {
  const salt = random(16);
  const iv = random(12);
  const key = await kek(secret, salt, iter);
  const data = await subtle().encrypt(
    { name: "AES-GCM", iv: iv as BufferSource },
    key,
    payload as BufferSource,
  );
  return { salt: b64(salt), iv: b64(iv), data: b64(data), iter };
}

/** The private key (PKCS#8 bytes), or null if the secret is wrong. */
async function openWith(secret: string, s: Sealed): Promise<Uint8Array | null> {
  try {
    const key = await kek(secret, unb64(s.salt), s.iter);
    const out = await subtle().decrypt(
      { name: "AES-GCM", iv: unb64(s.iv) as BufferSource },
      key,
      unb64(s.data) as BufferSource,
    );
    return new Uint8Array(out);
  } catch {
    return null;
  }
}

const B32 = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I, O, 0, 1: easy to copy by hand

/** A recovery key: 32 characters (160 bits) in groups of four, e.g. K7QF-2M9X-… */
export function newRecoveryKey(): string {
  const bytes = random(32);
  const chars = Array.from(bytes, (b) => B32[b & 31]).join("");
  return chars.match(/.{4}/g)!.join("-");
}

/** The recovery key as typed: spaces, dashes and case do not matter. */
export function normalizeRecoveryKey(s: string): string {
  const clean = s.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return (clean.match(/.{1,4}/g) ?? []).join("-");
}

export async function createVault(
  password: string,
  rounds = { pw: PASSWORD_ROUNDS, rk: RECOVERY_ROUNDS },
): Promise<{ config: VaultConfig; privateKey: Uint8Array; recoveryKey: string }> {
  const pair = await subtle().generateKey(
    {
      name: "RSA-OAEP",
      modulusLength: 3072,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["encrypt", "decrypt"],
  );
  const pub = new Uint8Array(await subtle().exportKey("spki", pair.publicKey));
  const privateKey = new Uint8Array(await subtle().exportKey("pkcs8", pair.privateKey));
  const recoveryKey = newRecoveryKey();
  const config: VaultConfig = {
    v: 1,
    pub: b64(pub),
    pw: await sealWith(password, rounds.pw, privateKey),
    rk: await sealWith(normalizeRecoveryKey(recoveryKey), rounds.rk, privateKey),
    bio: false,
  };
  return { config, privateKey, recoveryKey };
}

export const openWithPassword = (config: VaultConfig, password: string) =>
  openWith(password, config.pw);
export const openWithRecoveryKey = (config: VaultConfig, key: string) =>
  openWith(normalizeRecoveryKey(key), config.rk);

/** New password: only the private key is encrypted again. */
export async function changePassword(
  config: VaultConfig,
  privateKey: Uint8Array,
  password: string,
  rounds = PASSWORD_ROUNDS,
): Promise<VaultConfig> {
  return { ...config, pw: await sealWith(password, rounds, privateKey) };
}

/** New recovery key (the old one stops working). */
export async function newRecovery(
  config: VaultConfig,
  privateKey: Uint8Array,
  rounds = RECOVERY_ROUNDS,
): Promise<{ config: VaultConfig; recoveryKey: string }> {
  const recoveryKey = newRecoveryKey();
  return {
    config: {
      ...config,
      rk: await sealWith(normalizeRecoveryKey(recoveryKey), rounds, privateKey),
    },
    recoveryKey,
  };
}

// ---- the books ------------------------------------------------------------------------------

export interface Part {
  /** base64 */
  iv: string;
  data: ArrayBuffer;
}

/** One hidden book, as stored: everything encrypted with its own key. */
export interface VaultItem {
  /** the AES key of the book, sealed with the public key of the vault */
  key: ArrayBuffer;
  /** JSON of the book details */
  meta: Part;
  file: Part;
  /** covers: storage key (relative to the book) → picture */
  covers: { name: string; type: string; part: Part }[];
}

async function encryptPart(key: CryptoKey, bytes: Uint8Array): Promise<Part> {
  const iv = random(12);
  const data = await subtle().encrypt(
    { name: "AES-GCM", iv: iv as BufferSource },
    key,
    bytes as BufferSource,
  );
  return { iv: b64(iv), data };
}

export async function decryptPart(key: CryptoKey, part: Part): Promise<Uint8Array> {
  return new Uint8Array(
    await subtle().decrypt({ name: "AES-GCM", iv: unb64(part.iv) as BufferSource }, key, part.data),
  );
}

export const importPublic = (spki: string) =>
  subtle().importKey(
    "spki",
    unb64(spki) as BufferSource,
    { name: "RSA-OAEP", hash: "SHA-256" },
    false,
    ["wrapKey"],
  );
export const importPrivate = (pkcs8: Uint8Array) =>
  subtle().importKey("pkcs8", pkcs8 as BufferSource, { name: "RSA-OAEP", hash: "SHA-256" }, false, [
    "unwrapKey",
  ]);

/** Encrypts a book with a new key, sealed with the public key: no password needed. */
export async function sealBook(
  publicKey: CryptoKey,
  meta: unknown,
  file: Uint8Array,
  covers: { name: string; type: string; bytes: Uint8Array }[],
): Promise<VaultItem> {
  const bookKey = await subtle().generateKey({ name: "AES-GCM", length: 256 }, true, [
    "encrypt",
    "decrypt",
  ]);
  return {
    key: await subtle().wrapKey("raw", bookKey, publicKey, { name: "RSA-OAEP" }),
    meta: await encryptPart(bookKey, enc.encode(JSON.stringify(meta))),
    file: await encryptPart(bookKey, file),
    covers: await Promise.all(
      covers.map(async (c) => ({
        name: c.name,
        type: c.type,
        part: await encryptPart(bookKey, c.bytes),
      })),
    ),
  };
}

export const openBookKey = (privateKey: CryptoKey, item: VaultItem) =>
  subtle().unwrapKey(
    "raw",
    item.key,
    privateKey,
    { name: "RSA-OAEP" },
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );

/** A key pair kept on the device (books hidden before any section exists). */
export async function newKeyPair(): Promise<{ pub: string; pkcs8: Uint8Array }> {
  const pair = await subtle().generateKey(
    {
      name: "RSA-OAEP",
      modulusLength: 3072,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["encrypt", "decrypt"],
  );
  return {
    pub: b64(new Uint8Array(await subtle().exportKey("spki", pair.publicKey))),
    pkcs8: new Uint8Array(await subtle().exportKey("pkcs8", pair.privateKey)),
  };
}

/** The same book, its key sealed for another public key (the content is not touched). */
export async function rewrapBook(
  privateKey: CryptoKey,
  publicKey: CryptoKey,
  item: VaultItem,
): Promise<VaultItem> {
  const bookKey = await subtle().unwrapKey(
    "raw",
    item.key,
    privateKey,
    { name: "RSA-OAEP" },
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"],
  );
  return { ...item, key: await subtle().wrapKey("raw", bookKey, publicKey, { name: "RSA-OAEP" }) };
}

export async function readMeta<T>(bookKey: CryptoKey, item: VaultItem): Promise<T> {
  return JSON.parse(dec.decode(await decryptPart(bookKey, item.meta))) as T;
}

/** The book details changed (reading progress, bookmarks…): only that part is encrypted again. */
/** the same item with a new file (a PDF with annotations saved into it) */
export async function rewriteFile(
  bookKey: CryptoKey,
  item: VaultItem,
  file: Uint8Array,
): Promise<VaultItem> {
  return { ...item, file: await encryptPart(bookKey, file) };
}

export async function rewriteMeta(
  bookKey: CryptoKey,
  item: VaultItem,
  meta: unknown,
): Promise<VaultItem> {
  return { ...item, meta: await encryptPart(bookKey, enc.encode(JSON.stringify(meta))) };
}

// ---- "boxes": what a device publishes about its hidden books in the shared folder ------------
//
// A box is a file of fixed size (a multiple of BOX_SIZE) that looks like random bytes:
//   [76 bytes: the box key sealed with the password]
//   [76 bytes: the box key sealed with the recovery key]
//   [12 bytes iv][AES-GCM of: 4-byte length + JSON + random padding]
// The box key is derived from the private key, so every device that has it opens every box
// without asking for the password; a new device opens one with the password (or recovery key).
// Devices without hidden books write boxes of random bytes of the same size: nobody can tell.

export const BOX_SIZE = 32 * 1024;
const HEAD = 76;

/** the key of the boxes and of the item files, derived from the private key */
export async function boxKey(privateKey: Uint8Array): Promise<CryptoKey> {
  const digest = await subtle().digest(
    "SHA-256",
    new Uint8Array([...enc.encode("librarium-box-v1"), ...privateKey]) as BufferSource,
  );
  return subtle().importKey("raw", digest, { name: "AES-GCM", length: 256 }, true, [
    "encrypt",
    "decrypt",
  ]);
}

/** the box key sealed with a secret (password or recovery key): 76 bytes */
export async function sealHead(
  secret: string,
  rounds: number,
  key: CryptoKey,
): Promise<Uint8Array> {
  const raw = new Uint8Array(await subtle().exportKey("raw", key));
  const salt = random(16);
  const iv = random(12);
  const k = await kek(secret, salt, rounds);
  const data = new Uint8Array(
    await subtle().encrypt({ name: "AES-GCM", iv: iv as BufferSource }, k, raw as BufferSource),
  );
  return new Uint8Array([...salt, ...iv, ...data]);
}

async function openHead(
  secret: string,
  rounds: number,
  head: Uint8Array,
): Promise<CryptoKey | null> {
  try {
    const k = await kek(secret, head.slice(0, 16), rounds);
    const raw = await subtle().decrypt(
      { name: "AES-GCM", iv: head.slice(16, 28) as BufferSource },
      k,
      head.slice(28, HEAD) as BufferSource,
    );
    return subtle().importKey("raw", raw, { name: "AES-GCM", length: 256 }, true, [
      "encrypt",
      "decrypt",
    ]);
  } catch {
    return null;
  }
}

export const randomHead = () => random(HEAD);

export async function makeBox(
  key: CryptoKey,
  heads: { pw: Uint8Array; rk: Uint8Array },
  content: unknown,
): Promise<Uint8Array> {
  const json = enc.encode(JSON.stringify(content));
  const total = BOX_SIZE * Math.ceil((json.length + 4 + 2 * HEAD + 12 + 16) / BOX_SIZE);
  const plain = random(total - 2 * HEAD - 12 - 16);
  new DataView(plain.buffer).setUint32(0, json.length);
  plain.set(json, 4);
  const iv = random(12);
  const sealed = new Uint8Array(
    await subtle().encrypt({ name: "AES-GCM", iv: iv as BufferSource }, key, plain as BufferSource),
  );
  const out = new Uint8Array(total);
  out.set(heads.pw, 0);
  out.set(heads.rk, HEAD);
  out.set(iv, 2 * HEAD);
  out.set(sealed, 2 * HEAD + 12);
  return out;
}

/** a box opened with the box key; null if it is not one (a decoy, or another vault) */
export async function openBox<T>(key: CryptoKey, box: Uint8Array): Promise<T | null> {
  try {
    const plain = new Uint8Array(
      await subtle().decrypt(
        { name: "AES-GCM", iv: box.slice(2 * HEAD, 2 * HEAD + 12) as BufferSource },
        key,
        box.slice(2 * HEAD + 12) as BufferSource,
      ),
    );
    const len = new DataView(plain.buffer).getUint32(0);
    return JSON.parse(dec.decode(plain.subarray(4, 4 + len))) as T;
  } catch {
    return null;
  }
}

/** a box opened with the password or the recovery key (new device) */
export async function openBoxWithSecret<T>(
  box: Uint8Array,
  secret: string,
  kind: "pw" | "rk",
  rounds = kind === "pw" ? PASSWORD_ROUNDS : RECOVERY_ROUNDS,
): Promise<{ key: CryptoKey; content: T } | null> {
  const head = kind === "pw" ? box.slice(0, HEAD) : box.slice(HEAD, 2 * HEAD);
  const key = await openHead(kind === "pw" ? secret : normalizeRecoveryKey(secret), rounds, head);
  if (!key) return null;
  const content = await openBox<T>(key, box);
  return content ? { key, content } : null;
}

export const boxHeads = (box: Uint8Array) => ({
  pw: box.slice(0, HEAD),
  rk: box.slice(HEAD, 2 * HEAD),
});

/** an item file: the encrypted book again encrypted with the box key, so nothing in it is readable */
export async function wrapFile(key: CryptoKey, bytes: Uint8Array): Promise<Uint8Array> {
  const iv = random(12);
  const data = new Uint8Array(
    await subtle().encrypt({ name: "AES-GCM", iv: iv as BufferSource }, key, bytes as BufferSource),
  );
  const out = new Uint8Array(12 + data.length);
  out.set(iv);
  out.set(data, 12);
  return out;
}
export async function unwrapFile(key: CryptoKey, bytes: Uint8Array): Promise<Uint8Array | null> {
  try {
    return new Uint8Array(
      await subtle().decrypt(
        { name: "AES-GCM", iv: bytes.slice(0, 12) as BufferSource },
        key,
        bytes.slice(12) as BufferSource,
      ),
    );
  } catch {
    return null;
  }
}

/** random bytes, for the decoy files */
export function randomBytes(n: number): Uint8Array {
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i += 65536) out.set(random(Math.min(65536, n - i)), i);
  return out;
}

// ---- the main section ---------------------------------------------------------------------------
// Every section keeps a copy of its private key sealed with the public key of the main section:
// sealing needs no password, so even a section created by someone else (with "Hide" and a password
// of their own) can be opened from the main one. The copy has always the same size, and it is
// filled with random content when there is no main section: nothing tells whether one exists.

/** room for the private key (RSA 3072 in PKCS#8 is about 1.8 KB) and its length */
const UP_ROOM = 2048;

export async function sealForMain(mainPub: string, payload: Uint8Array): Promise<string> {
  const pub = await importPublic(mainPub);
  const aes = await subtle().generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt"]);
  const wrapped = new Uint8Array(await subtle().wrapKey("raw", aes, pub, { name: "RSA-OAEP" }));
  const room = random(UP_ROOM);
  new DataView(room.buffer).setUint16(0, payload.length);
  room.set(payload.subarray(0, UP_ROOM - 2), 2);
  const iv = random(12);
  const data = new Uint8Array(
    await subtle().encrypt({ name: "AES-GCM", iv: iv as BufferSource }, aes, room as BufferSource),
  );
  const out = new Uint8Array(2 + wrapped.length + 12 + data.length);
  new DataView(out.buffer).setUint16(0, wrapped.length);
  out.set(wrapped, 2);
  out.set(iv, 2 + wrapped.length);
  out.set(data, 2 + wrapped.length + 12);
  return b64(out);
}

/** The private key of a section, opened with the private key of the main one; null if not sealed for it. */
export async function openFromMain(
  mainPkcs8: Uint8Array,
  sealed: string,
): Promise<Uint8Array | null> {
  const pkcs8 = await openSealed(mainPkcs8, sealed);
  if (!pkcs8) return null;
  try {
    await importPrivate(pkcs8);
    return pkcs8;
  } catch {
    return null;
  }
}

/** What sealForMain sealed, opened with the private key it was sealed for (null if not for it). */
export async function openSealed(
  mainPkcs8: Uint8Array,
  sealed: string,
): Promise<Uint8Array | null> {
  try {
    const bytes = unb64(sealed);
    const n = new DataView(bytes.buffer, bytes.byteOffset).getUint16(0);
    const priv = await importPrivate(mainPkcs8);
    const aes = await subtle().unwrapKey(
      "raw",
      bytes.subarray(2, 2 + n) as BufferSource,
      priv,
      { name: "RSA-OAEP" },
      { name: "AES-GCM" },
      false,
      ["decrypt"],
    );
    const room = new Uint8Array(
      await subtle().decrypt(
        { name: "AES-GCM", iv: bytes.subarray(2 + n, 14 + n) as BufferSource },
        aes,
        bytes.subarray(14 + n) as BufferSource,
      ),
    );
    const len = new DataView(room.buffer).getUint16(0);
    return room.slice(2, 2 + len);
  } catch {
    return null;
  }
}

// ---- content keys (the diary with the padlock) -------------------------------------------------

/** a new random key for one item's content, with its bytes (to seal it for a section) */
export async function newContentKey(): Promise<{ key: CryptoKey; raw: Uint8Array }> {
  const raw = random(32);
  return { key: await contentKeyFrom(raw), raw };
}
export const contentKeyFrom = (raw: Uint8Array) =>
  subtle().importKey("raw", raw as BufferSource, { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);

/** Random content of the same size, for a section with no main one to seal for. */
export const fillerForMain = (ownPub: string) => sealForMain(ownPub, random(1794));
