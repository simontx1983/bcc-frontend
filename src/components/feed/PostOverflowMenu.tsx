"use client";

/**
 * PostOverflowMenu — zone-2 "⋯" affordance shared by FeedItemCard and
 * PostDetail. Copy link, plus Report when `item` is passed and the
 * viewer is allowed to report it (folded in here rather than living as
 * its own footer link, so Report never appears in two places).
 *
 * Delete (H8 + M1): asks in the shared ConfirmDialog — the same pattern as
 * deleting a comment — and a failure shows there with TRY AGAIN instead of
 * the menu silently closing. On success the post leaves every cached feed;
 * a host that keeps rendering it (PostDetail, which reads its own cache
 * entry seeded from the server render) passes `onDeleted` so it can say
 * "Post deleted" instead of leaving the post on screen.
 *
 * Keyboard (F-264): the shared menu-button contract from `useMenuButton`
 * (the same one ActionMenu uses): Enter / Space / ArrowDown open at the
 * first item, ArrowUp at the last, arrows move and wrap, Home / End,
 * Escape closes and returns focus to "⋯", Tab closes. Copy link keeps the
 * menu open so "Copied" can show; Report and Delete close it, put focus
 * back on "⋯", and then open their dialog, which returns focus there when
 * it closes.
 *
 * A post on a profile (E-342) has no address of its own, so no Copy link, and
 * is deleted by its own route, its comments with it. Whoever may neither
 * report nor delete it gets no "⋯".
 *
 * Deleting the card of a review you wrote deletes the review itself, so the
 * dialog then says what goes, in the words of "Remove your review"
 * (`DeletePostDialog`).
 *
 * After a delete that button is gone too. The focus goes to the "⋯" of the
 * next post, or the one before it; a host with `onDeleted` places it itself.
 */

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { MoreHorizontal } from "lucide-react";

import { canReportFeedItem, ReportModal, resolveTargetId } from "@/components/feed/ReportButton";
import { isProfilePost, readString } from "@/components/feed/postBody";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { CARD_REVIEWS_QUERY_KEY_ROOT } from "@/hooks/useCardTabs";
import { useCopyConfirm } from "@/hooks/useCopyConfirm";
import { useDeletePostMutation } from "@/hooks/useDeletePost";
import { HIGHLIGHTS_QUERY_KEY } from "@/hooks/useHighlights";
import { useMenuButton } from "@/hooks/useMenuButton";
import { USER_REVIEWS_QUERY_KEY_ROOT } from "@/hooks/useUserActivity";
import { useViewerScope } from "@/hooks/useViewerScope";
import { humanizeCode, retryAfterSeconds } from "@/lib/api/errors";
import type { FeedItem } from "@/lib/api/types";
import type { ViewerScope } from "@/lib/auth/viewer-scope";
import { deletingEndsDispute, DISPUTED_REVIEW_COPY } from "@/lib/copy/disputed-review";
import { PROFILE_POSTS_COPY } from "@/lib/copy/profile-posts";
import { REMOVE_REVIEW_COPY } from "@/lib/copy/remove-review";
import { focusWhatIsLeft, placesAround } from "@/lib/dom/focus-after-removal";
import { formatWaitDuration } from "@/lib/format";

/** §γ — keyed on err.code, never err.message. */
function humanizeDeletePostError(err: unknown, onProfile: boolean): string {
  const wait = retryAfterSeconds(err);
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in again to delete this post.",
      // Not true on a profile: its owner deletes what others wrote there.
      ...(onProfile ? {} : { bcc_forbidden: "You can only delete your own posts." }),
      bcc_not_found: "This post was already deleted.",
      bcc_rate_limited: `This post wasn't deleted. Try again in ${wait === null ? "a few minutes" : formatWaitDuration(wait)}.`,
    },
    "Couldn't delete this post. Try again.",
  );
}

/**
 * The reader's own review behind this card, which goes with it, or null when
 * only the card goes. Staff may delete the card too, but that only hides
 * somebody else's review. An empty body means the review is gone already.
 */
function ownReviewBehind(item: FeedItem, viewer: ViewerScope): { name: string; whose: "its" | "their" } | null {
  if (item.post_kind !== "review" || typeof item.body["page_id"] !== "number") return null;
  if (viewer !== String(item.author.id ?? item.author.user_id)) return null;
  const whose = readString(item.body, "page_kind") === "member" ? "their" : "its";
  // The server sends no name for a page that isn't published any more.
  const name = readString(item.body, "page_name") || (whose === "their" ? "this member" : "this page");
  return { name, whose };
}

/**
 * The question before a delete. Mounted only while it's open, so a list of
 * cards doesn't look up the reader once per card.
 */
