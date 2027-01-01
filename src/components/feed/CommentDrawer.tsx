"use client";

/**
 * CommentDrawer — lazy-mounted comment surface for a FeedItem.
 *
 * Opens inline below the post (no modal, no route navigation) when the
 * user clicks the comment-count chip on FeedItemCard. Mount is gated
 * by the parent's `isOpen` state so we don't fire the GET request
 * until the user actually wants comments — feed cards stay light by
 * default.
 *
 * Visual grammar: social. The drawer is part of the v1.5 social layer
 * (warm, expressive) — author avatars + names + body + relative time.
 * Trust-bearing posts also get the same drawer; the §D5 distinction
 * lives in the reaction rail, not the comments thread (see
 * docs/api-contract-v1.md §3.5).
 *
 * Chrome is themed (`--bcc-*` day/night tokens), NOT the cardstock/ink
 * trading-card palette — comments are page chrome and must flip with
 * light/dark. The composer is a glassy, sticky, grow-with-text bar (the
 * §C13 redesign) so the way to reply is always at hand while the thread
 * scrolls above it.
 *
 * Anonymous viewers can read comments on non-gated posts; the
 * composer is hidden when `status !== "authenticated"`. Gated-post
 * forbidden errors render a single line ("Join to see this thread")
 * — there's nothing to read or write.
 *
 * Per §A2 every visible field comes from the server view-model.
 * Local UI state: composer textarea content, focus/expand, submission flag.
 *
 * Deferred (need bcc-trust/bcc-core first, see the C-batch backend brief in
 * docs/): gif/image attach, nested/threaded replies, and a "Top" sort — the
 * comment view-model is flat, text-only, and unsorted today.
 */

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
  type RefObject,
} from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Minimize2,
  MoreHorizontal,
  Send,
  X,
} from "lucide-react";
import type { Route } from "next";
import { useSession } from "next-auth/react";
import Image from "next/image";
import Link from "next/link";

import { counterToneClass } from "@/lib/counter-tone";
import { AuthorBadge } from "@/components/identity/AuthorBadge";
import { isWpMediaUrl } from "@/lib/media";
import { buildCommentTree, findNode, type CommentNode } from "@/lib/comments/thread";
import { ActionRailButton } from "@/components/feed/ActionRailButton";
import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { ClockIcon, PhotoIcon, ReplyIcon, ShareIcon } from "@/components/feed/actionIcons";
import { CommentHelpfulButton } from "@/components/feed/HelpfulButton";
import {
  ReactionFailureNotice,
  ReactionSignInLink,
  REACTION_COPY,
  useReactionFailure,
  type ReactionFeedback,
} from "@/components/feed/ReactionFailureNotice";
import { CommentGifPicker } from "@/components/feed/CommentGifPicker";
import {
  nextUnsentId,
  useUnsentCommentFor,
  useUnsentComments,
  type ReplyTarget,
  type UnsentComment,
  type UploadedPhoto,
} from "@/components/feed/UnsentComments";
import { StokeFlame } from "@/components/feed/StokeFlame";
import { stokeAccessibleName } from "@/components/feed/stoke-name";
import type { PostCommunity } from "@/components/feed/takePart";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dialog } from "@/components/ui/Dialog";
import { DisabledReason } from "@/components/ui/DisabledReason";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/Spinner";
import {
  commentsListQueryKey,
  findSentComment,
  UnclearSendError,
  useComments,
  useCreateCommentMutation,
  useDeleteCommentMutation,
  type SendAttempt,
} from "@/hooks/useComments";
import { useCommentStoke } from "@/hooks/useCommentStoke";
import { useGiphyIntegration } from "@/hooks/useGiphyIntegration";
import { useMenuButton } from "@/hooks/useMenuButton";
import { captureAnalyticsEvent } from "@/lib/analytics/posthog";
import { uploadBlogCoverImage } from "@/lib/api/blog-endpoints";
import { imageAccept, prepareImage } from "@/lib/images/prepare-image";
import { humanizeCode, isCode, isPermissionDenial, retryAfterSeconds } from "@/lib/api/errors";
import {
  shouldWithdrawOnDenial,
  useDenialGate,
  useReportDenial,
} from "@/lib/api/resource-denial";
import { backToField } from "@/lib/dom/back-to-field";
import { focusWhatIsLeft, placesAround } from "@/lib/dom/focus-after-removal";
import { findScrollAncestor, readScrollTop, setScrollTop } from "@/lib/dom/scroll-ancestor";
import { formatRelativeTime, formatWaitDuration } from "@/lib/format";
import { renderTextWithMentions } from "@/lib/format/mentions";
import { currentViewerEpoch, isPrivateRenderBlocked, isStaleEpoch } from "@/lib/auth/session-boundary";
import { useSignInLink } from "@/lib/auth/sign-in-link";
import type {
  Comment,
  CommentMedia,
  CommentSort,
  CreateCommentRequest,
  GiphySearchResult,
} from "@/lib/api/types";
import { isAllowed } from "@/lib/permissions";

const COMMENT_MAX_LENGTH = 2000;
/** Grow-with-text cap for the composer (~6 lines) before it scrolls. */
const COMPOSER_MAX_HEIGHT = 160;

/**
 * Slice 2 nesting — how many indented tiers render before a thread is
 * folded behind the "Follow the thread" drill control. Tiers are 0-indexed
 * relative to the current view root: relativeDepth 0…MAX_RENDER_DEPTH-1
 * render inline; a node whose children would land at MAX_RENDER_DEPTH shows
 * the control instead. 3 = three visible tiers (Tia's revised call — 5 read
 * too deep once real threads nested). Drilling in re-roots and the count resets.
 */
const MAX_RENDER_DEPTH = 3;
/** px the guide-line indents each nested tier. */
const THREAD_INDENT = 14;
/** Drill-control copy (Tia wanted something other than "Continue thread"). */
const CONTINUE_LABEL = "Follow the thread";

interface CommentDrawerProps {
  feedId: string;
  isOpen: boolean;
  /**
   * When false, existing comments still render (read-only) but the
   * write composer is suppressed entirely — used by the §4.7.6
   * non-member group teaser where commenting is member-only (server
   * returns 403). Defaults to true so every other feed surface keeps
   * its composer.
   */
  canInteract?: boolean;
  /** The post's community, so a closed thread can link to it by name. */
  community?: PostCommunity | null;
  /** Focus the composer textarea + scroll it into view on mount. */
  focusComposer?: boolean;
  /**
   * The drawer's own top border + margin — needed when it can appear
   * directly below page content with no other divider (the original
   * toggle-below-a-feed-card usage, and PostDetail, whose PostActionBar
   * renders bare with nothing below it). Lightbox passes `false`: its
   * PostActionBar sits inside a wrapper that already draws its own
   * bottom border, so this divider would double up with a dead gap
   * between the two lines.
   */
  topDivider?: boolean;
  /**
   * Told whether the box holds something not sent yet: words, a photo or a
   * GIF. For a window around the comments, which has to ask before it closes
   * on them. Pass a stable function (a state setter).
   */
  onDraftChange?: (hasDraft: boolean) => void;
  /**
   * True once the member chose to throw away what is in the box. Without
   * that, it is kept when the box goes and is there when the post is opened
   * again.
   */
  discardedRef?: RefObject<boolean>;
}

/** Shown once the server has withdrawn permission to read this thread. */
const THREAD_WITHDRAWN_COPY = "You can’t read this thread.";

/**
 * The drawer shell: the denial gate, and the composer.
 *
 * ## Why the composer lives HERE and the query lives one level down
 *
 * The withdrawal policy wants two things that pull against each other: the
 * denied thread must stop being displayed AND its cache entry must go, but
 * removing a cache entry whose observer is still mounted makes TanStack
 * re-create it and refetch — denied again, removed again, a loop. The only
 * safe order is unmount the query owner first, then remove.
 *
 * Unmounting the query owner used to mean unmounting the composer with it,
 * which is exactly the defect this whole change exists to fix: it destroyed
 * a reply the viewer had typed. So the composer is a SIBLING of the query
 * owner, not a descendant. The gate can unmount <CommentThread> freely and
 * the draft never moves, because <CommentComposer> is not inside it.
 *
 * `sort` and `replyTarget` are lifted here for the same reason: `sort` is
 * part of the query key the gate removes, and `replyTarget` has to outlive
 * the thread so a reply-in-progress survives a withdrawal.
 */
export function CommentDrawer({
  feedId,
  isOpen,
  canInteract = true,
  community = null,
  focusComposer = false,
  topDivider = true,
  onDraftChange,
  discardedRef,
}: CommentDrawerProps) {
  const session = useSession();
  const isAuthed = session.status === "authenticated";
  // Settled signed-out, not merely "not authed yet": while the session
  // loads the reaction pills stay as they are rather than flash to links.
  const signedOut = session.status === "unauthenticated";

  // §C15 sort — `relevant` is the server default (lean stoke×recency).
  const [sort, setSort] = useState<CommentSort>("relevant");
  const [replyTarget, setReplyTarget] = useState<ReplyTarget | null>(null);
  const clearReply = useCallback(() => setReplyTarget(null), []);
  // Moves each time the thread is withdrawn, so a submit that fails after
  // a withdrawal can tell, and leaves the dropped target dropped (M2).
  const replyEpoch = useRef(0);

  const gate = useDenialGate(commentsListQueryKey(feedId, sort));

  // Reopening should land on a clean reply state.
  useEffect(() => {
    if (!isOpen) setReplyTarget(null);
  }, [isOpen]);

  /**
   * ⚠ A withdrawal keeps the draft but must DROP the reply target, because
   * the two have different owners.
   *
   * `draft` is the viewer's own unsent text, held inside
   * <CommentComposer>'s own state — nothing the server gave us.
   * `replyTarget` is the opposite: `{parentId, handle, displayName}` lifted
   * off a comment in the thread the server has just refused to show.
   * Keeping it would leave "Replying to @handle" on screen — an author
   * handle derived from denied content — and would attach that `parent_id`
   * to the next submit, threading a reply into a conversation the viewer
   * may no longer read.
   *
   * Done HERE, in the same call that withdraws, rather than in an effect
   * keyed on `withdrawn`. An effect was the first attempt and a mutation
   * exposed it as untestable: with `[gate.withdrawn]` as its only
   * dependency, dropping the guard was behaviourally identical, so no test
   * could tell the two apart. Clearing where the decision is made has one
   * code path and one meaning.
   *
   * Clearing does not disturb the draft: the target is a PROP to the
   * composer, not its state, and the composer's reply effect returns early
   * on null so nothing is refocused or scrolled.
   */
  const { dropReplies } = useUnsentComments();
  const withdrawAndDropReplyContext = useCallback(() => {
    replyEpoch.current += 1;
    setReplyTarget(null);
    dropReplies(feedId);
    gate.withdraw();
  }, [gate, dropReplies, feedId]);

  /**
   * F-258 (audit M2): a failed reply came back as a top-level comment.
   * The composer clears the "Replying to @x" chip the moment it submits
   * (the optimistic row is already in the thread), and on failure it put
   * back the draft and the media but not the target, so the retry posted
   * at the top level.
   *
   * The composer now detaches the target through this, and asks what it
   * returns for the target if the request fails. There is none any more when
   * the thread was withdrawn since (`replyEpoch` moved): the withdrawal drops
   * reply context on purpose, see above. `putBackReply` gives it back, but
   * never over a target the viewer picked meanwhile.
   */
  const detachReply = useCallback((): (() => ReplyTarget | null) => {
    const detached = replyTarget;
    const epoch = replyEpoch.current;
    setReplyTarget(null);
    return () => (replyEpoch.current === epoch ? detached : null);
  }, [replyTarget]);
  const putBackReply = useCallback(
    (target: ReplyTarget | null) => setReplyTarget((current) => current ?? target),
    [],
  );

  if (!isOpen) return null;

  const dividerPad = topDivider ? "mt-2 border-t border-[var(--bcc-border)] pt-2 " : "";

  return (
    <>
      {gate.withdrawn ? (
        <div className={"bcc-mono " + dividerPad + "text-[11px] text-[var(--bcc-text-secondary)]"}>
          {THREAD_WITHDRAWN_COPY}
        </div>
      ) : (
        <CommentThread
          feedId={feedId}
          isOpen={isOpen}
          canInteract={canInteract}
          community={community}
          topDivider={topDivider}
          isAuthed={isAuthed}
          signedOut={signedOut}
          sort={sort}
          onSortChange={setSort}
          onReplyTarget={setReplyTarget}
          onDenied={withdrawAndDropReplyContext}
        />
      )}

      {/* Non-member group teaser (canInteract=false): suppress both the
          composer AND the anonymous sign-in prompt. The "join to
          interact" affordance lives once on GroupFeedSection. */}
      {canInteract &&
        (isAuthed ? (
          <CommentComposer
            feedId={feedId}
            autoFocus={focusComposer}
            replyTarget={replyTarget}
            onClearReply={clearReply}
            onDetachReply={detachReply}
            onPutBackReply={putBackReply}
            onDraftChange={onDraftChange}
            discardedRef={discardedRef}
          />
        ) : (
          <SignInToComment />
        ))}
    </>
  );
}

