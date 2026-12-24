"use client";

/**
 * ReviewsPanel — theme panel listing the member's WRITTEN reviews
 * (the "Written" tab since the v1.48 split; received reviews live on
 * the sibling Reviews tab via CardReviewsPanel kind="user_profile").
 * Letter-grade boxes anchor each row; subject + scope + line-clamped
 * preview body to the right.
 *
 * Member-target rows carry scope_label MEMBER and may have an empty
 * subject_handle (handle-less account) — the ON @… link is suppressed
 * rather than rendering a bare "ON @".
 *
 * Lazy-fetches via useUserReviews on mount, twenty at a time.
 */

import type { Route } from "next";
import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { usePanelPager, usePanelPaging } from "@/components/profile/panels/panel-paging";
import { PANEL_LOAD_MORE } from "@/components/ui/PanelParts";
import { useUserReviews } from "@/hooks/useUserActivity";
import { ProfileReadFailure } from "@/components/profile/ProfilePrivateNotice";
import { humanizeCode, isPermissionDenial } from "@/lib/api/errors";
import { ReviewReplyView } from "@/components/review/ReviewReplyView";
import type { MemberReview } from "@/lib/api/types";

interface ReviewsPanelProps {
  handle: string;
  /** The viewer is looking at their own profile. */
  isSelf?: boolean;
}

/** Initial visible row count before the SHOW MORE cap reveals the rest.
 *  Per the 2026-05-14 UX review — 10+ identical rows render as visual
 *  noise; capping at 5 with an explicit expand affordance lets the
 *  scanning eye breathe before committing to read more. */
const INITIAL_VISIBLE_REVIEWS = 5;

export function ReviewsPanel({ handle, isSelf = false }: ReviewsPanelProps) {
  const paging = usePanelPaging(handle);
  const query = useUserReviews(handle, paging.page);
  const { topRef, isBusy, pager } = usePanelPager(paging, query);
  const [expanded, setExpanded] = useState(false);
  // NEXT would step over the rows still folded away on this page.
  const isFolded = !expanded && (query.data?.items.length ?? 0) > INITIAL_VISIBLE_REVIEWS;

  // One frame for every state, so the page buttons keep their place in it,
  // and with it the focus.
  const frame = (body: ReactNode) => (
    <article ref={topRef} tabIndex={-1} className="bcc-panel scroll-mt-24">
      <Header />
      {body}
      {isFolded ? null : pager}
    </article>
  );
  const loading = (
    <div className="py-8 text-center">
      <p className="bcc-mono text-bcc-text-secondary">Loading reviews…</p>
    </div>
  );

  if (query.isPending) return frame(loading);

  // No rows although the server counts some on this page: a read that went
  // wrong on its side, not a member without reviews.
  const missing = query.data?.items.length === 0 && query.data.pagination.total > 0;
  const failure = query.isError || missing ? (
    <ProfileReadFailure
      error={query.error}
      /* §γ — copy is keyed on err.code; never render err.message. */
      message={humanizeCode(
        query.error,
        {
          bcc_unauthorized: "Sign in to read reviews.",
          bcc_rate_limited: "Loading too fast — give it a moment and try again.",
          bcc_unavailable: "Reviews are temporarily unavailable. Try again shortly.",
        },
        "Couldn't load reviews. Try again in a moment.",
      )}
      onRetry={() => void query.refetch()}
    />
  ) : null;

  // Only a first-load failure, or a REFRESH the server refused, may
  // replace the panel. A blanket `isError` was also true when a background
  // refresh failed with the reviews already on screen, and erased them. A
  // refused refresh keeps the old whole-panel state rather than stale rows.
  if (query.isLoadingError || (query.isRefetchError && isPermissionDenial(query.error))) {
    return frame(failure);
  }
  // The rows are of the page before; without any there is nothing to keep.
  if (missing) return frame(isBusy ? loading : failure);

  // A failed REFRESH keeps what loaded; the recovery sits under the header.
  const notice = query.isRefetchError ? <div>{failure}</div> : null;

  if (query.data.hidden) {
    return frame(
      <>
        {notice}
        <div className="py-8 text-center">
          <p
            className="bcc-mono mb-3 text-bcc-text-safety"
            style={{ fontSize: "10px", letterSpacing: "0.24em" }}
          >
            PRIVATE
          </p>
          <h4
            className="bcc-stencil text-2xl text-bcc-text"
          >
            Reviews are hidden.
          </h4>
          <p className="mt-2 font-serif text-bcc-text-secondary">
            This member has chosen to keep their reviews off the public
            page. Their grades still inform the trust system.
          </p>
        </div>
      </>,
    );
  }

  return frame(
    <ReviewsPanelStatic
      reviews={query.data.items}
      notice={notice}
      isSelf={isSelf}
      isBusy={isBusy}
      expanded={expanded}
      onExpand={() => setExpanded(true)}
    />,
  );
}

// ──────────────────────────────────────────────────────────────────────
// Static variant — renders an array. Both header + list + empty
// states live here so the live variant can fall through cleanly.
// ──────────────────────────────────────────────────────────────────────

