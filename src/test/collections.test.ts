import { describe, expect, it } from "vitest";
import { createCollection, deleteCollection, getCollections, setBookInCollection } from "@/lib/library/collections";

describe("device-local collections", () => {
  it("keeps a book in multiple collections and preserves the other membership when deleting one", () => {
    const first = createCollection("Da leggere", "book-1");
    const second = createCollection("Viaggi");
    if (!first || !second) throw new Error("Collections were not created");

    setBookInCollection(second.id, "book-1", true);
    expect(getCollections().find((c) => c.id === first.id)?.bookIds).toEqual(["book-1"]);
    expect(getCollections().find((c) => c.id === second.id)?.bookIds).toEqual(["book-1"]);

    deleteCollection(first.id);
    expect(getCollections().some((c) => c.id === first.id)).toBe(false);
    expect(getCollections().find((c) => c.id === second.id)?.bookIds).toEqual(["book-1"]);
    deleteCollection(second.id);
  });
});