/**
 * F-264: the signed-out prompt. Sign-in comes back to this post
 * (callbackUrl), as the reaction pills' sign-in links already do.
 */
function SignInToComment() {
  const signIn = useSignInLink();
  return (
    <p className="bcc-mono mt-4 text-[11px] text-[var(--bcc-text-secondary)]">
      <Link href={signIn.href} onClick={signIn.onClick} className="text-[var(--bcc-text)] hover:underline">
        Sign in
      </Link>{" "}
      to comment.
    </p>
  );
}

interface CommentThreadProps {
  feedId: string;
  isOpen: boolean;
  canInteract: boolean;
  community: PostCommunity | null;
  topDivider: boolean;
  isAuthed: boolean;
  /** Settled signed-out (not loading): the reaction pills become sign-in links. */
  signedOut: boolean;
  sort: CommentSort;
  onSortChange: (s: CommentSort) => void;
  /** Setter only: the VALUE is read by the composer, which is the gate's
   *  other child, not a descendant of this component. */
  onReplyTarget: (t: ReplyTarget | null) => void;
  onDenied: () => void;
}

function CommentThread({
  feedId,
  isOpen,
  canInteract,
  community,
  topDivider,
  isAuthed,
  signedOut,
  sort,
  onSortChange,
  onReplyTarget,
  onDenied,
}: CommentThreadProps) {
  const query = useComments(feedId, { enabled: isOpen, sort });
  const sharingReasonId = useId();

  // A denied re-read of a thread already on screen is reported UP to the
  // gate, which unmounts this component and only then removes the cache
  // entry. The composer is the gate's OTHER child, so the draft is
  // untouched by that unmount.
  //
  // Sits here, beside the query, because this component early-returns for
  // the collapsed and loading states and a hook may not follow a return.
  useReportDenial(
    shouldWithdrawOnDenial(query.error, query.isRefetchError, query.data !== undefined),
    onDenied,
  );

  // Slice 2 — drill-down stack (ids of the pivots we've followed into) and
  // the active reply target. Both are drawer-scoped local UI state (§A2).
  const [focusStack, setFocusStack] = useState<string[]>([]);

  // Drill transition — which direction the view just switched, so the
  // (re-keyed, re-mounted) content block picks up the matching slide-in
  // animation: forward into a thread slides in from the right, back out
  // slides in from the left. scrollStack is a parallel stack to
  // focusStack — drilling in remembers exactly where the viewer was
  // scrolled in the view they're leaving, so drilling back restores it
  // instead of dumping them back at the top of the thread.
  const [slideDir, setSlideDir] = useState<"in" | "out">("in");
  const drawerRootRef = useRef<HTMLDivElement>(null);
  const scrollStack = useRef<number[]>([]);

  const drillInto = useCallback((commentId: string) => {
    const scroller = findScrollAncestor(drawerRootRef.current);
    scrollStack.current.push(readScrollTop(scroller));
    setSlideDir("in");
    setFocusStack((stack) => [...stack, commentId]);
  }, []);
  const drillBack = useCallback(() => {
    const savedTop = scrollStack.current.pop();
    setSlideDir("out");
    setFocusStack((stack) => stack.slice(0, -1));
    if (savedTop !== undefined) {
      // Next frame — after React commits the view switch back to the
      // parent thread, so the scroller's content (and its height) match
      // what `savedTop` was measured against.
      requestAnimationFrame(() => {
        setScrollTop(findScrollAncestor(drawerRootRef.current), savedTop);
      });
    }
  }, []);
  const startReply = useCallback(
    (comment: Comment) => {
      onReplyTarget({
        parentId: comment.id,
        handle: comment.author.handle,
        displayName: comment.author.display_name,
      });
    },
    [onReplyTarget],
  );

  // Delete confirmation lives HERE, not in the row: the delete is
  // optimistic, so the row (and anything it rendered) unmounts the
  // instant the request fires. Held at thread level, the dialog survives
  // that and can show the failure once the rollback puts the row back.
  const deleteMut = useDeleteCommentMutation();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const resetDelete = deleteMut.reset;
  // The dialog gives the focus back to the row's "⋯". That button is gone
  // after a delete, and after a refused one the row has a new button.
  const askedRef = useRef<{ id: string; around: HTMLElement[] } | null>(null);
  const requestDelete = useCallback(
    (comment: Comment) => {
      resetDelete();
      const root = drawerRootRef.current;
      askedRef.current = {
        id: comment.id,
        around: root === null ? [] : placesAround(commentMenu(root, comment.id), COMMENT_MENUS, root),
      };
      setDeletingId(comment.id);
    },
    [resetDelete],
  );
  useEffect(() => {
    const asked = askedRef.current;
    const root = drawerRootRef.current;
    if (deletingId !== null || asked === null || root === null) return;
    const own = commentMenu(root, asked.id);
    focusWhatIsLeft(
      own === null ? asked.around : [own, ...asked.around],
      // The comments' own box, or the photo viewer.
      root.closest<HTMLElement>('[tabindex="-1"]'),
    );
  }, [deletingId]);

  // The drawer stays mounted (returns null) when collapsed, so reset the
  // drill + reply state on close — reopening should land on the top of the
  // thread, not wherever the viewer last drilled.
  useEffect(() => {
    if (!isOpen) {
      setFocusStack([]);
      scrollStack.current = [];
    }
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  // See the `topDivider` doc comment. Lean spacing (mt-2/pt-2, not the
  // original mt-3/pt-3) — PostDetail is the only caller that still needs
  // this divider (its PostActionBar renders bare, with nothing below it),
  // and the original spacing read as "too wide" even as a single line.
  // Lightbox passes false: its own wrapping strip already draws the
  // rail-to-comments divider (see PostActionBar's `topBorder` prop).
  const divider = topDivider ? "mt-2 border-t border-[var(--bcc-border)] " : "";
  const dividerPad = topDivider ? "mt-2 border-t border-[var(--bcc-border)] pt-2 " : "";

  if (query.isLoading) {
    return (
      <div
        aria-label="Loading comments"
        className={dividerPad + "flex flex-col gap-2"}
      >
        <Skeleton className="h-12" count={2} />
      </div>
    );
  }

  // §γ — copy is keyed on err.code; never render err.message.
  //
  // `bcc_forbidden` keeps its established group-gate wording. The other two
  // denial codes do NOT inherit it: a blocked viewer is not someone who
  // needs to join a group, and telling them to join would be a guess about
  // why they were refused.
  const deniedCopy = "You can’t read this thread.";
  const failureCopy = humanizeCode(
    query.error,
    {
      bcc_rate_limited: "Loading too fast — give it a moment and try again.",
      bcc_unavailable: "Comments are temporarily unavailable. Try again shortly.",
      bcc_permission_denied: deniedCopy,
      bcc_blocked: deniedCopy,
    },
    "Couldn't load comments.",
  );

  const denied = isPermissionDenial(query.error);
  const refetchProps = denied ? {} : { onRetry: () => void query.refetch() };
  const nextPageProps = denied
    ? {}
    : { onRetry: () => void query.fetchNextPage() };

  // ⚠ ONLY a FIRST-load failure may return early here.
  //
  // This is the whole point of the change. The old branch was a blanket
  // `query.isError`, and it sat ABOVE the main return — which is where
  // <CommentComposer> is mounted. So a failed refresh or a failed LOAD MORE
  // unmounted the composer and **destroyed a reply the viewer had typed**,
  // with no way to get the text back. A first-load failure is safe to
  // return from: the composer has never mounted, so there is no draft yet.
  if (query.isLoadingError) {
    if (query.error?.code === "bcc_forbidden") {
      return (
        <div className={"bcc-mono " + dividerPad + "text-[11px] text-[var(--bcc-text-secondary)]"}>
          {/* By name only where joining helps. Somebody whose request is
              waiting, who was banned, or whose status isn't known keeps the
              plain line. */}
          {community !== null && (signedOut || community.joinHelps) ? (
            <>
              Join{" "}
              <Link href={community.link as Route} className="text-[var(--bcc-text)] underline">
                {community.name}
              </Link>{" "}
              to read the comments and take part.
            </>
          ) : (
            "Join the group to see this thread."
          )}
        </div>
      );
    }
    return (
      <div className={divider}>
        <LoadFailure message={failureCopy} {...refetchProps} />
      </div>
    );
  }


  const items: Comment[] = (query.data?.pages ?? []).flatMap((p) => p.items);
  const hasMore = query.hasNextPage === true;

  // Slice 2 — thread the flat list, then resolve the current view root:
  // the whole forest at the top level, or a single pivot subtree when the
  // viewer has followed a thread. An orphaned pivot (parent scrolled out of
  // the loaded pages / deleted) yields a null node → we show a graceful
  // "thread unavailable" bar rather than an empty drawer.
  const tree = buildCommentTree(items);
  const focusId = focusStack.length > 0 ? focusStack[focusStack.length - 1] : undefined;
  const focusNode = focusId !== undefined ? findNode(tree, focusId) : null;
  const isDrilled = focusId !== undefined;
  const rootNodes = isDrilled ? (focusNode !== null ? [focusNode] : []) : tree;
  const baseDepth = focusNode !== null ? focusNode.depth : 0;
  const canStoke = isAuthed && canInteract;
  // F-258 (M5): signed out on a thread they could react in, Stoke and
  // Helpful are sign-in links. The non-member teaser (canInteract=false)
  // stays read-only for everyone, as its composer and prompt do.
  const signInToReact = signedOut && canInteract;

  return (
    <div ref={drawerRootRef} className={dividerPad.trim()}>
      {/* Re-keyed on the current view (root vs. a specific drilled pivot)
          so React remounts this block on every drill in/out, re-triggering
          the slide animation each time — a subtle-but-visible swipe
          rather than an instant content swap. overflow-hidden clips the
          translateX during the ~200ms animation so it can't cause a
          transient horizontal scrollbar. */}
      <div
        key={focusId ?? "root"}
        className={"overflow-hidden " + (slideDir === "in" ? "bcc-thread-slide-in" : "bcc-thread-slide-out")}
      >
        {/* Drill-down header — back out of a followed thread, with the
            collapsed-ancestor indicator (the "earlier replies are hidden"
            several-lines motif). Only in a drilled view. */}
        {isDrilled ? (
          <DrillHeader onBack={drillBack} unavailable={focusNode === null} />
        ) : (
          /* Filter row (§C15) — Relevant (default) / Top / New, all live.
             Relevant + Top sort on the comment stoke_count; the server owns
             the ordering (§A2). Hidden inside a drilled thread. */
          items.length > 0 && <CommentFilterRow sort={sort} onSortChange={onSortChange} />
        )}

        {/* Sprint 5 empty-state hygiene: the "No comments yet." line was
            deleted — it restated an absence the composer below already
            answers as the next action. Empty state is now communicated
            by the empty list itself; the loading branch above still
            renders its skeleton so a load-in-flight isn't confused for
            "no comments yet." */}
        {items.length > 0 && (
          <div className="mb-3">
            <DisabledReason id={sharingReasonId}>
              Comment sharing is not available yet.
            </DisabledReason>
          </div>
        )}
        <div className="flex flex-col gap-3">
          {rootNodes.map((node) => (
            <CommentBranch
              key={node.comment.id}
              node={node}
              baseDepth={baseDepth}
              feedId={feedId}
              canStoke={canStoke}
              signInToReact={signInToReact}
              sharingReasonId={sharingReasonId}
              onReply={startReply}
              onDelete={requestDelete}
              onContinue={drillInto}
            />
          ))}
        </div>

        {/* Load-more pages the flat list (root view only — a drilled subtree
            renders from the already-loaded set). */}
        {/* A failed REFRESH keeps the thread and localises the recovery.
            Rendered INSIDE the drawer rather than replacing it, so the
            composer below stays mounted with whatever is typed in it. */}
        {query.isRefetchError && !denied && (
          <div className="mt-3">
            <LoadFailure message={failureCopy} {...refetchProps} />
          </div>
        )}

        {/* Cursor safety: while the NEXT page is failed, LOAD MORE is
            withdrawn so it cannot advance past the page that failed. */}
        {query.isFetchNextPageError ? (
          <div className="mt-3">
            <LoadFailure message={failureCopy} {...nextPageProps} />
          </div>
        ) : (
          !isDrilled &&
          hasMore &&
          !denied &&
          (query.isFetchingNextPage ? (
            <div className="mt-3 flex py-1 text-[var(--bcc-accent-text)]">
              <Spinner size={18} />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void query.fetchNextPage()}
              className="bcc-mono mt-3 inline-flex min-h-[44px] items-center text-[11px] tracking-[0.18em] text-[var(--bcc-text-secondary)] hover:text-[var(--bcc-text)] hover:underline"
            >
              LOAD MORE →
            </button>
          ))
        )}
      </div>

      {deletingId !== null && (
        <ConfirmDialog
          title="Delete this comment?"
          body="It will be removed from this thread."
          confirmLabel="DELETE"
          cancelLabel="CANCEL"
          retryLabel="TRY AGAIN"
          errorMessage={deleteMut.error ? humanizeDeleteError(deleteMut.error) : null}
          pending={deleteMut.isPending}
          onConfirm={() => {
            deleteMut.reset();
            deleteMut.mutate(
              { feedId, commentId: deletingId },
              { onSuccess: () => setDeletingId(null) },
            );
          }}
          onCancel={() => {
            deleteMut.reset();
            setDeletingId(null);
          }}
        />
      )}
    </div>
  );
}

const COMMENT_MENUS = "[data-comment-menu]";
function commentMenu(root: HTMLElement, id: string): HTMLElement | null {
  return Array.from(root.querySelectorAll<HTMLElement>(COMMENT_MENUS)).find((el) => el.dataset["commentMenu"] === id) ?? null;
}

/** §γ — keyed on err.code (§4.13 DELETE), never err.message. */
function humanizeDeleteError(err: unknown): string {
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in again to delete this comment.",
      bcc_forbidden: "You can only delete your own comments.",
      bcc_not_found: "This comment was already deleted.",
    },
    "Couldn't delete that comment. Try again.",
  );
}

