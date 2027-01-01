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
 * `bcc_forbidden` with a `data.reason` that only a downvote can have says that
 * reason, in the words the locked Caution choice shows for it. Another
 * refusal, or a backend that sends no reason, keeps the general line.
 *
 * bcc-trust #1080: `bcc_not_found` is a MEMBER this viewer may not review,
 * or one who does not exist; the server answers both alike on purpose, and
 * so does the copy. It is the hint the locked button shows for the same
 * member, and it doesn't say "try again", which never helps here. No other
 * target answers with this code: a page that can't be reviewed is
 * `bcc_forbidden`.
 *
 * A dispute's refusals are `bcc_forbidden` with `data.reason`
 * (lib/copy/disputed-review). They reach this form only from a page opened
 * before: WRITE A REVIEW is locked with the same sentence.
 */

import { humanizeCode, isCode, retryAfterSeconds } from "@/lib/api/errors";
import { BccApiError, type PointsPermissionEntry } from "@/lib/api/types";
import { disputedReviewLock } from "@/lib/copy/disputed-review";
import { formatWaitDuration } from "@/lib/format";
import { pointsNeeded, readGate, type PointsSource } from "@/lib/points-gate";

export const REVIEW_LIMIT_FALLBACK_COPY = "You've hit a review limit. Try again later.";

/** The review-limit line, naming the server's wait when it sent one. */
export function reviewLimitCopy(err: unknown): string {
  const seconds = retryAfterSeconds(err);
  return seconds === null
    ? REVIEW_LIMIT_FALLBACK_COPY
    : `You've hit a review limit. Try again in ${formatWaitDuration(seconds)}.`;
}

/** Why this member can't give a Caution review, or null for a reason without words. */
function cautionReasonCopy(reason: unknown, source: PointsSource | null | undefined): string | null {
  switch (reason) {
    case "tier_required":
      return "Caution needs Trusted or Elite standing.";
    case "verification_required":
      return "Caution needs a linked wallet or GitHub.";
    case "downvote_after_dispute":
      return "You can't downvote this page again. BCC staff decided your earlier downvote was unfair.";
    case "points_required":
      return pointsNeeded((points) => `Caution needs ${points} earned on BCC.`, source);
    default:
      return null;
  }
}

/** The Caution choice before a click: is it locked, and the line that goes with it. */
export function cautionChoice(entry: PointsPermissionEntry | null | undefined): { locked: boolean; note: string | null } {
  const { state, reason } = readGate(entry);
  if (state === "open") return { locked: false, note: null };
  if (state === "unchecked") {
    return { locked: false, note: "We couldn't check whether you can choose Caution. You can still try." };
  }
  return { locked: true, note: cautionReasonCopy(reason, entry) ?? "You can't choose Caution here." };
}

function forbiddenCopy(err: unknown): string {
  const data = isCode(err, "bcc_forbidden") ? (err as BccApiError).data : null;
  const known = cautionReasonCopy(data?.["reason"], data);
  if (known !== null) return known;
  return "This review can't be posted right now. New accounts have extra checks. Caution reviews also need Trusted or Elite standing and a linked wallet or GitHub.";
}

export function humanizeReviewError(err: unknown): string {
  const dispute =
    err instanceof BccApiError ? disputedReviewLock(err.data?.["reason"], err.data?.["next_action_at"]) : null;
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in to post a review.",
      bcc_invalid_request: "That review can't be sent — check the grade and body.",
      bcc_forbidden: dispute ?? forbiddenCopy(err),
      bcc_not_found: "You can't review this member.",
      bcc_rate_limited: reviewLimitCopy(err),
      bcc_unavailable: "We couldn't post this review right now. Try again shortly.",
    },
    "Couldn't post your review. Try again.",
  );
}
