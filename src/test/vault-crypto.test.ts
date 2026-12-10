import { describe, expect, it } from "vitest";
import {
  changePassword,
  createVault,
  importPrivate,
  importPublic,
  newRecovery,
  newRecoveryKey,
  normalizeRecoveryKey,
  openBookKey,
  openWithPassword,
  openWithRecoveryKey,
  readMeta,
  rewriteMeta,
  sealBook,
  decryptPart,
  BOX_SIZE,
  boxKey,
  makeBox,
  openBox,
  openBoxWithSecret,
  randomBytes,
  randomHead,
  sealHead,
  unwrapFile,
  wrapFile,
} from "@/lib/library/vault-crypto";

// few rounds: the tests check the logic, not the strength
const FAST = { pw: 1000, rk: 1000 };

describe("hidden books: cryptography", () => {
  it("opens with the password and with the recovery key, never with a wrong one", async () => {
    const { config, privateKey, recoveryKey } = await createVault("segreto", FAST);
    expect(await openWithPassword(config, "segreto")).toEqual(privateKey);
    expect(await openWithPassword(config, "Segreto")).toBeNull();
    expect(await openWithRecoveryKey(config, recoveryKey)).toEqual(privateKey);
    // typed by hand: lower case, spaces instead of dashes
    expect(await openWithRecoveryKey(config, recoveryKey.toLowerCase().replace(/-/g, " "))).toEqual(
      privateKey,
    );
    expect(await openWithRecoveryKey(config, newRecoveryKey())).toBeNull();
  }, 30_000);

  it("seals a book without the password and opens it with the private key", async () => {
    const { config, privateKey } = await createVault("pw", FAST);
    const file = new Uint8Array([1, 2, 3, 4, 5]);
    const cover = new Uint8Array([9, 9, 9]);
    const item = await sealBook(await importPublic(config.pub), { title: "Diario" }, file, [
      { name: "", type: "image/jpeg", bytes: cover },
    ]);
    // nothing readable is stored
    expect(new Uint8Array(item.file.data)).not.toEqual(file);
    const key = await openBookKey(await importPrivate(privateKey), item);
    expect(await readMeta(key, item)).toEqual({ title: "Diario" });
    expect(await decryptPart(key, item.file)).toEqual(file);
    expect(await decryptPart(key, item.covers[0]!.part)).toEqual(cover);
    const updated = await rewriteMeta(key, item, { title: "Diario", progress: 0.5 });
    expect(await readMeta(key, updated)).toEqual({ title: "Diario", progress: 0.5 });
  }, 30_000);

  it("changes password and recovery key without touching the books", async () => {
    const { config, privateKey, recoveryKey } = await createVault("vecchia", FAST);
    const c2 = await changePassword(config, privateKey, "nuova", FAST.pw);
    expect(await openWithPassword(c2, "vecchia")).toBeNull();
    expect(await openWithPassword(c2, "nuova")).toEqual(privateKey);
    expect(await openWithRecoveryKey(c2, recoveryKey)).toEqual(privateKey);
    const { config: c3, recoveryKey: rk2 } = await newRecovery(c2, privateKey, FAST.rk);
    expect(await openWithRecoveryKey(c3, recoveryKey)).toBeNull();
    expect(await openWithRecoveryKey(c3, rk2)).toEqual(privateKey);
    expect(c3.pub).toBe(config.pub);
  }, 30_000);

  it("writes recovery keys that are easy to copy", () => {
    const k = newRecoveryKey();
    expect(k).toMatch(/^([A-Z2-9]{4}-){7}[A-Z2-9]{4}$/);
    expect(k).not.toMatch(/[IO01]/);
    expect(normalizeRecoveryKey(" abcd efgh ")).toBe("ABCD-EFGH");
  });
});

describe("hidden books: boxes in the shared folder", () => {
  it("opens with the box key, with the password and with the recovery key; looks random otherwise", async () => {
    const { privateKey, recoveryKey } = await createVault("pw", FAST);
    const key = await boxKey(privateKey);
    const heads = {
      pw: await sealHead("pw", 1000, key),
      rk: await sealHead(normalizeRecoveryKey(recoveryKey), 1000, key),
    };
    const box = await makeBox(key, heads, { items: { a: { at: 1 } } });
    expect(box.length % BOX_SIZE).toBe(0);
    expect(await openBox(await boxKey(privateKey), box)).toEqual({ items: { a: { at: 1 } } });
    expect((await openBoxWithSecret(box, "pw", "pw", 1000))?.content).toEqual({
      items: { a: { at: 1 } },
    });
    expect((await openBoxWithSecret(box, recoveryKey, "rk", 1000))?.content).toBeTruthy();
    expect(await openBoxWithSecret(box, "wrong", "pw", 1000)).toBeNull();
    // a decoy of random bytes is not a box
    expect(await openBox(key, randomBytes(BOX_SIZE))).toBeNull();
    // and nothing readable inside
    expect(new TextDecoder().decode(box)).not.toContain("items");
  }, 30_000);

  it("a big content takes more blocks", async () => {
    const { privateKey } = await createVault("pw", FAST);
    const key = await boxKey(privateKey);
    const box = await makeBox(
      key,
      { pw: randomHead(), rk: randomHead() },
      { x: "y".repeat(40_000) },
    );
    expect(box.length).toBe(2 * BOX_SIZE);
  }, 30_000);

  it("wraps item files", async () => {
    const { privateKey } = await createVault("pw", FAST);
    const key = await boxKey(privateKey);
    const data = new Uint8Array([1, 2, 3]);
    expect(await unwrapFile(key, await wrapFile(key, data))).toEqual(data);
    expect(await unwrapFile(key, randomBytes(64))).toBeNull();
  }, 30_000);
});

describe("main section", () => {
  it("opens a key sealed for it, and only that; the filler looks the same", async () => {
    const { sealForMain, openFromMain, fillerForMain } = await import("@/lib/library/vault-crypto");
    const main = await createVault("principale", { pw: 1000, rk: 1000 });
    const other = await createVault("altra", { pw: 1000, rk: 1000 });
    const sealed = await sealForMain(main.config.pub, other.privateKey);
    const opened = await openFromMain(main.privateKey, sealed);
    expect(opened && Array.from(opened)).toEqual(Array.from(other.privateKey));
    // the other section cannot open what was sealed for the main one
    expect(await openFromMain(other.privateKey, sealed)).toBeNull();
    const filler = await fillerForMain(other.config.pub);
    expect(filler.length).toBe(sealed.length);
    expect(await openFromMain(main.privateKey, filler)).toBeNull();
  }, 60000);
});