// ─────────────────────────────────────────────────────────────────────
// Threaded tree (Slice 2)
//
// A branch renders its comment row, then either its children (indented by
// a guide line) or — once the nesting would exceed MAX_RENDER_DEPTH — a
// single "Follow the thread" control that drills the drawer into that
// subtree (re-rooted, cap resets). This keeps deep threads scalable
// without unbounded horizontal indent, and — crucially — the CONTROL is
// the affordance, never the comment itself (so no comment is a one-off
// click-through link; see the §Slice-2 design note in the handover).
// ─────────────────────────────────────────────────────────────────────

/** Avatar box (size="sm") — the trunk line starts right below it. */
const AVATAR_SIZE = 28;

function CommentBranch({
  node,
  baseDepth,
  feedId,
  canStoke,
  signInToReact,
  sharingReasonId,
  onReply,
  onDelete,
  onContinue,
}: {
  node: CommentNode;
  /** Depth of the current view's root, subtracted so a drilled pivot is tier 0. */
  baseDepth: number;
  feedId: string;
  /** Authed + member gate — shared by Stoke and Reply (identical condition). */
  canStoke: boolean;
  /** Signed out where they could react: Stoke and Helpful are sign-in links. */
  signInToReact: boolean;
  sharingReasonId: string;
  onReply: (comment: Comment) => void;
  /** Opens the thread-level delete confirmation. */
  onDelete: (comment: Comment) => void;
  onContinue: (commentId: string) => void;
}) {
  const relativeDepth = node.depth - baseDepth;
  const hasChildren = node.children.length > 0;
  // Children would land one tier deeper; fold them behind the drill control
  // when that tier reaches the cap.
  const childrenAtCap = relativeDepth + 1 >= MAX_RENDER_DEPTH;
  const [collapsed, setCollapsed] = useState(false);
  const toggleCollapsed = useCallback(() => setCollapsed((c) => !c), []);
  const replyCount = node.comment.reply_count ?? node.children.length;

  // The trunk line must stop at the LAST child's elbow, not run through that
  // child's own (arbitrary-height) body/media/rail down to its bottom — the
  // "cut off midway... unless there's another comment further down that
  // branch" bug. There's no way to know a child's rendered height up front
  // (body length, attached media, its own nested replies), so measure it:
  // the last child's `offsetTop` relative to this branch's own container
  // (its offsetParent, since both are `position:relative`) gives the exact
  // stop point, re-measured via ResizeObserver whenever content changes
  // (image load, a nested reply added, etc.) — same pattern as the feed
  // filter's sliding-thumb measurement.
  const branchRef = useRef<HTMLDivElement>(null);
  const lastChildRef = useRef<HTMLDivElement>(null);
  const [trunkHeight, setTrunkHeight] = useState(0);
  const showTrunk = hasChildren && !collapsed && !childrenAtCap;

  useLayoutEffect(() => {
    if (!showTrunk) return undefined;
    const container = branchRef.current;
    const lastChild = lastChildRef.current;
    if (container === null || lastChild === null) return undefined;
    const measure = () => {
      // Stop exactly where the last child's own elbow begins (its
      // offsetTop), not partway through it — the trunk and the elbow are
      // two separate elements, so ending the trunk mid-elbow (they used to
      // overlap for ELBOW_HEIGHT px) left a doubled/misaligned stub
      // wherever the two didn't line up to the sub-pixel. Butting them
      // end-to-end instead means only the elbow itself draws the curve.
      setTrunkHeight(Math.max(0, lastChild.offsetTop - AVATAR_SIZE));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => observer.disconnect();
  }, [showTrunk, node.children.length]);

  return (
    <div ref={branchRef} className="relative flex flex-col gap-3">
      <CommentRow
        feedId={feedId}
        comment={node.comment}
        canStoke={canStoke}
        signInToReact={signInToReact}
        sharingReasonId={sharingReasonId}
        canReply={canStoke}
        onReply={onReply}
        onDelete={onDelete}
        collapsible={hasChildren && !childrenAtCap}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapsed}
      />

      {hasChildren && collapsed && (
        <CollapsedRepliesHint count={replyCount} onExpand={toggleCollapsed} />
      )}

      {hasChildren && !collapsed && (
        childrenAtCap ? (
          <ContinueControl node={node} onContinue={onContinue} />
        ) : (
          <>
            {/* Trunk — one continuous line from beneath this comment's own
                avatar down to the LAST child's elbow (measured above), so
                it reads as "these replies branch from the comment above"
                without either starting mid-air (the original bug) or
                running past the last reply into empty space (this fix). */}
            <span
              aria-hidden
              className="absolute w-px"
              style={{ left: THREAD_INDENT, top: AVATAR_SIZE, height: trunkHeight, background: "var(--bcc-border)" }}
            />
            <div className="flex flex-col gap-3" style={{ marginLeft: THREAD_INDENT, paddingLeft: 12 }}>
            {node.children.map((child, i) => (
              <div
                key={child.comment.id}
                ref={i === node.children.length - 1 ? lastChildRef : undefined}
                className="relative"
              >
                {/* Branch elbow — curves from the trunk into a nub pointing
                    at this child's avatar, so multiple siblings read as
                    branches off one tree rather than a flat straight line. */}
                <span
                  aria-hidden
                  className="absolute"
                  style={{
                    left: -12,
                    top: 0,
                    width: 12,
                    height: 16,
                    borderLeft: "1px solid var(--bcc-border)",
                    borderBottom: "1px solid var(--bcc-border)",
                    borderBottomLeftRadius: 8,
                  }}
                />
                <CommentBranch
                  node={child}
                  baseDepth={baseDepth}
                  feedId={feedId}
                  canStoke={canStoke}
                  signInToReact={signInToReact}
                  sharingReasonId={sharingReasonId}
                  onReply={onReply}
                  onDelete={onDelete}
                  onContinue={onContinue}
                />
              </div>
            ))}
            </div>
          </>
        )
      )}
    </div>
  );
}

