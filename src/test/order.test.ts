import { describe, expect, it } from "vitest";
import {
  collectionSort,
  manualSort,
  moveIds,
  orderAfterMove,
  type Orderable,
} from "@/lib/library/order";

const b = (id: string, order?: number, addedAt = 0): Orderable => ({ id, order, addedAt });
const apply = (list: Orderable[], ch: Map<string, number>) =>
  manualSort(list.map((x) => ({ ...x, order: ch.get(x.id) ?? x.order }))).map((x) => x.id);

describe("manual order", () => {
  it("puts books without a number first, newest first", () => {
    const list = [b("a", 2048), b("n1", undefined, 5), b("b", 1024), b("n2", undefined, 9)];
    expect(manualSort(list).map((x) => x.id)).toEqual(["n2", "n1", "b", "a"]);
  });

  it("moves blocks before, after and at the end", () => {
    const ids = ["a", "b", "c", "d", "e"];
    expect(moveIds(ids, ["d", "b"], "a")).toEqual(["b", "d", "a", "c", "e"]);
    expect(moveIds(ids, ["a"], null, "c")).toEqual(["b", "c", "a", "d", "e"]);
    expect(moveIds(ids, ["a", "b"], null)).toEqual(["c", "d", "e", "a", "b"]);
    expect(moveIds(ids, ["c"], "c")).toEqual(["a", "b", "d", "e", "c"]);
  });

  it("changes only the moved books when there is room", () => {
    const list = [b("a", 1024), b("b", 2048), b("c", 3072), b("d", 4096)];
    const ch = orderAfterMove(list, ["d", "c"], "b", null);
    expect([...ch.keys()].sort()).toEqual(["c", "d"]);
    expect(apply(list, ch)).toEqual(["a", "c", "d", "b"]);
    const top = orderAfterMove(list, ["c"], "a", null);
    expect(apply(list, top)).toEqual(["c", "a", "b", "d"]);
    const end = orderAfterMove(list, ["a"], null, null);
    expect(apply(list, end)).toEqual(["b", "c", "d", "a"]);
  });

  it("numbers everything when switching from another sort or when out of room", () => {
    // shown by title: z first, but the numbers say otherwise
    const shown = [b("z", 3000), b("y", 1000), b("x", 2000)];
    const ch = orderAfterMove(shown, ["x"], "y", null);
    expect(apply(shown, ch)).toEqual(["z", "x", "y"]);
    const tight = [b("a", 1), b("b", 1 + 1e-7), b("c", 2)];
    expect(apply(tight, orderAfterMove(tight, ["c"], "b", null))).toEqual(["a", "c", "b"]);
    const fresh = [b("n", undefined, 9), b("a", 1024)];
    expect(apply(fresh, orderAfterMove(fresh, ["a"], "n", null))).toEqual(["a", "n"]);
  });

  it("places a book after the last one shown when the list is filtered", () => {
    const list = [b("a", 1024), b("b", 2048), b("c", 3072), b("d", 4096)];
    // only a, c are on screen; a is dropped after c
    expect(apply(list, orderAfterMove(list, ["a"], null, "c"))).toEqual(["b", "c", "a", "d"]);
  });

  it("keeps the collection order", () => {
    expect(collectionSort([b("a"), b("b"), b("c")], ["c", "a", "b"]).map((x) => x.id)).toEqual([
      "c",
      "a",
      "b",
    ]);
  });
});
