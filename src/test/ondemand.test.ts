import { beforeEach, describe, expect, it } from "vitest";

describe("books on request", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("keeps its choices on this device and marks books in the folder", async () => {
    const m = await import("@/lib/sync/ondemand");
    m.setDownloadMode("demand");
    m.setEvictAfter("3d");
    m.markRemote("a", true);
    expect(m.isRemote("a")).toBe(true);
    m.markRemote("a", false);
    expect(m.isRemote("a")).toBe(false);
    expect(m.getOnDemand().fetchedAt["a"]).toBeTypeOf("number");
    m.markRemote("c", true, true);
    expect(m.getOnDemand().manual).toEqual(["c"]);
    m.markRemote("c", false);
    expect(m.getOnDemand().manual).toEqual([]);
    m.setPinned("b", true);
    m.pruneOnDemand(new Set(["a"]));
    expect(m.getOnDemand().pinned).toEqual([]);
    const saved = JSON.parse(localStorage.getItem("librarium:ondemand:v1")!);
    expect(saved.mode).toBe("demand");
    expect(saved.evictAfter).toBe("3d");
    expect(saved.downloading).toBeUndefined();
  });

  it("removes downloads only after the chosen time, never books being read or kept", async () => {
    const m = await import("@/lib/sync/ondemand");
    const day = 24 * 60 * 60 * 1000;
    const now = 100 * day;
    const s = { ...m.getOnDemand(), mode: "demand" as const, evictAfter: "1w" as const };
    const book = { id: "x", addedAt: 0, lastOpenedAt: now - 8 * day };
    expect(m.evictable(book, s, now)).toBe(true);
    expect(m.evictable({ ...book, lastOpenedAt: now - 2 * day }, s, now)).toBe(false);
    expect(m.evictable({ ...book, progress: { fraction: 0.4 } }, s, now)).toBe(false);
    expect(m.evictable({ ...book, progress: { fraction: 1 } }, s, now)).toBe(true);
    expect(m.evictable(book, { ...s, pinned: ["x"] }, now)).toBe(false);
    expect(m.evictable(book, { ...s, evictAfter: "never" }, now)).toBe(false);
    expect(m.evictable(book, { ...s, mode: "all" }, now)).toBe(false);
    expect(m.evictable(book, { ...s, fetchedAt: { x: now - day } }, now)).toBe(false);
    m.setOpenBook("x");
    expect(m.evictable(book, s, now)).toBe(false);
    m.setOpenBook(null);
  });
});
