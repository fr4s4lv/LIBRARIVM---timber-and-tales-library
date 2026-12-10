// Some downloaded EPUBs are cut short: the ZIP's directory at the end is missing, and so is the end of
// the last chapter. Apple Books on iPhone reads them anyway by walking the entries one after the other;
// strict readers fail. This rebuilds a valid ZIP from the entries that are there.
import { Inflate, inflateSync, zipSync, type Zippable } from "fflate";

const dec = (b: Uint8Array) => new TextDecoder().decode(b);
const enc = (t: string) => new TextEncoder().encode(t);
const attr = (tag: string, name: string) =>
  new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i").exec(tag);

const SIG_LOCAL = 0x04034b50;
const SIG_END = 0x06054b50;

/** Whether the file has the ZIP directory at its end (it is searched in the last 66 kB). */
export function hasZipDirectory(bytes: Uint8Array): boolean {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const lowest = Math.max(0, bytes.length - 22 - 65535);
  for (let i = bytes.length - 22; i >= lowest; i--)
    if (view.getUint32(i, true) === SIG_END) return true;
  return false;
}

function inflatePartial(raw: Uint8Array): Uint8Array {
  const chunks: Uint8Array[] = [];
  try {
    const inf = new Inflate((chunk) => chunks.push(chunk));
    inf.push(raw, false);
  } catch {
    // the stream stops where the file stops: keep what came out
  }
  const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

/** The text of a chapter cut in the middle, closed after its last complete paragraph. */
function closeMarkup(bytes: Uint8Array, name: string): Uint8Array {
  if (!/\.(x?html?)$/i.test(name)) return bytes;
  const text = new TextDecoder().decode(bytes);
  const cut = Math.max(
    text.lastIndexOf("</p>"),
    text.lastIndexOf("</div>"),
    text.lastIndexOf("</h1>"),
    text.lastIndexOf("</h2>"),
  );
  if (cut < 0) return bytes;
  const end = text.indexOf(">", cut) + 1;
  return new TextEncoder().encode(`${text.slice(0, end)}\n</body>\n</html>\n`);
}

/** What was lost when a file was rebuilt. */
export interface RepairReport {
  /** files listed by the book but not in the file (the part after the cut) */
  missing: number;
  /** the last file that was in the file stops halfway */
  cut: boolean;
  /** entries that could not be read and were left out */
  unreadable: number;
}

/**
 * Walks the entries one after the other and returns a clean ZIP, or null when nothing can be read.
 * Entries that are damaged are left out; a last entry that is cut short keeps what was received.
 */
export function repairZip(bytes: Uint8Array): Uint8Array | null {
  return repairZipWithReport(bytes)?.bytes ?? null;
}

export function repairZipWithReport(
  bytes: Uint8Array,
): { bytes: Uint8Array; report: RepairReport } | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const found = new Map<string, Uint8Array>();
  const report: RepairReport = { missing: 0, cut: false, unreadable: 0 };
  let pos = 0;
  let count = 0;
  while (pos + 30 <= bytes.length && view.getUint32(pos, true) === SIG_LOCAL) {
    const flags = view.getUint16(pos + 6, true);
    const method = view.getUint16(pos + 8, true);
    const compSize = view.getUint32(pos + 18, true);
    const nameLen = view.getUint16(pos + 26, true);
    const extraLen = view.getUint16(pos + 28, true);
    const name = new TextDecoder().decode(bytes.subarray(pos + 30, pos + 30 + nameLen));
    const start = pos + 30 + nameLen + extraLen;
    // sizes kept after the data (bit 3) cannot be followed without the directory
    if (flags & 8 && compSize === 0 && !name.endsWith("/")) break;
    const end = start + compSize;
    const cut = end > bytes.length;
    pos = end;
    if (name.endsWith("/")) continue;
    const raw = bytes.subarray(start, Math.min(end, bytes.length));
    let data: Uint8Array | null = null;
    try {
      if (method === 0) data = raw.slice();
      else if (method === 8) data = cut ? closeMarkup(inflatePartial(raw), name) : inflateSync(raw);
    } catch {
      data = null;
    }
    if (!data) {
      report.unreadable++;
      continue;
    }
    count++;
    found.set(name, data);
    if (cut) {
      report.cut = true;
      break;
    }
  }
  if (!count) return null;
  report.missing = dropMissingParts(found);
  // the mimetype must come first and stored
  const files: Zippable = {
    mimetype: [found.get("mimetype") ?? enc("application/epub+zip"), { level: 0 }],
  };
  for (const [name, data] of found) {
    if (name !== "mimetype")
      files[name] = [data, { level: /\.(jpe?g|png|gif|webp)$/i.test(name) ? 0 : 6 }];
  }
  return { bytes: zipSync(files), report };
}

