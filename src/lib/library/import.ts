// Browser-only import pipeline: detect → (convert) → read metadata & cover → store locally.
import { unzip } from "fflate";
import { t as translateNow } from "@/lib/i18n";
import { putBookFile, putCover } from "./db";
import { detectFormat, storedFileName, type SupportedFormat } from "./formats";
import { PDF_COVER_VERSION } from "./pdf";
import { sniffFormat } from "./sniff";
import { repairEpubIfBroken } from "./zipRepair";
import { addBookMeta, getLibrarySnapshot, initLibrary } from "./store";
import type { BookMeta } from "./types";

export interface ImportOutcome {
  imported: BookMeta[];
  failed: { name: string; reason: string }[];
}

const FONT_OBFUSCATION = new Set([
  "http://www.idpf.org/2008/embedding",
  "http://ns.adobe.com/pdf/enc#RC",
]);

function readZipEntries(file: Blob, wanted: string[]): Promise<Record<string, string>> {
  return file.arrayBuffer().then(
    (buf) =>
      new Promise((resolve) => {
        unzip(new Uint8Array(buf), { filter: (f) => wanted.includes(f.name) }, (err, data) => {
          if (err) return resolve({});
          const out: Record<string, string> = {};
          for (const [k, v] of Object.entries(data)) out[k] = new TextDecoder().decode(v);
          resolve(out);
        });
      }),
  );
}

async function epubHasDrm(file: Blob): Promise<boolean> {
  const entries = await readZipEntries(file, ["META-INF/rights.xml", "META-INF/encryption.xml"]);
  if (entries["META-INF/rights.xml"]) return true;
  const enc = entries["META-INF/encryption.xml"];
  if (!enc) return false;
  const algos = Array.from(enc.matchAll(/Algorithm="([^"]+)"/g)).map((m) => m[1] ?? "");
  return algos.some((a) => !FONT_OBFUSCATION.has(a));
}

async function mobiHasDrm(file: Blob): Promise<boolean> {
  try {
    const head = new DataView(await file.slice(0, 90).arrayBuffer());
    const rec0 = head.getUint32(78);
    const r0 = new DataView(await file.slice(rec0, rec0 + 16).arrayBuffer());
    return r0.getUint16(12) !== 0;
  } catch {
    return false;
  }
}

const langMap = (x: unknown): string => {
  if (!x) return "";
  if (typeof x === "string") return x;
  if (typeof x === "object") {
    const v = Object.values(x as Record<string, string>)[0];
    return typeof v === "string" ? v : "";
  }
  return "";
};

const formatAuthor = (a: unknown): string => {
  const one = (c: unknown) =>
    typeof c === "string" ? c : langMap((c as { name?: unknown } | null)?.name);
  if (Array.isArray(a)) return a.map(one).filter(Boolean).join(", ");
  return one(a);
};

export async function normalizeCover(
  blob: Blob | null | undefined,
): Promise<{ blob: Blob; ratio: number } | null> {
  if (!blob || !blob.size) return null;
  try {
    const bmp = await createImageBitmap(blob);
    const maxW = 420;
    const scale = Math.min(1, maxW / bmp.width);
    const w = Math.max(1, Math.round(bmp.width * scale));
    const h = Math.max(1, Math.round(bmp.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
    const out = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.86));
    return out ? { blob: out, ratio: h / w } : null;
  } catch {
    return null;
  }
}

function baseTitleOf(name: string) {
  return name
    .replace(/\.(kepub\.epub|fb2\.zip|[a-z0-9]+)$/i, "")
    .replace(/[_]+/g, " ")
    .trim();
}

/**
 * The whole file read into memory, once, before anything else looks at it. On iPhone and iPad a
 * file chosen from Files (above all from iCloud) can fail to read, or read short, the first time:
 * a few more tries before giving up, and then a "could not read" message, not a "damaged" one.
 */
async function readWhole(file: File): Promise<File> {
  let last: unknown;
  for (let i = 0; i < 4; i++) {
    try {
      const buf = await file.arrayBuffer();
      if (buf.byteLength === file.size && (buf.byteLength > 0 || file.size === 0))
        return new File([buf], file.name, { type: file.type, lastModified: file.lastModified });
      last = new Error(`short read ${buf.byteLength}/${file.size}`);
    } catch (e) {
      last = e;
    }
    await new Promise((r) => setTimeout(r, 400 * (i + 1)));
  }
  console.warn("file not readable", file.name, last);
  throw new Error(translateNow("err.read"));
}

/** pdf.js says the file itself is broken (not a passing failure of the engine) */
function pdfIsBroken(e: unknown): boolean {
  const name = (e as { name?: string })?.name ?? "";
  return /InvalidPDF|FormatError|MissingPDF/i.test(name);
}

