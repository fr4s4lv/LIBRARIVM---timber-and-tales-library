// The diary: a book of the library written by the person. Its pages live in the book's own data
// (so they travel with the synchronisation and, when hidden, are sealed with the other hidden
// books); it is read with the same reader as the books, from an EPUB made of its pages.
import { strToU8 } from "fflate";
import { t as translateNow } from "@/lib/i18n";
import { localeOf } from "@/lib/i18n/languages";
import { getSettingsSnapshot, type ReaderTheme } from "@/lib/settings";
import type { ReaderPaper } from "@/lib/reader-options";
import { buildEpub } from "./convert";
import { putBookFile, putCover } from "./db";
import { addBookMeta, dropCoverUrl, getBookSync, updateBook } from "./store";
import type { BookMeta } from "./types";
import {
  b64,
  contentKeyFrom,
  newContentKey,
  openSealed,
  sealForMain,
  unb64,
  unwrapFile,
  wrapFile,
} from "./vault-crypto";

export type DiaryMode = "days" | "free";
export type DiaryRuling = "none" | "lines" | "grid";

export interface DiaryEntry {
  id: string;
  /** YYYY-MM-DD; none = a page without a date (free sheet) */
  date?: string | undefined;
  title?: string | undefined;
  text: string;
  createdAt: number;
  updatedAt: number;
  /** deleted: kept as a mark, so that the synchronisation does not bring it back */
  deleted?: true | undefined;
}

/** the diary's own look (the books keep theirs) */
export interface DiaryStyle {
  theme?: ReaderTheme | undefined;
  paper?: ReaderPaper | undefined;
  font?: string | undefined;
  fontScale?: number | undefined;
  lineHeight?: number | undefined;
  justify?: boolean | undefined;
}

/** with the padlock: the pages are encrypted, their key sealed for a section of the hidden books */
export interface DiaryLock {
  /** public key of the section that opens it */
  pub: string;
  /** the content key, sealed for that section */
  key: string;
  /** the pages (JSON), encrypted with the content key */
  data: string;
}

export interface DiaryData {
  v: 1;
  mode: DiaryMode;
  ruling: DiaryRuling;
  /** colour of the leather cover */
  leather: DiaryLeather;
  style: DiaryStyle;
  /** the pages (absent while locked) */
  entries?: DiaryEntry[] | undefined;
  lock?: DiaryLock | undefined;
}

export type DiaryLeather = "bordeaux" | "cuoio" | "bosco" | "notte" | "ebano" | "prugna";
export const LEATHERS: { id: DiaryLeather; base: string; dark: string }[] = [
  { id: "bordeaux", base: "#6e1f26", dark: "#3d0f14" },
  { id: "cuoio", base: "#8a5530", dark: "#4f2e17" },
  { id: "bosco", base: "#2f4a35", dark: "#17271b" },
  { id: "notte", base: "#22324f", dark: "#111a2b" },
  { id: "ebano", base: "#2b2523", dark: "#141110" },
  { id: "prugna", base: "#55304f", dark: "#2c1829" },
];

export const DIARY_STYLE_KEYS = [
  "theme",
  "paper",
  "font",
  "fontScale",
  "lineHeight",
  "justify",
] as const;

export const isDiary = (b: BookMeta | undefined | null): b is BookMeta & { diary: DiaryData } =>
  !!b && b.engine === "diary" && !!b.diary;

