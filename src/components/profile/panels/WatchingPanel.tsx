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
 * The title names the direction rather than saying "Roster", so the panel
 * agrees with the navigation entry that opened it; once rows are loaded it
 * carries the count.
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
 * page (24 rows) and the accumulated list grows across pages. The count
 * in the title is the server's total, not just what's loaded.
 */

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import type { Route } from "next";

import { CardGrid } from "@/components/cards/CardGrid";
import { Avatar } from "@/components/identity/Avatar";
import { useUserFollowers, useUserFollowing } from "@/hooks/useUserActivity";
import { ROSTER_TAB_COPY } from "@/lib/copy/trust-layer";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { PANEL_LOAD_MORE, PanelEmpty, PanelTitle } from "@/components/ui/PanelParts";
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
  try {
    const raw = window.localStorage.getItem(VIEW_STORAGE_KEY);
    return raw === "grid" ? "grid" : "list";
  } catch {
    // Site data blocked: reading throws.
    return "list";
  }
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
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, view);
    } catch {
      // Site data blocked or full: the choice holds until the page is left.
    }
  }, [view]);

  const toggle = <ViewToggle view={view} onChange={setView} />;

  return (
    <article className="bcc-panel">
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
        <FollowersList key={handle} handle={handle} displayName={displayName} view={view} toggle={toggle} />
      ) : (
        <FollowingList key={handle} handle={handle} displayName={displayName} view={view} toggle={toggle} />
      )}
    </article>
  );
}

// ──────────────────────────────────────────────────────────────────────
// ViewToggle — LIST | GRID switch beside the panel title.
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
              <span aria-hidden className="text-bcc-text-secondary">
                ·
              </span>
            )}
            <button
              type="button"
              onClick={() => onChange(opt.key)}
              aria-pressed={active}
              className={
                // 44px tall; only 4px wider, so the two never overlap.
                "relative transition-colors before:absolute before:-inset-x-1 before:-inset-y-3.5 before:content-[''] " +
                (active ? "text-bcc-text-safety" : "text-bcc-text-secondary hover:text-bcc-text")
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
  toggle,
}: {
  handle: string;
  displayName: string;
  view: RosterView;
  toggle: ReactNode;
}) {
  const [offset, setOffset] = useState(0);
  const query = useUserFollowers(handle, offset);
  return (
    <RosterList
      query={query}
      offset={offset}
      view={view}
      toggle={toggle}
      title={DIRECTION_HEADING.followers}
      countLabel={(n) => `${n} ${n === 1 ? "Watcher" : "Watchers"}`}
      onLoadMore={(next) => setOffset(next)}
      onRetry={() => void query.refetch()}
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
  toggle,
}: {
  handle: string;
  displayName: string;
  view: RosterView;
  toggle: ReactNode;
}) {
  const [offset, setOffset] = useState(0);
  const query = useUserFollowing(handle, offset);
  return (
    <RosterList
      query={query}
      offset={offset}
      view={view}
      toggle={toggle}
      title={DIRECTION_HEADING.following}
      countLabel={(n) => `${n} ${DIRECTION_HEADING.following}`}
      onLoadMore={(next) => setOffset(next)}
      onRetry={() => void query.refetch()}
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
  /** The list / grid switch, drawn beside the title. */
  toggle: ReactNode;
  /** The direction's name, and the same with a count once rows are loaded. */
  title: string;
  countLabel: (total: number) => string;
  onLoadMore: (nextOffset: number) => void;
  /** Refetches THIS roster's own query at the current offset. A narrow
   *  callback rather than the full query result, so followers and
   *  following cannot reach — or refetch — each other. */
  onRetry: () => void;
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

  /** Every state sits under the same title row. */
  const framed = (body: ReactNode, title: string = props.title) => (
    <>
      <div className="flex items-center justify-between gap-3">
        <PanelTitle>{title}</PanelTitle>
        {props.toggle}
      </div>
      {body}
    </>
  );

  // The owner's WHOLE profile is private (v1.91 `profile_private`). Checked
  // first, as the server does, so a private profile never reveals whether
  // its follow lists are also hidden — and it wins over rows already read.
  if (query.isError && isProfilePrivate(queryError)) {
    return framed(<ProfilePrivateNotice />);
  }

  // Privacy branch — 403 bcc_permission_denied means the target has
  // watching_hidden on. Render the private empty-state, not a failure.
  if (query.isError && queryError !== null && queryError.code === "bcc_permission_denied") {
    return framed(
      <PanelEmpty
        heading={props.privateHeading}
        hint="This is a per-member setting — the owner controls visibility from their profile preferences."
      />,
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
    return framed(<LoadFailure message={failureCopy} onRetry={props.onRetry} />);
  }

  if (query.isPending && accumulated.length === 0) {
    return framed(
      <div className="py-8 text-center">
        <p className="bcc-mono text-bcc-text-secondary">Loading…</p>
      </div>,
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
    return framed(<PanelEmpty heading={props.emptyHeading} hint={props.emptyHint} />);
  }

  const hasMore = page !== undefined && page.pagination.has_more;
  const nextOffset =
    page !== undefined ? page.pagination.offset + page.items.length : offset;

  return framed(
    <div className="mt-3">
      {props.view === "grid" ? (
        // Grid view reuses the shared CardGrid (the same CardFactory
        // trading card the /members directory + entity watchers panel
        // render) so the roster reads as a slice of that surface. Same
        // flip mechanic, same trust-dossier back face — no parallel card
        // implementation.
        <CardGrid cards={accumulated} />
      ) : (
        <ul className="divide-y divide-bcc-border border-t border-bcc-border">
          {accumulated.map((card) => (
            <MemberRow key={card.id} card={card} />
          ))}
        </ul>
      )}

      {/* Cursor safety: LOAD MORE is withdrawn while this offset is
          failing — advancing would skip the offset that failed. Retry
          refetches that same offset; paging resumes once it succeeds. */}
      {failed ? (
        <LoadFailure message={failureCopy} onRetry={props.onRetry} />
      ) : (
        hasMore && (
          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => props.onLoadMore(nextOffset)}
              className={PANEL_LOAD_MORE}
            >
              LOAD MORE
            </button>
          </div>
        )
      )}
    </div>,
    props.countLabel(page?.pagination.total ?? accumulated.length),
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
        className="group flex items-center gap-3 py-3 transition-colors hover:bg-bcc-surface-hover"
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
          <span className="bcc-stencil block truncate text-bcc-text" style={{ fontSize: "16px" }}>
            {card.name}
          </span>
          <span
            className="bcc-mono block truncate text-bcc-text-secondary"
            style={{ fontSize: "10px", letterSpacing: "0.18em" }}
          >
            @{displayHandle(card.handle).toUpperCase()}
          </span>
        </span>

        {hasRank && (
          <span
            className="bcc-mono shrink-0 rounded-full border border-bcc-border bg-bcc-surface-raised px-2 py-0.5 text-bcc-text"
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
