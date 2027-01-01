/**
 * Above the reviews of you, on your own profile: open a dispute against a
 * downvote on one of them, or read why not now. Only while there is one.
 */

import { DisputeCallout } from "@/components/disputes/DisputeCallout";
import { disputeEntry } from "@/components/disputes/dispute-entry";
import type { Card } from "@/lib/api/types";

export function MemberDisputeNote({ card }: { card: Card }) {
  // Not the card's own id: reviews of a member are kept under a number of
  // their own.
  const pageId = card.review_target_id;
  const entry = disputeEntry(card.permissions);
  if (pageId === undefined || entry === null) return null;

  return (
    <section
      aria-label="Dispute a downvote"
      className={`bcc-panel mb-4 flex flex-col items-start gap-3 ${
        entry.state === "open" ? "sm:flex-row sm:items-center sm:justify-between sm:gap-6" : ""
      }`}
    >
      <p className="font-serif text-bcc-text">
        Think a Caution review of you is unfair? It counts as a downvote, and you can dispute it. Members vote on it,
        and BCC staff confirm the result.
      </p>
      <div className={entry.state === "open" ? "shrink-0" : ""}>
        <DisputeCallout pageId={pageId} pageName={null} entry={entry} />
      </div>
    </section>
  );
}