const pad = (n: number) => String(n).padStart(2, "0");
export const todayIso = (d = new Date()) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function newId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function")
    return crypto.randomUUID();
  return `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

export function newEntry(date?: string): DiaryEntry {
  const now = Date.now();
  return { id: newId(), date, text: "", createdAt: now, updatedAt: now };
}

/** the pages in reading order: by date (undated ones where they were written), then as written */
export function liveEntries(entries: DiaryEntry[] | undefined): DiaryEntry[] {
  const list = (entries ?? []).filter((e) => !e.deleted && (e.text.trim() || e.title?.trim()));
  const key = (e: DiaryEntry) => e.date ?? todayIso(new Date(e.createdAt));
  return [...list].sort((a, b) => key(a).localeCompare(key(b)) || a.createdAt - b.createdAt);
}

export function formatDiaryDate(iso: string, lang = getSettingsSnapshot().language) {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  try {
    return new Intl.DateTimeFormat(localeOf(lang), {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(y, m - 1, d));
  } catch {
    return iso;
  }
}

/** how a page is listed in the index */
export function entryLabel(e: DiaryEntry, n: number): string {
  if (e.title?.trim()) return e.title.trim();
  if (e.date) return formatDiaryDate(e.date);
  const first = e.text.trim().split(/\s+/).slice(0, 7).join(" ");
  return first ? (first.length > 48 ? `${first.slice(0, 48)}…` : first) : `${n}`;
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** file name (in the EPUB) of a page: the reader goes to it after writing */
export const entryFile = (id: string) => `e-${id}`;
export const entryIdFromTarget = (target: string | number | undefined) => {
  const m = typeof target === "string" ? /e-([\w-]+)\.xhtml/.exec(target) : null;
  return m?.[1] ?? null;
};

/**
 * CSS of the pages. Everything on a page is a whole number of lines tall (sizes in rem, the text
 * size of the reader), so the writing always sits on the ruling, from the date down to the bottom
 * of the page.
 */
export function diaryCss(ruling: DiaryRuling, lineHeight: number) {
  const lh = `${lineHeight}rem`;
  const ink = "color-mix(in srgb, currentColor 20%, transparent)";
  const lines = `linear-gradient(to bottom, transparent calc(${lh} - 1px), ${ink} calc(${lh} - 1px), ${ink} ${lh})`;
  const cols = `linear-gradient(to right, transparent calc(${lh} - 1px), ${ink} calc(${lh} - 1px), ${ink} ${lh})`;
  const bg =
    ruling === "lines"
      ? `background-image: ${lines}; background-size: 100% ${lh};`
      : ruling === "grid"
        ? `background-image: ${lines}, ${cols}; background-size: 100% ${lh}, ${lh} ${lh};`
        : "";
  return `
body { margin: 0; }
.diary-entry { box-sizing: border-box; min-height: calc(100vh - 2 * var(--page-block, 40px) - 2px); ${bg}
  -webkit-box-decoration-break: clone; box-decoration-break: clone; }
.diary-entry * { margin: 0 !important; padding: 0 !important; text-indent: 0 !important; }
.diary-entry p, .diary-entry h2 { line-height: ${lh} !important; }
.diary-date { font-size: 1.3rem; font-weight: 600; text-transform: none; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.diary-title { font-size: 1.12rem; font-style: italic; opacity: 0.85; }
.diary-head { padding-bottom: ${lh} !important; }
.diary-text p { font-size: 1rem; }
.diary-empty { text-align: center; margin-top: 2rem; opacity: 0.6; font-style: italic; }
.diary-cover { text-align: center; padding-top: 30vh; }
.diary-cover h1 { font-size: 2rem; font-weight: 600; margin: 0 0 0.4em; }
`;
}

function entryHtml(e: DiaryEntry): string {
  const head: string[] = [];
  if (e.date) head.push(`<h2 class="diary-date">${esc(formatDiaryDate(e.date))}</h2>`);
  if (e.title?.trim()) head.push(`<p class="diary-title">${esc(e.title.trim())}</p>`);
  const lines = e.text.replace(/\r\n?/g, "\n").replace(/\s+$/, "").split("\n");
  const body = lines.map((l) => (l.trim() ? `<p>${esc(l)}</p>` : `<p>&#160;</p>`)).join("");
  return `<section class="diary-entry">${head.length ? `<header class="diary-head">${head.join("")}</header>` : ""}<div class="diary-text">${body}</div></section>`;
}

/** The book the reader opens: a title page, then one page per entry. */
export function buildDiaryEpub(
  title: string,
  data: DiaryData,
  entries: DiaryEntry[],
  lineHeight: number,
): Blob {
  const live = liveEntries(entries);
  const lang = getSettingsSnapshot().language;
  const chapters = [
    {
      title,
      file: "titolo",
      html: `<div class="diary-cover"><h1>${esc(title)}</h1>${
        live.length ? "" : `<p class="diary-empty">${esc(translateNow("diary.emptyHint"))}</p>`
      }</div>`,
    },
    ...live.map((e, i) => ({
      title: entryLabel(e, i + 1),
      file: entryFile(e.id),
      html: entryHtml(e),
    })),
  ];
  return buildEpub({ title, author: "", chapters }, lang, diaryCss(data.ruling, lineHeight));
}

// ---- cover ----------------------------------------------------------------------------------------

