// The Back button of Android: first it closes what is open on the page (a panel, a menu, a
// dialog), as Esc does on a computer; only then does it go back (the reader to the library) or
// leave the app. MainActivity asks here before going back.
const OPEN =
  '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [role="menu"][data-state="open"], [role="listbox"][data-state="open"]';

/** what the page can close with Back besides its panels (e.g. the edit mode of the library) */
const extra: Array<() => boolean> = [];
export function onAndroidBack(handler: () => boolean): () => void {
  extra.push(handler);
  return () => {
    const i = extra.lastIndexOf(handler);
    if (i >= 0) extra.splice(i, 1);
  };
}

export function installAndroidBack() {
  if (typeof window === "undefined") return;
  (window as unknown as { __librariumBack?: () => boolean }).__librariumBack = () => {
    const open = document.querySelectorAll(OPEN);
    if (!open.length) {
      for (const handler of [...extra].reverse()) if (handler()) return true;
      return false;
    }
    const target = (document.activeElement as HTMLElement | null) ?? document.body;
    target.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Escape",
        code: "Escape",
        bubbles: true,
        cancelable: true,
      }),
    );
    return true;
  };
}
