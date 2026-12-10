"use client";

/**
 * WatchingPanel — one direction of the PeepSo follow graph.
 *
 *   WATCHERS  (`direction="followers"`) — people who follow this member.
 *             Maps to PeepSo's `/profile/{handle}/followers/` view.
 *
 *   WATCHING  (`direction="following"`) — people this member follows.
 *             Maps to `/profile/{handle}/followers/following`.
 *
 * Labels were "Being Watched" / "Keeping Tabs" until the profile IA pass;
 * the direction is unchanged, only the wording. Strings live in
 * ROSTER_TAB_COPY so the tab and its documentation cannot drift.
 *
 * ## The sub-tab strip moved out
 *
 * Both directions used to be sub-tabs of a single "Roster" tab, selected by
 * local state. The profile regrouping (11 top-level tabs → 5) FLATTENED them
 * into first-class leaves of the Network group, so the strip lives one level
 * up and this component renders the one direction it is handed.
 *
 * `?tab=watching` is Watchers — exactly where that link already landed, since
 * `followers` was this panel's default sub-tab. `?tab=following` is new: the
 * outgoing direction previously had no URL at all, so it could not be linked
 * to and a refresh dropped the reader back on Watchers.
 *
 * The header now names the direction rather than saying "Roster", so the
 * panel agrees with the navigation entry that opened it.
 *
 * Rows render in a compact list shape (avatar + name + handle + rank
 * chip) — same member `Card` payload the /members directory uses, just
 * denser. Clicking a row navigates to that user's profile.
 *
 * Privacy: when the target has `watching_hidden` set and the viewer
 * isn't the owner, the endpoint responds 403 `bcc_permission_denied`.
 * We branch on `err.code` to render the "private" empty-state rather
 * than a generic failure (§Phase γ error-doctrine: branch on code,
 * never message).
 *
 * Pagination: simple "Load More" — offset increments by the default
 * page (24 rows) and the accumulated list grows across pages. Total
 * is rendered on the sub-tab strip so the count visible at the top
 * always reflects the full graph size (not just what's loaded).
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Route } from "next";

import { CardGrid } from "@/components/cards/CardGrid";
import { Avatar } from "@/components/identity/Avatar";
import { useUserFollowers, useUserFollowing } from "@/hooks/useUserActivity";
import { ROSTER_TAB_COPY } from "@/lib/copy/trust-layer";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { humanizeCode, isProfilePrivate } from "@/lib/api/errors";
import { ProfilePrivateNotice } from "@/components/profile/ProfilePrivateNotice";
import type { BccApiError, Card, UserFollowsResponse } from "@/lib/api/types";
import { displayHandle } from "@/lib/format";

/** Which side of the follow graph this panel renders. */
export type RosterDirection = "followers" | "following";

interface WatchingPanelProps {
  handle: string;
  displayName: string;
  direction: RosterDirection;
}

type RosterView = "list" | "grid";

const VIEW_STORAGE_KEY = "bcc:roster-view";

/**
 * Persist the view choice across panel mounts + handle navigations.
 * Server-rendered first paint can't read localStorage, so we hydrate
 * the toggle from the default ("list") and overwrite on mount — the
 * brief mismatch is invisible to users with `prefers-reduced-motion`
 * since both renderers are sync.
 */
function readStoredView(): RosterView {
  if (typeof window === "undefined") {
    return "list";
  }
  const raw = window.localStorage.getItem(VIEW_STORAGE_KEY);
  return raw === "grid" ? "grid" : "list";
}

/**
 * Direction → heading. "Being Watched" / "Keeping Tabs" made the reader work
 * out which direction each meant. Direction is unchanged and verified against
 * the hooks below: `followers` → useUserFollowers (people watching this
 * operator), `following` → useUserFollowing (people this operator watches).
 */
const DIRECTION_HEADING: Record<RosterDirection, string> = {
  followers: ROSTER_TAB_COPY.followers,
  following: ROSTER_TAB_COPY.following,
};

