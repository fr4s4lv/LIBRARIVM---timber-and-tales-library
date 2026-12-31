// Which window of the hidden books is open (shared by the book menu, the options and the library).
import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { t as translateNow } from "@/lib/i18n";
import type { BookMeta } from "@/lib/library/types";
import { hideBook, unhideBook, type Slot } from "@/lib/library/vault";

export type VaultDialog =
  | {
      kind: "key";
      recoveryKey: string;
      then?: BookMeta[] | undefined;
      into?: Slot | undefined;
      /** what to do once the key was saved (e.g. lock a diary) */
      after?: (() => void) | undefined;
    }
  /** the padlock of a diary: the password of the section it is sealed for */
  | { kind: "lockDiary"; title: string; onSlot: (slot: Slot) => void }
  | { kind: "unlock" }
  | { kind: "recovery" }
  | { kind: "newPassword"; afterRecovery: boolean }
  | { kind: "settings" }
  | { kind: "reset" }
  | { kind: "cover" }
  | { kind: "addBooks" }
  /** the guide of the hidden books; `back`: the dialog to return to when it closes */
  | { kind: "guide"; back?: VaultDialog | undefined }
  | null;

let dialog: VaultDialog = null;
const listeners = new Set<() => void>();
export function showVaultDialog(d: VaultDialog) {
  dialog = d;
  listeners.forEach((l) => l());
}
export function useVaultDialog() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => dialog,
    () => dialog,
  );
}

/**
 * "Hide" in the book menu: no password is asked (see hideBook: the book goes into a section, or
 * waits for the first one). The same notice every time, whether sections exist or not.
 */
export function requestHide(book: BookMeta | BookMeta[], onDone?: () => void) {
  const books = Array.isArray(book) ? book : [book];
  if (!books.length) return;
  void doHide(books).then(onDone);
}

export async function doHide(books: BookMeta[], into: Slot | null = null) {
  const id = toast.loading(translateNow("vault.working"));
  try {
    for (const b of books) await hideBook(b, into);
    toast.success(
      books.length === 1
        ? translateNow("vault.hidden", { title: books[0]!.title })
        : translateNow("vault.hiddenMany", { n: books.length }),
      { id, description: translateNow("vault.hideNotice"), duration: 8000, closeButton: true },
    );
  } catch (e) {
    console.warn("hide failed", e);
    toast.error(translateNow("vault.hideFailed"), { id });
  }
}

export async function requestUnhide(book: BookMeta) {
  const id = toast.loading(translateNow("vault.working"));
  try {
    await unhideBook(book.id);
    toast.success(translateNow("vault.unhidden", { title: book.title }), { id });
  } catch (e) {
    console.warn("unhide failed", e);
    toast.error(translateNow("vault.hideFailed"), { id });
  }
}

export async function requestUnhideMany(books: BookMeta[]) {
  const id = toast.loading(translateNow("vault.working"));
  try {
    for (const b of books) await unhideBook(b.id);
    toast.success(translateNow("vault.unhiddenMany", { n: books.length }), { id });
  } catch (e) {
    console.warn("unhide failed", e);
    toast.error(translateNow("vault.hideFailed"), { id });
  }
}
