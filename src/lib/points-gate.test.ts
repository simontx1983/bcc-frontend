import { describe, expect, it } from "vitest";

import type { PointsPermissionEntry } from "@/lib/api/types";
import { minimumPoints, pointsNeeded, readGate } from "@/lib/points-gate";

const entry = (over: Partial<PointsPermissionEntry>): PointsPermissionEntry => ({
  allowed: false, unlock_hint: "RAW SERVER TEXT", reason_code: null, points: null, minimum: null, ...over,
});

describe("readGate", () => {
  it.each([[undefined], [null], [entry({ allowed: true, points: 4.5, minimum: 3 })]])(
    "%j is open: not asked, or allowed", (value) => {
      expect(readGate(value)).toEqual({ state: "open", reason: null });
    },
  );

  it.each(["unavailable", "standing_unavailable"])("%s is not a lock: the click asks again", (reason) => {
    expect(readGate(entry({ reason_code: reason })).state).toBe("unchecked");
  });

  it.each(["points_required", "tier_required", "a_reason_from_later", null])("%s locks", (reason) => {
    expect(readGate(entry({ reason_code: reason }))).toEqual({ state: "locked", reason });
  });
});

describe("the numbers are the server's", () => {
  const need = (points: string) => `Needs ${points}.`;

  it.each([
    [{ points: 1.2, minimum: 3 }, "Needs 3 points. You have 1.2."],
    [{ points: 0, minimum: 5 }, "Needs 5 points. You have 0."],
    [{ points: -0.5, minimum: 1 }, "Needs 1 point. You have -0.5."],
  ])("%j", (source, start) => {
    expect(pointsNeeded(need, source)).toBe(
      `${start} Reviews, vouches and backing from other members count. Wallet points don't.`,
    );
  });

  it.each([
    [7, " A vouch or backing counts once the member who gives it has been here for 7 days."],
    [1, " A vouch or backing counts once the member who gives it has been here for 1 day."],
    [null, ""],
    [undefined, ""],
    ["7", ""],
  ])("how long a member must be here before their vouch counts: %j", (vouch_min_days, end) => {
    expect(pointsNeeded(need, { points: 1.2, minimum: 3, vouch_min_days })).toBe(
      `Needs 3 points. You have 1.2. Reviews, vouches and backing from other members count. Wallet points don't.${end}`,
    );
  });

  it.each([[null], [undefined], [{}], [{ points: "1", minimum: "3" }], [{ points: Number.NaN, minimum: null }]])(
    "%j: no usable number, so none is written", (source) => {
      expect(minimumPoints(source)).toBeNull();
      expect(pointsNeeded(need, source)).toBe(
        "Needs more points. Reviews, vouches and backing from other members count. Wallet points don't.",
      );
    },
  );
});
