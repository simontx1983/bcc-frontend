"use client";

/**
 * ProfileMessageButton — the Message entry point on the redesigned public
 * profile. It used to live on the member card's action bar, which the
 * Handoff v1 trust header replaced; this mounts the SAME MessagePill
 * (cards/CardActionBar) so the gating stays in one place: server
 * `can_message` decides allowed / disabled-with-hint / hidden. A locked
 * tap shows the server's reason inline (the card used a toast for this).
 *
 * It renders as the secondary button role (MessagePill's "button" look),
 * like a validator page's Message: the card pill's `flex: 1` collapsed it
 * to 79x19 beside the 44px Watch in the member's header. The reason is a
 * `<p>` beside the button, which the header puts under its whole row.
 */

import { useState } from "react";

import { MessagePill } from "@/components/cards/CardActionBar";

export function ProfileMessageButton({
  permissions,
  recipientId,
  recipientHandle,
  recipientName,
}: {
  permissions: unknown;
  recipientId: number;
  recipientHandle: string;
  recipientName: string;
}) {
  const [reason, setReason] = useState<string | null>(null);
  return (
    <>
      <MessagePill
        permissions={permissions}
        recipientId={recipientId}
        recipientHandle={recipientHandle}
        recipientName={recipientName}
        onLocked={setReason}
        look="button"
      />
      {reason !== null && (
        <p role="status" className="bcc-mono text-[11px] leading-snug tracking-[0.06em] text-bcc-text-secondary">
          {reason}
        </p>
      )}
    </>
  );
}
