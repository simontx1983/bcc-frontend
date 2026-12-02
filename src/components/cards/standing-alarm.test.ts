/**
 * standingAlarm: the one rule for "something is actively wrong", shared by the
 * card's standing strip and the detail header's warning chip. Server fields
 * only; the first that applies wins.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { standingAlarm } from "@/components/cards/standing-alarm";
import type { Card } from "@/lib/api/types";

type Fields = Pick<Card, "flags" | "negative_signals" | "onchain_signals">;
const NEG = { under_review: false, divergence_state: null, volatile: false, unresolved_claims_count: 0 };
const fields = (over: Partial<Record<keyof Fields, unknown>> = {}): Fields =>
  ({ flags: [], negative_signals: NEG, onchain_signals: null, ...over }) as unknown as Fields;

describe("standingAlarm", () => {
  it("nothing wrong → null", () => {
    expect(standingAlarm(fields())).toBeNull();
  });

  it("each server signal → its one line", () => {
    expect(standingAlarm(fields({ flags: ["suspended"] }))).toBe("Suspended");
    expect(standingAlarm(fields({ onchain_signals: { status: "jailed" } }))).toBe("Jailed on-chain");
    expect(standingAlarm(fields({ negative_signals: { ...NEG, under_review: true } }))).toBe("Under review");
    expect(standingAlarm(fields({ flags: ["under_review"] }))).toBe("Under review");
    expect(standingAlarm(fields({ flags: ["shadow_limited"] }))).toBe("Limited");
    expect(standingAlarm(fields({ flags: ["hidden"] }))).toBe("Hidden");
    expect(standingAlarm(fields({ negative_signals: { ...NEG, unresolved_claims_count: 1 } }))).toBe("1 open dispute");
    expect(standingAlarm(fields({ negative_signals: { ...NEG, unresolved_claims_count: 3 } }))).toBe("3 open disputes");
  });

  it("the most serious wins: suspended over under review over open disputes", () => {
    expect(
      standingAlarm(fields({ flags: ["suspended"], negative_signals: { ...NEG, under_review: true, unresolved_claims_count: 2 } })),
    ).toBe("Suspended");
    expect(standingAlarm(fields({ negative_signals: { ...NEG, under_review: true, unresolved_claims_count: 2 } }))).toBe("Under review");
  });

  it("a rating swing or score divergence alone is not a warning", () => {
    expect(standingAlarm(fields({ negative_signals: { ...NEG, volatile: true, divergence_state: "diverged" } }))).toBeNull();
  });

  it("a plain module both the card strip and the header use", () => {
    const src = readFileSync(resolve(process.cwd(), "src/components/cards/standing-alarm.ts"), "utf-8");
    expect(src).not.toMatch(/^"use client"/m);
    expect(src).not.toMatch(/from "react"/);
    for (const p of ["src/components/cards/CardStandingStrip.tsx", "src/components/entity/EntityProfile.tsx"]) {
      expect(readFileSync(resolve(process.cwd(), p), "utf-8"), p).toContain("standingAlarm(card)");
    }
  });
});