function ReviewsPanelStatic({
  reviews,
  notice,
  isSelf,
  isBusy,
  expanded,
  onExpand,
}: {
  reviews: MemberReview[];
  isSelf: boolean;
  /** Another page is on its way; these rows are of the one before. */
  isBusy: boolean;
  /** Every row of a page shows, not only the first five. */
  expanded: boolean;
  onExpand: () => void;
  /** A failed-refresh notice. While present, the empty state is withheld:
   *  "no reviews" is a claim a failed read does not support. */
  notice: ReactNode;
}) {
  // SHOW MORE goes away when pressed, so the focus goes to the first row it
  // brought. Only then: these rows also mount already unfolded, after a page
  // that failed and was tried again.
  const firstUnfolded = useRef<HTMLLIElement>(null);
  const pressed = useRef(false);
  useEffect(() => {
    if (!expanded || !pressed.current) return;
    pressed.current = false;
    firstUnfolded.current?.focus({ preventScroll: true });
  }, [expanded]);

  const visible = expanded
    ? reviews
    : reviews.slice(0, INITIAL_VISIBLE_REVIEWS);
  const hiddenCount = Math.max(0, reviews.length - INITIAL_VISIBLE_REVIEWS);
  const showCap = hiddenCount > 0 && !expanded;

  return (
    <>
      {notice}

      {reviews.length === 0 ? (
        notice === null ? <ReviewsEmpty isSelf={isSelf} /> : null
      ) : (
        <ul
          aria-busy={isBusy || undefined}
          className={`mt-3 border-t border-bcc-border${isBusy ? " opacity-60" : ""}`}
        >
          {visible.map((review, at) => (
            <li
              key={review.id}
              {...(at === INITIAL_VISIBLE_REVIEWS ? { ref: firstUnfolded, tabIndex: -1 } : {})}
              className="grid grid-cols-[62px_1fr] gap-4 border-b border-bcc-border py-4 last:border-b-0 last:pb-0"
            >
              <span className="bcc-grade">{review.grade}</span>
              <div>
                <div
                  className="bcc-mono text-bcc-text-secondary"
                  style={{ fontSize: "10px", letterSpacing: "0.18em", marginBottom: "2px" }}
                >
                  {review.scope_label}
                </div>
                <div
                  className="bcc-stencil text-bcc-text"
                  style={{ fontSize: "17px", letterSpacing: "0.02em", lineHeight: 1.1 }}
                >
                  {/* Only a member's address follows from the row. For a
                      page the server doesn't say which kind it is. */}
                  {review.scope_label === "MEMBER" && review.subject_handle !== "" ? (
                    <Link
                      href={`/u/${encodeURIComponent(review.subject_handle)}` as Route}
                      className={`${HIT_AREA_44} hover:underline`}
                    >
                      {review.subject}
                    </Link>
                  ) : (
                    review.subject
                  )}
                </div>
                {review.text !== "" && (
                  <p
                    className="font-serif italic text-bcc-text"
                    style={{
                      fontSize: "13.5px",
                      lineHeight: 1.45,
                      marginTop: "6px",
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                    }}
                  >
                    &ldquo;{review.text}&rdquo;
                  </p>
                )}
                <div
                  className="bcc-mono mt-2 flex flex-wrap gap-3 text-bcc-text-secondary"
                  style={{ fontSize: "10px", letterSpacing: "0.14em" }}
                >
                  {review.subject_handle !== "" && (
                    <span>
                      ON <strong className="text-bcc-text-safety" style={{ fontWeight: 500 }}>@{review.subject_handle}</strong>
                    </span>
                  )}
                  <span>{review.subject_handle !== "" ? "· " : ""}{review.posted_at_label}</span>
                </div>
                {/* F-345: the reviewed party's reply, read-only here. */}
                {review.reply != null && <ReviewReplyView reply={review.reply} />}
              </div>
            </li>
          ))}
          {showCap && (
            <li className="border-t border-bcc-border pt-3 text-center">
              <button
                type="button"
                onClick={() => {
                  pressed.current = true;
                  onExpand();
                }}
                className={PANEL_LOAD_MORE}
                aria-expanded={false}
              >
                SHOW {hiddenCount} MORE →
              </button>
            </li>
          )}
        </ul>
      )}
    </>
  );
}

function Header() {
  return (
    <h3
      className="bcc-mono text-bcc-text-secondary"
      style={{ fontSize: "10px", letterSpacing: "0.2em" }}
    >
      REVIEWS WRITTEN · MOST RECENT FIRST
    </h3>
  );
}

function ReviewsEmpty({ isSelf }: { isSelf: boolean }) {
  return (
    <div className="py-8 text-center">
      <h4 className="bcc-stencil text-2xl text-bcc-text">
        No reviews written yet
      </h4>
      <p className="mt-2 font-serif text-bcc-text-secondary">
        {isSelf ? "Your reviews will show up here." : "Their reviews will show up here."}
      </p>
    </div>
  );
}
