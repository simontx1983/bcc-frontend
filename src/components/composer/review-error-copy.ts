/**
 * Review-surface error copy (§γ: each call site owns its copy map; never
 * render err.message). Moved out of Composer.tsx so it can be tested.
 *
 * `bcc_forbidden` here is the VOTE-pipeline denial, not the write_review
 * gate: PostsService::createReview surfaces a VoteEligibilityException as
 * bcc_forbidden. That covers the downvote tier gate ("trusted or elite
 * only"), the identity-verification gate and the fraud/coordination
 * gates (bcc-trust app/Domain/Core/Services/Vote/VoteEligibilityChecker.php).
 * The composer-wide copy ("keep watching cards…") describes the
 * write_review unlock, which can't fire from this form: ReviewCallout
 * only opens the modal when `can_review` is already true. So the copy
 * leads with the gates that CAN fire.
 *
 * F-391 (bcc-trust #763): both review vote limits, the 20-per-minute
 * limit and the 3-per-day downvote cap (a SLIDING 24 h window, so the
 * wait can be hours), answer `bcc_rate_limited` 429 with
 * `data.retry_after_seconds`. The copy names that wait; without it, a
 * neutral line with no number. With #763 live the daily cap is a 429, not
 * a 403, so the forbidden copy no longer mentions it.
 *
 * `bcc_forbidden` with `data.reason` "downvote_after_dispute": staff decided
 * that this member's earlier downvote on the page was unfair. Another
 * refusal, or a backend that sends no reason, keeps the general line.
 */

import { humanizeCode, isCode, retryAfterSeconds } from "@/lib/api/errors";
import type { BccApiError } from "@/lib/api/types";
import { formatWaitDuration } from "@/lib/format";

export const REVIEW_LIMIT_FALLBACK_COPY = "You've hit a review limit. Try again later.";

/** The review-limit line, naming the server's wait when it sent one. */
export function reviewLimitCopy(err: unknown): string {
  const seconds = retryAfterSeconds(err);
  return seconds === null
    ? REVIEW_LIMIT_FALLBACK_COPY
    : `You've hit a review limit. Try again in ${formatWaitDuration(seconds)}.`;
}

function forbiddenCopy(err: unknown): string {
  if (isCode(err, "bcc_forbidden") && (err as BccApiError).data?.["reason"] === "downvote_after_dispute") {
    return "You can't downvote this page again. BCC staff decided your earlier downvote was unfair.";
  }
  return "This review was blocked by a trust-safety gate. Caution reviews require trusted or elite standing and a verified identity (linked wallet or GitHub).";
}

export function humanizeReviewError(err: unknown): string {
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in to post a review.",
      bcc_invalid_request: "That review can't be sent — check the grade and body.",
      bcc_forbidden: forbiddenCopy(err),
      bcc_rate_limited: reviewLimitCopy(err),
      bcc_unavailable: "Reviews are temporarily unavailable. Try again shortly.",
    },
    "Couldn't post your review. Try again.",
  );
}
