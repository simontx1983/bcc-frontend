"use client";

/**
 * ReviewCallout — "Write a review" / "Remove your review" CTA on
 * entity profiles AND member profiles (v1.49 consolidation — it
 * replaced the write-only MemberReviewControl).
 *
 * Sibling to <ClaimCallout> in IdentityBlock. Visible on every entity
 * profile (validator / project / creator) regardless of claim state —
 * a viewer can review a page even if its operator hasn't claimed it.
 * On /u/[handle] it renders for signed-in non-owners, fed from the
 * member hero card's now-real gate fields.
 *
 * State machine (driven entirely by server-resolved card fields per
 * §A2 — the client never re-derives gates):
 *
 *   anonymous              → "WRITE A REVIEW" disabled, sign-in tooltip
 *   has reviewed           → "REMOVE YOUR REVIEW" enabled, confirm-and-delete
 *                            (the house ConfirmDialog, REMOVE_REVIEW_COPY;
 *                            never the browser's window.confirm)
 *                            (write_review gate intentionally NOT re-checked
 *                            here — removing your own work is always allowed
 *                            even if your tier later dropped below neutral)
 *   can review             → "WRITE A REVIEW" enabled, opens composer
 *   gated (level/tier)     → "WRITE A REVIEW" disabled, unlock-hint tooltip
 *
 * Targets are a discriminated union: entities carry the page id
 * directly; members carry the raw user id for the WRITE path (the
 * server resolves the self-page via ensureSelfPage) plus the card's
 * `review_target_id` (the self-page id) for the REMOVE path — the
 * client never derives ID_BASE itself (§L5). A member target without
 * `removePageId` (pre-v1.49 backend) degrades to write-only.
 *
 * After posting, "Your review is posted." stands beside the button, also
 * read out. It goes with the next press or with the page.
 *
 * On successful removal: invalidate the feed, highlights, and both
 * review lists (received tab + the author's Written tab), then
 * `router.refresh()` so the server component re-renders with
 * `viewer_has_reviewed` flipped.
 */

import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useState, useTransition } from "react";
import type { Route } from "next";
import Link from "next/link";

import { Composer } from "@/components/composer/Composer";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DisabledReason } from "@/components/ui/DisabledReason";
import { BUTTON_GATED, BUTTON_ROLE, BUTTON_SIZE, buttonRoleClass } from "@/components/ui/button-roles";
import { useSignInLink } from "@/lib/auth/sign-in-link";
import { humanizeCode } from "@/lib/api/errors";
import { removeReview } from "@/lib/api/posts-endpoints";
import type { PointsPermissionEntry } from "@/lib/api/types";
import { CARD_REVIEWS_QUERY_KEY_ROOT } from "@/hooks/useCardTabs";
import { FEED_QUERY_KEY_ROOT } from "@/hooks/useFeed";
import { HIGHLIGHTS_QUERY_KEY } from "@/hooks/useHighlights";
import { USER_REVIEWS_QUERY_KEY_ROOT } from "@/hooks/useUserActivity";

export type ReviewCalloutTarget =
  | { kind: "entity"; pageId: number }
  | {
      kind: "member";
      userId: number;
      /** The member card's `review_target_id` (self-page id) — the
       *  DELETE /me/reviews/:id handle. Absent on a pre-v1.49 payload
       *  → the remove branch is suppressed (write-only degrade). */
      removePageId?: number | undefined;
    };

/**
 * What removing a review asks, in the app's own dialog (it was a
 * `window.confirm`). The body keeps the old sentence's two facts: the trust
 * signal goes and the body is deleted. The dialog stays open on a failed
 * removal, with the mapped error and a retry label (ConfirmDialog).
 */
export const REMOVE_REVIEW_COPY = {
  title: "Remove your review?",
  body: (pageName: string) =>
    `Your review of ${pageName} will be deleted, including what you wrote, and will stop counting toward its trust.`,
  confirm: "Remove review",
  cancel: "Keep review",
  retry: "Try again",
} as const;

