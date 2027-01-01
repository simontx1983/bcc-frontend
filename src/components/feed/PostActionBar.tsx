"use client";

/**
 * PostActionBar — the shared Stoke / Helpful / Comment / Share / Repost / Quote row used by
 * both FeedItemCard and PostDetail so the two surfaces stay identical.
 *
 * The pills sit tight at the left (X/Reddit-style quiet action
 * row). The comment action differs per surface — navigate to the
 * permalink on a feed card, focus the always-open composer on the detail
 * page — so it arrives as an `onComment` callback.
 */

import { ActionRailButton } from "@/components/feed/ActionRailButton";
import { ClockIcon, ReplyIcon } from "@/components/feed/actionIcons";
import { PostHelpfulButton } from "@/components/feed/HelpfulButton";
import { hasEngagementControls, isProfilePost } from "@/components/feed/postBody";
import { ReactionRail } from "@/components/feed/ReactionRail";
import { QuoteButton, RepostButton } from "@/components/feed/RepostButton";
import { ShareButton } from "@/components/feed/ShareButton";
import { mayTakePart } from "@/components/feed/takePart";
import { ViewsIcon } from "@/components/icons/registry";
import { formatCount, formatRelativeTime } from "@/lib/format";
import { POST_VIEW_COUNTS_ON } from "@/lib/legal/post-view-counts";
import type { FeedItem } from "@/lib/api/types";

/**
 * The post's public view count, or null for "show nothing". The server sends
 * the key only when the figure may be shown (from ten views on), and never
 * says why it is missing. Whatever isn't a positive whole number counts as
 * missing, so "0 views" can't appear. The ten is the server's: nothing here
 * compares with it.
 */
function publicViewCount(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null;
}

export function PostActionBar({
  item,
  canInteract = true,
  commentCount,
  onComment,
  commentTitle = "Comments",
  commentsOpen,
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
   * count rather than the structurally-wrong activity count. The control
   * still renders; only the figure is withheld. Do not substitute 0: the
   * rendered result is identical, but 0 asserts "nobody replied".
   *
   * `| undefined` is explicit because `exactOptionalPropertyTypes` is on:
   * callers pass the field straight through, so the type has to admit the
   * omission rather than force every call site into a conditional spread.
   */
  commentCount?: number | undefined;
  onComment: () => void;
  commentTitle?: string;
  /** Where the comments open under the card: whether they are open. */
  commentsOpen?: boolean | undefined;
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
  // Asked here, so the card, the post page and the photo view agree. The
  // reactions, Repost and Quote go off: Comment opens the post, and Share stays.
  const canReact = canInteract && mayTakePart(item) && item.permissions["can_stoke"]?.allowed !== false;
  // A post on a profile has neither "helpful" nor an address to share.
  const onProfile = isProfilePost(item.post_kind);
  const viewCount = POST_VIEW_COUNTS_ON ? publicViewCount(item.view_count) : null;

  return (
    <footer className={"flex flex-wrap items-center gap-x-3 gap-y-1" + (topBorder ? " border-t border-[var(--bcc-border)] pt-2" : "")}>
      {/* gap-x-3: each pill carries a 44×44 hit area wider than its 26px
          body (F-355), and 12px of spacing keeps neighbouring areas from
          overlapping at the narrowest (icon-only) widths.
          Order is the Handoff v1 action row (dev note 34): react, helping
          hand, comments, Share, Repost, Quote, then the time pinned right. Helpful used
          to sit behind a divider at the end of the row; it now reads as
          the second action, so the divider is gone with it. */}
      {showEngagement && <ReactionRail item={item} canInteract={canReact} />}
      {showEngagement && !onProfile && <PostHelpfulButton item={item} canInteract={canReact} />}
      <ActionRailButton
        icon={<ReplyIcon />}
        label="Comment"
        count={commentCount}
        onClick={onComment}
        ariaLabel={commentTitle}
        expanded={commentsOpen}
      />
      {!onProfile && (
        <ShareButton
          selfHref={item.links.self}
          {...(shareTitle !== undefined ? { shareTitle } : {})}
        />
      )}
      <RepostButton item={item} canInteract={canReact} />
      <QuoteButton item={item} canInteract={canReact} />
      {/* The view count and the time sit at the right; the first one there
          takes the auto margin. */}
      {viewCount !== null && (
        <span className="bcc-mono ml-auto inline-flex shrink-0 items-center gap-1 pl-1 text-[12px] text-[var(--bcc-text-secondary)]">
          <ViewsIcon size={13} strokeWidth={1.8} aria-hidden />
          {formatCount(viewCount)} {viewCount === 1 ? "view" : "views"}
        </span>
      )}
      {timestamp !== undefined && (
        <time
          dateTime={timestamp}
          title={absoluteTitle}
          className={
            "bcc-mono inline-flex shrink-0 items-center gap-1 pl-1 text-[12px] text-[var(--bcc-text-secondary)]" +
            (viewCount === null ? " ml-auto" : "")
          }
        >
          <ClockIcon />
          {formatRelativeTime(timestamp)}
        </time>
      )}
    </footer>
  );
}
