/**
 * A page's active trust warning, if any: the one line that says something is
 * actively wrong. Built from server-resolved fields only (flags, negative
 * signals, the on-chain status); the client adds no rule of its own.
 *
 * One rule for two places: the card's standing strip (its T1 "alarm" row)
 * and the detail header's warning chip on phones (the project owner,
 * 2026-12-02: shown ONLY when the page has an active warning; it jumps to the
 * block that states it). A plain module, no "use client" and no hooks, so a
 * server component can call it too.
 *
 * Rating swings (`volatile`) and score divergence (`divergence_state`) are
 * not warnings here: they stay in the Standing panel, as on the card.
 */
import type { Card } from "@/lib/api/types";

type AlarmFields = Pick<Card, "flags" | "negative_signals" | "onchain_signals">;

/**
 * The warning and where its signal comes from: `"standing"` for the trust
 * standing (flags, under review, open disputes), `"onchain"` for the
 * validator's on-chain status. A page uses `source` to point at the block
 * that states it; this module knows nothing about page layout.
 */
export interface StandingWarning {
  text: string;
  source: "standing" | "onchain";
}

export function standingWarning(card: AlarmFields): StandingWarning | null {
  const flags = card.flags;
  const negative = card.negative_signals;
  const standing = (text: string): StandingWarning => ({ text, source: "standing" });

  if (flags.includes("suspended")) return standing("Suspended");
  // A jailed validator is live financial risk. The on-chain strip does
  // state it, but in small grey type as a fact among facts; this announces it.
  if (card.onchain_signals?.status === "jailed") return { text: "Locked out by its network", source: "onchain" };
  if (negative?.under_review === true || flags.includes("under_review")) return standing("Under review");
  if (flags.includes("shadow_limited")) return standing("Limited");
  if (flags.includes("hidden")) return standing("Hidden");
  // "claim" already means claiming an unclaimed page in this product, so
  // unresolved_claims_count must NEVER render as the word "claim".
  if (negative !== undefined && negative.unresolved_claims_count > 0) {
    const n = negative.unresolved_claims_count;
    return standing(`${n} open ${n === 1 ? "dispute" : "disputes"}`);
  }
  return null;
}

/** The warning's line alone (the card's standing strip). */
export function standingAlarm(card: AlarmFields): string | null {
  return standingWarning(card)?.text ?? null;
}