async function importOne(given: File): Promise<BookMeta> {
  const original = await readWhole(given);
  let file = original;
  let fmt = detectFormat(file.name);
  // the content tells what the file really is: wrong or missing extension, a ZIP with a book inside…
  const sniffed = await sniffFormat(file).catch(() => null);
  if (sniffed) {
    if (sniffed.inner) {
      file = new File([sniffed.inner.data as BlobPart], sniffed.inner.name);
      fmt = detectFormat(file.name);
    } else if (sniffed.ext !== fmt.ext) {
      const real = detectFormat(`book.${sniffed.ext}`);
      const family = (e: string) =>
        ["epub", "kepub", "kepub.epub", "epub3"].includes(e)
          ? "epub"
          : ["mobi", "prc", "azw", "azw3", "kf8"].includes(e)
            ? "mobi"
            : ["fb2", "fb2.zip", "fbz"].includes(e)
              ? "fb2"
              : ["txt", "text"].includes(e)
                ? "txt"
                : e;
      // plain text is only a guess: it never overrides a known extension
      const guess = sniffed.ext === "txt" || sniffed.ext === "html";
      if (!fmt.supported ? true : !guess && family(fmt.ext) !== family(sniffed.ext)) fmt = real;
    }
  }
  if (!fmt.supported) throw new Error(fmt.reason);
  const dup = getLibrarySnapshot().books.find(
    (b) => b.originalName === original.name && b.size === original.size,
  );
  if (dup) throw new Error(translateNow("err.duplicate"));

  const id = crypto.randomUUID();
  const baseTitle = baseTitleOf(file.name);
  let stored: Blob = file;
  let damage: BookMeta["damage"];
  let title = baseTitle;
  let author = "";
  let cover: { blob: Blob; ratio: number } | null = null;
  const engine: BookMeta["engine"] = fmt.engine === "pdf" ? "pdf" : "foliate";
  const fileName = storedFileName(fmt as SupportedFormat);

  if (fmt.engine === "convert") {
    const { convertToEpub } = await import("./convert");
    const out = await convertToEpub(file, fmt.convert!, baseTitle);
    stored = out.blob;
    title = out.title;
    author = out.author;
  } else if (fmt.engine === "foliate") {
    const isEpub = ["epub", "kepub", "kepub.epub", "epub3"].includes(fmt.ext);
    // an EPUB cut short (ZIP directory missing) is rebuilt from the entries that are there
    if (isEpub) {
      const fixed = await repairEpubIfBroken(file).catch(() => null);
      if (fixed) {
        file = new File([fixed.blob], file.name, { type: "application/epub+zip" });
        stored = file;
        damage = fixed.report;
      }
    }
    if (isEpub && (await epubHasDrm(file))) {
      throw new Error(translateNow("err.epubDrm"));
    }
    if (["mobi", "azw", "azw3", "prc", "kf8"].includes(fmt.ext) && (await mobiHasDrm(file))) {
      throw new Error(translateNow("err.kindleDrm"));
    }
    const { makeBook } = await import("foliate-js/view.js");
    let book: FoliateBook;
    try {
      book = await makeBook(new File([file], fileName, { type: file.type }));
    } catch {
      throw new Error(translateNow("err.corrupt"));
    }
    if (!book.sections?.length) throw new Error(translateNow("err.noPages"));
    title = langMap(book.metadata?.title) || baseTitle;
    author = formatAuthor(book.metadata?.author);
    cover = await normalizeCover(await Promise.resolve(book.getCover?.()).catch(() => null));
  } else {
    const { openPdf, renderPdfCover } = await import("./pdf");
    let pdf;
    // a failure that is not about the file (engine still loading, memory…) gets a second try
    for (let attempt = 0; !pdf; attempt++) {
      try {
        pdf = await openPdf(file);
      } catch (e) {
        const msg = String((e as Error)?.message ?? e);
        if (/password/i.test(msg) || (e as { name?: string })?.name === "PasswordException")
          throw new Error(translateNow("err.pdfPassword"));
        console.warn("PDF open failed", attempt, e);
        if (pdfIsBroken(e)) throw new Error(translateNow("err.pdfCorrupt"));
        if (attempt >= 1) throw new Error(translateNow("err.pdfOpen"));
        await new Promise((r) => setTimeout(r, 600));
      }
    }
    const meta = await pdf.getMetadata().catch(() => null);
    const info = (meta?.info ?? {}) as { Title?: string; Author?: string };
    if (
      info.Title &&
      info.Title.trim().length > 1 &&
      !/^untitled|\.(docx?|pdf)$/i.test(info.Title)
    ) {
      title = info.Title.trim();
    }
    author = info.Author?.trim() ?? "";
    cover = await renderPdfCover(pdf).catch((e) => {
      console.warn("PDF cover failed", e);
      return null;
    });
    void pdf.destroy();
  }

  await putBookFile(id, stored);
  if (cover) await putCover(id, cover.blob);
  const meta: BookMeta = {
    id,
    title,
    author,
    formatLabel: fmt.label,
    engine,
    fileName,
    originalName: original.name,
    size: original.size,
    addedAt: Date.now(),
    favorite: false,
    hasCover: !!cover,
    coverRatio: cover?.ratio,
    coverVersion: engine === "pdf" && cover ? PDF_COVER_VERSION : undefined,
    bookmarks: [],
    damage: damage && (damage.missing || damage.cut || damage.unreadable) ? damage : undefined,
  };
  await addBookMeta(meta);
  return meta;
}

export async function importFiles(
  files: File[],
  onProgress?: (done: number, total: number, name: string) => void,
): Promise<ImportOutcome> {
  await initLibrary();
  const outcome: ImportOutcome = { imported: [], failed: [] };
  let done = 0;
  for (const file of files) {
    onProgress?.(done, files.length, file.name);
    try {
      outcome.imported.push(await importOne(file));
    } catch (e) {
      outcome.failed.push({
        name: file.name,
        reason: (e as Error).message || translateNow("err.unknown"),
      });
    }
    done++;
  }
  onProgress?.(done, files.length, "");
  return outcome;
}
