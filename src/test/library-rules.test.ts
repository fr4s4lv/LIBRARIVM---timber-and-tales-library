import { describe, expect, it } from "vitest";
import {
  BOOKS_PER_SHELF_RANGE,
  clampBooksPerShelf,
  deviceClassFor,
  toShelfRows,
} from "@/lib/bookcase/shelf";
import { getStyle, migrateVariantId } from "@/lib/bookcase/catalog";
import { detectFormat } from "@/lib/library/formats";

describe("books per shelf", () => {
  it("treats an iPhone as phone and an iPad as tablet", () => {
    expect(deviceClassFor(390, 844, 390)).toBe("phone");
    expect(deviceClassFor(844, 390, 844)).toBe("phone"); // iPhone in landscape
    expect(deviceClassFor(820, 1180, 820)).toBe("tablet");
  });

  it("keeps separate ranges for iPhone and iPad", () => {
    expect(BOOKS_PER_SHELF_RANGE.phone).toMatchObject({ min: 2, max: 6 });
    expect(BOOKS_PER_SHELF_RANGE.tablet).toMatchObject({ min: 3, max: 12 });
    expect(clampBooksPerShelf("phone", 9)).toBe(6);
    expect(clampBooksPerShelf("tablet", 9)).toBe(9);
    expect(clampBooksPerShelf("tablet", 1)).toBe(3);
  });

  it("puts the chosen number of books on each shelf", () => {
    const rows = toShelfRows([1, 2, 3, 4, 5, 6, 7], 3, 4);
    expect(rows.map((r) => r.length)).toEqual([3, 3, 1, 0]);
  });
});

describe("bookcase styles", () => {
  // the new versions of some woods sit beside the old ones for a while, to compare them
  const trial = <T extends { id: string }>(list: T[]) =>
    list.filter((f) => !/-nuov[oa]$/.test(f.id));

  it("offers the requested woods for classic and antique", () => {
    const woods = [
      "Noce",
      "Wengé",
      "Mogano rosso",
      "Ciliegio",
      "Rovere",
      "Castagno",
      "Betulla",
      "Palissandro",
      "Ebano",
      "Pino",
      "Frassino",
      "Mogano scuro",
      "Faggio",
      "Ulivo",
      "Radica",
    ];
    expect(trial(getStyle("classico").finishes).map((f) => f.label)).toEqual(woods);
    expect(trial(getStyle("antico").finishes).map((f) => f.label)).toEqual(woods);
  });

  it("offers the requested tints for modern", () => {
    expect(getStyle("moderno").finishes.map((f) => f.label)).toEqual([
      "Tortora",
      "Bianco",
      "Grigio chiaro",
      "Grigio scuro",
      "Ocra",
      "Legno moderno",
      "Verde salvia",
      "Blu petrolio",
      "Frassino",
      "Blu notte",
      "Rosa cipria",
      "Rovere grigio",
      "Terracotta",
      "Verde bosco",
      "Rovere miele",
    ]);
  });

  it("offers fifteen woods for classic and antique and fifteen finishes for modern", () => {
    for (const id of ["classico", "antico"] as const)
      expect(trial(getStyle(id).finishes)).toHaveLength(15);
    expect(getStyle("moderno").finishes).toHaveLength(15);
  });

  it("has at least eight variants for every style, each with its own id", () => {
    for (const id of ["classico", "antico", "moderno"] as const) {
      const ids = getStyle(id).variants.map((v) => v.id);
      expect(ids.length).toBeGreaterThanOrEqual(8);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("carries a saved classical choice over to the renamed variants", () => {
    expect(migrateVariantId("classico", "barocco")).toBe("dorato");
    expect(migrateVariantId("classico", "dorato")).toBe("ionico-dorato");
    expect(migrateVariantId("classico", "ionico")).toBe("ionico");
    expect(migrateVariantId("antico", "tortile")).toBe("tortile");
  });
});

describe("ebook formats", () => {
  it("opens common ebook formats", () => {
    for (const name of [
      "a.epub",
      "a.mobi",
      "a.azw3",
      "a.fb2",
      "a.fb2.zip",
      "a.cbz",
      "a.pdf",
      "a.txt",
      "a.docx",
    ]) {
      expect(detectFormat(name).supported).toBe(true);
    }
  });

  it("explains formats that cannot be opened", () => {
    const kfx = detectFormat("Libro.KFX");
    expect(kfx.supported).toBe(false);
    expect(detectFormat("x.cbr").supported).toBe(false);
  });
});
