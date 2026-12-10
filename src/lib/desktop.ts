// Librarium per Windows: le funzioni di sistema offerte dal programma (electron/preload.cjs).
// Nell'app per iPhone e nel browser non ci sono.
import type { FolderEntry } from "@/lib/sync/folder";

export interface DesktopBridge {
  platform: string;
  folder: {
    pick(): Promise<{ name: string } | null>;
    status(): Promise<{ linked: boolean; name?: string }>;
    unlink(): Promise<void>;
    list(dir: string): Promise<FolderEntry[]>;
    readText(path: string): Promise<string | null>;
    writeText(path: string, text: string): Promise<void>;
    readFile(path: string): Promise<Uint8Array | null>;
    writeFile(path: string, bytes: Uint8Array): Promise<void>;
    remove(path: string): Promise<void>;
  };
  files: {
    take(): Promise<{ name: string; bytes: Uint8Array }[]>;
    onAvailable(cb: () => void): () => void;
  };
  /** older Windows builds may not have it */
  reader?: {
    /** a PDF is open: Ctrl +/−/0 zoom the page, not the window */
    pdfOpen(open: boolean): void;
  };
}

export function desktop(): DesktopBridge | null {
  if (typeof window === "undefined") return null;
  return (window as unknown as { librariumDesktop?: DesktopBridge }).librariumDesktop ?? null;
}
