import { describe, expect, it } from "vitest";
import type { BookMeta } from "@/lib/library/types";
import { planHidden, planSync, type DeviceState, type LocalState } from "@/lib/sync/plan";

const meta = (id: string, extra: Partial<BookMeta> = {}): BookMeta => ({
  id,
  title: id,
  author: "",
  formatLabel: "EPUB",
  engine: "foliate",
  fileName: `${id}.epub`,
  originalName: `${id}.epub`,
  size: 1,
  addedAt: 1,
  favorite: false,
  hasCover: false,
  bookmarks: [],
  ...extra,
});
const device = (books: DeviceState["books"], extra: Partial<DeviceState> = {}): DeviceState => ({
  v: 1,
  device: "other",
  name: "iPad",
  savedAt: 0,
  books,
  collections: {},
  ...extra,
});
const local = (books: LocalState["books"], extra: Partial<LocalState> = {}): LocalState => ({
  books,
  collections: {},
  ...extra,
});
const folder = (bookFiles: string[] = [], coverFiles: string[] = []) => ({
  bookFiles: new Set(bookFiles),
  coverFiles: new Set(coverFiles),
});

describe("synchronisation plan", () => {
  it("uploads the books of this device that are not in the folder yet", () => {
    const p = planSync(local({ a: { at: 5, meta: meta("a") } }), [], folder());
    expect(p.uploadBooks).toEqual(["a"]);
    expect(p.merged.books["a"]?.at).toBe(5);
  });

  it("brings in a book added on another device, once its file is in the folder", () => {
    const remote = device({ b: { at: 7, meta: meta("b") } });
    expect(planSync(local({}), [remote], folder(["b"])).importBooks.map((x) => x.id)).toEqual([
      "b",
    ]);
    // file not uploaded yet: nothing to do now, it stays known
    const p = planSync(local({}), [remote], folder([]));
    expect(p.importBooks).toEqual([]);
    expect(p.merged.books["b"]?.at).toBe(7);
  });

  it("keeps the newest reading progress", () => {
    const mine = { at: 10, meta: meta("a", { progress: { fraction: 0.2 } }) };
    const theirs = { at: 20, meta: meta("a", { progress: { fraction: 0.6 } }) };
    const p = planSync(local({ a: mine }), [device({ a: theirs })], folder(["a"]));
    expect(p.updateBooks).toEqual([{ id: "a", record: theirs, covers: false }]);
    // and the other way round: this device is newer, nothing to take
    const q = planSync(local({ a: { ...mine, at: 30 } }), [device({ a: theirs })], folder(["a"]));
    expect(q.updateBooks).toEqual([]);
    expect(q.merged.books["a"]?.at).toBe(30);
  });

  it("deletes everywhere a book deleted on one device, unless it changed here afterwards", () => {
    const p = planSync(
      local({ a: { at: 10, meta: meta("a") } }),
      [device({ a: { at: 20, deleted: true } })],
      folder(["a"]),
    );
    expect(p.deleteBooks).toEqual([{ id: "a", at: 20 }]);
    expect(p.removeBookFiles).toEqual(["a"]);
    // read here after the deletion over there: this device wins, the book comes back
    const q = planSync(
      local({ a: { at: 30, meta: meta("a") } }),
      [device({ a: { at: 20, deleted: true } })],
      folder([]),
    );
    expect(q.deleteBooks).toEqual([]);
    expect(q.uploadBooks).toEqual(["a"]);
  });

  it("does not bring back a book this device deleted", () => {
    const p = planSync(
      local({ a: { at: 30, deleted: true } }),
      [device({ a: { at: 20, meta: meta("a") } })],
      folder(["a"]),
    );
    expect(p.importBooks).toEqual([]);
    expect(p.removeBookFiles).toEqual(["a"]);
    expect(p.merged.books["a"]?.deleted).toBe(true);
  });

  it("takes the covers when they changed", () => {
    const mine = { at: 1, meta: meta("a", { hasCover: true, coverRev: 1 }) };
    const theirs = {
      at: 2,
      meta: meta("a", { hasCover: true, coverRev: 2 }),
      covers: ["a.2-0-1.main.img"],
    };
    const p = planSync(
      local({ a: mine }),
      [device({ a: theirs })],
      folder(["a"], ["a.2-0-1.main.img"]),
    );
    expect(p.updateBooks[0]?.covers).toBe(true);
    // this device's covers not in the folder yet: upload them
    const q = planSync(local({ a: { ...theirs, at: 3 } }), [], folder(["a"], []));
    expect(q.uploadCovers).toEqual(["a"]);
  });

  it("merges collections and settings by the newest change", () => {
    const col = { id: "c", name: "Gialli", createdAt: 1, bookIds: ["a"] };
    const p = planSync(
      local({}, { collections: { c: { at: 5, data: col } }, settings: { at: 5, value: { x: 1 } } }),
      [
        device(
          {},
          {
            collections: { c: { at: 9, data: { ...col, name: "Thriller" } } },
            settings: { at: 3, value: { x: 2 } },
          },
        ),
      ],
      folder(),
    );
    expect(p.applyCollections[0]?.record.data?.name).toBe("Thriller");
    expect(p.settings).toBeUndefined(); // the settings here are newer
    expect(p.merged.settings?.value).toEqual({ x: 1 });
    const q = planSync(
      local({}),
      [device({}, { collections: { c: { at: 9, deleted: true } } })],
      folder(),
    );
    expect(q.deleteCollections).toEqual([]); // nothing to delete here
  });

  it("with three devices, the newest of all wins", () => {
    const p = planSync(
      local({ a: { at: 1, meta: meta("a", { favorite: false }) } }),
      [
        device({ a: { at: 5, meta: meta("a", { favorite: true }) } }),
        device({ a: { at: 3, meta: meta("a", { title: "vecchio" }) } }),
      ],
      folder(["a"]),
    );
    expect(p.updateBooks[0]?.record.at).toBe(5);
  });
});

describe("synchronisation of the hidden books", () => {
  it("uploads new or changed items and takes the newer ones", () => {
    const p = planHidden(
      { a: { at: 5 }, b: { at: 9 } },
      [{ b: { at: 3 }, c: { at: 4 } }],
      new Set(["b", "c"]),
      { b: 3 },
    );
    expect(p.upload.sort()).toEqual(["a", "b"]); // a is new, b changed since its upload
    expect(p.download).toEqual(["c"]);
  });

  it("deletes everywhere, and never resurrects what this device deleted", () => {
    const p = planHidden({ a: { at: 5 } }, [{ a: { at: 8, deleted: true } }], new Set(["a"]), {
      a: 5,
    });
    expect(p.deleteLocal).toEqual(["a"]);
    expect(p.removeRemote).toEqual(["a"]);
    const q = planHidden({ a: { at: 9, deleted: true } }, [{ a: { at: 8 } }], new Set(["a"]), {});
    expect(q.download).toEqual([]);
    expect(q.removeRemote).toEqual(["a"]);
  });

  it("waits for an item whose file has not arrived yet", () => {
    const p = planHidden({}, [{ a: { at: 8 } }], new Set(), {});
    expect(p.download).toEqual([]);
    expect(p.merged["a"]?.at).toBe(8);
  });
});
