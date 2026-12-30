/**
 * A review somebody has disputed: what its writer reads. All sentences stand
 * here, for the page, a member's profile, the review's card in a feed and the
 * review form.
 *
 * While the dispute runs the review can't be changed. Its writer may delete
 * it; that ends the dispute, and a new review there has to wait. A server
 * that sends none of this leaves every screen as it was.
 */

import { isCode } from "@/lib/api/errors";
import { BccApiError } from "@/lib/api/types";
import { formatAbsoluteDateTime } from "@/lib/format";

export const DISPUTED_REVIEW_COPY = {
  beforeDeleting:
    "This review is disputed. If you delete it, the dispute ends, and you can write a new review here after 30 days.",
  locked: "This review is disputed, so it can't be changed until the dispute ends.",
  wait: (from: string) => `You deleted a disputed review here. You can write a new one from ${from}.`,
} as const;

/**
 * Why no review can be written here, when the reason is a dispute. Null for
 * every other reason, and for a wait without a readable date. The date is in
 * the reader's own time, so don't render it on the server.
 */
export function disputedReviewLock(reason: unknown, nextActionAt: unknown): string | null {
  if (reason === "review_disputed") return DISPUTED_REVIEW_COPY.locked;
  if (reason !== "review_wait" || typeof nextActionAt !== "string") return null;
  const from = formatAbsoluteDateTime(nextActionAt);
  return from === "" ? null : DISPUTED_REVIEW_COPY.wait(from);
}

/** The server deleted nothing, because that would end a dispute (409). */
export function deletingEndsDispute(err: unknown): boolean {
  return err instanceof BccApiError && isCode(err, "bcc_conflict") && err.data?.["reason"] === "review_disputed";
}
