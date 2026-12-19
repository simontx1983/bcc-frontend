/**
 * The tab's memory of withdrawn seeds (`lib/api/resource-denial`).
 *
 * Once a resource is withdrawn, a seed for it (a server's copy handed down
 * with a page) is not used again in this tab. The memory is bounded: past
 * `WITHDRAWN_SEED_LIMIT` the oldest is forgotten. It keys on the query key's
 * VALUE, as the denial gate does, so one member's withdrawn wall says nothing
 * about another's.
 *
 * What it drops is only the seed: that the browser's read still runs, and
 * shows a wall that may be read again, is pinned with the real panel in
 * components/profile/panels/activity-seed.test.tsx.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  forgetWithdrawnSeeds,
  isSeedWithdrawn,
  rememberWithdrawnSeed,
  WITHDRAWN_SEED_LIMIT,
} from "@/lib/api/resource-denial";

const wall = (handle: string) => ["user-activity", handle] as const;

afterEach(() => {
  forgetWithdrawnSeeds();
});

describe("remembering a withdrawn seed", () => {
  it("nothing is withdrawn in a new tab", () => {
    expect(isSeedWithdrawn(wall("dana"))).toBe(false);
  });

  it("a withdrawn wall's seed is remembered, by the key's value", () => {
    rememberWithdrawnSeed(wall("dana"));
    expect(isSeedWithdrawn(wall("dana"))).toBe(true);
    expect(isSeedWithdrawn(["user-activity", "dana"])).toBe(true);
  });

  it("another member's wall, or another kind of resource, is not", () => {
    rememberWithdrawnSeed(wall("dana"));
    expect(isSeedWithdrawn(wall("erin"))).toBe(false);
    expect(isSeedWithdrawn(["photos", "dana"])).toBe(false);
    expect(isSeedWithdrawn(["user-activity"])).toBe(false);
  });

  it("forgetting clears it (a reload starts with an empty memory)", () => {
    rememberWithdrawnSeed(wall("dana"));
    forgetWithdrawnSeeds();
    expect(isSeedWithdrawn(wall("dana"))).toBe(false);
  });

  it("the server never writes it: there one module serves every visitor", () => {
    vi.stubGlobal("window", undefined);
    try {
      expect(typeof window).toBe("undefined");
      rememberWithdrawnSeed(wall("dana"));
    } finally {
      vi.unstubAllGlobals();
    }
    expect(typeof window).toBe("object");
    expect(isSeedWithdrawn(wall("dana"))).toBe(false);
  });
});

describe("the bound", () => {
  it("is a hundred", () => {
    expect(WITHDRAWN_SEED_LIMIT).toBe(100);
  });

  it("keeps every one up to the bound", () => {
    for (let i = 0; i < WITHDRAWN_SEED_LIMIT; i++) rememberWithdrawnSeed(wall(`m${i}`));
    for (let i = 0; i < WITHDRAWN_SEED_LIMIT; i++) expect(isSeedWithdrawn(wall(`m${i}`))).toBe(true);
  });

  it("past it, forgets only the oldest", () => {
    for (let i = 0; i <= WITHDRAWN_SEED_LIMIT; i++) rememberWithdrawnSeed(wall(`m${i}`));
    expect(isSeedWithdrawn(wall("m0"))).toBe(false);
    for (let i = 1; i <= WITHDRAWN_SEED_LIMIT; i++) expect(isSeedWithdrawn(wall(`m${i}`))).toBe(true);
  });

  it("the same wall withdrawn twice takes one place", () => {
    rememberWithdrawnSeed(wall("dana"));
    rememberWithdrawnSeed(wall("dana"));
    for (let i = 1; i < WITHDRAWN_SEED_LIMIT; i++) rememberWithdrawnSeed(wall(`m${i}`));
    // A hundred distinct walls: nothing forgotten yet.
    expect(isSeedWithdrawn(wall("dana"))).toBe(true);
    expect(isSeedWithdrawn(wall("m1"))).toBe(true);
  });
});
