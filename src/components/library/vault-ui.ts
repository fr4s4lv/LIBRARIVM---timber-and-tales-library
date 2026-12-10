// Which window of the hidden books is open (shared by the book menu, the options and the library).
import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { t as translateNow } from "@/lib/i18n";
import type { BookMeta } from "@/lib/library/types";
import { hideBook, rememberedSection, unhideBook, type Slot } from "@/lib/library/vault";

export type VaultDialog =
  | { kind: "hide"; books: BookMeta[] }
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
 * "Hide" in the book menu: it asks for the password of the section to put the book in, the same way
 * whether sections exist or not (asking only the first time would tell); with a link to create
 * one. For a few minutes after the password was given it hides at once.
 */
export function requestHide(book: BookMeta | BookMeta[], onDone?: () => void) {
  const books = Array.isArray(book) ? book : [book];
  if (!books.length) return;
  // the password was given a moment ago: no need to ask again
  const slot = rememberedSection();
  if (slot) return void doHide(books, slot).then(onDone);
  showVaultDialog({ kind: "hide", books });
  onDone?.();
}

export async function doHide(books: BookMeta[], into: Slot) {
  const id = toast.loading(translateNow("vault.working"));
  try {
    for (const b of books) await hideBook(b, into);
    toast.success(
      books.length === 1
        ? translateNow("vault.hidden", { title: books[0]!.title })
        : translateNow("vault.hiddenMany", { n: books.length }),
      { id },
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
