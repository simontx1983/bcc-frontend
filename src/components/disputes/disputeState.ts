/**
 * What a dispute looks like to its reader. The one place that reads
 * `awaiting_staff`, `downvote_gone`, `review_deleted` and `outcome`, so that the lists and the
 * dispute's page can't disagree.
 */

import { parseServerTime } from "@/lib/format";
import type { Dispute, DisputeStatus, DisputeVoteOutcome, DisputeVoteViewerState, EndedDisputeItem } from "@/lib/api/types";

/**
 * - `awaiting_staff`: voting has ended, BCC staff haven't decided yet. The
 *   status still reads `reviewing`.
 * - `closed`: the downvote was already gone when the decision was carried
 *   out. Nothing was removed or kept, whatever the status says.
 * - `review_deleted`: the member deleted the disputed review, which ended it.
 * - `ended`: voting has ended, and this reader gets no result, or it couldn't
 *   be read.
 */
export type DisputeState = DisputeStatus | "awaiting_staff" | "closed" | "review_deleted" | "ended";

const DECIDED: Record<DisputeVoteOutcome, DisputeStatus> = {
  upheld: "accepted",
  rejected: "rejected",
  inconclusive: "timeout_no_quorum",
};

/** A dispute in the list its owner filed. */
export function disputeState(dispute: Dispute): DisputeState {
  if (dispute.downvote_gone === true) return "closed";
  return dispute.status === "reviewing" && dispute.awaiting_staff === true ? "awaiting_staff" : dispute.status;
}

/** An ended vote the reader took part in. */
export function endedState(item: EndedDisputeItem): DisputeState {
  if (item.review_deleted === true) return "review_deleted";
  if (item.downvote_gone) return "closed";
  if (item.awaiting_staff) return "awaiting_staff";
  return item.outcome === null ? "dismissed" : DECIDED[item.outcome];
}

const OVER: ReadonlySet<string | null> = new Set(["dispute_resolved", "poll_closed"]);

/** One dispute, read with its vote. */
export function voteState(vote: DisputeVoteViewerState): DisputeState {
  if (vote.status === "open") {
    // The vote closes a little after its last moment, but takes no votes then.
    const over = OVER.has(vote.viewer.can_vote.reason_code) || parseServerTime(vote.expires_at) <= Date.now();
    return over ? "ended" : "reviewing";
  }
  if (vote.review_deleted === true) return "review_deleted";
  if (vote.awaiting_staff === true) return "awaiting_staff";
  if (vote.downvote_gone === true) return "closed";
  if (vote.outcome === undefined) return "ended";
  return vote.outcome === null ? "dismissed" : DECIDED[vote.outcome];
}

/** Still undecided: voting, or waiting for staff. */
export function isUndecided(state: DisputeState): boolean {
  return state === "reviewing" || state === "awaiting_staff";
}
