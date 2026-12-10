import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { desktop } from "@/lib/desktop";

interface IncomingFile {
  name: string;
  path: string;
}
interface IncomingFilesPlugin {
  take(): Promise<{ files: IncomingFile[] }>;
  discard(o: { path: string }): Promise<void>;
  addListener(event: "files", cb: () => void): Promise<PluginListenerHandle>;
}

/**
 * Files other apps send to Librarium ("Open in", the share sheet, Files, Mail…): the native side
 * keeps them in a queue; here they are read and handed to `onFiles`, then deleted.
 * Returns a function that stops listening.
 */
export function listenIncomingFiles(onFiles: (files: File[]) => Promise<void>): () => void {
  // Windows: books opened with a double click or "Open with"
  const pc = desktop();
  if (pc) {
    let busy: Promise<void> = Promise.resolve();
    const drain = () => {
      busy = busy
        .then(async () => {
          const files = await pc.files.take();
          if (files.length)
            await onFiles(files.map((f) => new File([f.bytes as BlobPart], f.name)));
        })
        .catch((e) => console.warn("incoming files", e));
    };
    const stop = pc.files.onAvailable(drain);
    drain();
    return stop;
  }
  if (!Capacitor.isNativePlatform()) return () => {};
  const plugin = registerPlugin<IncomingFilesPlugin>("IncomingFiles");
  let stopped = false;
  let busy: Promise<void> = Promise.resolve();
  const drain = () => {
    busy = busy
      .then(async () => {
        if (stopped) return;
        const { files } = await plugin.take();
        if (!files.length) return;
        const read: File[] = [];
        for (const f of files) {
          try {
            const res = await fetch(Capacitor.convertFileSrc(`file://${f.path}`));
            const blob = await res.blob();
            read.push(new File([blob], f.name, { type: blob.type }));
          } catch (e) {
            console.warn("incoming file not readable", f.name, e);
          }
        }
        try {
          if (read.length) await onFiles(read);
        } finally {
          for (const f of files) await plugin.discard({ path: f.path }).catch(() => {});
        }
      })
      .catch((e) => console.warn("incoming files", e));
  };
  let handle: PluginListenerHandle | undefined;
  void plugin.addListener("files", drain).then((h) => {
    if (stopped) void h.remove();
    else handle = h;
  });
  drain();
  return () => {
    stopped = true;
    void handle?.remove();
  };
}
