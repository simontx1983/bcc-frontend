"use client";

/**
 * MemberFollowButton — Watch / Watching toggle for a member, in the author
 * card (hover + sidebar).
 *
 * F-255: the state comes from the member's PROFILE (`viewer_is_watching` /
 * `viewer_watch` on GET /users/:handle), which the author card already
 * loads. It used to search the first page of /me/watching (50 items), so
 * past the 50th watch the button said "Watch" on someone already watched
 * and could not unwatch them. While the profile is loading, or when it is
 * private to this viewer (403, no fields), the state is unknown: the button
 * is disabled with a reason rather than offering "Watch".
 *
 * Anonymous viewers get no button; the caller suppresses it on one's own
 * card.
 *
 * `look`: "compact" (the default) in the author card's tight row; "button"
 * in a detail header, where it takes the button roles (UI audit A9): the
 * secondary role to watch, the quiet role once watching, dimmed by
 * BUTTON_LOCKED while the state is unknown. There the button is an item of
 * the header's row and its notes are `<p>`s, which the row puts under itself
 * (DetailLayout, HEADER_ACTIONS); the author card keeps its wrapper.
 */

import { useSession } from "next-auth/react";
import { useId } from "react";

import { buttonRoleClass } from "@/components/ui/button-roles";
import { captureAnalyticsEvent } from "@/lib/analytics/posthog";
import { useViewerWatch, WATCH_UNKNOWN_COPY } from "@/hooks/useViewerWatch";
import type { ViewerWatch } from "@/lib/api/types";
import { FOLLOW_COPY } from "@/lib/copy";

export function MemberFollowButton({
  userId,
  name,
  viewerIsWatching,
  viewerWatch,
  className = "",
  look = "compact",
}: {
  userId: number;
  /** Shown in the accessible name ("Watch Dana Reyes"). */
  name?: string | undefined;
  /** From the member's profile; undefined while it loads or is private. */
  viewerIsWatching?: boolean | null | undefined;
  viewerWatch?: ViewerWatch | null | undefined;
  className?: string;
  look?: "compact" | "button";
}) {
  const session = useSession();
  const isAuthed = session.status === "authenticated";
  const reasonId = useId();

  const watch = useViewerWatch(
    {
      card_kind: "member",
      id: userId,
      viewer_is_watching: viewerIsWatching,
      viewer_watch: viewerWatch,
    },
    { onChanged: (now) => captureAnalyticsEvent(now ? "member_followed" : "member_unfollowed") },
  );

  // Anon viewers can't follow — the card just drops the control.
  if (!isAuthed) return null;

  const who = name !== undefined && name !== "" ? ` ${name}` : "";
  // F-264: when the server answered "couldn't read it" (null), say so on
  // the page, not only in a tooltip (invisible on touch, and a disabled
  // button can't be focused to hear it). The button stays focusable
  // (aria-disabled) and `toggle` is a no-op while unknown. While the
  // profile is still loading (undefined) it just waits, quietly disabled.
  const showReason = watch.unknown && viewerIsWatching === null;

  const header = look === "button";
  const Note = header ? "p" : "span";
  const noteClass = header
    ? "bcc-mono text-[11px] leading-snug tracking-[0.06em] text-bcc-text-secondary"
    : "bcc-mono text-[10px] leading-snug text-[var(--bcc-text-secondary)]";

  const control = (
    <>
      <button
        type="button"
        onClick={watch.toggle}
        disabled={watch.pending || (watch.unknown && !showReason)}
        aria-disabled={showReason || undefined}
        aria-describedby={showReason ? reasonId : undefined}
        // F-261: no aria-pressed. The name already swaps between "Watch X"
        // and "Stop watching X", so a pressed state on top read as "Stop
        // watching X, pressed" (as the block button's did, F-264).
        aria-label={watch.watching ? `Stop watching${who}` : `Watch${who}`}
        title={watch.unknown ? WATCH_UNKNOWN_COPY : undefined}
        className={
          header
            ? buttonRoleClass(watch.watching ? "quiet" : "secondary", showReason)
            : `bcc-btn bcc-btn-sm w-full aria-disabled:cursor-not-allowed aria-disabled:opacity-[0.45] ${watch.watching ? "bcc-btn-ghost" : "bcc-btn-outline"}`
        }
      >
        {watch.watching ? FOLLOW_COPY.state : FOLLOW_COPY.cta}
      </button>
      {showReason && (
        <Note id={reasonId} className={noteClass}>
          {WATCH_UNKNOWN_COPY}
        </Note>
      )}
      {watch.error !== null && (
        <Note role="status" className={noteClass}>
          {watch.error}
        </Note>
      )}
    </>
  );
  if (header) return control;

  // Same shape as AuthorVouchButton's card variant, its neighbour in the
  // AuthorCard row: the caller's className sizes the wrapper, the button
  // fills it, and the line sits underneath.
  return <span className={`flex flex-col gap-1 ${className}`}>{control}</span>;
}