/** A leather cover with the title in gold and a strap: drawn here, stored like any cover. */
export async function renderDiaryCover(title: string, leather: DiaryLeather): Promise<Blob> {
  const W = 600;
  const H = 860;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const L = LEATHERS.find((l) => l.id === leather) ?? LEATHERS[0]!;
  // leather: base colour, soft light from the top left, fine grain
  const grad = g.createRadialGradient(W * 0.3, H * 0.25, 40, W * 0.5, H * 0.55, H * 0.85);
  grad.addColorStop(0, L.base);
  grad.addColorStop(1, L.dark);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  const img = g.getImageData(0, 0, W, H);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let i = 0; i < img.data.length; i += 4) {
    const n = rnd() * 9;
    img.data[i] = Math.max(0, Math.min(255, img.data[i]! + n));
    img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1]! + n));
    img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2]! + n));
  }
  g.putImageData(img, 0, 0);
  // spine shadow and blind-tooled frame
  const sp = g.createLinearGradient(0, 0, 60, 0);
  sp.addColorStop(0, "rgba(0,0,0,0.45)");
  sp.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = sp;
  g.fillRect(0, 0, 60, H);
  g.strokeStyle = "rgba(0,0,0,0.35)";
  g.lineWidth = 3;
  g.strokeRect(58, 40, W - 98, H - 80);
  g.strokeStyle = "rgba(255,235,190,0.12)";
  g.lineWidth = 1.5;
  g.strokeRect(61, 43, W - 104, H - 86);
  // gold title
  const gold = g.createLinearGradient(0, H * 0.3, 0, H * 0.45);
  gold.addColorStop(0, "#f4dc97");
  gold.addColorStop(0.5, "#c99a3e");
  gold.addColorStop(1, "#f0d48a");
  g.fillStyle = gold;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const words = title.trim() || "Diario";
  let size = 68;
  g.font = `600 ${size}px "Cormorant Garamond", Georgia, serif`;
  const maxW = W - 200;
  // wrap into at most three lines, shrinking if needed
  const wrap = () => {
    const out: string[] = [];
    let line = "";
    for (const w of words.split(/\s+/)) {
      const tryLine = line ? `${line} ${w}` : w;
      if (g.measureText(tryLine).width > maxW && line) {
        out.push(line);
        line = w;
      } else line = tryLine;
    }
    if (line) out.push(line);
    return out;
  };
  let lines = wrap();
  while ((lines.length > 3 || lines.some((l) => g.measureText(l).width > maxW)) && size > 30) {
    size -= 4;
    g.font = `600 ${size}px "Cormorant Garamond", Georgia, serif`;
    lines = wrap();
  }
  const top = H * 0.36 - ((lines.length - 1) * size * 1.15) / 2;
  g.shadowColor = "rgba(0,0,0,0.55)";
  g.shadowOffsetY = 2;
  g.shadowBlur = 3;
  lines.forEach((l, i) => g.fillText(l, W / 2 + 20, top + i * size * 1.15));
  // small fleuron
  g.font = `${Math.round(size * 0.6)}px Georgia, serif`;
  g.fillText("❦", W / 2 + 20, top + lines.length * size * 1.15 + size * 0.35);
  g.shadowColor = "transparent";
  // strap with its clasp, on the right edge
  const sy = H * 0.62;
  const strap = g.createLinearGradient(0, sy - 34, 0, sy + 34);
  strap.addColorStop(0, L.dark);
  strap.addColorStop(0.5, L.base);
  strap.addColorStop(1, L.dark);
  g.fillStyle = strap;
  g.fillRect(W - 150, sy - 32, 150, 64);
  g.strokeStyle = "rgba(255,235,190,0.18)";
  g.setLineDash([6, 6]);
  g.strokeRect(W - 146, sy - 26, 146, 52);
  g.setLineDash([]);
  const clasp = g.createLinearGradient(W - 120, sy - 40, W - 70, sy + 40);
  clasp.addColorStop(0, "#f3d892");
  clasp.addColorStop(0.5, "#a77a2c");
  clasp.addColorStop(1, "#e9c878");
  g.fillStyle = clasp;
  g.beginPath();
  g.roundRect(W - 124, sy - 42, 56, 84, 10);
  g.fill();
  g.fillStyle = "rgba(60,35,10,0.8)";
  g.beginPath();
  g.arc(W - 96, sy - 8, 7, 0, Math.PI * 2);
  g.fill();
  g.fillRect(W - 99, sy - 4, 6, 18);
  return new Promise((res, rej) =>
    c.toBlob((b) => (b ? res(b) : rej(new Error("cover"))), "image/jpeg", 0.88),
  );
}

// ---- creation -------------------------------------------------------------------------------------

