import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  __resetSessionLockForTests,
  acquireSessionLock,
  noteSignOutStarted,
  signOutStartedSince,
  withSessionLock,
} from "@/lib/auth/session-lock";

beforeEach(() => {
  vi.useFakeTimers();
  __resetSessionLockForTests();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("without Web Locks (one tab)", () => {
  it("one at a time, in the order they asked", async () => {
    const order: string[] = [];
    const first = await acquireSessionLock(100);
    const second = withSessionLock(1_000, async (held) => void order.push(`second ${held}`));
    const third = withSessionLock(1_000, async (held) => void order.push(`third ${held}`));
    await vi.advanceTimersByTimeAsync(10);
    expect(order).toEqual([]);
    first?.();
    await Promise.all([second, third]);
    expect(order).toEqual(["second true", "third true"]);
  });

  it("gives up after the wait, and the next one still gets it", async () => {
    const first = await acquireSessionLock(100);
    const late = acquireSessionLock(100);
    await vi.advanceTimersByTimeAsync(100);
    await expect(late).resolves.toBeNull();
    first?.();
    first?.();
    await expect(acquireSessionLock(100)).resolves.not.toBeNull();
  });

  it("is given back when the work fails", async () => {
    await expect(
      withSessionLock(100, () => Promise.reject(new Error("no"))),
    ).rejects.toThrow("no");
    await expect(acquireSessionLock(100)).resolves.not.toBeNull();
  });
});

describe("a sign-out that has begun", () => {
  beforeEach(() => window.localStorage.clear());

  it("counts for whatever started before it, not for what starts later", async () => {
    const before = Date.now();
    expect(signOutStartedSince(before)).toBe(false);
    await vi.advanceTimersByTimeAsync(5);
    noteSignOutStarted();
    expect(signOutStartedSince(before)).toBe(true);
    await vi.advanceTimersByTimeAsync(5);
    expect(signOutStartedSince(Date.now())).toBe(false);
  });

  it("noted by a clock that was put back since: does not block every renewal", () => {
    noteSignOutStarted();
    vi.setSystemTime(Date.now() - 60_000);
    expect(signOutStartedSince(Date.now())).toBe(false);
  });

  it("without storage nothing is known", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => noteSignOutStarted()).not.toThrow();
    expect(signOutStartedSince(0)).toBe(false);
    vi.restoreAllMocks();
  });
});

it("a browser that refuses the lock counts as not held", async () => {
  vi.stubGlobal("navigator", {
    locks: { request: () => Promise.reject(new DOMException("no", "SecurityError")) },
  });
  await expect(withSessionLock(100, async (held) => held)).resolves.toBe(false);
});
