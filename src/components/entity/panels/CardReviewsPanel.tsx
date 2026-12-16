"use client";

/**
 * CardReviewsPanel — Reviews tab content for entity profiles AND
 * member profiles (v1.48: kind `user_profile` reads a member's
 * received reviews; `cardId` is then the raw user id, translated to
 * the self-page server-side).
 *
 * Paginated list of reviews filed against the target (server filters
 * by `votes.page_id`). Each row shows:
 *   - GRADE box (A/B/C — the shared .bcc-grade stencil box, same element
 *     the profile ReviewsPanel uses)
 *   - Author ref (avatar + display_name + safety-accented handle)
 *   - Review body
 *   - Posted-at relative label
 *
 * The surface is the theme panel (`.bcc-panel` and `--bcc-*` text), like
 * the Standing and Facts panels beside it.
 *
 * Mirrors the user-side ReviewsPanel rendering but flips the framing —
 * here the page IS the subject, so each row leads with the author
 * rather than the subject.
 *
 * Pagination: `useInfiniteQuery` (page+perPage per backend). TanStack owns
 * the page list, so "LOAD MORE" is one `fetchNextPage()` and there is no
 * local accumulator to keep in step with the query — see useCardTabs for why
 * the previous hand-rolled version was replaced.
 */

import Link from "next/link";
import type { Route } from "next";

import { CARD_REVIEWS_QUERY_KEY_ROOT, useCardReviews } from "@/hooks/useCardTabs";
import {
  shouldWithdrawOnDenial,
  useDenialGate,
  useReportDenial,
} from "@/lib/api/resource-denial";
import { dedupeById } from "@/lib/pagination";
import {
  ProfileReadFailure,
  type PrivateNoticeCopy,
} from "@/components/profile/ProfilePrivateNotice";
import { ReviewReplySection } from "@/components/review/ReviewReplySection";
import { humanizeCode, isPermissionDenial } from "@/lib/api/errors";
import type {
  CardReview,
  MemberSummary,
  ReviewTargetKind,
} from "@/lib/api/types";

interface CardReviewsPanelProps {
  kind: ReviewTargetKind;
  cardId: number;
  cardName: string;
  /** Member reviews only: the viewer is looking at their own profile. */
  isSelf?: boolean;
}

/** Every state of the tab sits on the same theme panel. */
const PANEL_CLASS = "bcc-panel";

/** Shown once the server has withdrawn permission to read these reviews. */
const REVIEWS_WITHDRAWN_COPY = "You can’t read reviews of this card.";

/**
 * v1.168 (bcc-trust #720): a member's received reviews answer to their
 * profile. One the viewer may not open (private, members/friends-only or
 * suspended) answers 403 `bcc_forbidden` + `profile_private`. The owner's
 * choice, not a failure: the calm private state, never an alert, never a
 * Retry (ProfileReadFailure). Card kinds never send it.
 */
const REVIEWS_HIDDEN_COPY: PrivateNoticeCopy = {
  heading: "Reviews are hidden.",
  detail: "This member keeps their profile out of view, and the reviews they’ve received with it.",
};

/**
 * The denial gate. Owns no query, so latching it unmounts the panel below
 * — which is what makes removing the cache entry safe. See
 * `lib/api/resource-denial`.
 */
export function CardReviewsPanel(props: CardReviewsPanelProps) {
  const gate = useDenialGate([...CARD_REVIEWS_QUERY_KEY_ROOT, props.kind, props.cardId]);

  if (gate.withdrawn) {
    return (
      <article className={PANEL_CLASS}>
        <Header />
        <ProfileReadFailure
          error={gate.cause}
          message={REVIEWS_WITHDRAWN_COPY}
          privateCopy={REVIEWS_HIDDEN_COPY}
        />
      </article>
    );
  }

  return <CardReviewsPanelData {...props} onDenied={gate.withdraw} />;
}

