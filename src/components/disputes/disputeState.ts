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

export function disputeState(dispute: Dispute, vote?: DisputeVoteViewerState): DisputeState {
  if (dispute.status === "reviewing") {
    // Two reads, up to half a minute apart: either may be the first to know.
    const waiting = dispute.awaiting_staff === true || vote?.awaiting_staff === true;
    return waiting ? "awaiting_staff" : "reviewing";
  }
  return dispute.downvote_gone === true ? "closed" : dispute.status;
}

/** Still undecided: voting, or waiting for staff. */
export function isUndecided(state: DisputeState): boolean {
  return state === "reviewing" || state === "awaiting_staff";
}
