import { describe, expect, it } from "vitest";
import { pageText, type PdfTextItem } from "@/lib/tts/pdf-speech";

const it_ = (str: string, size: number, y: number, hasEOL = false): PdfTextItem => ({
  str,
  hasEOL,
  transform: [size, 0, 0, size, 50, y],
});
const view = [0, 0, 600, 800];
const items: PdfTextItem[] = [
  it_("Il viaggio fu lungo e faticoso", 12, 700),
  it_("12", 7, 705),
  it_("per tutti noi.", 12, 700, true),
  it_("Acqua: H", 12, 650),
  it_("2", 7, 646),
  it_("O e basta¹.", 12, 650, true),
  it_("12 Questa è una nota a piè di pagina molto lunga.", 8, 100, true),
];

describe("PDF read-aloud skips notes", () => {
  it("keeps everything when the option is off", () => {
    const text = pageText(items, view, false);
    expect(text).toContain("12");
    expect(text).toContain("nota a piè di pagina");
  });
  it("drops small numbers, script characters and small text at the bottom of the page", () => {
    const text = pageText(items, view, true);
    expect(text).toContain("Il viaggio fu lungo e faticoso");
    expect(text).toContain("per tutti noi.");
    expect(text).not.toMatch(/\b12\b/);
    expect(text).not.toContain("¹");
    expect(text).not.toContain("nota a piè di pagina");
    expect(text).not.toMatch(/H\s*2/);
  });
});
