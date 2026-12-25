"use client";

/**
 * DisputeCallout — owner-only "Open a Dispute" CTA on entity profiles, and
 * on a member's own profile (MemberDisputeNote).
 *
 * Sibling to <ClaimCallout> + <ReviewCallout> in IdentityBlock. Only
 * mounts when `card.permissions.can_open_dispute === true`, which the
 * server sets exclusively for the page owner. Non-owners never see
 * this button (vs. ReviewCallout, which shows-disabled for everyone
 * who hasn't unlocked reviews — disputes are owner-only and the
 * unreachable-by-design tooltip would just be noise).
 *
 * Click → opens <OpenDisputeModal>. Modal handles the full file flow
 * (pick a downvote → reason → submit) and drives its own invalidation.
 */

import dynamic from "next/dynamic";
import { useState } from "react";

import { BUTTON_ROLE } from "@/components/ui/button-roles";

// Code-split — the modal only mounts after the owner clicks the CTA,
// so its chunk (form flow + dispute hooks) stays out of the entity
// profile bundle until then.
const OpenDisputeModal = dynamic(
  () =>
    import("@/components/disputes/OpenDisputeModal").then(
      (m) => m.OpenDisputeModal
    ),
  { ssr: false }
);

interface DisputeCalloutProps {
  pageId: number;
  /** Null: about a review of the member themself. */
  pageName: string | null;
  /** Server-resolved gate. Render-only when true. */
  canDispute: boolean;
}

export function DisputeCallout({
  pageId,
  pageName,
  canDispute,
}: DisputeCalloutProps) {
  const [open, setOpen] = useState(false);

  if (!canDispute) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={`Open a dispute against a downvote on ${pageName ?? "a review of you"}.`}
        className={BUTTON_ROLE.secondary}
      >
        OPEN A DISPUTE
      </button>

      {open && (
        <OpenDisputeModal
          pageId={pageId}
          pageName={pageName}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}