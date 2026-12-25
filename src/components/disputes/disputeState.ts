/**
 * disputeState: what a dispute looks like to its owner. The one place that
 * reads `awaiting_staff` and `downvote_gone`, so that the list and the case
 * can't disagree.
 *
 * A backend that doesn't send them yet leaves the plain status: a missing
 * field is never read as "waiting" or "closed".
 */

import type { Dispute, DisputeStatus, DisputeVoteViewerState } from "@/lib/api/types";

/**
 * - `awaiting_staff`: voting has ended, BCC staff haven't decided yet. The
 *   status still reads `reviewing`.
 * - `closed`: the downvote was already gone when the decision was carried
 *   out. Nothing was removed or kept, whatever the status says.
 */
export type DisputeState = DisputeStatus | "awaiting_staff" | "closed";

/** The outcome on the vote read, as the status the list will have. */
const DECIDED = {
  upheld: "accepted",
  rejected: "rejected",
  inconclusive: "timeout_no_quorum",
} as const;

export function disputeState(dispute: Dispute, vote?: DisputeVoteViewerState): DisputeState {
  // Two reads, up to half a minute apart, and each can fail on its own:
  // either may be the only one to know. `downvote_gone` comes with the
  // decision, so it also outranks a list that still says "reviewing".
  if (dispute.downvote_gone === true || vote?.downvote_gone === true) return "closed";
  if (dispute.status === "reviewing") {
    const waiting = dispute.awaiting_staff === true || vote?.awaiting_staff === true;
    if (waiting) return "awaiting_staff";
    // An outcome is only sent once it is final: the list was read before
    // the decision, the vote after it.
    return vote?.outcome != null ? DECIDED[vote.outcome] : "reviewing";
  }
  return dispute.status;
}

/** Still undecided: voting, or waiting for staff. */
export function isUndecided(state: DisputeState): boolean {
  return state === "reviewing" || state === "awaiting_staff";
}
