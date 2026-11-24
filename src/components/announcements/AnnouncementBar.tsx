"use client";

/**
 * The announcement bar — the rotating strip at the very top of the
 * validator page.
 *
 * Shows at most five active announcements, one at a time, in the order
 * the server handed them over: pinned first when one exists, then newest
 * first. The client never sorts, never re-ranks, and never rebuilds a
 * link — `links.self` is used verbatim.
 *
 * A slide carries only title, summary, date and a way through. The body
 * and the discussion live on the announcement's own page; duplicating
 * them here would make the bar a second reading surface competing with
 * the canonical one.
 *
 * ## Why rotation is this fussy
 *
 * A strip that moves on its own is an accessibility hazard in three
 * distinct ways, and each needs its own answer:
 *
 *   - **Motion.** Under `prefers-reduced-motion` there is no interval
 *     and no transform — a static first slide, not a faster animation.
 *   - **Control.** Hover and focus pausing does nothing for a touch or
 *     screen-reader user, so an explicit Pause/Resume button is
 *     required, not a nicety (WCAG 2.2.2).
 *   - **Noise.** A polite live region that fires every eight seconds
 *     would read the bar aloud forever. Automatic rotation is therefore
 *     silent (`aria-live="off"`); only a change the viewer asked for
 *     announces.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Pin, Play } from "lucide-react";
import Link from "next/link";
import type { Route } from "next";

import { PostedByLine } from "@/components/identity/PostedByLine";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { Skeleton } from "@/components/ui/Skeleton";
import { humanizeCode, isPermissionDenial } from "@/lib/api/errors";
import { formatAbsoluteDateTime, formatShortDate } from "@/lib/format";
import { ROTATOR_MAX_ITEMS } from "@/lib/api/announcement-endpoints";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { useAnnouncementRotator } from "@/hooks/useAnnouncements";
import type { Announcement } from "@/lib/api/types";
import { isTeamPost } from "@/lib/validators/team-posts";

/**
 * Who is speaking on a slide (see the note at the source line). `posted_by`
 * null or absent is the owner ("operator" = the page owner); any other value
 * is a team post, which must never read as the owner speaking (the security
 * review of trust PR 842).
 */
export const BAR_SOURCE_COPY = {
  owner: "Update from the validator operator.",
  team: "Update from the validator's team.",
} as const;

/** Contract cadence for automatic advance. */
export const ROTATE_INTERVAL_MS = 8000;

interface AnnouncementBarProps {
  pageId: number;
  /**
   * Presence of the server's announcements block. False → render
   * nothing and issue no request.
   */
  featureEnabled: boolean;
  /**
   * Hold the bar's height with a skeleton during the first read. Off at the
   * very top of the page: most validators have no announcements, so a
   * placeholder there would push the whole page down and snap it back up on
   * every visit, for nothing.
   */
  skeletonWhileLoading?: boolean;
}

