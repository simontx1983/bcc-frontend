"use client";

/**
 * PostActionBar — the shared Stoke / Helpful / Comment / Share action row used by
 * both FeedItemCard and PostDetail so the two surfaces stay identical.
 *
 * The three pills sit tight at the left (X/Reddit-style quiet action
 * row). The comment action differs per surface — navigate to the
 * permalink on a feed card, focus the always-open composer on the detail
 * page — so it arrives as an `onComment` callback.
 *
 * At the right it shows the post's public view count when the server
 * sends one (F-324, contract §3.3), on every surface that uses this bar.
 */

import { ActionRailButton } from "@/components/feed/ActionRailButton";
import { ClockIcon, ReplyIcon } from "@/components/feed/actionIcons";
import { PostHelpfulButton } from "@/components/feed/HelpfulButton";
import { hasEngagementControls } from "@/components/feed/postBody";
import { ReactionRail } from "@/components/feed/ReactionRail";
import { ShareButton } from "@/components/feed/ShareButton";
import { ViewsIcon } from "@/components/icons/registry";
import { formatCount, formatRelativeTime } from "@/lib/format";
import type { FeedItem } from "@/lib/api/types";

/**
 * Contract §3.3 `view_count`: the post's public view count, or null for
 * "show nothing".
 *
 * The server sends the key only when the figure may be shown (from ten
 * views) and otherwise leaves it out: never 0, never null. An absent key
 * is deliberately ambiguous (under the floor, unreadable, not visible to
 * this viewer, or a kind that carries none), and every case renders
 * nothing. Anything that is not a positive whole number is treated as
 * absent too, so a server regression can't publish "0 views". The floor
 * itself is the server's: nothing here compares with ten.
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
  const viewCount = publicViewCount(item.view_count);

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
      <ActionRailButton
        icon={<ReplyIcon />}
        label="Comment"
        count={commentCount}
        onClick={onComment}
        ariaLabel={commentTitle}
      />
      <ShareButton
        selfHref={item.links.self}
        {...(shareTitle !== undefined ? { shareTitle } : {})}
      />
      {/* The public view count (F-324) and the time sit together at the
          right; whichever comes first takes the auto margin. */}
      {viewCount !== null && (
        <span className="bcc-mono ml-auto inline-flex shrink-0 items-center gap-1 pl-1 text-[12px] text-[var(--bcc-text-secondary)]">
          {/* Sized and weighted like ClockIcon beside it. */}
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