/**
 * The files after the cut are gone, but the package file still lists them: remove them from the
 * manifest, the reading order and the guide, so that readers do not stumble on missing chapters.
 */
function dropMissingParts(found: Map<string, Uint8Array>): number {
  const container = found.get("META-INF/container.xml");
  const rootTag = container ? /<rootfile\b[^>]*>/i.exec(dec(container))?.[0] : undefined;
  const opfPath = rootTag
    ? (attr(rootTag, "full-path")?.[2] ?? attr(rootTag, "full-path")?.[3])
    : undefined;
  const opfBytes = opfPath ? found.get(opfPath) : undefined;
  if (!opfPath || !opfBytes) return 0;
  const dir = opfPath.includes("/") ? opfPath.slice(0, opfPath.lastIndexOf("/") + 1) : "";
  const resolve = (href: string) => {
    const parts: string[] = [];
    for (const seg of decodeURIComponent((dir + href.split("#")[0]!).replace(/\\/g, "/")).split(
      "/",
    )) {
      if (seg === "..") parts.pop();
      else if (seg && seg !== ".") parts.push(seg);
    }
    return parts.join("/");
  };
  let opf = dec(opfBytes);
  const gone = new Set<string>();
  opf = opf.replace(/<item\b[^>]*?\/?>(\s*<\/item>)?/gi, (tag) => {
    const href = attr(tag, "href");
    const id = attr(tag, "id");
    const target = href?.[2] ?? href?.[3];
    if (!target || /^[a-z][a-z0-9+.-]*:/i.test(target)) return tag;
    let path = "";
    try {
      path = resolve(target);
    } catch {
      return tag;
    }
    if (found.has(path)) return tag;
    const itemId = id?.[2] ?? id?.[3];
    if (itemId) gone.add(itemId);
    return "";
  });
  if (!gone.size) return 0;
  opf = opf.replace(/<itemref\b[^>]*?\/?>(\s*<\/itemref>)?/gi, (tag) => {
    const ref = attr(tag, "idref");
    return gone.has(ref?.[2] ?? ref?.[3] ?? "") ? "" : tag;
  });
  opf = opf.replace(
    /(<spine\b[^>]*?)\s+toc\s*=\s*("([^"]*)"|'([^']*)')/i,
    (all, head: string, _q, a?: string, b?: string) => (gone.has(a ?? b ?? "") ? head : all),
  );
  opf = opf.replace(/<reference\b[^>]*?\/?>/gi, (tag) => {
    const href = attr(tag, "href");
    const target = href?.[2] ?? href?.[3];
    try {
      return target && !found.has(resolve(target)) ? "" : tag;
    } catch {
      return tag;
    }
  });
  found.set(opfPath, enc(opf));
  return gone.size;
}

/** A repaired copy of an EPUB whose ZIP directory is missing, with what was lost; null when the file is fine. */
export async function repairEpubIfBroken(
  file: Blob,
): Promise<{ blob: Blob; report: RepairReport } | null> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (hasZipDirectory(bytes)) return null;
  const fixed = repairZipWithReport(bytes);
  return fixed
    ? {
        blob: new Blob([fixed.bytes as BlobPart], { type: "application/epub+zip" }),
        report: fixed.report,
      }
    : null;
}
