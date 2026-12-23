/**
 * standingWarning / standingAlarm: the one rule for "something is actively
 * wrong", shared by the card's standing strip and the detail header's warning
 * chip. Server fields only; the first that applies wins. The warning also
 * says where its signal comes from (trust standing, or on-chain status), so
 * the header's chip can point at the block that states it.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { standingAlarm, standingWarning } from "@/components/cards/standing-alarm";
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
    expect(standingAlarm(fields({ onchain_signals: { status: "jailed" } }))).toBe("Locked out by its network");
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
    const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8");
    expect(read("src/components/cards/CardStandingStrip.tsx")).toContain("standingAlarm(card)");
    expect(read("src/components/entity/EntityProfile.tsx")).toContain("standingWarning(card)");
  });
});

describe("standingWarning: the line and where its signal comes from", () => {
  it("the on-chain status is 'onchain'; every other warning is 'standing'", () => {
    expect(standingWarning(fields({ onchain_signals: { status: "jailed" } }))).toEqual({ text: "Locked out by its network", source: "onchain" });
    for (const over of [
      { flags: ["suspended"] },
      { negative_signals: { ...NEG, under_review: true } },
      { flags: ["under_review"] },
      { flags: ["shadow_limited"] },
      { flags: ["hidden"] },
      { negative_signals: { ...NEG, unresolved_claims_count: 2 } },
    ]) {
      expect(standingWarning(fields(over))?.source, JSON.stringify(over)).toBe("standing");
    }
  });

  it("precedence decides the source too: suspended AND jailed is a standing warning", () => {
    expect(standingWarning(fields({ flags: ["suspended"], onchain_signals: { status: "jailed" } }))).toEqual({ text: "Suspended", source: "standing" });
    expect(standingWarning(fields({ flags: ["hidden"], onchain_signals: { status: "jailed" } }))).toEqual({ text: "Locked out by its network", source: "onchain" });
  });

  it("standingAlarm is standingWarning's line, nothing else", () => {
    expect(standingWarning(fields())).toBeNull();
    for (const over of [{}, { flags: ["hidden"] }, { onchain_signals: { status: "jailed" } }, { negative_signals: { ...NEG, unresolved_claims_count: 1 } }]) {
      expect(standingAlarm(fields(over))).toBe(standingWarning(fields(over))?.text ?? null);
    }
  });
});
