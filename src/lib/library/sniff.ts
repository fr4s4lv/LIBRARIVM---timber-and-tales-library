// Recognises a book by what is inside the file, so that a wrong or missing extension, or a ZIP with a book
// in it, does not stop the import.
import { unzipSync } from "fflate";
import { detectFormat } from "./formats";

export interface Sniffed {
  /** extension of the format found (see formats.ts); "zip" = a ZIP with a book inside, see `inner` */
  ext: string;
  inner?: { name: string; data: Uint8Array };
}

const ascii = (b: Uint8Array, from: number, to: number) =>
  String.fromCharCode(...b.slice(from, to));
const IMAGE = /\.(jpe?g|png|gif|webp|bmp|avif)$/i;

/** Names of the files in a ZIP, also when its directory is missing. */
function zipNames(bytes: Uint8Array): string[] {
  const names: string[] = [];
  try {
    unzipSync(bytes, {
      filter: (f) => {
        names.push(f.name);
        return false;
      },
    });
    if (names.length) return names;
  } catch {
    /* no directory: walk the entries */
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 0;
  while (pos + 30 <= bytes.length && view.getUint32(pos, true) === 0x04034b50) {
    const flags = view.getUint16(pos + 6, true);
    const size = view.getUint32(pos + 18, true);
    const nameLen = view.getUint16(pos + 26, true);
    const extraLen = view.getUint16(pos + 28, true);
    names.push(new TextDecoder().decode(bytes.subarray(pos + 30, pos + 30 + nameLen)));
    if (flags & 8 && size === 0) break;
    pos += 30 + nameLen + extraLen + size;
  }
  return names;
}

function sniffZip(bytes: Uint8Array): Sniffed | null {
  const names = zipNames(bytes);
  if (!names.length) return null;
  const has = (n: string) => names.includes(n);
  if (has("META-INF/container.xml")) return { ext: "epub" };
  if (has("word/document.xml")) return { ext: "docx" };
  if (has("content.xml") && has("META-INF/manifest.xml")) return { ext: "odt" };
  const files = names.filter(
    (n) => !n.endsWith("/") && !n.startsWith("__MACOSX/") && !/(^|\/)\.[^/]*$/.test(n),
  );
  if (files.length && files.filter((n) => IMAGE.test(n)).length / files.length >= 0.7)
    return { ext: "cbz" };
  const books = files.filter((n) => detectFormat(n).supported);
  if (books.length === 1 && books[0]!.toLowerCase().endsWith(".fb2")) return { ext: "fb2.zip" };
  if (books.length === 1) {
    const name = books[0]!;
    try {
      const out = unzipSync(bytes, { filter: (f) => f.name === name });
      const data = out[name];
      if (data) return { ext: "zip", inner: { name: name.split("/").pop() ?? name, data } };
    } catch {
      return null;
    }
  }
  return null;
}

/** The format of a file by its content, or null when it is not recognised. */
export async function sniffFormat(file: Blob): Promise<Sniffed | null> {
  const head = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  if (head.length < 8) return null;
  if (ascii(head, 0, 1024).includes("%PDF-")) return { ext: "pdf" };
  if (head[0] === 0x50 && head[1] === 0x4b && head[2] === 3 && head[3] === 4) {
    return sniffZip(new Uint8Array(await file.arrayBuffer()));
  }
  if (ascii(head, 60, 68) === "BOOKMOBI") return { ext: "mobi" };
  if (ascii(head, 0, 5) === "{\\rtf") return { ext: "rtf" };
  if (ascii(head, 0, 4) === "Rar!") return { ext: "cbr" };
  if (ascii(head, 0, 8) === "AT&TFORM") return { ext: "djvu" };
  if (head[0] === 0xd0 && head[1] === 0xcf && head[2] === 0x11 && head[3] === 0xe0)
    return { ext: "doc" };
  const text = ascii(head, 0, 2048);
  if (/<FictionBook/i.test(text)) return { ext: "fb2" };
  if (/<!doctype html|<html[\s>]/i.test(text)) return { ext: "html" };
  // anything else that reads as text
  let odd = 0;
  for (const b of head)
    if (b === 0 || (b < 32 && b !== 9 && b !== 10 && b !== 13 && b !== 12)) odd++;
  if (odd === 0) return { ext: "txt" };
  return null;
}
