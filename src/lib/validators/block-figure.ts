/**
 * A validator's block figure, in words that are true for its chain.
 *
 * The server sends `uptime_30d` (a 0..1 ratio) and, on Cosmos chains only,
 * how many blocks it was measured over and how many were missed. With both
 * counts the figure is "Blocks signed". NEAR sends the ratio with null
 * counts: there it is the share of the blocks the validator was expected to
 * produce that it did produce.
 *
 * Anything else shows nothing. That includes an answer with no count fields
 * at all: a server that predates them sends a figure that is not reliable
 * enough to show, so the new words must never stand beside it.
 */

import type { OnchainSignals } from "@/lib/api/types";

export const NEAR_SLUG = "near";

export interface BlockFigure {
  label: "Blocks signed" | "Blocks produced";
  /** "99.87%", never rounded up; "100.00%" only when nothing was missed. */
  percent: string;
  /** "Missed 104 of the last 80,000" where the server sends counts. */
  detail: string | null;
}

export function blockFigure(signals: OnchainSignals, chainSlug: string | null): BlockFigure | null {
  const ratio = signals.uptime_30d;
  if (ratio === null) return null;

  const blocks = signals.uptime_window_blocks;
  const missed = signals.uptime_missed_blocks;
  if (typeof blocks === "number" && typeof missed === "number") {
    return {
      label: "Blocks signed",
      percent: percentRoundedDown(ratio, missed === 0),
      detail: `Missed ${missed.toLocaleString("en-US")} of the last ${blocks.toLocaleString("en-US")}`,
    };
  }
  if (blocks === null && missed === null && chainSlug === NEAR_SLUG) {
    return { label: "Blocks produced", percent: percentRoundedDown(ratio, true), detail: null };
  }
  return null;
}

/**
 * Two decimals, always down. The 1e-6 absorbs binary error: the server's
 * 99.99% arrives as 0.9998999999999999, and 0.57 * 10000 is 5699.999….
 * The same allowance would lift a ratio a hair under 1 to "100.00%", so that
 * word needs a ratio of 1 and, where counts are sent, no missed block.
 */
function percentRoundedDown(ratio: number, noneCountedMissed: boolean): string {
  const hundredths = Math.floor(ratio * 10_000 + 1e-6);
  const complete = ratio >= 1 && noneCountedMissed;
  return `${((complete ? hundredths : Math.min(hundredths, 9999)) / 100).toFixed(2)}%`;
}