export function AnnouncementBar({
  pageId,
  featureEnabled,
  skeletonWhileLoading = true,
}: AnnouncementBarProps) {
  const query = useAnnouncementRotator(pageId, { enabled: featureEnabled });
  // Drives the TRANSFORM only. The interval reads matchMedia directly
  // (below), because this hook's pre-hydration default would let one
  // frame through before it settled.
  const reducedMotion = usePrefersReducedMotion();

  /**
   * Defensive containment: the server owns the bound, but a server that
   * over-returns must not turn the bar into an endless carousel. Slice
   * WITHOUT reordering — the order is the server's answer, not ours.
   */
  const items: Announcement[] = useMemo(
    () => (query.data?.items ?? []).slice(0, ROTATOR_MAX_ITEMS),
    [query.data],
  );

  // Identity, not position, is what survives a refetch.
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  /** Set only by a viewer-initiated change, so automatic advances stay silent. */
  const [announce, setAnnounce] = useState(false);
  /** Off for one frame after a slide change, so the entry can animate. */
  const [settled, setSettled] = useState(true);

  /**
   * Resolve the index from the id every render. Keeping an index in
   * state instead would silently point at a different announcement after
   * a refetch reordered or dropped one.
   */
  const index = (() => {
    if (currentId === null) return 0;
    const found = items.findIndex((item) => item.id === currentId);
    return found === -1 ? 0 : found;
  })();

  // A refetch that drops the current announcement falls back to the
  // first rather than to a stale id or an out-of-range index.
  useEffect(() => {
    if (items.length === 0) return;
    if (currentId === null || !items.some((item) => item.id === currentId)) {
      setCurrentId(items[0]?.id ?? null);
    }
  }, [items, currentId]);

  /**
   * Nudge the incoming slide up into place. Under reduced motion this
   * never runs, so the slide simply appears — a static state, not a
   * shorter animation.
   */
  useEffect(() => {
    if (reducedMotion) {
      setSettled(true);
      return;
    }
    setSettled(false);
    const frame = window.requestAnimationFrame(() => setSettled(true));
    return () => window.cancelAnimationFrame(frame);
  }, [currentId, reducedMotion]);

  const goTo = useCallback(
    (nextIndex: number, viewerInitiated: boolean) => {
      if (items.length === 0) return;
      const wrapped = (nextIndex + items.length) % items.length;
      setCurrentId(items[wrapped]?.id ?? null);
      if (viewerInitiated) {
        // Manual navigation stops the carousel until the viewer says
        // otherwise, and is the only change worth announcing.
        setPaused(true);
        setAnnounce(true);
      }
    },
    [items],
  );

  const total = items.length;
  const canRotate = total > 1;

  /**
   * The interval.
   *
   * `usePrefersReducedMotion()` resolves AFTER mount, so consulting it
   * here would let one frame of animation through before it settled.
   * Reading matchMedia directly inside the effect closes that window —
   * the same workaround TabRail documents.
   */
  useEffect(() => {
    if (!canRotate || paused || interacting) return;

    const reduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const id = window.setInterval(() => {
      setCurrentId((prev) => {
        if (items.length === 0) return prev;
        const at = items.findIndex((item) => item.id === prev);
        const next = (at === -1 ? 0 : at + 1) % items.length;
        return items[next]?.id ?? prev;
      });
    }, ROTATE_INTERVAL_MS);

    return () => window.clearInterval(id);
  }, [canRotate, paused, interacting, items]);

  // ── Render gates ───────────────────────────────────────────────────

  // Feature absent: nothing, and the hook never fetched.
  if (!featureEnabled) return null;

  // Only a first-load failure, or a REFRESH the server refused, may
  // replace the bar. Every announcement write invalidates the rotator, and
  // a blanket `isError` meant one failed background refetch swapped the
  // announcements already showing for an error. A transient refresh
  // failure keeps them, quietly — the DiscoverPanel rule for a
  // supplementary surface: a stale bar beats a thrown-away one.
  if (query.isLoadingError || (query.isRefetchError && isPermissionDenial(query.error))) {
    // Supplementary content — a failure here degrades the bar, never the
    // profile around it.
    const copy = humanizeCode(
      query.error,
      { bcc_rate_limited: "Loading too fast — try again in a moment." },
      "Couldn't load announcements.",
    );
    return (
      <section aria-label="Announcements" className="mx-auto mt-8 max-w-[1440px] px-4 sm:px-7">
        <LoadFailure message={copy} onRetry={() => void query.refetch()} />
      </section>
    );
  }

  if (query.isPending) {
    if (!skeletonWhileLoading) return null;
    return (
      <section aria-label="Announcements" className="mx-auto mt-8 max-w-[1440px] px-4 sm:px-7">
        <Skeleton className="h-28 w-full" />
      </section>
    );
  }

  // Nothing posted: the bar is absent rather than an empty frame.
  if (total === 0) return null;

  const current = items[index];
  if (current === undefined) return null;

  const positionLabel = `Announcement ${index + 1} of ${total}: ${current.title}`;

  return (
    <section
      aria-label="Announcements"
      className="mx-auto mt-8 max-w-[1440px] px-4 sm:px-7"
      data-testid="announcement-bar"
      onMouseEnter={() => setInteracting(true)}
      onMouseLeave={() => setInteracting(false)}
      onFocus={() => setInteracting(true)}
      onBlur={() => setInteracting(false)}
      onTouchStart={() => setInteracting(true)}
    >
      {/*
        The viewport. `overflow-hidden` is what makes the upward slide a
        slide rather than a jump; under reduced motion no transform is
        applied at all, so the clip is inert.
      */}
      <div className="bcc-panel overflow-hidden">
        <div
          data-testid="announcement-slide-track"
          data-animated={reducedMotion ? "false" : "true"}
          style={
            reducedMotion
              ? undefined
              : {
                  transform: `translateY(${settled ? 0 : 16}px)`,
                  opacity: settled ? 1 : 0,
                  transition: "transform 400ms ease-out, opacity 400ms ease-out",
                }
          }
        >
          <AnnouncementSlide announcement={current} />
        </div>
      </div>

      {/*
        Position status, separate from the slide so the slide's own text
        is never duplicated into the live region.

        `off` during automatic rotation: a polite region here would read
        the bar aloud every eight seconds unprompted. It becomes polite
        only for a change the viewer asked for.
      */}
      <div
        aria-live={announce ? "polite" : "off"}
        aria-atomic="true"
        className="sr-only"
        data-testid="announcement-bar-status"
        data-live={announce ? "polite" : "off"}
      >
        {positionLabel}
      </div>

      {/* One item needs no controls — and no way to pause nothing. */}
      {canRotate && (
        <div
          className="mt-3 flex items-center justify-center gap-2"
          data-testid="announcement-bar-controls"
        >
          <BarButton
            label="Previous announcement"
            onClick={() => goTo(index - 1, true)}
          >
            <ChevronLeft size={16} strokeWidth={2} />
          </BarButton>

          <BarButton
            label={paused ? "Resume rotation" : "Pause rotation"}
            onClick={() => {
              const next = !paused;
              setPaused(next);
              // Resuming is not a content change, so it should not read
              // out a slide; pausing leaves the position readable.
              setAnnounce(next);
            }}
            pressed={paused}
          >
            {paused ? <Play size={16} strokeWidth={2} /> : <Pause size={16} strokeWidth={2} />}
          </BarButton>

          {/* Position, for the eyes. The live region above already carries
              this fact for assistive technology, so this node is
              aria-hidden — it adds no second announcement. */}
          <span
            aria-hidden
            className="bcc-mono tabular-nums px-1 text-bcc-text-secondary"
            style={{ fontSize: "11px", letterSpacing: "0.1em" }}
            data-testid="announcement-bar-position"
          >
            {index + 1} / {total}
          </span>

          <BarButton label="Next announcement" onClick={() => goTo(index + 1, true)}>
            <ChevronRight size={16} strokeWidth={2} />
          </BarButton>
        </div>
      )}
    </section>
  );
}

