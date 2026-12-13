"use client";

/**
 * PostActionBar — the shared Stoke / Helpful / Comment / Share action row used by
 * both FeedItemCard and PostDetail so the two surfaces stay identical.
 *
 * The three pills sit tight at the left (X/Reddit-style quiet action
 * row). The comment action differs per surface — navigate to the
 * permalink on a feed card, focus the always-open composer on the detail
 * page — so it arrives as an `onComment` callback.
 */

import Link from "next/link";

import { ActionRailButton } from "@/components/feed/ActionRailButton";
import { ClockIcon, ReplyIcon } from "@/components/feed/actionIcons";
import { PostHelpfulButton } from "@/components/feed/HelpfulButton";
import { hasEngagementControls } from "@/components/feed/postBody";
import { ReactionRail } from "@/components/feed/ReactionRail";
import { ShareButton } from "@/components/feed/ShareButton";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { safeCallbackPath } from "@/lib/auth/safe-callback";
import { formatRelativeTime } from "@/lib/format";
import type { FeedItem } from "@/lib/api/types";

/** Accept only the server's canonical notice path, never a legacy post link. */
function announcementLink(raw: string) {
  const path = safeCallbackPath(raw);
  if (path === null || !/^\/v\/[^/?#]+\/a\/[1-9]\d*$/.test(path)) return null;
  // Dot segments (including encoded dots) must not change the supplied route.
  return new URL(path, "https://bcc.invalid").pathname === path ? path : null;
}

export function PostActionBar({
  item,
  canInteract = true,
  commentCount,
  onComment,
  commentTitle = "Comments",
  shareTitle,
  timestamp,
  absoluteTitle,
  topBorder = true,
}: {
  item: FeedItem;
  canInteract?: boolean;
  /**
   * Omit (or pass `undefined`) when the count is UNKNOWN — which is what
   * §4.32.15 produces for an announcement, whose feed projection emits no
   * count rather than the structurally-wrong activity count. Announcements
   * use their canonical read link instead of generic discussion. Do not
   * substitute 0: that would assert "nobody replied".
   *
   * `| undefined` is explicit because `exactOptionalPropertyTypes` is on:
   * callers pass the field straight through, so the type has to admit the
   * omission rather than force every call site into a conditional spread.
   */
  commentCount?: number | undefined;
  onComment: () => void;
  commentTitle?: string;
  shareTitle?: string;
  /** ISO timestamp — rendered as a small muted clock+relative-time after Share. */
  timestamp?: string;
  absoluteTitle?: string;
  /**
   * Omit the rail's own top divider — for callers that already sit inside
   * a bordered wrapper (Lightbox's header/strip already draws that line),
   * where this bar's own border-t would show as a second, orphaned line
   * right above the icons. Defaults to true for every other surface
   * (FeedItemCard, PostDetail), where it's the only divider between the
   * post body and the rail.
   */
  topBorder?: boolean;
}) {
  // Contract §4.32.15. Keyed on the item's own kind and on NOTHING else —
  // never on whether the payload happens to carry `reactions`,
  // `helpful_count`, `viewer_has_marked` or the stoke fields, because the
  // point is to hold when a legacy or malformed payload carries them
  // populated. See `KINDS_WITHOUT_ENGAGEMENT` for why a reaction grammar
  // cannot express this and why the server half is not sufficient alone.
  const showEngagement = hasEngagementControls(item.post_kind);
  const isAnnouncement = item.post_kind === "announcement";
  const noticeHref = isAnnouncement ? announcementLink(item.links.self) : null;

  return (
    <footer className={"flex flex-wrap items-center gap-x-3 gap-y-1" + (topBorder ? " border-t border-[var(--bcc-border)] pt-2" : "")}>
      {/* gap-x-3: each pill carries a 44×44 hit area wider than its 26px
          body (F-355), and 12px of spacing keeps neighbouring areas from
          overlapping at the narrowest (icon-only) widths.
          Order is the Handoff v1 action row (dev note 34): react, helping
          hand, comments, Share, then the time pinned right. Helpful used
          to sit behind a divider at the end of the row; it now reads as
          the second action, so the divider is gone with it. */}
      {showEngagement && <ReactionRail item={item} canInteract={canInteract} />}
      {showEngagement && <PostHelpfulButton item={item} canInteract={canInteract} />}
      {isAnnouncement ? (
        noticeHref !== null && (
          <Link href={noticeHref} className={BUTTON_ROLE.quiet}>Read announcement</Link>
        )
      ) : (
        <ActionRailButton
          icon={<ReplyIcon />}
          label="Comment"
          count={commentCount}
          onClick={onComment}
          ariaLabel={commentTitle}
        />
      )}
      <ShareButton
        selfHref={item.links.self}
        {...(shareTitle !== undefined ? { shareTitle } : {})}
      />
      {timestamp !== undefined && (
        <time
          dateTime={timestamp}
          title={absoluteTitle}
          className="bcc-mono ml-auto inline-flex shrink-0 items-center gap-1 pl-1 text-[12px] text-[var(--bcc-text-secondary)]"
        >
          <ClockIcon />
          {formatRelativeTime(timestamp)}
        </time>
      )}
    </footer>
  );
}