function CardReviewsPanelData({
  kind,
  cardId,
  cardName,
  isSelf = false,
  onDenied,
}: CardReviewsPanelProps & { onDenied: (cause?: unknown) => void }) {
  const query = useCardReviews(kind, cardId);

  // A denied REFRESH of the reviews already on screen withdraws them. A
  // denied next page does not — it says nothing about page 1. The error
  // goes with it, so the withdrawn state can tell `profile_private` apart.
  useReportDenial(
    shouldWithdrawOnDenial(query.error, query.isRefetchError, query.data !== undefined),
    onDenied,
    query.error,
  );

  // Pages in fetch order; TanStack appends only on success, so a failed
  // LOAD MORE leaves this exactly as it was.
  //
  // De-duplicated because page-number pagination addresses a moving list: a
  // review filed between page 1 and page 2 shifts the window and repeats a
  // row. The cursor is still driven by the server pagination block, not by
  // this count — see lib/pagination.
  const reviews: CardReview[] = dedupeById(
    query.data?.pages.flatMap((p) => p.items) ?? [],
  );
  const lastPage = query.data?.pages[query.data.pages.length - 1];

  /**
   * Retry the request that FAILED, not the ones that succeeded.
   *
   * `refetch()` on an infinite query re-runs the pages already in the cache —
   * which, after a failed LOAD MORE, is every page EXCEPT the one that
   * failed. So the first-page failure retries with `refetch`, and a failed
   * next page retries with `fetchNextPage`, which asks for the same page
   * param again. This is what keeps a failure from skipping a page.
   */
  const retry = () => {
    if (reviews.length === 0) {
      void query.refetch();
    } else {
      void query.fetchNextPage();
    }
  };

  // §γ — copy is keyed on err.code; never render err.message.
  const failureCopy = humanizeCode(
    query.error,
    {
      bcc_unauthorized: "Sign in to read reviews.",
      bcc_rate_limited: "Loading too fast — give it a moment and try again.",
      bcc_unavailable: "Reviews are temporarily unavailable. Try again shortly.",
      // The denial codes get their own line because the default ends in
      // "Try again in a moment" — advice this panel then refuses to offer,
      // since the Retry control is withheld below.
      bcc_forbidden: "You can’t read reviews of this card.",
      bcc_permission_denied: "You can’t read reviews of this card.",
      bcc_blocked: "You can’t read reviews of this card.",
    },
    "Couldn't load reviews. Try again in a moment.",
  );

  // A permission boundary does not move when the page does, so a Retry
  // against one can only fail the same way. Omitting `onRetry` renders no
  // button at all rather than an inert one — the rule #183 shipped.
  //
  // Spread at BOTH failure branches, which share the one `retry` dispatcher
  // above: a denial must withdraw the control in either position.
  const retryProps = isPermissionDenial(query.error) ? {} : { onRetry: retry };

  // Whole-panel failure ONLY when nothing has loaded. A failed LOAD MORE
  // keeps the pages already fetched, and returning here would throw the
  // already-read reviews away; that case is handled at the foot of the
  // list instead.
  if (query.isError && reviews.length === 0) {
    return (
      <article className={PANEL_CLASS}>
        <Header />
        <ProfileReadFailure
          error={query.error}
          message={failureCopy}
          privateCopy={REVIEWS_HIDDEN_COPY}
          {...retryProps}
        />
      </article>
    );
  }

  if (query.isPending && reviews.length === 0) {
    return (
      <article className={PANEL_CLASS}>
        <Header />
        <div className="py-8 text-center">
          <p className="bcc-mono text-bcc-text-secondary">Loading reviews…</p>
        </div>
      </article>
    );
  }

  if (!query.isError && reviews.length === 0) {
    return (
      <article className={PANEL_CLASS}>
        <Header />
        <EmptyState
          heading={isSelf ? "No reviews of you yet" : `No reviews of ${cardName} yet`}
          hint={isSelf ? "When someone reviews you, it shows up here." : "Be the first to write one."}
        />
      </article>
    );
  }

  return (
    <article className={PANEL_CLASS}>
      <Header
        {...(lastPage !== undefined ? { total: lastPage.pagination.total } : {})}
      />
      <div className="mt-3">
        <ul className="divide-y divide-bcc-border border-t border-bcc-border">
          {reviews.map((review) => (
            <ReviewRow key={review.id} review={review} />
          ))}
        </ul>

        {/* Cursor safety: while the current page is failing, LOAD MORE is
            withdrawn — advancing would skip past the page that failed.
            Retry refetches that same page, and ordinary paging returns
            once it succeeds. */}
        {query.isError ? (
          <ProfileReadFailure
            error={query.error}
            message={failureCopy}
            privateCopy={REVIEWS_HIDDEN_COPY}
            {...retryProps}
          />
        ) : (
          query.hasNextPage && (
            <div className="mt-6 flex justify-center">
              {/* 44px minimum: this is the panel's only pagination control,
                  and at 10px with no padding it was a ~13px-tall tap target.
                  The label keeps its type scale — only the hit area grows. */}
              <button
                type="button"
                onClick={() => void query.fetchNextPage()}
                disabled={query.isFetchingNextPage}
                className="bcc-mono inline-flex min-h-[44px] items-center justify-center px-4 text-bcc-text-safety hover:underline disabled:opacity-50"
                style={{ fontSize: "10px", letterSpacing: "0.18em" }}
              >
                LOAD MORE →
              </button>
            </div>
          )
        )}
      </div>
    </article>
  );
}

