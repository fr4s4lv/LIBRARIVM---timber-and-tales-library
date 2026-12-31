import { describe, expect, it } from "vitest";
import {
  RESET_WAIT,
  cancelReset,
  pendingResetAt,
  scheduleReset,
  settlePendingReset,
} from "@/lib/library/vault";

describe("hidden books: reset with a waiting period", () => {
  it("is scheduled, can be cancelled, and takes place only when its time has come", async () => {
    expect(pendingResetAt()).toBeNull();
    const at = scheduleReset(1000);
    expect(at).toBe(1000 + RESET_WAIT);
    expect(pendingResetAt()).toBe(at);
    // not yet
    expect(await settlePendingReset(at - 1)).toBe(false);
    expect(pendingResetAt()).toBe(at);
    expect(cancelReset()).toBe(true);
    expect(pendingResetAt()).toBeNull();
    expect(cancelReset()).toBe(false);
    // asked again: at its time it is carried out and forgotten
    scheduleReset(5000);
    expect(await settlePendingReset(5000 + RESET_WAIT)).toBe(true);
    expect(pendingResetAt()).toBeNull();
  });
});