/**
 * One slide: title, summary, date, and the way through. Deliberately not
 * the body and not the discussion — those belong to the announcement's
 * own page, which this links to with the server's own href.
 */
function AnnouncementSlide({ announcement }: { announcement: Announcement }) {
  const { title, summary, published_at, links, is_pinned, posted_by } = announcement;
  return (
    // `max-w-3xl` caps the TEXT measure, left-aligned (no `mx-auto`), so the
    // card can span the page container without a 300-character summary
    // running the full 1440px. The card's left edge aligns with the hero and
    // the tabs; the reading measure is the one the bar already had.
    <div className="max-w-3xl px-5 py-5 sm:px-8" data-testid="announcement-slide">
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        {/*
          Was `text-safety` on this white surface: 3.39:1
          measured, under the 4.5:1 small-text bar. `text-bcc-text-secondary`
          is the same surface family and measures 7.56:1.
        */}
        <p
          className="bcc-mono text-bcc-text-secondary"
          style={{ fontSize: "10px", letterSpacing: "0.24em" }}
        >
          ANNOUNCEMENT
        </p>
        {/*
          The bar is the billboard, and it was the one surface that did not
          say an announcement is pinned — the tab already does. The icon
          sits beside the word, so the state is never carried by colour
          alone. Server ordering is untouched: this reports the flag on
          whichever row the server put first, it does not reorder anything.
        */}
        {is_pinned && (
          <span
            className="bcc-mono inline-flex items-center gap-1 text-bcc-text"
            style={{ fontSize: "10px", letterSpacing: "0.24em" }}
            data-testid="announcement-bar-pinned"
          >
            <Pin size={11} strokeWidth={2} aria-hidden />
            PINNED
          </span>
        )}
      </div>

      {/*
        WHO IS SPEAKING. The billboard carried a category ("ANNOUNCEMENT")
        but no issuer, and on a validator page that distinction carries
        weight: the same page also hosts platform-authored judgements about
        the operator — trust tier, jailed status, disputes. Without this a
        visitor cannot tell whether the notice is the operator speaking or
        BCC speaking ABOUT the operator, and the second is the one a
        sceptical visitor cares about. The page title sits far above in
        different typography and does not attach to this card.

        Two constraints on this string, both deliberate:

          1. It does NOT imply BCC endorsement. It attributes authorship and
             says nothing about whether BCC agrees with, reviewed or vouches
             for the content.
          2. It is NOT an identity-verification claim. The frontend verifies
             nothing here — the server decides who may publish
             (resolveVerifiedOperatorForPage → RESOLVED). This asserts a
             SOURCE CATEGORY, not a verified identity.

        Rendered as plain secondary text rather than a badge or pill on
        purpose: chip styling reads as a verification marker, which is
        exactly the second thing this must not become. Do not upgrade it
        into a trust signal without a separate decision.
      */}
      <p
        className="bcc-mono text-bcc-text-secondary"
        style={{ fontSize: "11px", marginBottom: "6px" }}
        data-testid="announcement-bar-source"
      >
        {isTeamPost(posted_by) ? BAR_SOURCE_COPY.team : BAR_SOURCE_COPY.owner}
      </p>

      <h3 className="bcc-stencil text-bcc-text" style={{ fontSize: "20px", lineHeight: 1.15 }}>
        {title}
      </h3>
      <p
        className="font-serif text-bcc-text-secondary"
        style={{ fontSize: "15px", lineHeight: 1.5, marginTop: "6px" }}
      >
        {summary}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        {published_at !== null && (
          <time
            dateTime={published_at}
            title={formatAbsoluteDateTime(published_at)}
            className="bcc-mono text-bcc-text-secondary"
            style={{ fontSize: "11px" }}
          >
            {formatShortDate(published_at)}
          </time>
        )}
        <PostedByLine postedBy={posted_by} surface="panel" as="span" />
        {/* The server's href, verbatim. Never reconstructed from an id. */}
        <Link
          href={links.self as Route}
          className="bcc-mono inline-flex items-center rounded-sm border border-bcc-border px-4 text-bcc-text"
          style={{ minHeight: "44px", fontSize: "11px", letterSpacing: "0.12em" }}
          data-testid="announcement-read-more"
        >
          READ MORE
        </Link>
      </div>
    </div>
  );
}

/**
 * A bar control. 44×44 because these are primary controls — the 36px
 * compact exception is for dense repeated chrome, which this is not.
 * No focus ring here: the global `:focus-visible` treatment owns that.
 */
function BarButton({
  label,
  onClick,
  pressed,
  children,
}: {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      {...(pressed === undefined ? {} : { "aria-pressed": pressed })}
      className="bcc-mono inline-flex items-center justify-center rounded-sm border border-bcc-border text-bcc-text"
      style={{ minWidth: "44px", minHeight: "44px", fontSize: "12px" }}
    >
      <span aria-hidden>{children}</span>
    </button>
  );
}
