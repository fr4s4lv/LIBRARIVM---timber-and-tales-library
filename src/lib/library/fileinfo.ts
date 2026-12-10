// Helpers for the "file info" and "rename" actions of the library.
import { extensionOf } from "./formats";

/** Book name as typed by the person: trimmed, single spaces, not endless. */
export function cleanBookName(name: string): string {
  return name.trim().replace(/\s+/g, " ").slice(0, 120);
}

/** Characters that are not allowed in a file name on iOS, macOS, Windows or Android. */
const FORBIDDEN_IN_FILE_NAME = /[\\/:*?"<>|\u0000-\u001f]/g;

/** File name for a renamed book: the new name with the original extension (".epub", ".pdf"…). */
export function renamedFileName(originalName: string, newName: string): string {
  const ext = extensionOf(originalName);
  const base =
    cleanBookName(newName)
      .replace(FORBIDDEN_IN_FILE_NAME, " ")
      .replace(/\s+/g, " ")
      .replace(/^\.+/, "")
      .trim() || "book";
  return ext ? `${base}.${ext}` : base;
}

/** "2.4 MB" style size, in the person's language. */
export function formatBytes(bytes: number, locale: string): string {
  const units = ["B", "KB", "MB", "GB"];
  let value = Math.max(0, bytes);
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  const digits = i === 0 ? 0 : value < 10 ? 2 : 1;
  let n: string;
  try {
    n = new Intl.NumberFormat(locale, {
      maximumFractionDigits: digits,
      minimumFractionDigits: i === 0 ? 0 : 1,
    }).format(value);
  } catch {
    n = value.toFixed(digits);
  }
  return `${n} ${units[i]}`;
}
