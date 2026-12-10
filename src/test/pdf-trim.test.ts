import { describe, expect, it } from "vitest";
import { contentBox, FULL_PAGE, pageTrim, samplePages, typicalBox } from "@/lib/library/pdf-trim";

/** White page w×h with black rectangles [x0, y0, x1, y1) */
function page(w: number, h: number, rects: [number, number, number, number][]) {
  const d = new Uint8ClampedArray(w * h * 4).fill(255);
  for (const [x0, y0, x1, y1] of rects)
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const i = (y * w + x) * 4;
        d[i] = d[i + 1] = d[i + 2] = 0;
      }
  return d;
}

describe("pdf trim", () => {
  it("finds the text block of a page", () => {
    const b = contentBox(page(100, 200, [[20, 30, 80, 170]]), 100, 200);
    expect(b).toEqual({ left: 0.2, top: 0.15, right: 0.8, bottom: 0.85 });
  });

  it("gives the full page for a blank page", () => {
    expect(contentBox(page(50, 50, []), 50, 50)).toEqual(FULL_PAGE);
  });

  it("ignores a lone speck in the margin", () => {
    const b = contentBox(
      page(400, 400, [
        [100, 100, 300, 300],
        [5, 5, 6, 6],
      ]),
      400,
      400,
    );
    expect(b.left).toBeCloseTo(0.25);
    expect(b.top).toBeCloseTo(0.25);
  });

  it("treats transparent pixels as paper", () => {
    const d = new Uint8ClampedArray(10 * 10 * 4); // all transparent black
    expect(contentBox(d, 10, 10)).toEqual(FULL_PAGE);
  });

  it("uses the typical box, never cutting a page and never blowing up a short one", () => {
    const typical = typicalBox([
      { left: 0.1, top: 0.1, right: 0.9, bottom: 0.9 },
      { left: 0.12, top: 0.1, right: 0.88, bottom: 0.92 },
      { left: 0.1, top: 0.12, right: 0.9, bottom: 0.9 },
      FULL_PAGE, // a full-bleed picture does not count
    ]);
    expect(typical).toEqual({ left: 0.1, top: 0.1, right: 0.9, bottom: 0.9 });
    // a page with one short line keeps the size of the others
    expect(pageTrim(typical, { left: 0.4, top: 0.4, right: 0.6, bottom: 0.45 }, 0)).toEqual(
      typical,
    );
    // a page wider than usual is shown whole
    expect(pageTrim(typical, { left: 0.02, top: 0.1, right: 0.9, bottom: 0.9 }, 0).left).toBe(0.02);
  });

  it("samples pages across the book", () => {
    expect(samplePages(1)).toEqual([1]);
    expect(samplePages(100, 5)).toEqual([2, 27, 51, 76, 100]);
    expect(samplePages(3)).toEqual([1, 2, 3]);
  });
});