function DeletePostDialog({
  item,
  onDeleted,
  onClose,
}: {
  item: FeedItem;
  onDeleted: () => void;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const deleteMutation = useDeletePostMutation();
  const review = ownReviewBehind(item, useViewerScope());
  const onProfile = isProfilePost(item.post_kind);
  // The writer's own disputed review: the item says so, or the server's
  // refusal did.
  const [refusedAsDisputed, setRefusedAsDisputed] = useState(false);
  const disputed = item.viewer_review_disputed === true || refusedAsDisputed;
  // That refusal brings the warning. Once the warning stood there, it is a
  // failure like any other.
  const onlyWarns = deleteMutation.variables?.endDispute !== true && deletingEndsDispute(deleteMutation.error);
  const deleteFailure = onlyWarns ? null : deleteMutation.error;

  return (
    <ConfirmDialog
      title="Delete this post?"
      body={
        onProfile
          ? PROFILE_POSTS_COPY.beforeDeleting
          : review === null
            ? "It will be removed everywhere it appears."
            : REMOVE_REVIEW_COPY.body(review.name, review.whose)
      }
      warning={disputed ? DISPUTED_REVIEW_COPY.beforeDeleting : undefined}
      confirmLabel="DELETE"
      cancelLabel="CANCEL"
      retryLabel="TRY AGAIN"
      errorMessage={deleteFailure !== null ? humanizeDeletePostError(deleteFailure, onProfile) : null}
      pending={deleteMutation.isPending}
      onConfirm={() => {
        deleteMutation.reset();
        deleteMutation.mutate({ feedId: item.id, endDispute: disputed, ...(onProfile ? { profilePostId: item.external_id } : {}) }, {
          onError: (err) => {
            if (deletingEndsDispute(err)) setRefusedAsDisputed(true);
          },
          onSuccess: () => {
            if (review !== null) {
              void queryClient.invalidateQueries({ queryKey: HIGHLIGHTS_QUERY_KEY });
              void queryClient.invalidateQueries({ queryKey: CARD_REVIEWS_QUERY_KEY_ROOT });
              void queryClient.invalidateQueries({ queryKey: USER_REVIEWS_QUERY_KEY_ROOT });
            }
            onDeleted();
          },
        });
      }}
      onCancel={onClose}
    />
  );
}

export function PostOverflowMenu({
  selfHref,
  item,
  onDeleted,
}: {
  selfHref: string;
  item?: FeedItem;
  /** Called after a successful delete, for hosts that still show the post. */
  onDeleted?: () => void;
}) {
  const [reportOpen, setReportOpen] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const { copied, copy } = useCopyConfirm();
  const canReport = item !== undefined && canReportFeedItem(item);
  const canDelete = item !== undefined && item.permissions["can_delete"]?.allowed === true;
  const canCopyLink = item === undefined || !isProfilePost(item.post_kind);
  // Items in DOM order, each only when shown: Copy link, Report, Delete.
  const reportIndex = canCopyLink ? 1 : 0;
  const deleteIndex = reportIndex + (canReport ? 1 : 0);
  const itemCount = deleteIndex + (canDelete ? 1 : 0);
  const menu = useMenuButton({ itemCount });

  // Set once the post is deleted, just before its row leaves the list.
  const aroundRef = useRef<HTMLElement[] | null>(null);
  useEffect(
    () => () => {
      if (aroundRef.current !== null) focusWhatIsLeft(aroundRef.current, document.getElementById("main"));
    },
    [],
  );

  if (itemCount === 0) return null;

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        ref={menu.triggerRef}
        data-post-menu=""
        onClick={(e) => {
          e.stopPropagation();
          menu.toggle();
        }}
        onKeyDown={menu.onTriggerKeyDown}
        aria-label="More actions"
        aria-haspopup="menu"
        aria-expanded={menu.open}
        aria-controls={menu.open ? menu.menuId : undefined}
        className="bcc-mono -my-3 -mr-3 inline-flex min-h-11 min-w-11 items-center justify-center text-[var(--bcc-text-secondary)] hover:text-[var(--bcc-text)]"
      >
        <MoreHorizontal size={15} strokeWidth={2} aria-hidden />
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
          {canCopyLink && (
            <button
              type="button"
              role="menuitem"
              ref={menu.itemRef(0)}
              tabIndex={menu.activeIndex === 0 ? 0 : -1}
              onMouseEnter={() => menu.hover(0)}
              onClick={() => {
                void copy(`${window.location.origin}${selfHref}`);
              }}
              className="bcc-mono flex min-h-[44px] w-full items-center rounded-lg px-2 py-1.5 text-left text-[11px] text-[var(--bcc-text-secondary)] hover:bg-[var(--bcc-surface-active)] hover:text-[var(--bcc-text)]"
            >
              {copied ? "Copied" : "Copy link"}
            </button>
          )}
          {canReport && (
            <button
              type="button"
              role="menuitem"
              ref={menu.itemRef(reportIndex)}
              tabIndex={menu.activeIndex === reportIndex ? 0 : -1}
              onMouseEnter={() => menu.hover(reportIndex)}
              onClick={() => menu.closeThen(() => setReportOpen(true), { returnFocus: true })}
              className="bcc-mono flex min-h-[44px] w-full items-center rounded-lg px-2 py-1.5 text-left text-[11px] text-[var(--bcc-text-secondary)] hover:bg-[var(--bcc-surface-active)] hover:text-bcc-text-safety"
            >
              Report
            </button>
          )}
          {canDelete && item !== undefined && (
            <button
              type="button"
              role="menuitem"
              ref={menu.itemRef(deleteIndex)}
              tabIndex={menu.activeIndex === deleteIndex ? 0 : -1}
              onMouseEnter={() => menu.hover(deleteIndex)}
              onClick={() => menu.closeThen(() => setConfirmingDelete(true), { returnFocus: true })}
              className="bcc-mono flex min-h-[44px] w-full items-center rounded-lg px-2 py-1.5 text-left text-[11px] text-bcc-text-safety hover:bg-[var(--bcc-surface-active)]"
            >
              Delete
            </button>
          )}
        </div>
      )}
      {confirmingDelete && item !== undefined && (
        <DeletePostDialog
          item={item}
          onDeleted={() => {
            setConfirmingDelete(false);
            if (onDeleted !== undefined) onDeleted();
            else aroundRef.current = placesAround(menu.triggerRef.current, "[data-post-menu]");
          }}
          onClose={() => setConfirmingDelete(false)}
        />
      )}
      {reportOpen && item !== undefined && (
        <ReportModal
          targetKind="feed_item"
          targetId={resolveTargetId(item)}
          onClose={() => setReportOpen(false)}
        />
      )}
    </div>
  );
}
