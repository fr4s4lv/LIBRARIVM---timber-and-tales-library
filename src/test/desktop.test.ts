import { describe, expect, it, vi } from "vitest";

describe("Windows (Electron)", () => {
  it("imports books opened with a double click, now and later", async () => {
    const queue: { name: string; bytes: Uint8Array }[] = [
      { name: "Primo.epub", bytes: new Uint8Array([1, 2, 3]) },
    ];
    let wake: (() => void) | null = null;
    vi.stubGlobal("window", {
      librariumDesktop: {
        platform: "win32",
        folder: {},
        files: {
          take: async () => queue.splice(0),
          onAvailable: (cb: () => void) => {
            wake = cb;
            return () => {};
          },
        },
      },
    });
    const { listenIncomingFiles } = await import("@/lib/library/incoming");
    const got: { name: string; size: number }[][] = [];
    listenIncomingFiles(
      async (files) => void got.push(files.map((f) => ({ name: f.name, size: f.size }))),
    );
    await vi.waitFor(() => expect(got).toEqual([[{ name: "Primo.epub", size: 3 }]]));
    queue.push({ name: "Secondo.pdf", bytes: new Uint8Array(10) });
    wake!();
    await vi.waitFor(() => expect(got[1]).toEqual([{ name: "Secondo.pdf", size: 10 }]));
  });

  it("uses the folder chosen on the PC for the sync", async () => {
    const files = new Map<string, Uint8Array>();
    vi.stubGlobal("window", {
      librariumDesktop: {
        platform: "win32",
        files: { take: async () => [], onAvailable: () => () => {} },
        folder: {
          readFile: async (p: string) => files.get(p) ?? null,
          writeFile: async (p: string, b: Uint8Array) => void files.set(p, b),
          readText: async () => null,
          writeText: async () => {},
        },
      },
    });
    vi.resetModules();
    const { sharedFolder } = await import("@/lib/sync/folder");
    const f = sharedFolder()!;
    await f.writeFile("books/a.epub", {
      arrayBuffer: async () => new Uint8Array([7, 8]).buffer,
    } as Blob);
    expect(Array.from(files.get("books/a.epub")!)).toEqual([7, 8]);
    const back = await f.readFile("books/a.epub", "application/epub+zip");
    expect(back?.type).toBe("application/epub+zip");
    expect(back?.size).toBe(2);
  });
});
