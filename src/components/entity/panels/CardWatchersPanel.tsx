"use client";

/**
 * CardWatchersPanel — entity-profile Watchers tab content.
 *
 * Paginated list of users watching/pulling this entity. Mirrors
 * WatchingPanel's list+grid toggle (same localStorage key shared across
 * roster surfaces — picking GRID on /u sticks for /v too).
 *
 * The card's number and this list can differ. A page without an owner gets
 * an empty list whoever watches it (the list is the owner's followers), and
 * a member with a private profile is counted but not listed. So "no one is
 * watching" is said only when the card counts 0; where names are missing the
 * panel says how many there are, and gives a reason only without an owner,
 * the one case it can tell apart. A card without a number: no number here.
 *
 * Pagination is `useInfiniteQuery`. The previous version accumulated rows in
 * this component while `Body` decided during ITS render that a new page had
 * arrived — so the child set parent state mid-render and React warned
 * "Cannot update a component (`CardWatchersPanel`) while rendering a
 * different component (`Body`)". The page list lives in TanStack now, and
 * `Body` only reads it.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Route } from "next";

import { CardGrid } from "@/components/cards/CardGrid";
import { Avatar } from "@/components/identity/Avatar";
import { PANEL_LOAD_MORE, PanelEmpty, PanelTitle } from "@/components/ui/PanelParts";
import { CARD_WATCHERS_QUERY_KEY_ROOT, useCardWatchers } from "@/hooks/useCardTabs";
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
import { humanizeCode, isPermissionDenial } from "@/lib/api/errors";
import type { Card, EntityCardKind } from "@/lib/api/types";
import { displayHandle, pluralize } from "@/lib/format";

interface CardWatchersPanelProps {
  kind: EntityCardKind;
  cardId: number;
  cardName: string;
  isClaimed: boolean;
  /** The page can be claimed. No other page may read as if it could. */
  claimable?: boolean;
  /** The card's own watcher count. Undefined when the card carries none. */
  watcherCount?: number | undefined;
  /** The page has no owner, so its list is empty whoever watches it. */
  ownerless?: boolean;
}

type RosterView = "list" | "grid";

const VIEW_STORAGE_KEY = "bcc:roster-view";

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

/** Shown once the server has withdrawn permission to read this roster. */
const WATCHERS_WITHDRAWN_COPY = "You can’t see who is watching this card.";

/**
 * F-26 (bcc-trust #547): the page OWNER's profile is not viewable by this
 * viewer (private, members/friends-only or suspended), so neither is the
 * list of who watches their page. The owner's choice, not a failure: the
 * calm private state, never an alert, never a Retry. Worded so it holds
 * for every one of those reasons, not just "private".
 */
const WATCHERS_HIDDEN_COPY: PrivateNoticeCopy = {
  heading: "Watchers are hidden.",
  detail: "This page’s owner keeps their profile out of view, and the watcher list with it.",
};

/**
 * The denial gate. Owns no query, so latching it unmounts the panel below
 * — which is what makes removing the cache entry safe. See
 * `lib/api/resource-denial`.
 */
export function CardWatchersPanel(props: CardWatchersPanelProps) {
  const gate = useDenialGate([...CARD_WATCHERS_QUERY_KEY_ROOT, props.kind, props.cardId]);

  if (gate.withdrawn) {
    return (
      <article className="bcc-panel">
        <PanelTitle>Watchers</PanelTitle>
        <ProfileReadFailure
          error={gate.cause}
          message={WATCHERS_WITHDRAWN_COPY}
          privateCopy={WATCHERS_HIDDEN_COPY}
        />
      </article>
    );
  }

  return <CardWatchersPanelData {...props} onDenied={gate.withdraw} />;
}

