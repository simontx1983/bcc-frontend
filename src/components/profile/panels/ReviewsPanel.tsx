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
 * Lazy-fetches via useUserReviews on mount.
 */

import { type ReactNode, useState } from "react";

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
  const query = useUserReviews(handle);

  if (query.isPending) {
    return (
      <article className="bcc-panel">
        <Header />
        <div className="py-8 text-center">
          <p className="bcc-mono text-bcc-text-secondary">Loading reviews…</p>
        </div>
      </article>
    );
  }

  const failure = query.isError ? (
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
    return (
      <article className="bcc-panel">
        <Header />
        {failure}
      </article>
    );
  }

  // A failed REFRESH keeps what loaded; the recovery sits under the header.
  const notice = query.isRefetchError ? <div>{failure}</div> : null;

  if (query.data.hidden) {
    return (
      <article className="bcc-panel">
        <Header />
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
      </article>
    );
  }

  return <ReviewsPanelStatic reviews={query.data.items} notice={notice} isSelf={isSelf} />;
}

// ──────────────────────────────────────────────────────────────────────
// Static variant — renders an array. Both header + list + empty
// states live here so the live variant can fall through cleanly.
// ──────────────────────────────────────────────────────────────────────

function ReviewsPanelStatic({
  reviews,
  notice,
  isSelf,
}: {
  reviews: MemberReview[];
  isSelf: boolean;
  /** A failed-refresh notice. While present, the empty state is withheld:
   *  "no reviews" is a claim a failed read does not support. */
  notice: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded
    ? reviews
    : reviews.slice(0, INITIAL_VISIBLE_REVIEWS);
  const hiddenCount = Math.max(0, reviews.length - INITIAL_VISIBLE_REVIEWS);
  const showCap = hiddenCount > 0 && !expanded;

  return (
    <article className="bcc-panel">
      <Header />
      {notice}

      {reviews.length === 0 ? (
        notice === null ? <ReviewsEmpty isSelf={isSelf} /> : null
      ) : (
        <ul className="mt-3 border-t border-bcc-border">
          {visible.map((review) => (
            <li
              key={review.id}
              className="grid grid-cols-[62px_1fr] gap-4 border-b border-bcc-border py-4 last:border-b-0 last:pb-0"
            >
              <span className="bcc-grade">{review.grade}</span>
              <div>
                <div
                  className="bcc-mono text-bcc-text-secondary"
                  style={{ fontSize: "9px", letterSpacing: "0.18em", marginBottom: "2px" }}
                >
                  {review.scope_label}
                </div>
                <div
                  className="bcc-stencil text-bcc-text"
                  style={{ fontSize: "17px", letterSpacing: "0.02em", lineHeight: 1.1 }}
                >
                  {review.subject}
                </div>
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
                <div
                  className="bcc-mono mt-2 flex flex-wrap gap-3 text-bcc-text-secondary"
                  style={{ fontSize: "9px", letterSpacing: "0.14em" }}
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
                onClick={() => setExpanded(true)}
                className="bcc-mono text-bcc-text-safety hover:underline"
                style={{ fontSize: "10px", letterSpacing: "0.18em" }}
                aria-expanded={false}
              >
                SHOW {hiddenCount} MORE →
              </button>
            </li>
          )}
        </ul>
      )}
    </article>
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
        {isSelf ? "You haven’t written a review yet" : "No reviews written yet"}
      </h4>
      <p className="mt-2 font-serif text-bcc-text-secondary">
        {isSelf ? "Your reviews will show up here." : "Their reviews will show up here."}
      </p>
    </div>
  );
}
