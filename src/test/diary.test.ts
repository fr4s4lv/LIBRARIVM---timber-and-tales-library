import { unzipSync, strFromU8 } from "fflate";
import { describe, expect, it } from "vitest";
import {
  buildDiaryEpub,
  entryIdFromTarget,
  liveEntries,
  lockEntries,
  mergeEntries,
  mergeSyncedDiary,
  sealEntries,
  unlockEntries,
  type DiaryData,
  type DiaryEntry,
} from "@/lib/library/diary";
import { createVault } from "@/lib/library/vault-crypto";
import type { BookMeta } from "@/lib/library/types";

const FAST = { pw: 1000, rk: 1000 };
const e = (id: string, p: Partial<DiaryEntry> = {}): DiaryEntry => ({
  id,
  text: `testo ${id}`,
  createdAt: 1,
  updatedAt: 1,
  ...p,
});
const data = (entries: DiaryEntry[], lock?: DiaryData["lock"]): DiaryData => ({
  v: 1,
  mode: "days",
  ruling: "lines",
  leather: "bordeaux",
  style: {},
  entries,
  lock,
});
const meta = (d: DiaryData): BookMeta =>
  ({ id: "x", title: "Diario", engine: "diary", diary: d, bookmarks: [] }) as unknown as BookMeta;

describe("diary", () => {
  it("orders the pages by date, then as written; empty and deleted pages are not shown", () => {
    const list = liveEntries([
      e("b", { date: "2026-11-25", createdAt: 5 }),
      e("a", { date: "2026-11-24", createdAt: 9 }),
      e("c", { date: "2026-11-25", createdAt: 2 }),
      e("gone", { deleted: true }),
      e("empty", { text: "  " }),
    ]);
    expect(list.map((x) => x.id)).toEqual(["a", "c", "b"]);
  });

  it("joins the pages of two devices, each page as last changed", () => {
    const merged = mergeEntries(
      [e("a", { text: "vecchio", updatedAt: 1 }), e("b")],
      [e("a", { text: "nuovo", updatedAt: 2 }), e("c")],
    );
    expect(merged.find((x) => x.id === "a")?.text).toBe("nuovo");
    expect(merged.map((x) => x.id).sort()).toEqual(["a", "b", "c"]);
    // the copy from the folder lacks a page written here: it is kept, and marked to go back
    const r = mergeSyncedDiary(meta(data([e("a"), e("local")])), meta(data([e("a")])));
    expect(r.changed).toBe(true);
    expect(r.meta.diary?.entries?.map((x) => x.id).sort()).toEqual(["a", "local"]);
    const same = mergeSyncedDiary(meta(data([e("a")])), meta(data([e("a")])));
    expect(same.changed).toBe(false);
  });

  it("makes a book with one chapter per page, ruled with the line height", () => {
    const blob = buildDiaryEpub(
      "Mio diario",
      data([e("p1", { date: "2026-11-25" })]),
      [e("p1", { date: "2026-11-25", text: "riga uno\n\nriga <tre>" })],
      1.5,
    );
    const read = new Promise<ArrayBuffer>((res) => {
      const r = new FileReader();
      r.onload = () => res(r.result as ArrayBuffer);
      r.readAsArrayBuffer(blob);
    });
    return read.then((buf) => {
      const files = unzipSync(new Uint8Array(buf));
      const page = strFromU8(files["OEBPS/e-p1.xhtml"]!);
      expect(page).toContain("riga &lt;tre&gt;");
      expect(page).toContain("style.css");
      expect(strFromU8(files["OEBPS/style.css"]!)).toContain("1.5rem");
      expect(strFromU8(files["OEBPS/nav.xhtml"]!)).toContain("e-p1.xhtml");
      expect(entryIdFromTarget("OEBPS/e-p1.xhtml")).toBe("p1");
    });
  });

  it("padlock: only the section's key opens the pages, and they can be saved again", async () => {
    const a = await createVault("uno", FAST);
    const b = await createVault("due", FAST);
    const pages = [e("p1", { text: "segreto" })];
    const { lock, key } = await lockEntries(a.config.pub, pages);
    expect(lock.data).not.toContain("segreto");
    expect(await unlockEntries(lock, b.privateKey)).toBeNull();
    const opened = await unlockEntries(lock, a.privateKey);
    expect(opened?.entries[0]?.text).toBe("segreto");
    const again = await sealEntries(lock, key, [...pages, e("p2", { text: "altro" })]);
    expect((await unlockEntries(again, a.privateKey))?.entries.map((x) => x.text)).toEqual([
      "segreto",
      "altro",
    ]);
  });
});