function Header({ total }: { total?: number }) {
  // Titled like the Standing and Facts panels beside it.
  return (
    <h3
      className="bcc-mono text-bcc-text-secondary"
      style={{ fontSize: "10px", letterSpacing: "0.2em" }}
    >
      {total === undefined ? "REVIEWS" : `${total} ${total === 1 ? "REVIEW" : "REVIEWS"}`}
    </h3>
  );
}

// ──────────────────────────────────────────────────────────────────────
// ReviewRow — compact row: grade pill, author block, body, timestamp.
// ──────────────────────────────────────────────────────────────────────

function ReviewRow({ review }: { review: CardReview }) {
  return (
    // id = the scroll target for /u/[handle]/reviews#review-{id}.
    <li id={`review-${review.id}`} className="scroll-mt-24 py-4">
      <div className="flex items-start gap-3">
        <GradePill grade={review.grade} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <AuthorRef author={review.author} />
            <span
              className="bcc-mono shrink-0 text-bcc-text-secondary"
              style={{ fontSize: "10px", letterSpacing: "0.18em" }}
            >
              {review.posted_at_label}
            </span>
          </div>
          {review.text !== "" && (
            <p className="mt-2 font-serif text-bcc-text" style={{ fontSize: "14px", lineHeight: 1.55 }}>
              {review.text}
            </p>
          )}
          {/* F-345: the reviewed party's reply + its composer/controls. */}
          <ReviewReplySection review={review} />
        </div>
      </div>
    </li>
  );
}

function GradePill({ grade }: { grade: "A" | "B" | "C" }) {
  // The shared .bcc-grade stencil box — same element the
  // profile ReviewsPanel renders, so grades read identically on
  // member and entity surfaces. (The previous per-grade color pills
  // were a panel-local invention that clashed with the site grammar.)
  return (
    <span className="bcc-grade shrink-0" aria-label={`Grade ${grade}`}>
      {grade}
    </span>
  );
}

function AuthorRef({ author }: { author: MemberSummary }) {
  const href = `/u/${author.handle}` as Route;
  const initial =
    author.display_name !== "" ? author.display_name.charAt(0).toUpperCase() : "·";

  return (
    <Link
      href={href}
      className="group inline-flex min-w-0 items-center gap-2 hover:underline"
      aria-label={`Open ${author.display_name}'s profile`}
    >
      <span className="relative inline-flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full border border-bcc-border bg-bcc-surface-raised">
        {author.avatar_url !== "" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={author.avatar_url}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <span className="bcc-stencil text-bcc-text-secondary" style={{ fontSize: "10px" }} aria-hidden>
            {initial}
          </span>
        )}
      </span>
      <span className="min-w-0">
        <span
          className="bcc-stencil block truncate text-bcc-text"
          style={{ fontSize: "14px" }}
        >
          {author.display_name}
        </span>
        <span
          className="bcc-mono block truncate text-bcc-text-safety"
          style={{ fontSize: "9px", letterSpacing: "0.18em" }}
        >
          @{author.handle.toUpperCase()}
        </span>
      </span>
    </Link>
  );
}

function EmptyState({ heading, hint }: { heading: string; hint: string }) {
  return (
    <div className="py-8 text-center">
      <h4 className="bcc-stencil text-2xl text-bcc-text">{heading}</h4>
      <p className="mt-2 font-serif text-bcc-text-secondary">{hint}</p>
    </div>
  );
}
