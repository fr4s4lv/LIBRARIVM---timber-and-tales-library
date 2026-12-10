import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";

/**
 * Putting the books in order by hand, while editing: a tap selects a book, a press (on touch, held
 * for a moment; with the mouse, just dragging) lifts it, together with the other selected books if
 * it is one of them, and they follow the finger; the shelves make room where they would land.
 * Works on any element with `data-book-id`, covers and spines alike.
 */

export interface DropPlace {
  moving: string[];
  beforeId: string | null;
  afterId: string | null;
}

interface ReorderState {
  selected: ReadonlySet<string>;
  lifted: ReadonlySet<string>;
}

const EMPTY: ReadonlySet<string> = new Set();
export const ReorderContext = createContext<ReorderState>({ selected: EMPTY, lifted: EMPTY });
export const useReorderState = () => useContext(ReorderContext);

const HOLD_MS = 160;
const SLOP = 8;

function scrollParent(el: HTMLElement | null): HTMLElement {
  for (let p = el?.parentElement; p; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY;
    if ((oy === "auto" || oy === "scroll") && p.scrollHeight > p.clientHeight) return p;
  }
  return (document.scrollingElement as HTMLElement | null) ?? document.documentElement;
}

interface Slot {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** The places of the books on screen, taken when the books are lifted (they do not move then). */
function takeSlots(container: HTMLElement, order: string[]): Slot[] {
  const byId = new Map(
    Array.from(container.querySelectorAll<HTMLElement>("[data-book-id]")).map((el) => [
      el.dataset["bookId"] ?? "",
      el.getBoundingClientRect(),
    ]),
  );
  return order.flatMap((id) => {
    const r = byId.get(id);
    return r ? [{ left: r.left, right: r.right, top: r.top, bottom: r.bottom }] : [];
  });
}

/**
 * The place under the pointer: the books go where the book under the finger was (the slots stay
 * still, so the target does not jump while the shelves make room). With m books moving out of n,
 * the block starts at that slot, at most at n − m.
 */
export function slotAt(slots: Slot[], x: number, y: number): number {
  if (!slots.length) return 0;
  // the shelf: books on the same shelf share their bottom (they stand on it)
  let best = slots[0]!;
  let bestD = Infinity;
  for (const r of slots) {
    const d = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  const row = slots
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => Math.abs(r.bottom - best.bottom) < 12);
  let pick = row[0]!;
  let pickD = Infinity;
  for (const it of row) {
    const d = x < it.r.left ? it.r.left - x : x > it.r.right ? x - it.r.right : 0;
    if (d < pickD) {
      pickD = d;
      pick = it;
    }
  }
  return pick.i;
}

/** The books do not scroll the library by themselves while editing: the finger does it here. */
function panTo(
  d: {
    pan: { top: number; samples: { y: number; t: number }[] } | null;
    scroller: HTMLElement | null;
  },
  y: number,
) {
  if (!d.pan || !d.scroller) return;
  d.scroller.scrollTop = d.pan.top - y;
  const now = performance.now();
  d.pan.samples.push({ y, t: now });
  while (d.pan.samples.length > 2 && now - d.pan.samples[0]!.t > 100) d.pan.samples.shift();
}

/** …and lets it run on a little when the finger leaves, like the real scrolling. */
function glide(d: {
  pan: { top: number; samples: { y: number; t: number }[] } | null;
  scroller: HTMLElement | null;
}) {
  const s = d.pan?.samples ?? [];
  const sc = d.scroller;
  if (!sc || s.length < 2) return;
  const a = s[0]!;
  const b = s[s.length - 1]!;
  let v = -((b.y - a.y) / Math.max(1, b.t - a.t)) * 16; // px per frame
  if (Math.abs(v) < 1) return;
  const step = () => {
    sc.scrollTop += v;
    v *= 0.95;
    if (Math.abs(v) > 0.5) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function useReorder({
  enabled,
  order,
  selected,
  onTap,
  onDrop,
}: {
  enabled: boolean;
  /** ids of the books on screen, in their order */
  order: string[];
  selected: ReadonlySet<string>;
  onTap: (id: string) => void;
  onDrop: (place: DropPlace) => void;
}) {
  const [preview, setPreview] = useState<DropPlace | null>(null);
  const live = useRef({ order, selected, onTap, onDrop });
  live.current = { order, selected, onTap, onDrop };
  const g = useRef<{
    id: string;
    el: HTMLElement;
    container: HTMLElement;
    pointerId: number;
    touch: boolean;
    x: number;
    y: number;
    /** where the finger went down: "moved" is measured from here, not step by step */
    ox: number;
    oy: number;
    t: number;
    timer: number;
    lifted: boolean;
    moved: boolean;
    /** touch moved before the hold: the finger scrolls the library (see the CSS: books do not) */
    pan: { top: number; samples: { y: number; t: number }[] } | null;
    moving: string[];
    ghost: HTMLElement | null;
    dx: number;
    dy: number;
    place: DropPlace | null;
    scroller: HTMLElement | null;
    slots: Slot[];
    scroll0: number;
    raf: number;
  } | null>(null);

  const blockTouch = useCallback((e: TouchEvent) => {
    if (g.current?.lifted) e.preventDefault();
  }, []);

  const finish = useCallback((drop: boolean) => {
    const d = g.current;
    g.current = null;
    if (!d) return;
    window.clearTimeout(d.timer);
    cancelAnimationFrame(d.raf);
    d.ghost?.remove();
    document.documentElement.classList.remove("reorder-dragging");
    setPreview(null);
    if (drop && d.lifted && d.place) live.current.onDrop(d.place);
  }, []);
  useEffect(() => () => finish(false), [finish]);
  useEffect(() => {
    if (!enabled) return finish(false);
    // The browser decides when the finger touches the screen whether it may scroll without asking
    // the page: the listener that stops the scroll of a lifted book must already be there.
    document.addEventListener("touchmove", blockTouch, { passive: false });
    return () => document.removeEventListener("touchmove", blockTouch);
  }, [enabled, finish, blockTouch]);

  const retarget = (x: number, y: number) => {
    const d = g.current;
    if (!d?.lifted) return;
    const set = new Set(d.moving);
    const rest = live.current.order.filter((id) => !set.has(id));
    const shift = (d.scroller?.scrollTop ?? 0) - d.scroll0;
    const at = Math.min(slotAt(d.slots, x, y + shift), rest.length);
    const p = { beforeId: rest[at] ?? null, afterId: at > 0 ? (rest[at - 1] ?? null) : null };
    if (d.place && d.place.beforeId === p.beforeId && d.place.afterId === p.afterId) return;
    d.place = { moving: d.moving, ...p };
    setPreview(d.place);
  };

  const autoScroll = () => {
    const d = g.current;
    if (!d?.lifted) return;
    const sc = d.scroller!;
    const r =
      sc === document.scrollingElement
        ? { top: 0, bottom: window.innerHeight }
        : sc.getBoundingClientRect();
    const edge = 80;
    let v = 0;
    if (d.y < r.top + edge) v = -Math.min(18, (r.top + edge - d.y) / 4);
    else if (d.y > r.bottom - edge) v = Math.min(18, (d.y - (r.bottom - edge)) / 4);
    if (v) {
      sc.scrollTop += v;
      retarget(d.x, d.y);
    }
    d.raf = requestAnimationFrame(autoScroll);
  };

  const lift = () => {
    const d = g.current;
    if (!d || d.lifted) return;
    d.lifted = true;
    const { selected: sel, order: ord } = live.current;
    // with books selected, any book dragged takes the whole selection along (and joins it)
    d.moving = sel.size ? ord.filter((id) => sel.has(id) || id === d.id) : [d.id];
    const r = d.el.getBoundingClientRect();
    d.dx = d.x - r.left;
    d.dy = d.y - r.top;
    const ghost = d.el.cloneNode(true) as HTMLElement;
    ghost.classList.add("drag-ghost");
    ghost.removeAttribute("data-book-id");
    Object.assign(ghost.style, {
      position: "fixed",
      left: `${r.left}px`,
      top: `${r.top}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
      margin: "0",
    });
    if (d.moving.length > 1) {
      ghost.setAttribute("data-many", "");
      const badge = document.createElement("span");
      badge.className = "drag-count";
      badge.textContent = String(d.moving.length);
      ghost.appendChild(badge);
    }
    document.body.appendChild(ghost);
    d.ghost = ghost;
    d.scroller = scrollParent(d.container);
    d.slots = takeSlots(d.container, live.current.order);
    d.scroll0 = d.scroller.scrollTop;
    document.documentElement.classList.add("reorder-dragging");
    try {
      d.container.setPointerCapture(d.pointerId);
    } catch {
      /* the pointer may be gone */
    }
    window.getSelection?.()?.removeAllRanges();
    retarget(d.x, d.y);
    d.raf = requestAnimationFrame(autoScroll);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (!enabled || g.current) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const t = e.target as HTMLElement;
    // the small round buttons on a book (delete, favourite…) keep working
    if (t.closest("button") && !t.closest(".book, .spine")) return;
    const el = t.closest<HTMLElement>("[data-book-id]");
    if (!el || !e.currentTarget.contains(el)) return;
    const touch = e.pointerType !== "mouse";
    g.current = {
      id: el.dataset["bookId"]!,
      el,
      container: e.currentTarget,
      pointerId: e.pointerId,
      touch,
      x: e.clientX,
      y: e.clientY,
      ox: e.clientX,
      oy: e.clientY,
      t: Date.now(),
      timer: touch ? window.setTimeout(lift, HOLD_MS) : 0,
      lifted: false,
      moved: false,
      pan: null,
      moving: [],
      ghost: null,
      dx: 0,
      dy: 0,
      place: null,
      scroller: null,
      slots: [],
      scroll0: 0,
      raf: 0,
    };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const d = g.current;
    if (!d || e.pointerId !== d.pointerId) return;
    const dx = e.clientX - d.ox;
    const dy = e.clientY - d.oy;
    const far = Math.hypot(dx, dy) > SLOP;
    if (!d.lifted) {
      if (d.pan) return panTo(d, e.clientY);
      if (!far) return;
      d.moved = true;
      // on touch, moving up or down at once scrolls the library; sideways (or after the short
      // hold) it drags the book; with the mouse it always drags
      if (d.touch && Math.abs(dy) > Math.abs(dx)) {
        window.clearTimeout(d.timer);
        const sc = scrollParent(d.container);
        d.scroller = sc;
        d.pan = { top: sc.scrollTop + d.y, samples: [] };
        return panTo(d, e.clientY);
      }
      lift();
    }
    if (far) d.moved = true;
    d.x = e.clientX;
    d.y = e.clientY;
    if (d.ghost) {
      d.ghost.style.left = `${d.x - d.dx}px`;
      d.ghost.style.top = `${d.y - d.dy}px`;
    }
    retarget(d.x, d.y);
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLElement>) => {
    const d = g.current;
    if (!d || e.pointerId !== d.pointerId) return;
    if (d.pan) {
      glide(d);
      return finish(false);
    }
    // a tap, quick or slow (the book may have been lifted, but did not go anywhere): select
    if (!d.moved && Date.now() - d.t < 900) {
      const id = d.id;
      finish(false);
      live.current.onTap(id);
      return;
    }
    // lifted and put down where it was: nothing changes
    finish(d.moved);
  };

  const onPointerCancel = () => finish(false);

  return {
    preview,
    handlers: enabled ? { onPointerDown, onPointerMove, onPointerUp, onPointerCancel } : {},
  };
}