/** The +/- glyph shared by the inline per-comment collapse toggle and the collapsed-hint's expand cue. */
function CollapseToggleIcon({ collapsed, size = 8 }: { collapsed: boolean; size?: number }) {
  // Backed by lucide-react (task 5) — part of the app-wide chevron
  // consolidation (was one of 6+ independently-drawn caret glyphs).
  return collapsed ? (
    <ChevronDown size={size} strokeWidth={1.8} aria-hidden />
  ) : (
    <ChevronUp size={size} strokeWidth={1.8} aria-hidden />
  );
}

/** Collapsed-thread affordance — same visual grammar as ContinueControl, but expands in place instead of drilling in. */
function CollapsedRepliesHint({ count, onExpand }: { count: number; onExpand: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onExpand();
      }}
      className="group flex min-h-[44px] items-center gap-2 pl-3 text-left"
      style={{ marginLeft: THREAD_INDENT }}
    >
      <span
        aria-hidden
        className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[var(--bcc-text-secondary)]"
        style={{ background: "var(--bcc-surface-raised)", border: "1px solid var(--bcc-border)" }}
      >
        <CollapseToggleIcon collapsed />
      </span>
      <span className="bcc-mono text-[11px] tracking-[0.08em] text-[var(--bcc-text-secondary)] group-hover:text-[var(--bcc-text)] group-hover:underline">
        {count > 0 ? `${count} ${count === 1 ? "reply" : "replies"} hidden` : "Replies hidden"}
      </span>
    </button>
  );
}

/** Drill affordance at the indent cap — the ONLY click-through into a subtree. */
function ContinueControl({
  node,
  onContinue,
}: {
  node: CommentNode;
  onContinue: (commentId: string) => void;
}) {
  // Prefer the server's direct-reply count; fall back to what's loaded.
  const count = node.comment.reply_count ?? node.children.length;
  return (
    <button
      type="button"
      onClick={() => onContinue(node.comment.id)}
      className="group flex min-h-[44px] items-center gap-2 pl-3 text-left"
      style={{ marginLeft: THREAD_INDENT }}
    >
      {/* Several stacked strokes = "more replies are threaded below". */}
      <HiddenThreadLines />
      <span className="bcc-mono text-[11px] tracking-[0.08em] text-[var(--bcc-accent-text)] group-hover:underline">
        {CONTINUE_LABEL}
        {count > 0 ? ` (${count})` : ""} →
      </span>
    </button>
  );
}

