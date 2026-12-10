import { describe, expect, it, vi } from "vitest";

const queue: { name: string; path: string }[] = [];
const discarded: string[] = [];
let notify: (() => void) | null = null;

vi.mock("@capacitor/core", () => ({
  Capacitor: {
    isNativePlatform: () => true,
    convertFileSrc: (p: string) => `capacitor://localhost/_capacitor_file_${p.slice(7)}`,
  },
  registerPlugin: () => ({
    take: async () => ({ files: queue.splice(0) }),
    discard: async ({ path }: { path: string }) => void discarded.push(path),
    addListener: async (_e: string, cb: () => void) => {
      notify = cb;
      return { remove: async () => {} };
    },
  }),
}));

describe("files from other apps", () => {
  it("delivers queued and later files once, with their names, then deletes them", async () => {
    const urls: string[] = [];
    vi.stubGlobal("fetch", async (u: string) => {
      urls.push(u);
      return new Response(new Blob(["data"]));
    });
    queue.push({ name: "Il nome della rosa.epub", path: "/tmp/in/a/file" });
    const got: string[][] = [];
    const { listenIncomingFiles } = await import("@/lib/library/incoming");
    const stop = listenIncomingFiles(async (files) => void got.push(files.map((f) => f.name)));
    await vi.waitFor(() => expect(got).toEqual([["Il nome della rosa.epub"]]));
    queue.push(
      { name: "a.pdf", path: "/tmp/in/b/file" },
      { name: "b.mobi", path: "/tmp/in/c/file" },
    );
    notify?.();
    notify?.();
    await vi.waitFor(() => expect(got).toEqual([["Il nome della rosa.epub"], ["a.pdf", "b.mobi"]]));
    expect(discarded).toEqual(["/tmp/in/a/file", "/tmp/in/b/file", "/tmp/in/c/file"]);
    expect(urls[0]).toBe("capacitor://localhost/_capacitor_file_/tmp/in/a/file");
    stop();
  });
});