export function WatchingPanel({ handle, displayName, direction }: WatchingPanelProps) {
  // Start with the default ("list") to keep SSR + first-render
  // deterministic; rehydrate from localStorage on mount. The toggle
  // applies to both sub-tabs so a viewer who prefers cards keeps
  // cards as they flip between followers/following.
  const [view, setView] = useState<RosterView>("list");
  useEffect(() => {
    setView(readStoredView());
  }, []);
  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(VIEW_STORAGE_KEY, view);
  }, [view]);

  return (
    <article className="bcc-paper">
      <header className="bcc-paper-head">
        <h3
          className="bcc-stencil"
          style={{ fontSize: "16px", letterSpacing: "0.18em" }}
        >
          {DIRECTION_HEADING[direction]}
        </h3>
        <ViewToggle view={view} onChange={setView} />
      </header>

      {/* `key={handle}` remounts the list when the profile identity changes.
          Without it the offset and the accumulated rows survive the move:
          /u/ada paged to 4 rows, then /u/bo rendered ADA's four, and because
          `seenOffset` still equalled `offset` the new profile's page was
          never appended. Same element type in the same slot, so React reuses
          the instance — switching DIRECTION already remounted, because
          FollowersList and FollowingList are different types, but changing
          handle never did. Pre-existing; the flattening did not cause it and
          does not excuse it. */}
      {direction === "followers" ? (
        <FollowersList key={handle} handle={handle} displayName={displayName} view={view} />
      ) : (
        <FollowingList key={handle} handle={handle} displayName={displayName} view={view} />
      )}
    </article>
  );
}

// ──────────────────────────────────────────────────────────────────────
// ViewToggle — LIST | GRID switch in the panel header. Mirrors the
// stencil/mono treatment of "+ ADD PHOTO" so the chrome reads the
// same as the sibling panels.
// ──────────────────────────────────────────────────────────────────────

