/**
 * anon-seed: a shared copy handed from a server render to a browser query,
 * with how old it is.
 *
 * The stamp the browser uses is the EARLIER of two estimates of when the
 * copy was read, so every error makes the copy look older (one more
 * browser read), never younger. The cases below are the ways each estimate
 * goes wrong on its own: a page shown again later (Back/Forward, or a tab
 * left open before the seeded panel mounts; a page built ahead of time
 * would be another, though no (app) page is kept from the build today) and
 * a device clock that disagrees with the server's.
 *
 * Also `withinDeadline`, which bounds a server render's seed read.
 */

import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  anonSeedQueryOptions,
  mapAnonSeed,
  SEED_DEADLINE_MS,
  seedUpdatedAt,
  toAnonSeed,
  withinDeadline,
} from "@/lib/api/anon-seed";

const T = 1_800_000_000_000;
const MINUTE = 60_000;

afterEach(() => {
  vi.useRealTimers();
});

describe("toAnonSeed", () => {
  it("carries the copy, when it was read, its age at render and its window", () => {
    expect(toAnonSeed("copy", T - 20_000, 60, T)).toEqual({
      data: "copy",
      fetchedAt: T - 20_000,
      ageMs: 20_000,
      windowMs: 60_000,
    });
  });

  it("an age is never negative (a read stamped a moment ahead of the render)", () => {
    expect(toAnonSeed("copy", T + 5, 60, T).ageMs).toBe(0);
  });

  it.each([[0], [-1], [Number.NaN], [Number.POSITIVE_INFINITY]])("a window of %s trusts the copy for no time", (window) => {
    expect(toAnonSeed("copy", T, window, T).windowMs).toBe(0);
  });
});

describe("seedUpdatedAt: the earlier of the two estimates", () => {
  it("on the render itself, clocks agreeing: when the copy was read", () => {
    const seed = toAnonSeed("copy", T - 20_000, 60, T);
    expect(seedUpdatedAt(seed, T)).toBe(T - 20_000);
  });

  it("a page replayed ten minutes later (Back/Forward): still when the copy was read, not ten minutes younger", () => {
    const seed = toAnonSeed("copy", T - 20_000, 60, T);
    expect(seedUpdatedAt(seed, T + 10 * MINUTE)).toBe(T - 20_000);
  });

  it("a device clock five minutes behind: the age at render, measured on the device", () => {
    const seed = toAnonSeed("copy", T - 20_000, 60, T);
    const deviceNow = T - 5 * MINUTE;
    expect(seedUpdatedAt(seed, deviceNow)).toBe(deviceNow - 20_000);
  });

  it("a device clock five minutes ahead: older than it is, so one more read and never a stale copy kept", () => {
    const seed = toAnonSeed("copy", T - 20_000, 60, T);
    const deviceNow = T + 5 * MINUTE;
    expect(seedUpdatedAt(seed, deviceNow)).toBe(T - 20_000);
    expect(deviceNow - seedUpdatedAt(seed, deviceNow)).toBeGreaterThan(seed.windowMs);
  });
});

describe("mapAnonSeed", () => {
  it("reshapes the copy and keeps its age", () => {
    const seed = toAnonSeed({ items: [1] }, T - 1_000, 60, T);
    expect(mapAnonSeed(seed, (data) => ({ pages: [data], pageParams: [null] }))).toEqual({
      data: { pages: [{ items: [1] }], pageParams: [null] },
      fetchedAt: T - 1_000,
      ageMs: 1_000,
      windowMs: 60_000,
    });
  });

  it("no seed is no seed", () => {
    expect(mapAnonSeed(undefined, () => "never")).toBeUndefined();
  });
});

describe("anonSeedQueryOptions", () => {
  it("no seed adds nothing", () => {
    expect(anonSeedQueryOptions(undefined)).toEqual({});
  });

  it("takes the stamp when React Query builds the query, not when the options are made", () => {
    vi.useFakeTimers();
    vi.setSystemTime(T);
    const options = anonSeedQueryOptions(toAnonSeed("copy", T - 20_000, 60, T));
    vi.setSystemTime(T + 10 * MINUTE);
    expect(options.initialDataUpdatedAt?.()).toBe(T - 20_000);
  });

  /** Whether a query seeded with a copy read `ageMs` ago starts stale. */
  function startsStale(ageMs: number): boolean {
    const client = new QueryClient();
    const observer = new QueryObserver(client, {
      queryKey: ["seeded", ageMs],
      queryFn: () => "from the browser",
      // The hook's own, shorter than the copy's window: the seed's wins.
      staleTime: 30_000,
      ...anonSeedQueryOptions(toAnonSeed("copy", Date.now() - ageMs, 60)),
    });
    const stale = observer.getCurrentResult().isStale;
    client.clear();
    return stale;
  }

  it("a copy inside its window starts fresh, even past the hook's own staleTime", () => {
    expect(startsStale(0)).toBe(false);
    expect(startsStale(45_000)).toBe(false);
  });

  it("a copy past its window starts stale", () => {
    expect(startsStale(61_000)).toBe(true);
  });
});

describe("withinDeadline: a seed read that never holds a page up for long, and never fails it", () => {
  it("a read that fails resolves to undefined, never a rejection", async () => {
    await expect(withinDeadline(() => Promise.reject(new Error("bcc_unavailable")), SEED_DEADLINE_MS)).resolves.toBeUndefined();
  });

  it("a read that throws before it starts: the same", async () => {
    const read = (): Promise<string> => {
      throw new Error("bcc_unavailable");
    };
    await expect(withinDeadline(read, SEED_DEADLINE_MS)).resolves.toBeUndefined();
  });

  it("fails open on a read past the deadline, and the read before it wins", async () => {
    vi.useFakeTimers();
    const late = withinDeadline(() => new Promise<string>(() => {}), SEED_DEADLINE_MS);
    await vi.advanceTimersByTimeAsync(SEED_DEADLINE_MS);
    await expect(late).resolves.toBeUndefined();

    const inTime = withinDeadline(
      () => new Promise<string>((resolve) => setTimeout(() => resolve("seed"), SEED_DEADLINE_MS - 1)),
      SEED_DEADLINE_MS,
    );
    await vi.advanceTimersByTimeAsync(SEED_DEADLINE_MS - 1);
    await expect(inTime).resolves.toBe("seed");
    // The deadline's timer is cleared once the read wins.
    expect(vi.getTimerCount()).toBe(0);
  });

  it("the deadline is two seconds", () => {
    expect(SEED_DEADLINE_MS).toBe(2_000);
  });
});
