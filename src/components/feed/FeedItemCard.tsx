"use client";

/**
 * FeedItemCard — polymorphic renderer for one feed row.
 *
 * V1 strategy: ONE layout, kind-tinted summary line at top, body text
 * derived per post_kind. Every kind uses the same shell so the feed
 * looks coherent and rows that don't have a custom variant yet still
 * render gracefully.
 *
 * Per §A2 (no business logic), every visible field comes from the
 * server's view-model. The per-kind summaries are mechanical
 * label mappings ("X started watching N cards"), not computed
 * state — they're reading body fields the server already populated.
 *
 * Future variants (deferred):
 *   - Embedded <CardFactory> when `attached_card` is present
 *   - Inline reaction rail (Solid / Vouch / Back buttons)
 */

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
// The kind `router.prefetch` takes, and the router type that accepts it;
// Next has no public names for them.
import { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";
import type { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";

import {
  AnnouncementBody,
  BlogExcerptBody,
  GifBody,
  PhotoBody,
  ReviewBody,
} from "@/components/feed/FeedPostBody";
import { CommentDrawer } from "@/components/feed/CommentDrawer";
import { PageContextLine } from "@/components/feed/PageContextLine";
import { POST_KIND_LABELS, deriveBodySummary, isPlainRepost, isProfilePost } from "@/components/feed/postBody";
import { PostActionBar } from "@/components/feed/PostActionBar";
import { PostOverflowMenu } from "@/components/feed/PostOverflowMenu";
import { ReactorStack } from "@/components/feed/ReactorStack";
import { RepostedByLine, RepostedOriginal } from "@/components/feed/RepostBlocks";
import { VerificationBadge } from "@/components/groups/VerificationBadge";
import { AuthorBadge } from "@/components/identity/AuthorBadge";
import { announceNavigation } from "@/components/preloader/navigation-start";
import { formatAbsoluteDateTime } from "@/lib/format";
import { readMentions, renderTextWithMentions } from "@/lib/format/mentions";
import { isAllowed } from "@/lib/permissions";
import { usePostViewBeacon } from "@/hooks/usePostViewBeacon";
import type { FeedItem, PostViewSource } from "@/lib/api/types";

/**
 * How long the pointer rests on a card before its post is prefetched: a
 * card the pointer only crosses while scrolling asks for nothing.
 */
export const HOVER_PREFETCH_DWELL_MS = 150;

function FeedItemCardImpl({
  item,
  canInteract = true,
  viewSource,
  repost,
  marker,
}: {
  item: FeedItem;
  /**
   * Set when `item` is the ORIGINAL shown for a plain repost: the
   * reposter's own item, for the "@x reposted" line. Everything else on the
   * card is the original's.
   */
  repost?: FeedItem;
  /** Where this card is read, for the post's view count. Without it nothing is counted. */
  viewSource?: PostViewSource | undefined;
  /**
   * For a post on a profile that a bell led to: the line above it. It marks
   * the card, and its comments start open.
   */
  marker?: string | undefined;
  /**
   * Gates the WRITE affordances only. When false (§4.7.6 non-member
   * group teaser): the reaction rail's buttons are disabled and the
   * comment composer is suppressed — but reading existing comments and
   * seeing reaction counts stays available. Defaults to true so the
   * global feed, profile activity, and discover surfaces are unchanged.
   * A plain boolean keeps the memo() shallow-compare stable.
   */
  canInteract?: boolean;
}) {
  const router = useRouter();
  const articleRef = useRef<HTMLElement>(null);
  usePostViewBeacon(articleRef, item.id, viewSource);
  // A post on a profile has no page of its own: its comments open under it.
  const staysHere = isProfilePost(item.post_kind);
  const [commentsOpen, setCommentsOpen] = useState(marker !== undefined);
  const kindLabel = POST_KIND_LABELS[item.post_kind] ?? item.post_kind.toUpperCase();
  const isReview  = item.post_kind === "review";
  const isBlog    = item.post_kind === "blog_excerpt";
  const isPhoto   = item.post_kind === "photo";
  const isGif     = item.post_kind === "gif";
  // Status / fallback kinds use the generic body-summary derivation.
  // Review / blog / photo / gif have their own structured bodies that
  // render captions inline alongside the media, so we suppress the
  // generic summary line for those to avoid double-rendering caption
  // text.
  const summary   = isReview || isBlog || isPhoto || isGif ? "" : deriveBodySummary(item);

  // Group block (§3.3 v1.5): only on posts authored inside a PeepSo
  // group, and `verification` is null for non-NFT kinds.
  const groupVerification = item.group?.verification ?? null;

  // Group attribution ("Posted in {name} →"). Contract v1.67: the group
  // block optionally carries `name` + `link` ONLY when the viewer may
  // know the group exists (non-secret, or member). For a secret group a
  // non-member/anon viewer gets just `{id,type,verification}`, so a
  // missing `name` (secret-hidden, old backend, or non-group post) means
  // NO attribution line. `link` is a server-built relative route rendered
  // verbatim — the block has no slug, so we never build the URL from
  // `id`/`type`; when `link` is absent we fall back to plain text rather
  // than a broken link. Derived purely from `item` (the memo() key), so
  // no new hook is introduced.
  const groupName = item.group?.name;
  const groupLink = item.group?.link;

  // Server-provided link — same `Route` cast pattern as CardFactory for
  // typedRoutes. Used by Share + the overflow menu's copy-link; the
  // permalink page `/post/[id]` is the hard-nav / SEO source of truth.
  const selfHref = item.links.self as Route;

  // Passed through UNCOERCED: an absent count means unknown (§4.32.15
  // omits it for an announcement), and `?? 0` would assert "nobody
  // replied". The count slot hides either way.
  const commentCount = item.comment_count;

  // A push shows nothing until the server has answered, so the card first
  // starts the sign between pages that a pressed link starts by itself.
  const openPost = (href: Route) => {
    announceNavigation(href);
    router.push(href);
  };

  // Whole-card click soft-navigates to the post permalink (Reddit/Twitter
  // style — real URL change, native Back restores the feed's scroll from
  // React Query's cache). Any interactive descendant (avatar / author
  // links, mention links, the review/blog target link, photo/gif lightbox
  // button, reaction + footer buttons, overflow menu) opts out via
  // `closest("a, button")` so its own handler runs instead. The selection
  // check keeps highlighting body text from firing the navigation.
  //
  // H2: dialogs opened from the card (Report, the photo/GIF Lightbox) are
  // portaled to <body>, but React still bubbles their clicks through the
  // component tree to this handler. Without the DOM-containment check, a
  // click on a report reason, the comment box or the backdrop navigated
  // away mid-action. Only clicks physically inside the card navigate.
  const handleBodyClick = (e: React.MouseEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.target as Node)) return;
    if ((e.target as HTMLElement).closest("a, button")) return;
    if ((window.getSelection()?.toString() ?? "") !== "") return;
    openPost(selfHref);
  };

  // Warm the permalink once the pointer rests on the card, so the click
  // lands at once. An AUTO prefetch: it renders only down to
  // `post/[id]/loading.tsx`, which paints this post from the client cache,
  // so the click looks the same. Without a kind, `router.prefetch` makes a
  // FULL one, which rendered the whole post page on the server, its
  // signed-in API read included, for every card the pointer crossed.
  const dwell = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelPrefetch = useCallback(() => {
    if (dwell.current !== null) {
      clearTimeout(dwell.current);
      dwell.current = null;
    }
  }, []);
  const schedulePrefetch = useCallback(() => {
    cancelPrefetch();
    dwell.current = setTimeout(() => {
      dwell.current = null;
      // `typedRoutes` declares `useRouter().prefetch` with the href only,
      // but the router behind it takes `{ kind }`, as `<Link>` passes it.
      // Next's own router type keeps the option.
      const nextRouter: AppRouterInstance = router;
      nextRouter.prefetch(selfHref, { kind: PrefetchKind.AUTO });
    }, HOVER_PREFETCH_DWELL_MS);
  }, [cancelPrefetch, router, selfHref]);
  useEffect(() => cancelPrefetch, [cancelPrefetch]);

  // Grouped secondary meta line (kind label · verification · timestamp ·
  // overflow) rendered in AuthorBadge's trailing slot, so the display
  // name reads clean on its own. Memoized: AuthorBadge is memo()'d, and
  // passing fresh inline JSX every render would silently defeat its
  // shallow-compare (perf-audit F4) — the same fix main applied, kept
  // here for the redesign's grouped layout.
  // Kind chip — suppressed for plain posts ("POSTED" adds nothing); kept
  // for action kinds (WATCHED, REVIEWED, DISPUTED, …). It rides in
  // AuthorBadge's `meta` slot, beside the trust chip, so below sm the two
  // wrap to a second line together and the name keeps its row (testnet UX
  // audit S1). It used to sit in `trailing`, where it squeezed the name.
  const meta = useMemo(
    () =>
      kindLabel !== "POSTED" ? (
        <span
          className="bcc-mono shrink-0 rounded px-1.5 py-0.5 text-[10px] text-[var(--bcc-text-secondary)]"
          style={{ background: "var(--bcc-surface-active)" }}
        >
          {kindLabel}
        </span>
      ) : null,
    [kindLabel]
  );

  const trailing = useMemo(
    () => (
      <div className="flex shrink-0 items-baseline gap-2">
        {groupVerification !== null && (
          <VerificationBadge
            label={groupVerification.label}
            className="bcc-mono shrink-0 text-[10px]"
          />
        )}
        <PostOverflowMenu selfHref={selfHref} item={item} />
      </div>
    ),
    [groupVerification, selfHref, item]
  );

  return (
    <article
      ref={articleRef}
      {...(staysHere
        ? {}
        : { onClick: handleBodyClick, onMouseEnter: schedulePrefetch, onMouseLeave: cancelPrefetch })}
      data-bcc-tour="feed.item"
      className={
        "bcc-panel relative flex flex-col gap-3 p-3.5 pb-2.5 sm:p-4 sm:pb-3" +
        (staysHere ? "" : " cursor-pointer") +
        (marker !== undefined ? " border-bcc-accent" : "")
      }
    >
      {marker !== undefined && <p className="bcc-mono text-[11px] text-bcc-accent-text">{marker}</p>}
      {repost !== undefined && <RepostedByLine repost={repost} />}

      {/*
        Sprint 1 Identity Grammar — header is now <AuthorBadge>. Operator
        pill folds into AuthorBadge (driven by author.is_operator); the
        kind label rides beside the trust chip (`meta`), and the
        verification badge + overflow sit in the trailing slot, so the
        display name reads clean on its own.

        size="md" + the accent ring match the Composer's identity
        header so a viewer's own posting avatar and every author's feed
        avatar render at the same scale/treatment.
      */}
      <header>
        <AuthorBadge
          author={item.author}
          size="md"
          avatarRingColor="var(--bcc-accent)"
          nameStyle="caps"
          chip="trust"
          meta={meta}
          trailing={trailing}
        />
      </header>

      {/*
        Group attribution — a full-width secondary line between the byline
        and the body (kept out of the crowded right-aligned `trailing`
        cluster). The group NAME is the meaningful link text; the "→" is
        decorative (aria-hidden). Matches the sibling "on {pageName}"
        attribution idiom in FeedPostBody. When `link` is absent we render
        the name as plain text — never a broken href.
      */}
      {groupName && (
        <p className="font-serif text-[14px] leading-normal text-[var(--bcc-text-secondary)]">
          Posted in{" "}
          {groupLink ? (
            // Handoff v1 (dev note 33) draws the Hall name in accent. Accent
            // as TEXT is ~2.4:1 on light surfaces (the chrome-contrast shape-2
            // rule), so the name stays on --bcc-text and the accent rides on
            // the underline (the selection-geometry indicator token).
            <Link
              href={groupLink as Route}
              className="text-[var(--bcc-text)] underline decoration-[var(--bcc-accent-indicator)] underline-offset-4 hover:decoration-2"
            >
              {groupName}
              <span aria-hidden="true"> →</span>
            </Link>
          ) : (
            <span className="text-[var(--bcc-text)]">{groupName}</span>
          )}
        </p>
      )}

      <PageContextLine context={item.page_context} />

      <div className="flex flex-col gap-3">
        {isReview && <ReviewBody body={item.body} />}

        {isBlog && <BlogExcerptBody item={item} />}

        {item.post_kind === "announcement" && <AnnouncementBody item={item} />}

        {isPhoto && <PhotoBody item={item} />}

        {isGif && <GifBody item={item} />}

        {summary !== "" && (
          <p className="font-serif text-[14px] leading-normal text-[var(--bcc-text)] whitespace-pre-line break-words">
            {/*
              §3.3.12 — status bodies carry a `mentions[]` overlay.
              Other kinds (watch_batch, page_claim, dispute) emit a
              server-rendered string summary with no token wire format,
              so passing an empty mentions array renders the plain
              text unchanged.
            */}
            {renderTextWithMentions(summary, readMentions(item.body))}
          </p>
        )}

        <RepostedOriginal item={item} />

        <ReactorStack social_proof={item.social_proof} />
      </div>

      <PostActionBar
        item={item}
        canInteract={canInteract}
        commentCount={commentCount}
        {...(staysHere
          ? { onComment: () => setCommentsOpen((open) => !open), commentsOpen }
          : {
              onComment: () => openPost(`${selfHref}?intent=comment` as Route),
              commentTitle: "Open comments, focus the composer",
            })}
        shareTitle={`${item.author.display_name ?? item.author.handle} on Blue Collar Crypto`}
        timestamp={item.posted_at}
        absoluteTitle={formatAbsoluteDateTime(item.posted_at)}
      />

      {staysHere && commentsOpen && (
        <CommentDrawer
          feedId={item.id}
          isOpen
          canInteract={canInteract && isAllowed(item.permissions, "can_comment")}
          offersHelpful={false}
        />
      )}
    </article>
  );
}

// Memoized at the export boundary — the feed list re-renders every
// time a sibling card mutates (reaction, comment drawer open). Stable
// `item` references should skip re-render. Memoization was previously
// absent on this surface; adding it as part of Sprint 1 Identity
// Grammar to keep the new AuthorBadge sub-tree from amplifying churn.
//
// A plain repost's card is the original under a "reposted" line, so a Stoke
// or a comment goes to the original and isn't split over copies.
// So is what it counts as read.
function FeedItemCardSwitch({
  item,
  canInteract = true,
  marker,
  viewSource,
}: {
  item: FeedItem;
  canInteract?: boolean;
  marker?: string | undefined;
  viewSource?: PostViewSource | undefined;
}) {
  return isPlainRepost(item) ? (
    <FeedItemCardImpl item={item.repost_of} repost={item} canInteract={canInteract} viewSource={viewSource} />
  ) : (
    <FeedItemCardImpl item={item} canInteract={canInteract} marker={marker} viewSource={viewSource} />
  );
}

export const FeedItemCard = memo(FeedItemCardSwitch);
FeedItemCard.displayName = "FeedItemCard";
