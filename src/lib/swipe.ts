// Vertical swipe on the reading page: down closes the book, up shows the controls.

export type SwipeDir = "up" | "down";

export interface TouchStart {
  x: number;
  y: number;
  t: number;
}

/** A quick, mostly vertical stroke of at least 70 px. */
export function verticalSwipe(from: TouchStart, to: TouchStart): SwipeDir | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (to.t - from.t > 800) return null;
  if (Math.abs(dy) < 70 || Math.abs(dy) < Math.abs(dx) * 1.6) return null;
  return dy > 0 ? "down" : "up";
}

/**
 * Listens for vertical swipes on a document or element.
 * `canRun` is asked at every touch; `hasSelection` tells that text is being selected (not a swipe).
 *
 * Touch events (iPhone, iPad) and pointer events (Windows touch screens and pens) are both
 * followed; whichever reports the stroke first wins. On Windows the browser may take a vertical
 * stroke over (touchcancel / pointercancel instead of the end): the last known position
 * then still decides.
 */
export function trackSwipe(
  target: EventTarget,
  onSwipe: (dir: SwipeDir) => void,
  canRun: () => boolean,
  hasSelection: () => boolean = () => false,
): () => void {
  let start: TouchStart | null = null;
  let last: TouchStart | null = null;
  let fired = 0;
  const begin = (x: number, y: number) => {
    if (!canRun()) return;
    start = { x, y, t: Date.now() };
    last = start;
  };
  const move = (x: number, y: number) => {
    if (start) last = { x, y, t: Date.now() };
  };
  const finish = (x?: number, y?: number) => {
    const s = start;
    const end = x !== undefined && y !== undefined ? { x, y, t: Date.now() } : last;
    start = null;
    last = null;
    if (!s || !end || hasSelection()) return;
    if (Date.now() - fired < 400) return; // the same stroke, already seen through the other events
    const dir = verticalSwipe(s, { ...end, t: Date.now() });
    if (dir) {
      fired = Date.now();
      onSwipe(dir);
    }
  };

  const tStart = (e: Event) => {
    const te = e as TouchEvent;
    if (te.touches.length === 1) begin(te.touches[0]!.clientX, te.touches[0]!.clientY);
    else start = null;
  };
  const tMove = (e: Event) => {
    const t = (e as TouchEvent).touches[0];
    if (t) move(t.clientX, t.clientY);
  };
  const tEnd = (e: Event) => {
    const t = (e as TouchEvent).changedTouches[0];
    finish(t?.clientX, t?.clientY);
  };
  const tCancel = () => finish();

  const isTouch = (e: Event) => {
    const pt = (e as PointerEvent).pointerType;
    return pt === "touch" || pt === "pen";
  };
  const pDown = (e: Event) => {
    if (isTouch(e) && (e as PointerEvent).isPrimary && !start)
      begin((e as PointerEvent).clientX, (e as PointerEvent).clientY);
  };
  const pMove = (e: Event) => {
    if (isTouch(e)) move((e as PointerEvent).clientX, (e as PointerEvent).clientY);
  };
  const pUp = (e: Event) => {
    if (isTouch(e)) finish((e as PointerEvent).clientX, (e as PointerEvent).clientY);
  };
  const pCancel = (e: Event) => {
    if (isTouch(e)) finish();
  };

  const opts = { passive: true } as const;
  const pairs: [string, (e: Event) => void][] = [
    ["touchstart", tStart],
    ["touchmove", tMove],
    ["touchend", tEnd],
    ["touchcancel", tCancel],
    ["pointerdown", pDown],
    ["pointermove", pMove],
    ["pointerup", pUp],
    ["pointercancel", pCancel],
  ];
  pairs.forEach(([n, f]) => target.addEventListener(n, f, opts));
  return () => pairs.forEach(([n, f]) => target.removeEventListener(n, f));
}
