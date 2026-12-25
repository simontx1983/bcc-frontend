/**
 * Above the reviews of you, on your own profile: open a dispute against a
 * downvote on one of them. Only while the server says there is one.
 */

import { DisputeCallout } from "@/components/disputes/DisputeCallout";
import type { Card } from "@/lib/api/types";
import { isAllowed } from "@/lib/permissions";

export function MemberDisputeNote({ card }: { card: Card }) {
  // Not the card's own id: reviews of a member are kept under a number of
  // their own.
  const pageId = card.review_target_id;
  if (pageId === undefined || !isAllowed(card.permissions, "can_open_dispute")) return null;

  return (
    <section
      aria-label="Dispute a downvote"
      className="bcc-panel mb-4 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
    >
      <p className="font-serif text-bcc-text">
        Think a Caution review of you is unfair? It counts as a downvote, and you can dispute it. Members vote on it,
        and BCC staff confirm the result.
      </p>
      <div className="shrink-0">
        <DisputeCallout pageId={pageId} pageName={null} canDispute />
      </div>
    </section>
  );
}
