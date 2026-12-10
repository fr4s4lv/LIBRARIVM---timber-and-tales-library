/**
 * The order chosen by hand. Each book of the library keeps a number (`order`): the books are shown
 * from the smallest; books that have none yet (just added) come first, newest first. Moving books
 * gives them numbers between their new neighbours, so only the moved books change (and the other
 * devices receive only those); when there is no more room, everything is numbered again.
 * Inside a collection the order is simply the order of its list of books.
 */

export interface Orderable {
  id: string;
  addedAt: number;
  order?: number | undefined;
}

const STEP = 1024;

/** The library in the order chosen by hand. */
export function manualSort<T extends Orderable>(books: T[]): T[] {
  return [...books].sort((a, b) => {
    const ao = a.order;
    const bo = b.order;
    if (ao === undefined && bo === undefined) return b.addedAt - a.addedAt;
    if (ao === undefined) return -1;
    if (bo === undefined) return 1;
    return ao - bo || b.addedAt - a.addedAt;
  });
}

/** A collection in its own order (books no longer in the list go last). */
export function collectionSort<T extends { id: string }>(books: T[], bookIds: string[]): T[] {
  const pos = new Map(bookIds.map((id, i) => [id, i]));
  return [...books].sort((a, b) => (pos.get(a.id) ?? 1e9) - (pos.get(b.id) ?? 1e9));
}

/**
 * Where the moved books end up, in a list of ids: they are taken out and put back together, in the
 * order they had, just before `beforeId` (or, with null, after `afterId`, or at the end).
 */
export function moveIds(
  ids: string[],
  moving: string[],
  beforeId: string | null,
  afterId: string | null = null,
): string[] {
  const set = new Set(moving);
  const block = ids.filter((id) => set.has(id));
  const rest = ids.filter((id) => !set.has(id));
  let at = rest.length;
  if (beforeId && !set.has(beforeId) && rest.includes(beforeId)) at = rest.indexOf(beforeId);
  else if (afterId && !set.has(afterId) && rest.includes(afterId)) at = rest.indexOf(afterId) + 1;
  return [...rest.slice(0, at), ...block, ...rest.slice(at)];
}

/**
 * The new numbers after a move, as id → order, for the books that change. `full` is the whole
 * library as it is shown now (in the order of the current sort, which becomes the manual one).
 * The place is given in the list on screen, which may be filtered: just before `beforeId`, or
 * after `afterId` (the last book shown before the end).
 */
export function orderAfterMove<T extends Orderable>(
  full: T[],
  moving: string[],
  beforeId: string | null,
  afterId: string | null,
): Map<string, number> {
  const ids = full.map((b) => b.id);
  const next = moveIds(ids, moving, beforeId, afterId);
  const byId = new Map(full.map((b) => [b.id, b]));
  const changes = new Map<string, number>();

  // the current numbers still follow what is on screen? then only the moved books get new ones
  const set = new Set(moving);
  const others = next.filter((id) => !set.has(id));
  const numbered = others.every((id) => byId.get(id)?.order !== undefined);
  const increasing = others.every(
    (id, i) => i === 0 || byId.get(others[i - 1]!)!.order! < byId.get(id)!.order!,
  );
  if (numbered && increasing) {
    const first = next.findIndex((id) => set.has(id));
    const block = next.filter((id) => set.has(id));
    const prev = first > 0 ? byId.get(next[first - 1]!)!.order! : undefined;
    const after = next[first + block.length];
    const nextOrder = after !== undefined ? byId.get(after)!.order! : undefined;
    const lo = prev ?? (nextOrder !== undefined ? nextOrder - STEP * (block.length + 1) : 0);
    const hi = nextOrder ?? lo + STEP * (block.length + 1);
    const gap = (hi - lo) / (block.length + 1);
    if (gap > 1e-6) {
      block.forEach((id, k) => {
        const v = lo + gap * (k + 1);
        if (byId.get(id)!.order !== v) changes.set(id, v);
      });
      return changes;
    }
  }
  // number everything again
  next.forEach((id, i) => {
    const v = (i + 1) * STEP;
    if (byId.get(id)!.order !== v) changes.set(id, v);
  });
  return changes;
}