/** The "collapsed replies" motif — a small stack of skewed strokes. */
function HiddenThreadLines() {
  return (
    <svg width="14" height="18" viewBox="0 0 14 18" fill="none" aria-hidden>
      <path
        d="M3 1 1 6M7 1 5 6M11 1 9 6"
        stroke="var(--bcc-border)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Drilled-thread header — back out one level, plus the collapsed-ancestor
 * indicator (the several-lines motif from Tia's sketch) signalling that
 * earlier replies sit above this focused subtree.
 */
function DrillHeader({
  onBack,
  unavailable,
}: {
  onBack: () => void;
  unavailable: boolean;
}) {
  return (
    <div className="mb-3 flex flex-col gap-2">
      <button
        type="button"
        onClick={onBack}
        className="bcc-mono inline-flex min-h-[44px] w-fit items-center gap-1.5 text-[11px] tracking-[0.08em] text-[var(--bcc-text-secondary)] hover:text-[var(--bcc-text)]"
      >
        <ChevronLeft size={15} strokeWidth={1.8} aria-hidden />
        Back
      </button>
      {unavailable ? (
        <p className="bcc-mono text-[11px] text-[var(--bcc-text-secondary)]">
          This part of the thread isn&apos;t loaded anymore.
        </p>
      ) : (
        <button
          type="button"
          onClick={onBack}
          className="flex min-h-[44px] items-center gap-2 text-left"
        >
          <HiddenThreadLines />
          <span className="bcc-mono text-[11px] text-[var(--bcc-text-secondary)] hover:text-[var(--bcc-text)]">
            Earlier in this thread
          </span>
        </button>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Filter row
// ─────────────────────────────────────────────────────────────────────

const SORT_TABS: ReadonlyArray<{ value: CommentSort; label: string; title: string }> = [
  { value: "relevant", label: "RELEVANT", title: "Best first — stoke + recency" },
  { value: "top",      label: "TOP",      title: "Most-stoked first" },
  { value: "new",      label: "NEW",      title: "Newest first" },
];

function CommentFilterRow({
  sort,
  onSortChange,
}: {
  sort: CommentSort;
  onSortChange: (sort: CommentSort) => void;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const active = SORT_TABS.find((tab) => tab.value === sort) ?? SORT_TABS[0];

  useEffect(() => {
    if (!open) return undefined;
    function onDocClick(e: MouseEvent) {
      if (
        menuRef.current && !menuRef.current.contains(e.target as Node) &&
        triggerRef.current && !triggerRef.current.contains(e.target as Node)
      ) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative mb-3 inline-block">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`${HIT_AREA_44} bcc-mono inline-flex items-center gap-1.5 rounded-full border border-[var(--bcc-border)] px-2.5 py-1 text-[10px] tracking-[0.14em] text-[var(--bcc-text-secondary)] transition-colors hover:text-[var(--bcc-text)]`}
      >
        {active?.label}
        <svg width="8" height="8" viewBox="0 0 8 8" fill="none" aria-hidden className={open ? "rotate-180" : ""}>
          <path d="M1 3l3 3 3-3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {/* Glassy dropdown, not a native <select> — anchored to its own
          trigger (not .bcc-header-modal, whose mobile/tablet override
          force-pins it under the header, which is right for the header's
          own modals but wrong here, where the trigger sits inline in the
          comment thread). */}
      {open && (
        <div
          ref={menuRef}
          role="listbox"
          className="absolute left-0 top-full z-20 mt-1 min-w-[150px] overflow-hidden rounded-xl p-1 motion-safe:[animation:bcc-fade-in_0.15s_ease_forwards]"
          style={{
            background: "var(--bcc-glass-bg-solid)",
            backdropFilter: "var(--bcc-blur-sm)",
            WebkitBackdropFilter: "var(--bcc-blur-sm)",
            border: "1px solid var(--bcc-glass-border)",
            boxShadow: "var(--bcc-shadow-xl)",
          }}
        >
          {SORT_TABS.map((tab) => {
            const isActive = tab.value === sort;
            return (
              <button
                key={tab.value}
                type="button"
                role="option"
                aria-selected={isActive}
                title={tab.title}
                onClick={() => {
                  onSortChange(tab.value);
                  setOpen(false);
                }}
                className={
                  "bcc-mono flex min-h-[44px] w-full items-center rounded-lg px-2.5 py-1.5 text-left text-[11px] tracking-[0.12em] transition-colors " +
                  (isActive
                    ? "text-[var(--bcc-accent-text)]"
                    : "text-[var(--bcc-text-secondary)] hover:bg-[var(--bcc-surface-active)] hover:text-[var(--bcc-text)]")
                }
                style={isActive ? { background: "var(--bcc-accent-subtle)" } : undefined}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Single comment row
// ─────────────────────────────────────────────────────────────────────

function CommentRow({
  feedId,
  comment,
  canStoke,
  signInToReact,
  sharingReasonId,
  canReply,
  onReply,
  onDelete,
  collapsible = false,
  collapsed = false,
  onToggleCollapse,
}: {
  feedId: string;
  comment: Comment;
  /** Viewer is authed AND allowed to interact (member on gated posts). */
  canStoke: boolean;
  /** Signed out where they could react: Stoke and Helpful are sign-in links. */
  signInToReact: boolean;
  sharingReasonId: string;
  /** Same gate as canStoke — drives the live Reply affordance. */
  canReply: boolean;
  onReply: (comment: Comment) => void;
  onDelete: (comment: Comment) => void;
  /** Has nested replies — enables tap-row-to-collapse (the desktop +/- icon on the trunk line is too small a target for touch). */
  collapsible?: boolean;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}) {
  const canDelete = isAllowed(comment.permissions, "can_delete");

  // Whole-row tap toggles collapse on touch (where the trunk-line +/-
  // icon is impractically small to hit) — any interactive descendant
  // (author link, mention link, action-rail buttons, timestamp) opts out
  // via closest(), same exclusion pattern as the feed card's click-to-
  // navigate handler, plus a text-selection guard.
  const handleRowClick = (e: React.MouseEvent<HTMLElement>) => {
    if (!collapsible || onToggleCollapse === undefined) return;
    // A portaled dialog opened from the row (the comment photo zoom, the
    // delete confirm) still bubbles its clicks here through React; only
    // clicks physically inside the row toggle (same guard as FeedItemCard).
    if (!e.currentTarget.contains(e.target as Node)) return;
    if ((e.target as HTMLElement).closest("a, button, time")) return;
    if ((window.getSelection()?.toString() ?? "") !== "") return;
    onToggleCollapse();
  };

  // CommentAuthor (types.ts) ships handle, display_name, avatar_url plus
  // rank/tier + vouch fields; AuthorBadge gracefully omits the RankChip
  // when rank_label is absent.
  return (
    <article
      onClick={handleRowClick}
      className={"flex flex-col gap-1" + (collapsible ? " cursor-pointer" : "")}
    >
      <AuthorBadge
        author={{
          id: comment.author.id,
          handle: comment.author.handle,
          display_name: comment.author.display_name,
          avatar_url: comment.author.avatar_url,
          rank_label: comment.author.rank_label,
          reputation_tier: comment.author.reputation_tier,
          reputation_tier_label: comment.author.reputation_tier_label,
          // Per-author Vouch toggle next to the commenter's name — same
          // vouch, same weight as the feed byline (authed-only; absent
          // fields → the toggle self-hides).
          viewer_attestation: comment.author.viewer_attestation,
          can_vouch: comment.author.can_vouch,
        }}
        size="sm"
        avatarRingColor="var(--bcc-accent)"
        trailing={
          <CommentOverflowMenu
            comment={comment}
            canDelete={canDelete}
            onDelete={onDelete}
          />
        }
      />
      {comment.body !== "" && (
        <p className="whitespace-pre-line break-words pl-[40px] font-serif text-[14px] text-[var(--bcc-text)]">
          {renderTextWithMentions(comment.body, comment.mentions)}
        </p>
      )}
      {comment.media !== undefined && (
        <div className="pl-[40px]">
          <CommentMediaView media={comment.media} />
        </div>
      )}
      {/* Mobile-only: the rail is too tight to also carry the timestamp once
          a row is indented, so it gets its own line here; the in-rail copy
          (CommentActionRail) is hidden below sm: to avoid rendering twice. */}
      <time
        dateTime={comment.posted_at}
        title={comment.posted_at}
        className="bcc-mono inline-flex items-center gap-1 pl-[40px] text-[10px] text-[var(--bcc-text-secondary)] sm:hidden"
      >
        <ClockIcon size={12} />
        {formatRelativeTime(comment.posted_at)}
      </time>
      <div className="pl-[40px]">
        <CommentActionRail
          feedId={feedId}
          comment={comment}
          canStoke={canStoke}
          signInToReact={signInToReact}
          sharingReasonId={sharingReasonId}
          canReply={canReply}
          onReply={onReply}
          timestamp={comment.posted_at}
          collapsible={collapsible}
          collapsed={collapsed}
          onToggleCollapse={onToggleCollapse}
        />
      </div>
    </article>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Action rail — Stoke (live) + Reply (live, Slice 2) + Share (disabled
// until the comment permalink lands). Mirrors the feed stoke visual
// language at a smaller size.
// ─────────────────────────────────────────────────────────────────────

function CommentActionRail({
  feedId,
  comment,
  canStoke,
  signInToReact,
  sharingReasonId,
  canReply,
  onReply,
  timestamp,
  collapsible = false,
  collapsed = false,
  onToggleCollapse,
}: {
  feedId: string;
  comment: Comment;
  canStoke: boolean;
  signInToReact: boolean;
  sharingReasonId: string;
  canReply: boolean;
  onReply: (comment: Comment) => void;
  timestamp: string;
  /** This comment has its own replies — shows a +/- toggle next to the clock. */
  collapsible?: boolean;
  collapsed?: boolean;
  onToggleCollapse?: (() => void) | undefined;
}) {
  // F-258 (M5): one failure line for the row's Stoke and Helpful, under
  // the rail (ReactionFailureNotice).
  const feedback = useReactionFailure();
  const unavailableReasonId = useId();
  return (
    <>
      {/* gap-3: every control in this row carries HIT_AREA_44, and its
          contract is that neighbours sit far enough apart for the enlarged
          areas not to cover each other's visible pill (as PostActionBar).
          sm:mt-1: at sm+ the pills' areas would otherwise reach up into the
          comment's last line and nick an @mention link there. */}
      <div className="-ml-1 flex items-center gap-3 sm:mt-1">
        <CommentStokeButton
          feedId={feedId}
          comment={comment}
          canStoke={canStoke}
          signIn={signInToReact}
          feedback={feedback}
        />
        {/* Reply seeds the composer with this comment's parent_id + a
            "replying to @handle" chip. Icon matches the feed speech-bubble.
            Optimistic replies (an unsaved comment_optimistic_* id) can't be
            a parent yet, so Reply is suppressed until the row is confirmed. */}
        {canReply && !comment.id.startsWith("comment_optimistic_") ? (
          <ActionRailButton
            icon={<ReplyIcon size={15} />}
            label="Reply"
            onClick={() => onReply(comment)}
            ariaLabel={`Reply to ${comment.author.display_name}`}
          />
        ) : (
          <ActionRailButton
            icon={<ReplyIcon size={15} />}
            label="Reply"
            soon
            title="Replies — coming soon"
            ariaLabel="Reply — coming soon"
            ariaDescribedBy={unavailableReasonId}
          />
        )}
        {/* No comment permalink on the view-model yet — kept a visually
            consistent stub (same icon + hover grammar as the feed's Share)
            until a backend comment-permalink field lands. */}
        <ActionRailButton
          icon={<ShareIcon size={15} />}
          label="Share"
          soon
          title="Share — coming soon"
          ariaLabel="Share — coming soon"
          ariaDescribedBy={sharingReasonId}
        />
        {/* "Mark helpful" — a distinct endorsement, set apart from the
            cosmetic Stoke/Reply/Share cluster by a thin divider (same
            grammar as the feed action bar). Enabled on the same authed +
            member gate as Stoke. */}
        <span aria-hidden className="mx-0.5 h-3.5 w-px self-center bg-[var(--bcc-border)]" />
        <CommentHelpfulButton
          feedId={feedId}
          comment={comment}
          canInteract={canStoke}
          signIn={signInToReact}
          feedback={feedback}
        />
        <time
          dateTime={timestamp}
          title={timestamp}
          className="bcc-mono hidden items-center gap-1 pl-1 text-[10px] text-[var(--bcc-text-secondary)] sm:inline-flex"
        >
          <ClockIcon size={12} />
          {formatRelativeTime(timestamp)}
        </time>
        {/* Collapse toggle lives on the comment it actually controls — a
            floating icon on the nesting line was ambiguous about which
            comment it belonged to (confusing even in Reddit's own version).
            Right after the timestamp so it doesn't compete with the other
            actions for attention. */}
        {collapsible && onToggleCollapse !== undefined && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse();
            }}
            aria-label={collapsed ? "Expand replies" : "Collapse replies"}
            title={collapsed ? "Expand replies" : "Collapse replies"}
            // ml-0.5: a 16px control's area reaches 14px out, 2px past the
            // row's gap-3, so it would win the edge of the Helpful pill.
            className={`${HIT_AREA_44} ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full text-[var(--bcc-text-secondary)] hover:bg-[var(--bcc-surface-active)] hover:text-[var(--bcc-text)]`}
          >
            <CollapseToggleIcon collapsed={collapsed} />
          </button>
        )}
      </div>
      {(!canReply || comment.id.startsWith("comment_optimistic_")) && (
        <DisabledReason id={unavailableReasonId}>
          {!canReply
            ? signInToReact ? "Sign in to reply." : "Replies are unavailable here."
            : "Reply after this comment is saved."}
        </DisabledReason>
      )}
      <ReactionFailureNotice failure={feedback.failure} className="mt-1 block" />
    </>
  );
}

/** Comment flame box + glow — smaller than the feed's, same visual language. */
const COMMENT_FLAME_BOX = 18;
const COMMENT_FLAME_SIZE = 16;
const COMMENT_PARTICLE_RADIUS = 12;
const COMMENT_GLOW_OPACITY = 0.22;

function CommentStokeButton({
  feedId,
  comment,
  canStoke,
  signIn,
  feedback,
}: {
  feedId: string;
  comment: Comment;
  canStoke: boolean;
  /** Signed out where they could react: a sign-in link (F-258 M5). */
  signIn: boolean;
  /** The row's failure line, shared with its Helpful pill. */
  feedback: ReactionFeedback;
}) {
  const stokeMut = useCommentStoke(feedId);
  const [burstKey, setBurstKey] = useState(0);

  // Presence of the field is the rollout signal — a pre-1.2.22 backend
  // omits it, so we hide the flame rather than post to a 404 endpoint.
  if (comment.viewer_has_stoked === undefined && comment.stoke_count === undefined) {
    return null;
  }

  const hasStoked = comment.viewer_has_stoked ?? false;
  const count = comment.stoke_count ?? 0;
  const disabled = !canStoke || stokeMut.isPending;
  // Match the feed flame's resting look: burnt-orange outline when
  // unstoked (like the post rail's cold heat-stage), solid forge-orange
  // when stoked — not the grey-brown stoke-ash, which read as an odd
  // yellow next to the feed's flame.
  const color = hasStoked ? "var(--bcc-secondary)" : "var(--bcc-secondary-dark)";
  // The label is text, so it doesn't take the flame's orange (1.6-3.3:1 on a
  // light page, UI audit B-03). It follows the post rail's Stoke label:
  // secondary text at rest, the text-safe orange once stoked.
  const labelColor = hasStoked ? "var(--bcc-accent-text-secondary)" : "var(--bcc-text-secondary)";
  // HIT_AREA_44 stays inline on each element: the F-440 source scan reads
  // a tag's own className (it resolves only a plain string constant).
  const pillClass = `bcc-stoke-button bcc-mono inline-flex min-h-[24px] items-center gap-1 rounded-full px-2 py-0.5 text-[11px] transition-colors duration-150 hover:bg-[var(--bcc-surface-active)]`;
  const body = (
    <>
      <StokeFlame
        boxSize={COMMENT_FLAME_BOX}
        flameSize={COMMENT_FLAME_SIZE}
        color={color}
        outline={!hasStoked}
        glowOpacity={COMMENT_GLOW_OPACITY}
        burstKey={burstKey}
        particleRadius={COMMENT_PARTICLE_RADIUS}
      />
      <span className="hidden sm:inline">Stoke</span>
      {count > 0 ? ` ${count}` : ""}
    </>
  );

  if (signIn) {
    return (
      <ReactionSignInLink label={REACTION_COPY.stoke.signIn} className={`${HIT_AREA_44} ${pillClass}`} style={{ color: labelColor }}>
        {body}
      </ReactionSignInLink>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        if (disabled) return;
        feedback.clear();
        if (!hasStoked) setBurstKey((k) => k + 1);
        stokeMut.mutate(
          { commentId: comment.id, hasStoked },
          { onError: (err) => feedback.report(err, "stoke", hasStoked) },
        );
      }}
      disabled={disabled}
      aria-pressed={hasStoked}
      aria-label={stokeAccessibleName(count)}
      title={hasStoked ? "Remove your stoke" : "Stoke"}
      className={`${HIT_AREA_44} ${pillClass} disabled:cursor-not-allowed`}
      style={{ color: labelColor }}
    >
      {body}
    </button>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Attached media (§3.5) — one photo XOR gif, rendered above the body.
// Both open a zoom (the feed Lightbox wants a whole FeedItem + comments
// panel — wrong shape for a single comment attachment, so this uses the
// shared Dialog primitive directly rather than the feed Lightbox
// component), styled to match its theater treatment — same dark backdrop
// and the same visible circular close button — for visual consistency.
// ─────────────────────────────────────────────────────────────────────

/** Capped display box for a comment attachment — keeps tall media from dominating the row. */
const COMMENT_MEDIA_MAX_HEIGHT = 280;

function CommentMediaView({ media }: { media: CommentMedia }) {
  const [zoomed, setZoomed] = useState(false);
  const isPhoto = media.kind === "photo";

  const img = isWpMediaUrl(media.url) ? (
    // WP-hosted comment photo → Vercel image CDN. Server-provided
    // width/height keep the reserved box honest; fall back to a
    // landscape hint when the API omits them (pre-slice-4 rows).
    <Image
      src={media.url}
      alt=""
      width={media.width !== undefined && media.width > 0 ? media.width : 600}
      height={media.height !== undefined && media.height > 0 ? media.height : 400}
      sizes="(max-width: 640px) 90vw, 480px"
      className="h-auto w-auto max-w-full rounded-xl border border-[var(--bcc-border)] object-contain"
      style={{ maxHeight: COMMENT_MEDIA_MAX_HEIGHT }}
    />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element -- Giphy GIFs (already a CDN) — outside the next/image allowlist; see lib/media.ts
    <img
      src={media.url}
      alt=""
      loading="lazy"
      decoding="async"
      {...(media.width !== undefined && media.width > 0 ? { width: media.width } : {})}
      {...(media.height !== undefined && media.height > 0 ? { height: media.height } : {})}
      className="h-auto w-auto max-w-full rounded-xl border border-[var(--bcc-border)] object-contain"
      style={{ maxHeight: COMMENT_MEDIA_MAX_HEIGHT }}
    />
  );

  return (
    <div className="mt-1.5">
      <button
        type="button"
        onClick={() => setZoomed(true)}
        aria-label={isPhoto ? "View image" : "View GIF"}
        className="block max-w-full rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--bcc-accent)]"
      >
        {img}
      </button>

      {zoomed && (
        <Dialog title={isPhoto ? "Image" : "GIF"} bare center backdropClassName="bg-ink/90 backdrop-blur-md" onClose={() => setZoomed(false)}>
          <div className="relative flex max-h-[92vh] max-w-[92vw] items-center justify-center">
            <button
              type="button"
              onClick={() => setZoomed(false)}
              aria-label="Close"
              className="fixed right-3 top-3 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-ink/60 text-paper backdrop-blur-sm transition-colors hover:bg-ink"
            >
              <X size={18} strokeWidth={2} aria-hidden />
            </button>
            {isWpMediaUrl(media.url) ? (
              <Image
                src={media.url}
                alt=""
                width={media.width !== undefined && media.width > 0 ? media.width : 1600}
                height={media.height !== undefined && media.height > 0 ? media.height : 1200}
                sizes="92vw"
                className="h-auto w-auto max-h-[92vh] max-w-[92vw] rounded-xl object-contain"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- non-WP host (GIF zoom lands here) — outside the next/image allowlist; see lib/media.ts
              <img src={media.url} alt="" className="max-h-[92vh] max-w-[92vw] rounded-xl object-contain" />
            )}
          </div>
        </Dialog>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Overflow menu (⋯) — glassy popover replacing the old inline DELETE
// text button. Delete is live (author-only); Report + Copy link are
// stubbed until their backend / comment-permalink slices land.
// ─────────────────────────────────────────────────────────────────────

function CommentOverflowMenu({
  comment,
  canDelete,
  onDelete,
}: {
  comment: Comment;
  canDelete: boolean;
  /** Opens the confirmation; the delete itself fires from there. */
  onDelete: (comment: Comment) => void;
}) {
  // The shared menu-button keyboard contract (useMenuButton), as the post
  // menu and ActionMenu use it. Report and Copy link are "coming soon":
  // aria-disabled and inert, but reachable by the arrow keys (ARIA allows a
  // focusable disabled item). Reporting them disabled to the hook would
  // leave a non-author's menu with nothing to open.
  const menu = useMenuButton({ itemCount: canDelete ? 3 : 2 });
  const unavailableReasonId = useId();

  return (
    <div className="relative shrink-0">
      <button
        ref={menu.triggerRef}
        data-comment-menu={comment.id}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          menu.toggle();
        }}
        onKeyDown={menu.onTriggerKeyDown}
        aria-label="More actions"
        aria-haspopup="menu"
        aria-expanded={menu.open}
        aria-controls={menu.open ? menu.menuId : undefined}
        className={`${HIT_AREA_44} bcc-mono inline-flex min-h-[32px] items-center px-1 text-[var(--bcc-text-secondary)] hover:text-[var(--bcc-text)]`}
      >
        <MoreHorizontal size={16} strokeWidth={2} aria-hidden />
      </button>
      {menu.open && (
        <div
          id={menu.menuId}
          ref={menu.menuRef}
          role="menu"
          aria-label="More actions"
          onKeyDown={menu.onMenuKeyDown}
          onClick={(e) => e.stopPropagation()}
          className="bcc-panel absolute right-0 top-full z-20 mt-1 min-w-[140px] p-1"
        >
          <span
            role="menuitem"
            aria-disabled="true"
            ref={menu.itemRef(0)}
            tabIndex={menu.activeIndex === 0 ? 0 : -1}
            onMouseEnter={() => menu.hover(0)}
            title="Report — coming soon"
            aria-describedby={unavailableReasonId}
            className="bcc-mono block w-full cursor-not-allowed rounded-lg px-2 py-1.5 text-left text-[11px] text-[var(--bcc-text-muted)] opacity-60"
          >
            Report
          </span>
          <span
            role="menuitem"
            aria-disabled="true"
            ref={menu.itemRef(1)}
            tabIndex={menu.activeIndex === 1 ? 0 : -1}
            onMouseEnter={() => menu.hover(1)}
            title="Copy link — coming soon"
            aria-describedby={unavailableReasonId}
            className="bcc-mono block w-full cursor-not-allowed rounded-lg px-2 py-1.5 text-left text-[11px] text-[var(--bcc-text-muted)] opacity-60"
          >
            Copy link
          </span>
          <DisabledReason id={unavailableReasonId}>
            Comment reports and copied links are not available yet.
          </DisabledReason>
          {canDelete && (
            <button
              type="button"
              role="menuitem"
              ref={menu.itemRef(2)}
              tabIndex={menu.activeIndex === 2 ? 0 : -1}
              onMouseEnter={() => menu.hover(2)}
              // The menu item unmounts with the menu: close, put focus on
              // the trigger, then open the confirm, which restores it there.
              onClick={() => menu.closeThen(() => onDelete(comment), { returnFocus: true })}
              className="bcc-mono flex min-h-[44px] w-full items-center rounded-lg px-2 py-1.5 text-left text-[11px] text-[var(--bcc-text-secondary)] hover:bg-[var(--bcc-surface-active)] hover:text-[var(--bcc-danger)] disabled:cursor-not-allowed"
            >
              Delete
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Composer (§C12-14) — glassy, sticky, grows with text; everything
// (word count + submit) lives inside the box. The submit is icon-only
// when the box is at rest and becomes "Comment" + icon once focused.
// ─────────────────────────────────────────────────────────────────────

function CommentComposer({
  feedId,
  autoFocus = false,
  replyTarget,
  onClearReply,
  onDetachReply,
  onPutBackReply,
  onDraftChange,
  discardedRef,
}: {
  feedId: string;
  /** Focus the textarea + scroll it into view once, on mount. */
  autoFocus?: boolean;
  /** Slice 2 — when set, this submission is a reply (sends `parent_id`). */
  replyTarget: ReplyTarget | null;
  /** The chip's ✕: the viewer drops the reply. */
  onClearReply: () => void;
  /** A submit's clear; returns how to get the target if it fails (M2). */
  onDetachReply: () => () => ReplyTarget | null;
  /** With a comment that failed; not over a target picked meanwhile. */
  onPutBackReply: (target: ReplyTarget | null) => void;
  /** See CommentDrawerProps.onDraftChange. */
  onDraftChange: ((hasDraft: boolean) => void) | undefined;
  /** See CommentDrawerProps.discardedRef. */
  discardedRef: RefObject<boolean> | undefined;
}) {
  const [draft, setDraft] = useState("");
  const [expanded, setExpanded] = useState(false);
  const createMut = useCreateCommentMutation();
  // Not made from the post's id: the photo view can be open over the post's
  // own page, and then there are two fields for one post.
  const fieldId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const gifButtonRef = useRef<HTMLButtonElement>(null);

  // §3.5 attachment — one photo XOR gif. `photo` holds the uploaded
  // attachment (id for the wire + url/dims for the preview & optimistic
  // row); `gif` holds the picked Giphy result. Selecting one clears the
  // other, so only ever one is set.
  const [photo, setPhoto] = useState<UploadedPhoto | null>(null);
  const [gif, setGif] = useState<GiphySearchResult | null>(null);
  const [gifPickerOpen, setGifPickerOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);

  // F-258 (audit M4): a failed comment or attachment was only a red row,
  // with no role, inside the expanded footer. It is now also announced:
  // an assertive region mounted empty with the composer, each failure a
  // fresh <span key={seq}> so a repeat is read again (#328, as F-252).
  // aria-live rather than role="alert": the composer sits under every
  // open thread, and an idle alert would count on every host page.
  const [notice, setNotice] = useState<{ seq: number; text: string } | null>(null);
  const noticeSeq = useRef(0);
  const announce = (text: string) => {
    noticeSeq.current += 1;
    setNotice({ seq: noticeSeq.current, text });
  };

  // GIF button mounts only when the admin Giphy integration is on (config
  // is server-owned; anon never reaches here — the composer is authed).
  const giphy = useGiphyIntegration();
  const gifEnabled = giphy.data?.enabled === true;
  const hasMedia = photo !== null || gif !== null;

  const trimmed = draft.trim();
  const overCap = trimmed.length > COMMENT_MAX_LENGTH;
  const canSubmit = (trimmed !== "" || hasMedia) && !overCap && !createMut.isPending && !uploading;
  /** Collapsed box has content to summarize — swap the raw textarea for a truncated preview (items 8/9). */
  const showCollapsedPreview = !expanded && (trimmed !== "" || hasMedia);

  // What the member has started since a submit cleared the box, read when a
  // comment that failed wants to come back (below): text, an attachment
  // or one still uploading, and the reply target they've picked since.
  // Assigned during render, not in an effect: an effect runs after paint,
  // so a failure landing in the same frame as the first keystroke could
  // still have restored over it.
  const boxInUse = trimmed !== "" || hasMedia || uploading;
  const boxNowRef = useRef({ inUse: boxInUse, replyParentId: replyTarget?.parentId ?? null });
  boxNowRef.current = { inUse: boxInUse, replyParentId: replyTarget?.parentId ?? null };

  // A layout effect: the window has to know before the next key press. With a
  // plain effect, Escape right after the first letter closed without asking.
  useLayoutEffect(() => {
    onDraftChange?.(boxInUse);
    return () => onDraftChange?.(false);
  }, [boxInUse, onDraftChange]);

  // A comment that failed comes back into this box (UnsentComments): one sent
  // from here, or from a window or page that was closed before the answer.
  // Never over what the member typed while it was in flight, and not under a
  // reply target picked on ANOTHER comment meanwhile, which would turn it
  // into a reply. Then it waits until the box is at rest and empty again.
  const { waiting, keep, drop } = useUnsentCommentFor(feedId);
  /** Why the last comment failed, in the red row. */
  const [failure, setFailure] = useState<string | null>(null);
  /** The failure this box has already announced. */
  const announcedRef = useRef<string | null>(null);
  /** The comment in the box got no answer the last time it was sent. */
  const [earlier, setEarlier] = useState<SendAttempt | null>(null);
  const viewerId = useSession().data?.user?.id;
  const sayFailure = (failed: UnsentComment) => {
    if (failed.reason === "") return;
    setExpanded(true);
    setFailure(failed.reason);
    if (announcedRef.current !== failed.id) announce(failed.reason);
    announcedRef.current = failed.id;
  };
  const atRest = !boxInUse && !expanded && !createMut.isPending && replyTarget === null;
  useEffect(() => {
    if (waiting === null) return undefined;
    const sentFromHere = announcedRef.current === waiting.id;
    const takeBack = () => {
      const now = boxNowRef.current;
      const pickedAnother = now.replyParentId !== null && now.replyParentId !== (waiting.reply?.parentId ?? null);
      if (now.inUse || pickedAnother) return;
      drop(waiting.id);
      setDraft(waiting.draft);
      setPhoto(waiting.photo);
      setGif(waiting.gif);
      setEarlier(waiting.unclear);
      onPutBackReply(waiting.reply);
      sayFailure(waiting);
      if (!sentFromHere && !waiting.dismissed) textareaRef.current?.scrollIntoView({ block: "center" });
    };
    if (sentFromHere || waiting.unclear === null) {
      takeBack();
      return undefined;
    }
    // Nobody knew whether it arrived. By now the list can say.
    let gone = false;
    const { draft: body, reply, photo: hadPhoto, gif: hadGif, unclear } = waiting;
    void findSentComment(viewerId, commentRequest(feedId, body, hadPhoto, hadGif, reply), unclear).catch(() => undefined).then((arrived) => {
      if (gone) return;
      if (arrived !== undefined) drop(waiting.id);
      else takeBack();
    });
    return () => {
      gone = true;
    };
    // `atRest`: the box is free again. The rest is read when it runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, atRest]);

  // The browser's back button, or a link, takes the box away without asking.
  const leaveRef = useRef(() => {});
  leaveRef.current = () => {
    if ((trimmed === "" && !hasMedia) || discardedRef?.current === true || isPrivateRenderBlocked()) return;
    keep({
      id: nextUnsentId(),
      feedId,
      draft,
      photo,
      gif,
      reply: replyTarget,
      reason: failure ?? "",
      postGone: false,
      unclear: earlier,
      dismissed: true,
    });
  };
  useEffect(() => () => leaveRef.current(), []);

  const clearMedia = () => {
    setPhoto(null);
    setGif(null);
    setMediaError(null);
  };

  const handlePhotoFile = async (file: File) => {
    setMediaError(null);
    setGifPickerOpen(false);
    setUploading(true);
    try {
      const res = await uploadBlogCoverImage(await prepareImage(file, "blogCover"));
      setGif(null);
      setPhoto({
        attachment_id: res.attachment_id,
        url: res.url,
        width: res.width,
        height: res.height,
      });
    } catch (err) {
      // Surface the real reason (too large / bad mime / rate limited)
      // rather than a generic line, reusing the shared code map.
      const text = humanizeCode(
        err,
        {
          bcc_invalid_request: "That image can't be attached (check size/format).",
          bcc_rate_limited: "Uploading too fast — wait a moment.",
          bcc_unauthorized: "Sign in to attach an image.",
        },
        "Couldn't attach that image. Try again.",
      );
      setMediaError(text);
      announce(text);
    } finally {
      setUploading(false);
    }
  };

  const handleGifSelect = (picked: GiphySearchResult) => {
    setPhoto(null);
    setGif(picked);
    closeGifPicker();
  };
  const closeGifPicker = () => {
    setGifPickerOpen(false);
    backToField(textareaRef.current, gifButtonRef.current);
  };

  // Grow-with-text: size the textarea to its content up to the cap while
  // expanded; snap back to a single line when collapsed.
  useEffect(() => {
    const el = textareaRef.current;
    if (el === null) return;
    if (expanded) {
      el.style.height = "auto";
      const next = Math.min(el.scrollHeight, COMPOSER_MAX_HEIGHT);
      el.style.height = `${next}px`;
      el.style.overflowY = el.scrollHeight > COMPOSER_MAX_HEIGHT ? "auto" : "hidden";
    } else {
      el.style.height = "";
      el.style.overflowY = "hidden";
    }
  }, [expanded, draft]);

  // Under a post without comments the box can't stick any higher than the
  // post's end, so a growing draft pushed the send button off the screen. The
  // browser follows the cursor only.
  // A phone's keyboard usually covers the page without making it smaller.
  // Then there is nothing left to scroll here: the button can stay under it.
  useEffect(() => {
    const form = formRef.current;
    if (!expanded || form === null || !form.contains(document.activeElement)) return undefined;
    // A frame later: the browser moves the page to the cursor right after a
    // key press, and would undo this.
    const frame = requestAnimationFrame(() => {
      const view = window.visualViewport;
      const visibleBottom = view != null ? view.offsetTop + view.height : window.innerHeight;
      const bottom = form.getBoundingClientRect().bottom;
      if (bottom <= visibleBottom) return;
      // Not scrollIntoView: Chrome leaves the page where it is for a sticky box.
      const scroller = findScrollAncestor(form);
      const before = readScrollTop(scroller);
      setScrollTop(scroller, before + bottom - visibleBottom);
      // Among comments the box sticks to the bottom of the page, so scrolling
      // moves the comments and not the box. Without this they moved at every key.
      if (form.getBoundingClientRect().bottom >= bottom) setScrollTop(scroller, before);
    });
    return () => cancelAnimationFrame(frame);
  }, [expanded, draft, photo, gif, replyTarget]);

  useEffect(() => {
    if (!autoFocus) return;
    setExpanded(true);
    textareaRef.current?.focus();
    textareaRef.current?.scrollIntoView({ block: "center" });
    // Mount-only — the composer remounts when its drawer remounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Slice 2 — picking Reply on a row expands + focuses the composer and
  // scrolls it into view, so the reply target and the input are both on
  // screen. Keyed on the parent id so re-targeting re-triggers.
  useEffect(() => {
    if (replyTarget === null) return;
    setExpanded(true);
    textareaRef.current?.focus();
    textareaRef.current?.scrollIntoView({ block: "center" });
  }, [replyTarget]);

  // Click-outside collapses the box so the thread above is visible; the
  // draft is preserved, and clicking back in re-expands + refocuses.
  useEffect(() => {
    if (!expanded) return undefined;
    const onDown = (e: MouseEvent) => {
      if (formRef.current !== null && !formRef.current.contains(e.target as Node)) {
        setExpanded(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [expanded]);

  const expand = () => {
    setExpanded(true);
    textareaRef.current?.focus();
  };
  const collapse = () => {
    setExpanded(false);
    textareaRef.current?.blur();
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit) return;

    // The composer clears immediately (optimistic) rather than waiting for
    // the real network round-trip, which visibly lagged behind the comment
    // already appearing in the thread (useCreateCommentMutation's own onMutate
    // inserts it into the cache synchronously). If the request actually
    // fails, exactly what was here is kept so nothing typed is lost — the
    // reply target too (M2), through the drawer, which owns it.
    // The promise and not mutate()'s callbacks: those don't run any more once
    // the window or page with this box is closed.
    const replyIfFailed = onDetachReply();
    const epoch = currentViewerEpoch();
    void createMut.mutateAsync({
        ...commentRequest(feedId, draft, photo, gif, replyTarget),
        ...(earlier !== null ? { earlier } : {}),
      }).then(
      () => {
        captureAnalyticsEvent("comment_published", {
          is_reply: replyTarget !== null,
          attachment_type: commentMedia(photo, gif)?.kind ?? "none",
        });
      },
      (err: unknown) => {
        // Signed out meanwhile: nobody to keep it for.
        if (isStaleEpoch(epoch)) return;
        const failed: UnsentComment = {
          id: nextUnsentId(),
          feedId,
          draft,
          photo,
          gif,
          reply: replyIfFailed(),
          reason: commentPostErrorCopy(err),
          postGone: isCode(err, "bcc_not_found"),
          unclear: err instanceof UnclearSendError ? err.attempt : null,
          dismissed: false,
        };
        sayFailure(failed);
        keep(failed);
      },
    );

    setFailure(null);
    setNotice(null);
    setEarlier(null);
    setDraft("");
    setExpanded(false);
    clearMedia();
    setGifPickerOpen(false);
  };

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      className="sticky bottom-0 z-10 mt-4 pb-1 pt-2"
    >
      {/* F-264: the field's name follows the reply target, as its
          placeholder does; a placeholder alone isn't a reliable name. */}
      <label className="sr-only" htmlFor={fieldId}>
        {replyTarget !== null ? `Reply to @${replyTarget.handle}` : "Write a comment"}
      </label>
      <p aria-live="assertive" aria-atomic="true" className="sr-only">
        {notice !== null && <span key={notice.seq}>{notice.text}</span>}
      </p>

      <div
        onClick={expanded ? undefined : expand}
        className="bcc-field-frame flex flex-col gap-1.5 rounded-2xl px-3 py-2 shadow-sm"
        style={{
          background: "var(--bcc-glass-bg)",
          backdropFilter: "blur(var(--bcc-glass-blur))",
          WebkitBackdropFilter: "blur(var(--bcc-glass-blur))",
          border: "1px solid var(--bcc-glass-border)",
        }}
      >
        {/* Slice 2 — "replying to @handle" chip; ✕ clears the target so the
            next submit posts a top-level comment again. */}
        {replyTarget !== null && (
          <div className="flex items-center gap-1.5">
            <span className="bcc-mono min-w-0 truncate text-[11px] text-[var(--bcc-text-secondary)]">
              Replying to{" "}
              <span className="text-[var(--bcc-accent-text)]">@{replyTarget.handle}</span>
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClearReply();
              }}
              aria-label="Cancel reply"
              title="Cancel reply"
              className={`${HIT_AREA_44} bcc-mono inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] leading-none text-[var(--bcc-text-secondary)] hover:bg-[var(--bcc-surface-hover)] hover:text-[var(--bcc-text)]`}
            >
              ×
            </button>
          </div>
        )}
        <div className="flex items-end gap-2">
          {/* Collapsed-state preview: a textarea showing wrapped-then-clipped
              draft text (no ellipsis, no indication more text follows) read
              as empty for a media-only draft (the attachment preview only
              renders when expanded) and unreadable for a long text draft —
              items 8/9. Swapped in only when there's actually something to
              summarize; an empty collapsed box still shows the real
              textarea so its placeholder keeps working. `truncate` (CSS
              ellipsis) rather than a hardcoded character cap — it adapts to
              whatever width the composer actually has at any breakpoint,
              mobile included, instead of guessing a fixed count that's
              wrong at some viewport.
              F-258 (audit M3): under the preview the textarea is opacity-0,
              not `invisible`. `visibility: hidden` took it out of the tab
              order, so a collapsed draft couldn't be reached by keyboard;
              transparent, it still takes focus, and focus expands the box.
              The preview is aria-hidden when it repeats the textarea's own
              text, and read when it names a media-only draft. */}
          <div className="relative w-full flex-1">
            <textarea
              id={fieldId}
              ref={textareaRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onFocus={() => setExpanded(true)}
              rows={1}
              maxLength={COMMENT_MAX_LENGTH * 2 /* soft over-type buffer; canSubmit gates submit */}
              placeholder={replyTarget !== null ? `Reply to @${replyTarget.handle}…` : "Write a comment…"}
              className={
                "bcc-field-frame-input w-full flex-1 resize-none bg-transparent text-[14px] leading-snug text-[var(--bcc-text)] placeholder:text-[var(--bcc-text-placeholder)] focus:outline-none" +
                (showCollapsedPreview ? " opacity-0" : "")
              }
            />
            {showCollapsedPreview && (
              <div
                aria-hidden={trimmed !== "" ? true : undefined}
                className="pointer-events-none absolute inset-0 flex items-center gap-1.5 text-[14px] leading-snug text-[var(--bcc-text)]"
              >
                {hasMedia && (
                  <span className="inline-flex shrink-0 text-[var(--bcc-text-secondary)]" aria-hidden>
                    <PhotoIcon size={14} />
                  </span>
                )}
                <span className="truncate">
                  {trimmed !== "" ? trimmed : gif !== null ? "GIF attached" : "Photo attached"}
                </span>
              </div>
            )}
          </div>

          {/* Icon-only submit while the box is at rest. */}
          {!expanded && (
            <SubmitIconButton disabled={!canSubmit} pending={createMut.isPending} />
          )}
        </div>

        {/* Hidden file input — driven by the photo button below. Restrict
            to the four mimes BlogCoverImageWriter accepts. */}
        <input
          ref={fileInputRef}
          type="file"
          accept={imageAccept("blogCover")}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file !== undefined) void handlePhotoFile(file);
            e.target.value = "";
          }}
        />

        {/* Attachment preview — thumbnail + remove, or an uploading tile.
            One media at a time (§3.5); the remove-X clears it. */}
        {expanded && (hasMedia || uploading) && (
          <div className="flex items-center gap-2">
            <div className="relative inline-flex">
              {uploading ? (
                <div className="flex h-16 w-16 items-center justify-center rounded-lg border border-[var(--bcc-border)] text-[var(--bcc-accent-text)]">
                  <Spinner size={18} />
                </div>
              ) : (
                <>
                  {isWpMediaUrl(photo?.url ?? gif?.preview_url ?? "") ? (
                    <Image
                      src={photo?.url ?? gif?.preview_url ?? ""}
                      alt=""
                      width={64}
                      height={64}
                      className="h-16 w-16 rounded-lg border border-[var(--bcc-border)] object-cover"
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element -- Giphy previews (already a CDN) — outside the next/image allowlist; see lib/media.ts
                    <img
                      src={photo?.url ?? gif?.preview_url ?? ""}
                      alt=""
                      className="h-16 w-16 rounded-lg border border-[var(--bcc-border)] object-cover"
                    />
                  )}
                  <button
                    type="button"
                    onClick={clearMedia}
                    aria-label="Remove attachment"
                    title="Remove attachment"
                    // A transparent 44×44 tap box; the 20px badge is the
                    // inner span, pinned to the box's top edge and 6px in
                    // from its right, which is exactly where it always sat
                    // (-top-1.5 / -right-1.5). The box grows only down and
                    // left over the thumbnail, never up: the textarea row
                    // is just 6px (gap-1.5) above, and this positioned box
                    // would otherwise take taps meant for it. Not
                    // HIT_AREA_44: that adds `relative`, which would
                    // override `absolute`.
                    className="group absolute -right-3 -top-1.5 inline-flex h-11 w-11 items-start justify-end pr-1.5"
                  >
                    <span
                      aria-hidden
                      className="bcc-mono inline-flex h-5 w-5 items-center justify-center rounded-full border border-[var(--bcc-border)] bg-[var(--bcc-surface)] text-[11px] leading-none text-[var(--bcc-text)] group-hover:text-[var(--bcc-danger)]"
                    >
                      ×
                    </span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* GIF picker panel — inline expansion below the composer. */}
        {expanded && gifPickerOpen && gifEnabled && giphy.data !== undefined && (
          <CommentGifPicker
            config={giphy.data}
            onSelect={handleGifSelect}
            onClose={closeGifPicker}
          />
        )}

        {/* Expanded footer — media buttons + word count + collapse + full
            submit, all inside the box (§C14). Error/cap messages get their
            own full-width row below (not truncated) — cramming them into
            the counter's single truncated line clipped the message
            entirely on narrow (mobile) widths, leaving no visible reason
            the submit failed. */}
        {expanded && (
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-3">
              {/* gap-3 here and below: each 32px control carries
                  HIT_AREA_44, and the enlarged areas must not cover a
                  neighbour's visible button. Vertically they stop at the
                  6px (gap-1.5) above, so the textarea keeps its taps. */}
              <div className="flex min-w-0 items-center gap-3">
                <MediaIconButton
                  onClick={() => fileInputRef.current?.click()}
                  active={photo !== null}
                  disabled={uploading}
                  label="Attach photo"
                >
                  <PhotoIcon />
                </MediaIconButton>

                {gifEnabled && (
                  <MediaIconButton
                    buttonRef={gifButtonRef}
                    onClick={() => setGifPickerOpen((o) => !o)}
                    active={gif !== null || gifPickerOpen}
                    disabled={uploading}
                    label="Attach GIF"
                  >
                    <span className="bcc-mono text-[11px] font-bold tracking-tight">GIF</span>
                  </MediaIconButton>
                )}

                <p
                  className={
                    "bcc-mono ml-1 min-w-0 truncate text-[10px] " +
                    counterToneClass(trimmed.length, COMMENT_MAX_LENGTH)
                  }
                >
                  {trimmed.length}/{COMMENT_MAX_LENGTH}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={collapse}
                  aria-label="Collapse composer"
                  title="Collapse"
                  className={`${HIT_AREA_44} inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--bcc-text-secondary)] hover:bg-[var(--bcc-surface-hover)] hover:text-[var(--bcc-text)]`}
                >
                  <Minimize2 size={16} strokeWidth={2} aria-hidden />
                </button>
                <button
                  type="submit"
                  disabled={!canSubmit}
                  // min-h-8 levels it with the 32px icons beside it, so its
                  // HIT_AREA_44 also stops short of the textarea above.
                  className={`${HIT_AREA_44} bcc-btn bcc-btn-sm bcc-btn-primary min-h-8`}
                >
                  {createMut.isPending ? "Posting…" : "Comment"}
                  <SendIcon />
                </button>
              </div>
            </div>

            {(mediaError !== null || failure !== null || overCap) && (
              <p className="bcc-mono min-w-0 break-words text-[10px] text-[var(--bcc-danger)]">
                {mediaError !== null
                  ? mediaError
                  : failure !== null
                    ? failure
                    : `Over the ${COMMENT_MAX_LENGTH}-char cap.`}
              </p>
            )}
          </div>
        )}
      </div>
    </form>
  );
}

/** What the thread shows before the server's own answer: photo wins over GIF. */
function commentMedia(photo: UploadedPhoto | null, gif: GiphySearchResult | null): CommentMedia | undefined {
  if (photo !== null) return { kind: "photo", url: photo.url, width: photo.width, height: photo.height };
  return gif !== null ? { kind: "gif", url: gif.url } : undefined;
}

/** What is sent for a comment, the same for a first try and for a look whether it arrived. */
function commentRequest(
  feedId: string,
  draft: string,
  photo: UploadedPhoto | null,
  gif: GiphySearchResult | null,
  reply: ReplyTarget | null,
): CreateCommentRequest {
  // `media` is the client-only optimistic-render hint (see CreateCommentRequest);
  // the wire fields are attachment_id / gif_url.
  const media = commentMedia(photo, gif);
  return {
    feed_id: feedId,
    body: draft.trim(),
    // §3.5 one attachment per comment — photo wins if both are somehow set.
    ...(photo !== null
      ? { attachment_id: photo.attachment_id }
      : gif !== null
        ? { gif_url: gif.url }
        : {}),
    ...(media !== undefined ? { media } : {}),
    // Slice 2 — reply target threads the new comment under its parent.
    ...(reply !== null ? { parent_id: reply.parentId } : {}),
  };
}

/** A failed comment, in the footer's red row and in the announcement (M4). */
function commentPostErrorCopy(err: unknown): string {
  const wait = retryAfterSeconds(err);
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in to comment.",
      bcc_rate_limited: `Your comment wasn't sent. ${
        wait === null ? "Try again in a few minutes" : `You can comment again in ${formatWaitDuration(wait)}`
      }.`,
      bcc_forbidden: "You can't comment here.",
      bcc_invalid_request: "Comment couldn't be posted.",
      bcc_not_found: "Comment couldn't be posted. This is no longer available.",
      bcc_too_many_mentions: "Too many @-mentions in one comment.",
      bcc_invalid_mention_target: "One of your @-mentions can't receive notifications.",
    },
    "Couldn't post the comment. Try again.",
  );
}

function SubmitIconButton({ disabled, pending }: { disabled: boolean; pending: boolean }) {
  return (
    <button
      type="submit"
      disabled={disabled}
      aria-label="Post comment"
      title="Post comment"
      className={`${HIT_AREA_44} inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-bcc-on-accent transition-opacity disabled:opacity-40`}
      style={{ background: "var(--bcc-accent)" }}
    >
      {pending ? (
        <span className="bcc-mono text-[10px]">…</span>
      ) : (
        <SendIcon />
      )}
    </button>
  );
}

function SendIcon() {
  return <Send size={15} strokeWidth={2} aria-hidden />;
}

/** Composer attach button (photo / gif) — accent-tinted when its media is selected. */
function MediaIconButton({
  buttonRef,
  onClick,
  active,
  disabled,
  label,
  children,
}: {
  buttonRef?: RefObject<HTMLButtonElement | null>;
  onClick: () => void;
  active: boolean;
  disabled: boolean;
  label: string;
  children: ReactNode;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={
        `${HIT_AREA_44} inline-flex h-8 min-w-8 items-center justify-center rounded-full px-1.5 transition-colors hover:bg-[var(--bcc-surface-hover)] disabled:cursor-not-allowed disabled:opacity-40 ` +
        (active ? "" : "text-[var(--bcc-text-secondary)] hover:text-[var(--bcc-accent-text)]")
      }
      style={active ? { color: "var(--bcc-accent-text)" } : undefined}
    >
      {children}
    </button>
  );
}
