// The shared folder, seen from the app: on the phone through the native plugin (SceneDelegate.swift),
// on Windows through the program (electron/main.cjs), in a browser only for tests (a fake folder served by the test page, never in the real app).
import { Capacitor, registerPlugin } from "@capacitor/core";
import { desktop, type DesktopBridge } from "@/lib/desktop";

export interface FolderEntry {
  name: string;
  size: number;
  modified: number;
  dir: boolean;
  /** false: still only in the cloud (iCloud) */
  local: boolean;
}

export interface SharedFolder {
  pick(): Promise<{ name: string } | null>;
  status(): Promise<{ linked: boolean; name?: string | undefined }>;
  unlink(): Promise<void>;
  list(dir: string): Promise<FolderEntry[]>;
  readText(path: string): Promise<string | null>;
  writeText(path: string, text: string): Promise<void>;
  readFile(path: string, type: string): Promise<Blob | null>;
  writeFile(path: string, blob: Blob): Promise<void>;
  remove(path: string): Promise<void>;
}

interface NativePlugin {
  pick(): Promise<{ name?: string; cancelled?: boolean }>;
  status(): Promise<{ linked: boolean; name?: string }>;
  unlink(): Promise<void>;
  list(o: { dir: string }): Promise<{ entries: FolderEntry[] }>;
  readText(o: { path: string }): Promise<{ text?: string; missing?: boolean }>;
  writeText(o: { path: string; text: string }): Promise<void>;
  readFile(o: { path: string }): Promise<{ path?: string; missing?: boolean }>;
  discard(o: { path: string }): Promise<void>;
  writeBegin(): Promise<{ token: string }>;
  writeChunk(o: { token: string; data: string }): Promise<void>;
  writeEnd(o: { token: string; path: string }): Promise<void>;
  remove(o: { path: string }): Promise<void>;
}

/** pieces of a file sent to the native side at a time */
const CHUNK = 768 * 1024;

async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function nativeFolder(p: NativePlugin): SharedFolder {
  return {
    async pick() {
      const r = await p.pick();
      return r.cancelled || !r.name ? null : { name: r.name };
    },
    status: () => p.status(),
    unlink: () => p.unlink(),
    async list(dir) {
      try {
        return (await p.list({ dir })).entries;
      } catch {
        return [];
      }
    },
    async readText(path) {
      const r = await p.readText({ path });
      return r.missing ? null : (r.text ?? null);
    },
    writeText: (path, text) => p.writeText({ path, text }),
    async readFile(path, type) {
      const r = await p.readFile({ path });
      if (r.missing || !r.path) return null;
      try {
        const res = await fetch(Capacitor.convertFileSrc(`file://${r.path}`));
        const blob = await res.blob();
        return new Blob([blob], { type });
      } finally {
        void p.discard({ path: r.path });
      }
    },
    async writeFile(path, blob) {
      const { token } = await p.writeBegin();
      for (let i = 0; i < blob.size; i += CHUNK) {
        await p.writeChunk({ token, data: await toBase64(blob.slice(i, i + CHUNK)) });
      }
      await p.writeEnd({ token, path });
    },
    remove: (path) => p.remove({ path }),
  };
}

/** Test page only: a folder kept by the development server (see the test notes). */
function fakeFolder(base: string): SharedFolder {
  const url = (op: string, path: string) => `${base}?op=${op}&path=${encodeURIComponent(path)}`;
  const linkKey = "librarium:sync:fake:linked";
  return {
    async pick() {
      localStorage.setItem(linkKey, "1");
      return { name: "Librarium (prova)" };
    },
    async status() {
      return localStorage.getItem(linkKey)
        ? { linked: true, name: "Librarium (prova)" }
        : { linked: false };
    },
    async unlink() {
      localStorage.removeItem(linkKey);
    },
    async list(dir) {
      const r = await fetch(url("list", dir));
      return r.ok ? ((await r.json()) as FolderEntry[]) : [];
    },
    async readText(path) {
      const r = await fetch(url("read", path));
      return r.ok ? await r.text() : null;
    },
    async writeText(path, text) {
      await fetch(url("write", path), { method: "PUT", body: text });
    },
    async readFile(path, type) {
      const r = await fetch(url("read", path));
      return r.ok ? new Blob([await r.blob()], { type }) : null;
    },
    async writeFile(path, blob) {
      await fetch(url("write", path), { method: "PUT", body: blob });
    },
    async remove(path) {
      await fetch(url("remove", path), { method: "DELETE" });
    },
  };
}

/** On Windows: the folder chosen on the PC (OneDrive, iCloud for Windows, Dropbox…), via Electron. */
function desktopFolder(d: DesktopBridge["folder"]): SharedFolder {
  return {
    pick: () => d.pick(),
    status: () => d.status(),
    unlink: () => d.unlink(),
    list: (dir) => d.list(dir),
    readText: (path) => d.readText(path),
    writeText: (path, text) => d.writeText(path, text),
    async readFile(path, type) {
      const bytes = await d.readFile(path);
      return bytes ? new Blob([bytes as BlobPart], { type }) : null;
    },
    async writeFile(path, blob) {
      await d.writeFile(path, new Uint8Array(await blob.arrayBuffer()));
    },
    remove: (path) => d.remove(path),
  };
}

let folder: SharedFolder | null | undefined;

/** The shared folder, or null where there is none (a browser without the test folder). */
export function sharedFolder(): SharedFolder | null {
  if (folder !== undefined) return folder;
  const pc = desktop();
  if (pc) folder = desktopFolder(pc.folder);
  else if (Capacitor.isNativePlatform())
    folder = nativeFolder(registerPlugin<NativePlugin>("SyncFolder"));
  else {
    const fake =
      typeof localStorage !== "undefined" ? localStorage.getItem("librarium:sync:fake") : null;
    folder = fake ? fakeFolder(fake) : null;
  }
  return folder;
}
