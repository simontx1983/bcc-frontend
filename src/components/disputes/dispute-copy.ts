/**
 * The words the dispute room, a dispute's page and its vote box share, so
 * that a choice or a result reads the same in all of them.
 */

import { displayHandle } from "@/lib/format";
import type { DisputePage, DisputeVoteChoice } from "@/lib/api/types";

import type { DisputeState } from "./disputeState";

/** The answers to "Was the downvote unfair?". */
export const CHOICE_COPY: Record<DisputeVoteChoice, string> = {
  uphold: "Yes, remove it",
  reject: "No, keep it",
};

export const VOTING_ENDED = "Voting on this dispute has ended.";

/** What a finished dispute came to, as a sentence. Nothing for the other states. */
export const RESULT_COPY: Partial<Record<DisputeState, string>> = {
  accepted: "The downvote was removed.",
  rejected: "The downvote stays.",
  timeout_no_quorum: "No decision, so the downvote stays.",
  dismissed: "This dispute was closed without a decision.",
  closed: "The downvote was already gone, so there was nothing left to decide.",
  review_deleted: "This dispute ended because the review was deleted.",
};

/**
 * What the dispute is about, as a title. For a member the server sends a
 * general sentence; the handle is in the profile's address.
 */
export function disputeTitle(page: DisputePage): string {
  const handle = page.kind === "member" ? /^\/u\/([^/?#]+)$/.exec(page.url ?? "")?.[1] : undefined;
  return handle !== undefined ? `Review of @${displayHandle(handle)}` : page.title || "Untitled page";
}
