import { Blob as NodeBlob } from "node:buffer";
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { sniffFormat } from "@/lib/library/sniff";

// the Blob of Node reads its bytes (the one of jsdom does not)
const blob = (b: Uint8Array | string) =>
  new NodeBlob([typeof b === "string" ? strToU8(b) : b]) as unknown as Blob;

describe("format sniffing", () => {
  it("recognises books by their content", async () => {
    expect((await sniffFormat(blob("%PDF-1.7\n1 0 obj")))?.ext).toBe("pdf");
    expect((await sniffFormat(blob("{\\rtf1\\ansi Ciao a tutti, questo è un testo")))?.ext).toBe(
      "rtf",
    );
    expect(
      (await sniffFormat(blob('<?xml version="1.0"?><FictionBook xmlns="x"></FictionBook>')))?.ext,
    ).toBe("fb2");
    expect((await sniffFormat(blob("<!DOCTYPE html><html><body>Ciao</body></html>")))?.ext).toBe(
      "html",
    );
    expect(
      (await sniffFormat(blob("Una riga di testo semplice, senza formato.\nSeconda riga.")))?.ext,
    ).toBe("txt");
    expect(
      await sniffFormat(blob(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]))),
    ).toBeNull();
  });

  it("looks inside ZIP files", async () => {
    const epub = zipSync({
      mimetype: [strToU8("application/epub+zip"), { level: 0 }],
      "META-INF/container.xml": strToU8("<c/>"),
    });
    expect((await sniffFormat(blob(epub)))?.ext).toBe("epub");
    const docx = zipSync({
      "word/document.xml": strToU8("<w/>"),
      "[Content_Types].xml": strToU8("<t/>"),
    });
    expect((await sniffFormat(blob(docx)))?.ext).toBe("docx");
    const odt = zipSync({
      "content.xml": strToU8("<c/>"),
      "META-INF/manifest.xml": strToU8("<m/>"),
    });
    expect((await sniffFormat(blob(odt)))?.ext).toBe("odt");
    const cbz = zipSync({ "1.jpg": strToU8("a"), "2.jpg": strToU8("b"), "3.png": strToU8("c") });
    expect((await sniffFormat(blob(cbz)))?.ext).toBe("cbz");
    const wrapped = zipSync({
      "Libro/Il mio libro.mobi": strToU8("dati"),
      "__MACOSX/._x": strToU8("x"),
    });
    const res = await sniffFormat(blob(wrapped));
    expect(res?.ext).toBe("zip");
    expect(res?.inner?.name).toBe("Il mio libro.mobi");
  });
});
