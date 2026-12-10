import { describe, expect, it } from "vitest";
import { formatBytes, renamedFileName } from "@/lib/library/fileinfo";
import {
  clampFontScale,
  FONT_SCALE_DEFAULT,
  FONT_SCALE_MAX,
  FONT_SCALE_MIN,
  marginAttrs,
  READER_FONTS,
} from "@/lib/reader-options";

describe("rename", () => {
  it("keeps the original extension", () => {
    expect(renamedFileName("Il nome della rosa.epub", "Il nome della rosa - Eco")).toBe(
      "Il nome della rosa - Eco.epub",
    );
    expect(renamedFileName("libro.fb2.zip", "Nuovo")).toBe("Nuovo.fb2.zip");
  });
  it("removes characters that are not valid in file names", () => {
    expect(renamedFileName("a.pdf", "Guerra/Pace: parte 1?")).toBe("Guerra Pace parte 1.pdf");
  });
  it("never produces an empty name", () => {
    expect(renamedFileName("a.pdf", " .. ")).toBe("book.pdf");
  });
});

describe("file size", () => {
  it("formats bytes, KB and MB", () => {
    expect(formatBytes(512, "en")).toBe("512 B");
    expect(formatBytes(1536, "en")).toBe("1.5 KB");
    expect(formatBytes(2 * 1024 * 1024, "en")).toBe("2.0 MB");
  });
});

describe("reader margins", () => {
  const px = (m: "narrow" | "normal" | "wide", w: number, h: number) =>
    parseInt(marginAttrs(m, w, h).margin, 10);
  it("grows from narrow to wide", () => {
    expect(px("narrow", 1032, 1376)).toBeLessThan(px("normal", 1032, 1376));
    expect(px("normal", 1032, 1376)).toBeLessThan(px("wide", 1032, 1376));
    expect(px("narrow", 440, 874)).toBeLessThan(px("normal", 440, 874));
    expect(px("normal", 440, 874)).toBeLessThan(px("wide", 440, 874));
  });
  it("on iPad top and bottom follow the wide side margins", () => {
    // 1032 px wide, text column capped at 780 px: about 150 px at the sides, so well over the old 72 px
    expect(px("normal", 1032, 1376)).toBeGreaterThan(110);
    expect(px("normal", 1032, 1376)).toBeLessThanOrEqual(Math.round(1376 * 0.16));
  });
  it("on iPhone keeps comfortable top and bottom margins", () => {
    expect(px("normal", 440, 874)).toBeGreaterThanOrEqual(36);
  });
});

describe("text size", () => {
  it("allows at least twice the old default and stays in range", () => {
    expect(FONT_SCALE_MAX).toBeGreaterThanOrEqual(200);
    expect(clampFontScale(1000)).toBe(FONT_SCALE_MAX);
    expect(clampFontScale(10)).toBe(FONT_SCALE_MIN);
    expect(clampFontScale(NaN)).toBe(FONT_SCALE_DEFAULT);
  });
});

describe("fonts", () => {
  it("offers Times New Roman and Book Antiqua, each once", () => {
    const ids = READER_FONTS.map((f) => f.id);
    expect(ids).toContain("times");
    expect(ids).toContain("bookantiqua");
    expect(new Set(ids).size).toBe(ids.length);
  });
});