export async function createDiary(opts: {
  title: string;
  leather: DiaryLeather;
  mode: DiaryMode;
  ruling: DiaryRuling;
}): Promise<BookMeta> {
  const id = newId();
  const title =
    opts.title.trim().replace(/\s+/g, " ").slice(0, 80) || translateNow("diary.defaultTitle");
  // the diary has no file of its own: a small placeholder keeps every book path working
  const placeholder = new Blob([strToU8("Librarium diary")], { type: "application/octet-stream" });
  await putBookFile(id, placeholder);
  const cover = await renderDiaryCover(title, opts.leather).catch(() => null);
  if (cover) await putCover(id, cover);
  const meta: BookMeta = {
    id,
    title,
    author: "",
    formatLabel: translateNow("diary.format"),
    engine: "diary",
    fileName: "diario.diary",
    originalName: `${title}.diary`,
    size: 0,
    addedAt: Date.now(),
    favorite: false,
    hasCover: !!cover,
    coverRatio: cover ? 860 / 600 : undefined,
    bookmarks: [],
    diary: {
      v: 1,
      mode: opts.mode,
      ruling: opts.ruling,
      leather: opts.leather,
      style: { theme: "paper", paper: "amalfi", font: "caveat", lineHeight: 1.5, justify: false },
      entries: [],
    },
  };
  await addBookMeta(meta);
  return meta;
}

/** after a rename: the cover gets the new title (unless the person chose another cover) */
export async function refreshDiaryCover(id: string) {
  const b = getBookSync(id);
  if (!isDiary(b) || b.customCover || b.hidden) return;
  const cover = await renderDiaryCover(b.title, b.diary.leather).catch(() => null);
  if (!cover) return;
  await putCover(id, cover);
  dropCoverUrl(id);
  await updateBook(id, (m) => ({ hasCover: true, coverRev: (m.coverRev ?? 0) + 1 }));
}

// ---- saving pages -----------------------------------------------------------------------------------

/** changes one page (or adds it) in a list; the deleted ones stay as marks */
export function upsertEntry(list: DiaryEntry[], e: DiaryEntry): DiaryEntry[] {
  const i = list.findIndex((x) => x.id === e.id);
  if (i < 0) return [...list, e];
  const next = list.slice();
  next[i] = e;
  return next;
}

/** pages of two copies of the same diary (two devices): each page as last changed */
export function mergeEntries(a: DiaryEntry[] = [], b: DiaryEntry[] = []): DiaryEntry[] {
  const map = new Map<string, DiaryEntry>();
  for (const e of [...a, ...b]) {
    const have = map.get(e.id);
    if (!have || e.updatedAt > have.updatedAt) map.set(e.id, e);
  }
  return [...map.values()];
}

/** A diary that came from another device: its pages and the ones written here are joined. */
export function mergeSyncedDiary(
  local: BookMeta | undefined,
  incoming: BookMeta,
): {
  meta: BookMeta;
  changed: boolean;
} {
  if (!isDiary(local) || !isDiary(incoming)) return { meta: incoming, changed: false };
  // locked on either side: nothing to join (the newer copy wins, as for any book)
  if (local.diary.lock || incoming.diary.lock) return { meta: incoming, changed: false };
  const merged = mergeEntries(incoming.diary.entries, local.diary.entries);
  const same =
    merged.length === (incoming.diary.entries ?? []).length &&
    merged.every((e) =>
      (incoming.diary.entries ?? []).some((x) => x.id === e.id && x.updatedAt === e.updatedAt),
    );
  return {
    meta: { ...incoming, diary: { ...incoming.diary, entries: merged } },
    changed: !same,
  };
}

// ---- the padlock --------------------------------------------------------------------------------------

const enc = new TextEncoder();
const dec = new TextDecoder();

export interface OpenDiary {
  entries: DiaryEntry[];
  /** content key, to save again (only for a locked diary) */
  key?: CryptoKey | undefined;
}

/** encrypts the pages with a new content key sealed for a section's public key */
export async function lockEntries(
  pub: string,
  entries: DiaryEntry[],
): Promise<{ lock: DiaryLock; key: CryptoKey }> {
  const { key, raw } = await newContentKey();
  const data = await wrapFile(key, enc.encode(JSON.stringify(entries)));
  return { lock: { pub, key: await sealForMain(pub, raw), data: b64(data) }, key };
}

/** the pages of a locked diary, with the section's private key (null: wrong key) */
export async function unlockEntries(lock: DiaryLock, pkcs8: Uint8Array): Promise<OpenDiary | null> {
  const raw = await openSealed(pkcs8, lock.key);
  if (!raw) return null;
  const key = await contentKeyFrom(raw).catch(() => null);
  if (!key) return null;
  const plain = await unwrapFile(key, unb64(lock.data));
  if (!plain) return null;
  try {
    return { entries: JSON.parse(dec.decode(plain)) as DiaryEntry[], key };
  } catch {
    return null;
  }
}

/** encrypts the pages again with the key already in use */
export async function sealEntries(
  lock: DiaryLock,
  key: CryptoKey,
  entries: DiaryEntry[],
): Promise<DiaryLock> {
  const data = await wrapFile(key, enc.encode(JSON.stringify(entries)));
  return { ...lock, data: b64(data) };
}