function ViewToggle({
  view,
  onChange,
}: {
  view: RosterView;
  onChange: (next: RosterView) => void;
}) {
  const options: ReadonlyArray<{ key: RosterView; label: string }> = [
    { key: "list", label: "List" },
    { key: "grid", label: "Grid" },
  ];

  return (
    <div
      role="group"
      aria-label="Roster view"
      className="bcc-mono flex items-center gap-1"
      style={{ fontSize: "10px", letterSpacing: "0.18em" }}
    >
      {options.map((opt, i) => {
        const active = view === opt.key;
        return (
          <span key={opt.key} className="flex items-center gap-1">
            {i > 0 && (
              <span aria-hidden className="text-cardstock-deep/60">
                ·
              </span>
            )}
            <button
              type="button"
              onClick={() => onChange(opt.key)}
              aria-pressed={active}
              className={
                "transition-colors " +
                (active ? "text-bcc-text-safety" : "text-cardstock-deep hover:text-cardstock")
              }
            >
              {opt.label.toUpperCase()}
            </button>
          </span>
        );
      })}
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────
// FollowersList / FollowingList — thin wrappers around RosterList that
// pin the right hook + the right empty-state copy.
// ──────────────────────────────────────────────────────────────────────

function FollowersList({
  handle,
  displayName,
  view,
}: {
  handle: string;
  displayName: string;
  view: RosterView;
}) {
  const [offset, setOffset] = useState(0);
  const query = useUserFollowers(handle, offset);
  return (
    <RosterList
      query={query}
      offset={offset}
      view={view}
      onLoadMore={(next) => setOffset(next)}
      onRetry={() => void query.refetch()}
      emptyKicker="NO WATCHERS"
      emptyHeading="Nobody is watching yet."
      emptyHint={`${displayName} hasn't picked up watchers yet — the watchers list grows when other members start tracking them.`}
      privateHeading={`${displayName} keeps their watchers private.`}
    />
  );
}

function FollowingList({
  handle,
  displayName,
  view,
}: {
  handle: string;
  displayName: string;
  view: RosterView;
}) {
  const [offset, setOffset] = useState(0);
  const query = useUserFollowing(handle, offset);
  return (
    <RosterList
      query={query}
      offset={offset}
      view={view}
      onLoadMore={(next) => setOffset(next)}
      onRetry={() => void query.refetch()}
      emptyKicker="NO ONE ON FILE"
      emptyHeading={`${displayName} isn't keeping tabs on anyone.`}
      emptyHint="When this member watches somebody on the floor, that person shows up here."
      privateHeading={`${displayName} keeps their watching list private.`}
    />
  );
}

// ──────────────────────────────────────────────────────────────────────
// RosterList — paginated member-Card list with three empty branches
// (loading / privacy-denied / no-data) and a Load More CTA.
// ──────────────────────────────────────────────────────────────────────

interface RosterListProps {
  query: {
    isPending: boolean;
    isError: boolean;
    error: BccApiError | null;
    data: UserFollowsResponse | undefined;
  };
  offset: number;
  view: RosterView;
  onLoadMore: (nextOffset: number) => void;
  /** Refetches THIS roster's own query at the current offset. A narrow
   *  callback rather than the full query result, so followers and
   *  following cannot reach — or refetch — each other. */
  onRetry: () => void;
  emptyKicker: string;
  emptyHeading: string;
  emptyHint: string;
  privateHeading: string;
}

function RosterList(props: RosterListProps) {
  // useState-cached accumulator: each Load More appends the new page
  // to `accumulated`. Resetting offset to 0 (e.g. sub-tab switch) is
  // handled by the wrapper re-mounting this component, so we don't
  // need to track the reset boundary here.
  const [accumulated, setAccumulated] = useState<Card[]>([]);
  const [seenOffset, setSeenOffset] = useState<number | null>(null);

  const { query, offset } = props;
  const queryError = query.error;

  // The owner's WHOLE profile is private (v1.91 `profile_private`). Checked
  // first, as the server does, so a private profile never reveals whether
  // its follow lists are also hidden — and it wins over rows already read.
  if (query.isError && isProfilePrivate(queryError)) {
    return <ProfilePrivateNotice surface="paper" />;
  }

  // Privacy branch — 403 bcc_permission_denied means the target has
  // watching_hidden on. Render the private empty-state, not a failure.
  if (query.isError && queryError !== null && queryError.code === "bcc_permission_denied") {
    return (
      <EmptyState
        kicker="PRIVATE"
        heading={props.privateHeading}
        hint="This is a per-member setting — the owner controls visibility from their profile preferences."
      />
    );
  }

  const failed = query.isError && queryError !== null;
  // §γ — copy is keyed on err.code; never render err.message.
  const failureCopy = humanizeCode(
    queryError,
    {
      bcc_unauthorized: "Sign in to see this list.",
      bcc_rate_limited: "Loading too fast — give it a moment and try again.",
      bcc_unavailable: "This list is temporarily unavailable. Try again shortly.",
    },
    "Couldn't load this list. Try again in a moment.",
  );

  // Whole-body failure ONLY with nothing accumulated. A failed LOAD MORE
  // keeps the members already read; that case is handled at the foot of
  // the list below.
  if (failed && accumulated.length === 0) {
    return (
      <LoadFailure
        surface="paper"
        message={failureCopy}
        onRetry={props.onRetry}
      />
    );
  }

  if (query.isPending && accumulated.length === 0) {
    return (
      <div className="px-8 py-12">
        <p className="bcc-mono text-ink-soft">Loading…</p>
      </div>
    );
  }

  const page = query.data;
  if (page === undefined && accumulated.length === 0) {
    return null;
  }

  // Append-on-paginate: capture each page's items once and accumulate.
  // Cheaper than a useEffect for an interactive Load More that drives
  // the offset deterministically.
  // `seenOffset` stays authoritative: a failed offset never records
  // itself, so a retry appends exactly that offset — no duplicate, no skip.
  if (page !== undefined && seenOffset !== offset) {
    if (offset === 0) {
      setAccumulated(page.items);
    } else {
      setAccumulated((prev) => [...prev, ...page.items]);
    }
    setSeenOffset(offset);
  }

  if (!failed && accumulated.length === 0) {
    return (
      <EmptyState
        kicker={props.emptyKicker}
        heading={props.emptyHeading}
        hint={props.emptyHint}
      />
    );
  }

  const hasMore = page !== undefined && page.pagination.has_more;
  const nextOffset =
    page !== undefined ? page.pagination.offset + page.items.length : offset;

  return (
    <div className="px-5 py-5">
      <p
        className="bcc-mono mb-3 text-ink-soft"
        style={{ fontSize: "10px", letterSpacing: "0.24em" }}
      >
        {page?.pagination.total ?? accumulated.length} ON FILE
      </p>

      {props.view === "grid" ? (
        // Grid view reuses the shared CardGrid (the same CardFactory
        // trading card the /members directory + entity watchers panel
        // render) so the roster reads as a slice of that surface. Same
        // flip mechanic, same trust-dossier back face — no parallel card
        // implementation.
        <CardGrid cards={accumulated} />
      ) : (
        <ul className="divide-y divide-ink/10 border-y border-ink/10">
          {accumulated.map((card) => (
            <MemberRow key={card.id} card={card} />
          ))}
        </ul>
      )}

      {/* Cursor safety: LOAD MORE is withdrawn while this offset is
          failing — advancing would skip the offset that failed. Retry
          refetches that same offset; paging resumes once it succeeds. */}
      {failed ? (
        <LoadFailure
          surface="paper"
          message={failureCopy}
          onRetry={props.onRetry}
        />
      ) : (
        hasMore && (
          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => props.onLoadMore(nextOffset)}
              className="bcc-mono border border-ink/30 bg-cardstock px-4 py-2 text-ink"
              style={{ fontSize: "10px", letterSpacing: "0.18em" }}
            >
              LOAD MORE
            </button>
          </div>
        )
      )}
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────
// MemberRow — compact roster row: avatar + display_name + handle on
// the left, rank chip on the right. Whole row clickable to /u/{handle}.
// ──────────────────────────────────────────────────────────────────────

function MemberRow({ card }: { card: Card }) {
  const href = `/u/${card.handle}` as Route;
  // rank_label is `string | null` at the Card level (`""` on a member
  // with no awarded rank, `null` on page kinds). Guard both so the chip
  // only renders when there's a real rank to show.
  const rankLabel = card.rank_label;
  const hasRank = rankLabel !== null && rankLabel !== "";

  return (
    <li>
      <Link
        href={href}
        className="group flex items-center gap-3 py-3 transition-colors hover:bg-ink/[0.03]"
        aria-label={`Open ${card.name}'s profile`}
      >
        <Avatar
          avatarUrl={card.crest.image_url}
          avatarFallbackUrl={card.crest.image_fallback_url}
          handle={card.handle}
          displayName={card.name}
          size="md"
          variant="rounded"
          tier={card.reputation_tier}
        />

        <span className="min-w-0 flex-1">
          <span className="bcc-stencil block truncate text-ink" style={{ fontSize: "16px" }}>
            {card.name}
          </span>
          <span
            className="bcc-mono block truncate text-ink-soft"
            style={{ fontSize: "10px", letterSpacing: "0.18em" }}
          >
            @{displayHandle(card.handle).toUpperCase()}
          </span>
        </span>

        {hasRank && (
          <span
            className="bcc-mono shrink-0 border border-ink/30 bg-cardstock px-2 py-0.5 text-ink"
            style={{ fontSize: "9px", letterSpacing: "0.18em" }}
            aria-label={`Rank: ${rankLabel}`}
          >
            {rankLabel.toUpperCase()}
          </span>
        )}
      </Link>
    </li>
  );
}

// ──────────────────────────────────────────────────────────────────────
// EmptyState — shared empty / privacy frame, matches the rest of the
// brutalist empty states in this file.
// ──────────────────────────────────────────────────────────────────────

function EmptyState({
  kicker,
  heading,
  hint,
}: {
  kicker: string;
  heading: string;
  hint: string;
}) {
  return (
    <div className="px-8 py-12">
      <p
        className="bcc-mono mb-3 text-bcc-text-safety"
        style={{ fontSize: "10px", letterSpacing: "0.24em" }}
      >
        {kicker}
      </p>
      <h4
        className="bcc-stencil text-ink"
        style={{ fontSize: "26px", letterSpacing: "0.02em", lineHeight: 1.05 }}
      >
        {heading}
      </h4>
      <p
        className="font-serif italic text-ink-soft"
        style={{ fontSize: "16px", lineHeight: 1.5, maxWidth: "560px", marginTop: "10px" }}
      >
        {hint}
      </p>
    </div>
  );
}