import { strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { hasZipDirectory, repairZip } from "@/lib/library/zipRepair";

const chapter = (n: number) =>
  `<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml"><body>${Array.from({ length: 80 }, (_, i) => `<p>Capitolo ${n} riga ${i} lorem ipsum dolor sit amet ${i * 7919}</p>`).join("\n")}</body></html>`;

function sample() {
  return zipSync({
    mimetype: [strToU8("application/epub+zip"), { level: 0 }],
    "META-INF/container.xml": strToU8("<container/>"),
    "content.opf": strToU8("<package/>"),
    "text/a.html": strToU8(chapter(1)),
    "text/b.html": strToU8(chapter(2)),
  });
}

describe("zip repair", () => {
  it("leaves a healthy file alone", () => {
    expect(hasZipDirectory(sample())).toBe(true);
  });

  it("rebuilds a file whose directory and last chapter are cut off", () => {
    const whole = sample();
    const view = new DataView(whole.buffer, whole.byteOffset, whole.byteLength);
    const text = new TextDecoder("latin1").decode(whole);
    const lastEntry = text.lastIndexOf("PK\u0003\u0004");
    const header = 30 + view.getUint16(lastEntry + 26, true) + view.getUint16(lastEntry + 28, true);
    const compSize = view.getUint32(lastEntry + 18, true);
    const cut = whole.slice(0, lastEntry + header + Math.floor(compSize / 2));
    expect(hasZipDirectory(cut)).toBe(false);
    const fixed = repairZip(cut)!;
    expect(hasZipDirectory(fixed)).toBe(true);
    const files = unzipSync(fixed);
    expect(Object.keys(files)[0]).toBe("mimetype");
    expect(new TextDecoder().decode(files["text/a.html"])).toBe(chapter(1));
    const partial = new TextDecoder().decode(files["text/b.html"]);
    expect(partial.startsWith("<?xml")).toBe(true);
    expect(partial.trimEnd().endsWith("</html>")).toBe(true);
    expect(partial).toContain("Capitolo 2 riga 0");
  });

  it("gives up on data that is not a zip", () => {
    expect(repairZip(strToU8("hello world, not a zip at all"))).toBeNull();
  });
});