function CardWatchersPanelData({
  kind,
  cardId,
  cardName,
  isClaimed,
  claimable = false,
  watcherCount,
  ownerless = false,
  onDenied,
}: CardWatchersPanelProps & { onDenied: (cause?: unknown) => void }) {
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

  const query = useCardWatchers(kind, cardId);

  // A denied REFRESH of the roster already on screen withdraws it. A denied
  // next offset does not — it says nothing about the rows already served.
  useReportDenial(
    shouldWithdrawOnDenial(query.error, query.isRefetchError, query.data !== undefined),
    onDenied,
    query.error,
  );

  // Pages in fetch order; TanStack appends only on success, so a failed LOAD
  // MORE leaves this exactly as it was.
  //
  // De-duplicated because offset pagination addresses a moving list: someone
  // gaining a watcher between offset 0 and offset 24 shifts the window and
  // repeats a row. The cursor is still driven by the server offset, not by
  // this count — see lib/pagination.
  const watchers: Card[] = dedupeById(
    query.data?.pages.flatMap((p) => p.items) ?? [],
  );
  const lastPage = query.data?.pages[query.data.pages.length - 1];
  const total = lastPage?.pagination.total ?? watchers.length;
  const count = watcherCount === undefined ? undefined : Math.max(watcherCount, total);
  const title =
    watchers.length === 0 || count === undefined
      ? "Watchers"
      : `${count} ${pluralize(count, "Watcher", "Watchers")}`;

  /**
   * Retry the request that FAILED, not the ones that succeeded. `refetch()`
   * on an infinite query re-runs the pages already cached — after a failed
   * LOAD MORE that is every page except the one that failed. So a first-page
   * failure retries with `refetch`, and a failed next page with
   * `fetchNextPage`, which asks for the same offset again.
   */
  const retry = () => {
    if (watchers.length === 0) {
      void query.refetch();
    } else {
      void query.fetchNextPage();
    }
  };

  return (
    <article className="bcc-panel">
      <div className="flex items-center justify-between gap-3">
        <PanelTitle>{title}</PanelTitle>
        {watchers.length > 0 && <ViewToggle view={view} onChange={setView} />}
      </div>

      <Body
        isPending={query.isPending}
        isError={query.isError}
        error={query.error}
        watchers={watchers}
        hasMore={query.hasNextPage}
        isFetchingMore={query.isFetchingNextPage}
        view={view}
        cardName={cardName}
        isClaimed={isClaimed}
        claimable={claimable}
        count={count}
        ownerless={ownerless}
        onLoadMore={() => void query.fetchNextPage()}
        onRetry={retry}
      />
    </article>
  );
}

// ──────────────────────────────────────────────────────────────────────
// Body — splits loading / error / empty / populated branches from the
// shell so the outer component reads as one shape regardless of state.
// ──────────────────────────────────────────────────────────────────────

interface BodyProps {
  isPending: boolean;
  isError: boolean;
  error: { message: string } | null;
  /** Already-flattened pages. Body READS this; it never produces it. */
  watchers: Card[];
  hasMore: boolean;
  isFetchingMore: boolean;
  view: RosterView;
  cardName: string;
  isClaimed: boolean;
  claimable: boolean;
  /** How many watch the page, listed or not. Undefined when that isn't known. */
  count: number | undefined;
  ownerless: boolean;
  /** Narrow callbacks rather than the whole query result, so the child
   *  cannot reach any other query — and, now, cannot write any state. */
  onLoadMore: () => void;
  onRetry: () => void;
}

