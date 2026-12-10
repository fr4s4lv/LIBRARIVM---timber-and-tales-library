import { describe, expect, it } from "vitest";
import {
  hash01,
  packSpines,
  spineDirection,
  spineShelfHeight,
  spineAuthor,
  spineSize,
  spinesSupported,
} from "@/lib/bookcase/spines";
import { pickSpineColors } from "@/lib/library/cover-color";

describe("spines view", () => {
  it("packs the books in order, as many as fit, then adds empty shelves", () => {
    expect(packSpines([30, 30, 30, 30], 95, 2, 1)).toEqual([[0, 1, 2], [3]]);
    expect(packSpines([30, 30], 100, 2, 4)).toEqual([[0, 1], [], [], []]);
    // a book wider than the shelf still gets its own shelf
    expect(packSpines([200, 20], 100, 2, 1)).toEqual([[0], [1]]);
    expect(packSpines([], 100, 2, 2)).toEqual([[], []]);
  });

  it("gives each book a stable, plausible size", () => {
    const a = spineSize("book-1", 2_000_000, 150);
    expect(spineSize("book-1", 2_000_000, 150)).toEqual(a);
    for (const id of ["a", "b", "c", "d", "e", "f", "g", "h"]) {
      const s = spineSize(id, 500_000, 150);
      expect(s.height).toBeGreaterThanOrEqual(126);
      expect(s.height).toBeLessThanOrEqual(150);
      expect(s.width).toBeGreaterThanOrEqual(18);
      expect(s.width).toBeLessThanOrEqual(36);
    }
    // a fuller book is thicker
    expect(spineSize("x", 30_000_000, 150).width).toBeGreaterThan(
      spineSize("x", 10_000, 150).width,
    );
  });

  it("keeps the shelves as tall as in the covers view", () => {
    expect(spineShelfHeight(300, 3, 15)).toBe(135);
    expect(spineShelfHeight(2000, 1, 0)).toBe(300);
  });

  it("writes the title the way books do in each language", () => {
    expect(spineDirection("it")).toBe("up");
    expect(spineDirection("de")).toBe("up");
    expect(spineDirection("en")).toBe("down");
    expect(spineDirection("sv")).toBe("down");
    expect(spineDirection("zh")).toBe("upright");
  });

  it("keeps the covers on the shelves built for one book per compartment", () => {
    expect(spinesSupported("classico", "ionico")).toBe(true);
    expect(spinesSupported("moderno", "cornice")).toBe(true);
    expect(spinesSupported("moderno", "cubi")).toBe(false);
    expect(spinesSupported("moderno", "asimmetrica")).toBe(false);
  });

  it("puts only the surname of the first author on the spine", () => {
    expect(spineAuthor("Giuseppe Tomasi di Lampedusa")).toBe("Lampedusa");
    expect(spineAuthor("Fruttero e Lucentini")).toBe("Fruttero");
    expect(spineAuthor("Umberto Eco; Altri")).toBe("Eco");
    expect(spineAuthor(undefined)).toBe("");
  });

  it("hashes to [0, 1)", () => {
    for (const s of ["", "a", "Il Gattopardo", "x".repeat(500)]) {
      const v = hash01(s);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe("spine colours", () => {
  const fill = (parts: [number, [number, number, number]][]) => {
    const px: number[] = [];
    for (const [n, [r, g, b]] of parts) for (let i = 0; i < n; i++) px.push(r, g, b, 255);
    return new Uint8ClampedArray(px);
  };
  it("prefers the colour of the cover to its white background", () => {
    const c = pickSpineColors(
      fill([
        [60, [250, 250, 250]],
        [40, [150, 30, 30]],
      ]),
    );
    expect(c.bg).toBe("#961e1e");
    expect(c.fg).toBe("#f7efdc"); // light text on a dark red
  });
  it("uses dark text on a light spine", () => {
    expect(pickSpineColors(fill([[10, [230, 210, 120]]])).fg).toBe("#1f1a16");
  });
  it("has a default for an empty picture", () => {
    expect(pickSpineColors(new Uint8ClampedArray(0)).bg).toMatch(/^#/);
  });
});
