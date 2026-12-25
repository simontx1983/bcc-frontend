/**
 * Why a member may not vote on disputes: the same words in the room, in the
 * vote box and after a refused click. Keyed on the server's reason; its own
 * text is never shown.
 */

import Link from "next/link";

import { pointsNeeded, type PointsSource } from "@/lib/points-gate";

import { VOTING_ENDED } from "./dispute-copy";

const REASON_COPY: Record<string, string> = {
  not_authenticated: "Sign in to vote on disputes.",
  suspended: "Suspended accounts can't vote on disputes.",
  rank_required: "Reach Apprentice rank to vote on disputes.",
  tier_required: "Reach Neutral standing to vote on disputes.",
  // The server doesn't say which part: filed it, gave the downvote, or owns the page now.
  party_to_dispute:
    "You're part of this dispute, so you can't vote on it. Other members vote, and BCC staff confirm the result.",
  party_check_unavailable: "This dispute isn't accepting votes right now.",
  fraud_blocked: "Voting is temporarily unavailable for this account.",
  dispute_resolved: VOTING_ENDED,
  poll_closed: VOTING_ENDED,
  dispute_not_found: "You can no longer open the page this dispute is about.",
};

export const NOT_ELIGIBLE = "You're not eligible to vote on this dispute.";

/** Null for a reason without words. */
export function ballotReasonCopy(
  reason: unknown,
  source: PointsSource | null | undefined,
  hasVoted: boolean,
): string | null {
  if (reason === "points_required") {
    const goal = hasVoted ? "change your vote" : "vote on disputes";
    return pointsNeeded((points) => `You need ${points} earned on BCC to ${goal}.`, source);
  }
  return typeof reason === "string" ? (REASON_COPY[reason] ?? null) : null;
}

const ABOUT_STANDING: ReadonlySet<string | null> = new Set(["points_required", "rank_required", "tier_required"]);

/** The way to the member's own numbers, where those are the reason. */
export function StandingLink({ reason }: { reason: string | null }) {
  if (!ABOUT_STANDING.has(reason)) return null;
  return (
    <Link
      href="/me/progression"
      className="bcc-mono mt-2 inline-flex min-h-[44px] items-center text-bcc-accent-text underline underline-offset-4 hover:text-bcc-text-safety"
    >
      See your standing
    </Link>
  );
}
