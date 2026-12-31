"use client";

/**
 * RevokeVouchDialog — "Remove your vouch?", the one question every Vouch
 * button asks before a vouch is taken back (project owner, 2026-12-27): on
 * the validator, project, creator and member pages, on a card and in the
 * author card.
 *
 * Mount it only while it asks. Opening it sends nothing; it sends the removal
 * itself, stays open while that runs, and says here why it didn't work.
 */

import { useState } from "react";

import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useRevokeAttestation } from "@/hooks/useAttestations";
import { humanizeCode } from "@/lib/api/errors";
import type { BccApiError } from "@/lib/api/types";
import { REVOKE_VOUCH_COPY } from "@/lib/copy/trust-layer";

export interface RevokeVouchDialogProps {
  /** The viewer's vouch as the page has it now; null once it is gone. */
  vouchId: number | null;
  /** The page's or member's name. */
  name: string;
  /** "their" for a member, "its" for a page. */
  whose: "its" | "their";
  /** The server has removed it. `onClose` follows. */
  onRemoved?: () => void;
  onClose: () => void;
}

export function RevokeVouchDialog({ vouchId, name, whose, onRemoved, onClose }: RevokeVouchDialogProps) {
  // The vouch it asked about. The page can be read again without that vouch,
  // or with another one, before the answer is here.
  const [askedId] = useState(vouchId);
  const [error, setError] = useState<string | null>(null);
  const revoke = useRevokeAttestation({
    onSuccess: () => {
      onRemoved?.();
      onClose();
    },
    onError: (err) => setError(whyNot(err)),
  });

  const confirm = () => {
    // Gone meanwhile (taken back in another tab, and the page read again).
    if (askedId === null || askedId !== vouchId) return onClose();
    setError(null);
    revoke.mutate(askedId);
  };

  return (
    <ConfirmDialog
      title={REVOKE_VOUCH_COPY.title}
      body={REVOKE_VOUCH_COPY.body(name, whose)}
      confirmLabel={REVOKE_VOUCH_COPY.confirm}
      cancelLabel={REVOKE_VOUCH_COPY.cancel}
      retryLabel={REVOKE_VOUCH_COPY.retry}
      errorMessage={error}
      pending={revoke.isPending}
      onConfirm={confirm}
      onCancel={onClose}
    />
  );
}

function whyNot(err: BccApiError): string {
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in to vouch.",
      bcc_rate_limited: "Too many actions just now. Wait a moment.",
      bcc_invalid_request: "We couldn't record that vouch.",
      bcc_attestation_revoked: "That vouch was already revoked.",
      bcc_not_found: "We couldn't find that vouch.",
      bcc_forbidden: "You can only change your own vouches.",
    },
    "Couldn't update your vouch. Try again.",
  );
}
