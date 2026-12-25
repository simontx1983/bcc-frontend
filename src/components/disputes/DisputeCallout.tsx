"use client";

/**
 * DisputeCallout — owner-only "Open a Dispute" CTA on entity profiles, and
 * on a member's own profile (MemberDisputeNote).
 *
 * Sibling to <ClaimCallout> + <ReviewCallout> in IdentityBlock. Only
 * mounts for the page's owner (or the reviewed member), and only when there
 * is a downvote: see dispute-entry.ts. When they can't open one right now,
 * the server's reason stands where the button was. Non-owners never see
 * either (vs. ReviewCallout, which shows-disabled for everyone who hasn't
 * unlocked reviews).
 *
 * Click → opens <OpenDisputeModal>. Modal handles the full file flow
 * (pick a downvote → reason → submit) and drives its own invalidation.
 */

import dynamic from "next/dynamic";
import { useState, useSyncExternalStore } from "react";

import type { DisputeEntry } from "@/components/disputes/dispute-entry";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { formatAbsoluteDateTime } from "@/lib/format";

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
  entry: DisputeEntry;
}

const never = () => () => {};

export function DisputeCallout({
  pageId,
  pageName,
  entry,
}: DisputeCalloutProps) {
  const [open, setOpen] = useState(false);

  // In the member's own time zone, which the server doesn't know: added once
  // the page runs in their browser.
  const nextAt = entry.state === "blocked" ? entry.nextAt : null;
  const next = useSyncExternalStore(never, () => (nextAt === null ? "" : formatAbsoluteDateTime(nextAt)), () => "");

  if (entry.state === "blocked") {
    return (
      <p className="font-serif text-bcc-text-secondary">
        {entry.reason}
        {next !== "" && ` You can open the next one on ${next}.`}
      </p>
    );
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