function Body(props: BodyProps) {
  const { watchers, view, cardName, isClaimed, count } = props;

  const failed = props.isError && props.error !== null;
  // §γ — copy is keyed on err.code; never render err.message.
  //
  // The three denial codes get their own line because the default ends in
  // "Try again in a moment" — advice this panel then refuses to offer, since
  // the Retry control is withheld below. Saying "try again" beside no control
  // is worse than saying nothing.
  const failureCopy = humanizeCode(
    props.error,
    {
      bcc_unauthorized: "Sign in to see watchers.",
      bcc_rate_limited: "Loading too fast — give it a moment and try again.",
      bcc_unavailable: "Watchers are temporarily unavailable. Try again shortly.",
      bcc_forbidden: "You can’t see who is watching this card.",
      bcc_permission_denied: "You can’t see who is watching this card.",
      bcc_blocked: "You can’t see who is watching this card.",
    },
    "Couldn't load watchers. Try again in a moment.",
  );

  // A permission boundary does not move when the offset does, so a Retry
  // against one can only fail the same way. Omitting `onRetry` renders no
  // button at all rather than an inert one — the rule #183 shipped.
  //
  // Spread at BOTH failure branches: the whole-body one and the
  // foot-of-list one share a single dispatcher, so a denial must withdraw
  // the control in either position, not just the first reached.
  const retryProps = isPermissionDenial(props.error)
    ? {}
    : { onRetry: props.onRetry };

  // Whole-body failure ONLY with nothing loaded. A failed LOAD MORE keeps
  // the watchers already read — that case is handled at the foot of the
  // list, below, so the roster and its view toggle survive.
  if (failed && watchers.length === 0) {
    return (
      <ProfileReadFailure
        error={props.error}
        message={failureCopy}
        privateCopy={WATCHERS_HIDDEN_COPY}
        {...retryProps}
      />
    );
  }

  if (props.isPending && watchers.length === 0) {
    return (
      <div className="py-8 text-center">
        <p className="bcc-mono text-bcc-text-secondary">Loading watchers…</p>
      </div>
    );
  }

  if (!failed && watchers.length === 0) {
    if (count === undefined) {
      return <PanelEmpty heading="No watchers to show." hint={null} />;
    }
    if (count > 0) {
      const names = pluralize(count, "Their name isn't shown", "Their names aren't shown");
      return (
        <PanelEmpty
          heading={`${count} ${pluralize(count, "person is", "people are")} watching ${cardName}.`}
          hint={props.ownerless ? `${names}, because nobody runs this page.` : `${names} here.`}
        />
      );
    }
    return (
      <PanelEmpty
        heading={`No one is watching ${cardName} yet.`}
        hint={
          isClaimed
            ? `Watchers light up once members start watching this card.`
            : props.claimable
              ? "Members can watch a page before anyone claims it."
              : null
        }
      />
    );
  }

  return (
    <div className="mt-3">
      {view === "grid" ? (
        <CardGrid cards={watchers} />
      ) : (
        <ul className="divide-y divide-bcc-border border-t border-bcc-border">
          {watchers.map((card) => (
            <MemberRow key={card.id} card={card} />
          ))}
        </ul>
      )}

      {/* Cursor safety: LOAD MORE is withdrawn while this offset is
          failing — advancing would skip the offset that failed. Retry
          refetches that same offset; paging resumes once it succeeds. */}
      {failed ? (
        <ProfileReadFailure
          error={props.error}
          message={failureCopy}
          privateCopy={WATCHERS_HIDDEN_COPY}
          {...retryProps}
        />
      ) : (
        props.hasMore && (
          <div className="mt-6 flex justify-center">
            {/* 44px minimum — px-4 py-2 at 10px left this ~30px tall. */}
            <button
              type="button"
              onClick={props.onLoadMore}
              disabled={props.isFetchingMore}
              className={PANEL_LOAD_MORE}
            >
              LOAD MORE
            </button>
          </div>
        )
      )}
      {!failed && !props.hasMore && count !== undefined && watchers.length < count && (
        <p className="mt-6 text-center font-serif text-bcc-text-secondary">
          {watchers.length} of {count} {pluralize(watchers.length, "is", "are")} listed here.
        </p>
      )}
    </div>
  );
}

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
      aria-label="Watcher view"
      // `-my-3`: two 44x44 controls sit on the title's line without making
      // the title row 44px tall.
      className="bcc-mono -my-3 flex items-center gap-1"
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
                "inline-flex min-h-[44px] min-w-[44px] items-center justify-center transition-colors " +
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
