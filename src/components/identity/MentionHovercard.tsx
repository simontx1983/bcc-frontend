"use client";

/**
 * MentionHovercard — shows the shared `AuthorCard` when a viewer hovers a
 * tagged @handle in post/comment text (same affordance as hovering an
 * avatar). The mention only carries handle + user_id + display name; the
 * card fills in avatar/rank/bio/counts itself via `useUser(handle)`.
 *
 * Wraps its children (the mention `<Link>`) in an inline trigger span and
 * reuses `useHovercard` + `AuthorHoverPanel`, so positioning, portaling,
 * and open/close intent match the avatar hover card exactly.
 */

import { AuthorHoverPanel } from "@/components/identity/AuthorHoverPanel";
import { useHovercard } from "@/hooks/useHovercard";

export function MentionHovercard({
  handle,
  userId,
  displayName,
  children,
}: {
  handle: string;
  userId: number;
  displayName?: string | undefined;
  children: React.ReactNode;
}) {
  const { open, coords, triggerRef, triggerHandlers, popoverHandlers } = useHovercard();
  const nameText =
    typeof displayName === "string" && displayName !== "" ? displayName : `@${handle}`;

  // No read on pointer-enter: the card reads the profile once it opens
  // (AuthorCard's `useUser`), so a pointer that only passes asks for nothing.
  return (
    <span
      ref={triggerRef}
      className="inline"
      onMouseEnter={triggerHandlers.onMouseEnter}
      onMouseLeave={triggerHandlers.onMouseLeave}
    >
      {children}
      {open && coords !== null && (
        <AuthorHoverPanel
          coords={coords}
          handlers={popoverHandlers}
          label={`${nameText} preview`}
          handle={handle}
          displayName={displayName}
          userId={userId}
          reputationTier={undefined}
          tierLabel={undefined}
          rankLabel=""
          enabled={open}
        />
      )}
    </span>
  );
}
