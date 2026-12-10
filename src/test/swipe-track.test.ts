import { describe, expect, it, vi } from "vitest";
import { trackSwipe } from "@/lib/swipe";

const touch = (type: string, x: number, y: number) => {
  const e = new Event(type) as Event & { touches: unknown[]; changedTouches: unknown[] };
  const p = { clientX: x, clientY: y };
  e.touches = type === "touchend" || type === "touchcancel" ? [] : [p];
  e.changedTouches = type === "touchcancel" ? [] : [p];
  return e;
};
const pointer = (type: string, x: number, y: number, pointerType = "touch") =>
  Object.assign(new Event(type), { clientX: x, clientY: y, pointerType, isPrimary: true });

describe("vertical swipe", () => {
  it("touch: down closes, counted once even when pointer events report it too", () => {
    const el = new EventTarget();
    const fn = vi.fn();
    trackSwipe(el, fn, () => true);
    el.dispatchEvent(touch("touchstart", 100, 100));
    el.dispatchEvent(pointer("pointerdown", 100, 100));
    el.dispatchEvent(touch("touchend", 105, 300));
    el.dispatchEvent(pointer("pointerup", 105, 300));
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith("down");
  });
  it("Windows: the browser takes the stroke over (cancel) and it still counts", () => {
    const el = new EventTarget();
    const fn = vi.fn();
    trackSwipe(el, fn, () => true);
    el.dispatchEvent(pointer("pointerdown", 200, 500));
    el.dispatchEvent(pointer("pointermove", 200, 420));
    el.dispatchEvent(pointer("pointermove", 202, 300));
    el.dispatchEvent(pointer("pointercancel", 0, 0));
    expect(fn).toHaveBeenCalledWith("up");
  });
  it("a pen counts too; a mouse does not", () => {
    const el = new EventTarget();
    const fn = vi.fn();
    trackSwipe(el, fn, () => true);
    el.dispatchEvent(pointer("pointerdown", 0, 0, "mouse"));
    el.dispatchEvent(pointer("pointerup", 0, 300, "mouse"));
    expect(fn).not.toHaveBeenCalled();
    el.dispatchEvent(pointer("pointerdown", 0, 0, "pen"));
    el.dispatchEvent(pointer("pointerup", 0, 300, "pen"));
    expect(fn).toHaveBeenCalledWith("down");
  });
});