interface ReviewCalloutProps {
  target: ReviewCalloutTarget;
  /** Display name of the review subject (page name or member name). */
  pageName: string;
  canReview: boolean;
  /**
   * Server-supplied unlock hint from `card.permissions.can_review.unlock_hint`.
   * Phase γ UX cleanup: the previous hardcoded "Reviews unlock at Level 2
   * with reputation tier ≥ neutral" tooltip was a frontend mirror of a
   * backend gate — drift risk if the gate ever moves. The server now
   * resolves the unlock copy via `unlockHint(card.permissions, "can_review")`
   * at view-model assembly time. Null when allowed.
   */
  unlockHint: string | null;
  /** `permissions.can_review_caution`, passed on to the form. Absent = not asked. */
  cautionPermission?: PointsPermissionEntry | null | undefined;
  hasReviewed: boolean;
  viewerAuthed: boolean;
}

export function ReviewCallout({
  target,
  pageName,
  canReview,
  unlockHint,
  cautionPermission,
  hasReviewed,
  viewerAuthed,
}: ReviewCalloutProps) {
  const router = useRouter();
  const pathname = usePathname();
  // Ties a locked WRITE A REVIEW to its visible reason line (F-321), whose
  // sign-in link returns to this page, path and query.
  const reasonId = useId();
  const signIn = useSignInLink();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  // Busy until the refreshed page arrives, then over: this component stays
  // mounted, and a member may write a new review here and remove that too.
  const [refreshing, startRefresh] = useTransition();
  const removing = sending || refreshing;
  const [error, setError] = useState<string | null>(null);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const [justPosted, setJustPosted] = useState(false);

  // The page id DELETE /me/reviews/:id takes. Entities: the card id.
  // Members: the card's review_target_id (self-page id) — undefined on
  // a pre-v1.49 payload, which suppresses the remove branch entirely.
  const removeId = target.kind === "entity" ? target.pageId : target.removePageId;

  // ── Deep-link auto-open ───────────────────────────────────────────
  // CardFactory's Review button pushes to `{entity-profile}?compose=review`
  // (server-resolved `card.links.review`). When the page loads with
  // that query param AND the viewer can write a review, auto-open the
  // composer and strip the param so a refresh doesn't re-open. We don't
  // auto-open for `hasReviewed` viewers — they either see the REMOVE
  // branch (removeId known) or, on a pre-v1.49 member payload, the
  // WRITE branch they can click manually; the param is stripped
  // without opening in both cases.
  useEffect(() => {
    if (searchParams === null) return;
    if (searchParams.get("compose") !== "review") return;
    if (!viewerAuthed || !canReview || hasReviewed) {
      // Strip the param anyway — leaving it sticky on a denied flow
      // would re-fire after every soft navigation that lands here.
      const next = new URLSearchParams(searchParams.toString());
      next.delete("compose");
      const qs = next.toString();
      router.replace((qs !== "" ? `${pathname}?${qs}` : pathname) as Route);
      return;
    }
    setOpen(true);
    const next = new URLSearchParams(searchParams.toString());
    next.delete("compose");
    const qs = next.toString();
    router.replace((qs !== "" ? `${pathname}?${qs}` : pathname) as Route);
  }, [searchParams, pathname, router, viewerAuthed, canReview, hasReviewed]);

  // The button only asks. Nothing is sent until the dialog's confirm.
  const handleRemoveClick = () => {
    if (!viewerAuthed || removeId === undefined || removing) return;
    setError(null);
    setJustPosted(false);
    setConfirmingRemove(true);
  };

  const cancelRemove = () => {
    setConfirmingRemove(false);
    setError(null);
  };

  const handleRemove = async () => {
    if (!viewerAuthed || removeId === undefined) return;

    setSending(true);
    setError(null);
    try {
      await removeReview(removeId);
      void queryClient.invalidateQueries({ queryKey: FEED_QUERY_KEY_ROOT });
      void queryClient.invalidateQueries({ queryKey: HIGHLIGHTS_QUERY_KEY });
      // Both review lists go stale on remove: the subject's received
      // tab (entities/user_profile reviews) and the viewer's own
      // Written tab. Roots are coarse — cheap, and correctness beats
      // precision here.
      void queryClient.invalidateQueries({ queryKey: CARD_REVIEWS_QUERY_KEY_ROOT });
      void queryClient.invalidateQueries({ queryKey: USER_REVIEWS_QUERY_KEY_ROOT });
      setConfirmingRemove(false);
      startRefresh(() => router.refresh());
    } catch (err) {
      setError(humanizeError(err));
    } finally {
      setSending(false);
    }
  };

  // Last in both branches below, so it is the same element when the refreshed
  // page turns WRITE A REVIEW into REMOVE YOUR REVIEW. Mounted empty, so a
  // screen reader reads what is put into it; out of the layout while empty,
  // so it adds no gap to the row.
  const postedLine = (
    <p
      key="posted"
      role="status"
      className="bcc-mono mt-1.5 text-[11px] text-bcc-text-secondary empty:absolute"
    >
      {justPosted ? "Your review is posted." : null}
    </p>
  );

  // ── Authed + has-reviewed → REMOVE YOUR REVIEW ─────────────────────
  // (Falls through to the write branch when removeId is unavailable —
  // pre-v1.49 member payloads — where re-submitting acts as a
  // review update, matching the old behavior.)
  if (viewerAuthed && hasReviewed && removeId !== undefined) {
    return (
      <>
        <button
          type="button"
          onClick={handleRemoveClick}
          disabled={removing}
          aria-disabled={removing}
          title={`Remove your review of ${pageName}.`}
          // The quiet role: removing your own review is a low-emphasis
          // undo, dimmed by BUTTON_LOCKED while it runs. It was a cream
          // cardstock slab on the theme surface (UI audit A9).
          className={buttonRoleClass("quiet", removing)}
        >
          {removing ? "REMOVING…" : "REMOVE YOUR REVIEW"}
        </button>
        {/* While the dialog is open it shows the failure itself. */}
        {error !== null && !confirmingRemove && (
          <p role="alert" className="bcc-mono mt-2 text-[11px] text-bcc-text-error">
            {error}
          </p>
        )}
        {confirmingRemove && (
          <ConfirmDialog
            title={REMOVE_REVIEW_COPY.title}
            body={REMOVE_REVIEW_COPY.body(pageName)}
            confirmLabel={REMOVE_REVIEW_COPY.confirm}
            cancelLabel={REMOVE_REVIEW_COPY.cancel}
            retryLabel={REMOVE_REVIEW_COPY.retry}
            errorMessage={error}
            pending={removing}
            onConfirm={() => { void handleRemove(); }}
            onCancel={cancelRemove}
          />
        )}
        {postedLine}
      </>
    );
  }

  // ── Default state → WRITE A REVIEW (enabled or visible-disabled) ──
  const enabled = viewerAuthed && canReview;
  const tooltip = !viewerAuthed
    ? "Sign in to write a review."
    : !canReview
      ? unlockHint ?? `You can't review ${pageName} yet — keep watching cards and posting on the Floor.`
      : `Write a review of ${pageName}.`;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (!enabled) return;
          setJustPosted(false);
          setOpen(true);
        }}
        disabled={!enabled}
        aria-disabled={!enabled}
        aria-describedby={!enabled ? reasonId : undefined}
        title={tooltip}
        // The secondary role; locked, the shared gated look on the roles'
        // base, with the reason under it. It was a cream cardstock slab on
        // the theme surface (UI audit A9).
        className={enabled ? BUTTON_ROLE.secondary : `${BUTTON_SIZE} ${BUTTON_GATED}`}
      >
        WRITE A REVIEW
      </button>
      {/* F-321: why it's locked, visible on touch (a title never shows there). */}
      {!enabled && (
        <DisabledReason id={reasonId}>
          {!viewerAuthed ? (
            <>
              <Link
                href={signIn.href}
                onClick={signIn.onClick}
                className="underline underline-offset-2"
              >
                Sign in
              </Link>{" "}
              to write a review.
            </>
          ) : (
            tooltip
          )}
        </DisabledReason>
      )}

      {open && (
        <Composer
          variant="modal"
          defaultMode="review"
          {...(target.kind === "entity"
            ? { reviewTargetId: target.pageId }
            : { reviewTargetUserId: target.userId })}
          reviewTargetName={pageName}
          cautionPermission={cautionPermission}
          onReviewPosted={() => setJustPosted(true)}
          onClose={() => {
            setOpen(false);
            router.refresh();
          }}
        />
      )}
      {postedLine}
    </>
  );
}

function humanizeError(err: unknown): string {
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in first.",
      bcc_invalid_request: "Couldn't remove this review.",
      bcc_unavailable: "Review service is offline. Try again shortly.",
      bcc_rate_limited: "Too many attempts — wait a moment and retry.",
      bcc_not_found: "That review no longer exists.",
      bcc_forbidden: "You can't remove this review.",
    },
    "Couldn't remove your review. Try again.",
  );
}
