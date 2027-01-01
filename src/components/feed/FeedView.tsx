"use client";

/**
 * FeedView — composes the three pieces of the Floor feed:
 *   - <FeedTabs>      scope switcher (logged-in only)
 *   - <FeedItemCard>  per-row renderer
 *   - "Load more"     cursor-paginated trigger via useInfiniteQuery
 *                     + IntersectionObserver auto-load
 *
 * Two paths driven by `isAuthenticated`:
 *
 *   isAuthenticated = false → useHotFeed (anon /feed/hot, no tabs)
 *   isAuthenticated = true  → useFeed(scope), tabs visible
 *
 * The split keeps both paths simple; no conditional hook calls.
 *
 * Empty / loading / error states per §N10 — every surface explicitly
 * handles all three. The empty state for the For You tab is the §F2
 * recent-activity fallback bucket, which the server already merges
 * into the response when the viewer has zero follows; the frontend
 * doesn't branch on follow count. (Sprint 4: the in-code label
 * previously said "Hot on the Floor" — renamed here so the engagement-
 * metric metaphor doesn't pave a road to future user-facing copy.)
 *
 * Loading state renders skeleton rows (matches DirectoryGrid's idiom)
 * so there's no layout shift when data arrives.
 *
 * Each row is wrapped in a memoized `FeedRow` so a single reaction's
 * surgical cache patch (see useReactions.patchFeedItem) re-renders
 * only the affected row, not the whole visible feed. Pattern matches
 * GroupFeedSection's `GroupFeedItem` wrapper.
 *
 * Pagination: a sentinel <div> just above the "Load more" button is
 * observed with rootMargin 400px so the next page begins fetching
 * before the user reaches the bottom. The button stays as a
 * keyboard-accessible fallback (observers don't fire from tab+Enter
 * navigation alone). A page asked for while the list is being refreshed
 * waits for the refresh (useNextPageAfterRefresh).
 */

import { useQueryClient, type QueryState } from "@tanstack/react-query";
import Link from "next/link";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { DiscoverPanel } from "@/components/feed/DiscoverPanel";
import { BUTTON_ROLE, buttonRoleClass } from "@/components/ui/button-roles";
import { FeedItemCard } from "@/components/feed/FeedItemCard";
import { FeedTabs } from "@/components/feed/FeedTabs";
import { HighlightStrip } from "@/components/feed/HighlightStrip";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { SKELETON_CLASS } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/Spinner";
import {
  FEED_QUERY_KEY_ROOT,
  HOT_FEED_QUERY_KEY,
  useFeed,
  useHotFeed,
} from "@/hooks/useFeed";
import { useEmptyPageAutoFetch } from "@/hooks/useEmptyPageAutoFetch";
import { useNextPageAfterRefresh, type NextPageOptions } from "@/hooks/useNextPageAfterRefresh";
import { humanizeCode, isPermissionDenial } from "@/lib/api/errors";
import {
  shouldWithdrawOnDenial,
  useDenialGate,
  useReportDenial,
} from "@/lib/api/resource-denial";
import type { FeedItem, FeedScope, PostViewSource } from "@/lib/api/types";

export interface FeedViewProps {
  isAuthenticated: boolean;
}

/**
 * The tab the viewer last chose. Opening a post unmounts this view, so its
 * own state can't carry the tab back. Module-level for the same reason as
 * the `positions` map in useScrollRestoration, which puts the scroll back:
 * a place in one tab's list means nothing in another's. Both end with a
 * page load, and signing out is one. Written only by a tap, never on the
 * server.
 */
let chosenScope: FeedScope = "for_you";

export function FeedView({ isAuthenticated }: FeedViewProps) {
  const [scope, setScope] = useState<FeedScope>(chosenScope);

  const chooseScope = useCallback((next: FeedScope) => {
    chosenScope = next;
    setScope(next);
  }, []);

  return (
    <section className="mx-auto w-full max-w-3xl px-2 sm:px-3">
      {isAuthenticated ? (
        <>
          <FeedTabs active={scope} onChange={chooseScope} />
          <AuthedFeed scope={scope} />
        </>
      ) : (
        <AnonFeed />
      )}
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Authed branch — useFeed(scope). Re-mounts on scope change because
// each scope has its own queryKey, so React Query handles the cache.
// ─────────────────────────────────────────────────────────────────────

/** Shown once the server has withdrawn permission to read a feed. */
const FEED_WITHDRAWN_COPY = "You can’t read this feed.";

/**
 * The denial gates for the three feed owners.
 *
 * <FeedBody> receives the query as PROPS, so it has no query key and cannot
 * host the gate itself. That is a placement constraint, not an exemption:
 * the key exists one level up, in whichever component calls the hook. So
 * the gate goes there, and the hook call stays inside the gated child —
 * which is what makes unmount-then-remove safe.
 */
function AuthedFeed({ scope }: { scope: FeedScope }) {
  const gate = useDenialGate([...FEED_QUERY_KEY_ROOT, scope]);
  if (gate.withdrawn) {
    return (
      <div className="bcc-panel mt-2">
        <LoadFailure message={FEED_WITHDRAWN_COPY} />
      </div>
    );
  }
  return <AuthedFeedData scope={scope} onDenied={gate.withdraw} />;
}

/** Whether the list's last read was a further page, not the whole list. */
function lastReadAPage(state: QueryState | undefined): boolean {
  return state?.fetchMeta?.fetchMore !== undefined;
}

function AuthedFeedData({
  scope,
  onDenied,
}: {
  scope: FeedScope;
  onDenied: () => void;
}) {
  const queryClient = useQueryClient();
  const query = useFeed(scope);
  const { fetchNextPage: fetchPage } = query;

  // A further page is a read, and React Query takes the whole list for
  // freshly read after it. When a refresh was due and never arrived, the
  // list is marked again, so coming back to Home reads it. Age 0 is the
  // same mark after a cancelled read (writeFeedListKeepingAge).
  //
  // React Query also marks a list whose further page failed. That one says
  // nothing about a refresh, so the list is remembered here and its mark
  // not kept once the page has loaded.
  const markedByFailedPage = useRef<FeedScope | null>(null);
  // A refresh that begins ends that: if it is cancelled, the list goes back
  // to the failed page's state, but the refresh is still due.
  useEffect(() => {
    if (query.isRefetching) markedByFailedPage.current = null;
  }, [query.isRefetching]);
  const fetchNextPage = useCallback(
    async (options?: NextPageOptions) => {
      const queryKey = [...FEED_QUERY_KEY_ROOT, scope];
      const before = queryClient.getQueryState(queryKey);
      const marked = before?.isInvalidated === true || before?.dataUpdatedAt === 0;
      const refreshDue = marked && !(markedByFailedPage.current === scope && lastReadAPage(before));
      await fetchPage(options);
      const after = queryClient.getQueryState(queryKey);
      // The call can join a refresh instead (offline, it was on hold): then
      // the list is fresh.
      if (!lastReadAPage(after)) return;
      markedByFailedPage.current = after?.status === "error" && !refreshDue ? scope : null;
      // Sets the mark only; it starts no read.
      if (refreshDue) queryClient.getQueryCache().find({ queryKey, exact: true })?.invalidate();
    },
    [queryClient, scope, fetchPage],
  );

  useReportDenial(
    shouldWithdrawOnDenial(query.error, query.isRefetchError, query.data !== undefined),
    onDenied,
  );
  return (
    <>
      {/* §O2 highlights — a curated top-3 digest of the signal stream
          (WATCH / WORTH KNOWING / ON THE FLOOR). Lives at the head of the
          Signals scope specifically: it's the personalized "what matters"
          summary of the same events the Signals feed lists in full below.
          Part of the scroll (not sticky) and self-collapsing (renders
          nothing when empty), so it never reserves space without content.
          Auth is satisfied by this being the authed branch. */}
      {scope === "signals" && <HighlightStrip />}
      <FeedBody
        {...query}
        fetchNextPage={fetchNextPage}
        listKey={scope}
        viewSource={scope === "groups" ? "group" : "feed"}
        emptyState={scope === "groups" ? <MyGroupsEmpty /> : undefined}
      />
    </>
  );
}

/**
 * My Groups with no posts: the viewer is in no group or Hall, or theirs are
 * quiet. The server doesn't say which, and one line covers both. A read that
 * failed is a 503, which FeedBody shows with Retry, never this.
 */
function MyGroupsEmpty() {
  return (
    <div className="bcc-panel my-6 flex flex-col items-center gap-4 px-5 py-8 text-center">
      <p className="font-serif text-bcc-text-secondary">
        Posts from the groups and Halls you belong to show up here.
      </p>
      <Link href="/communities" className={BUTTON_ROLE.quiet}>
        Browse communities
      </Link>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Anon branch — useHotFeed. No tabs; the §F2 recent-activity bucket.
// ─────────────────────────────────────────────────────────────────────

function AnonFeed() {
  const gate = useDenialGate(HOT_FEED_QUERY_KEY);
  if (gate.withdrawn) {
    return (
      <div className="bcc-panel mt-2">
        <LoadFailure message={FEED_WITHDRAWN_COPY} />
      </div>
    );
  }
  return <AnonFeedData onDenied={gate.withdraw} />;
}

function AnonFeedData({ onDenied }: { onDenied: () => void }) {
  const query = useHotFeed();
  useReportDenial(
    shouldWithdrawOnDenial(query.error, query.isRefetchError, query.data !== undefined),
    onDenied,
  );
  return (
    <div className="pt-2">
      <div className="bcc-mono mb-3 flex items-center gap-3 text-bcc-text-secondary">
        <span className="inline-block h-px w-8 bg-bcc-border" />
        <span>On the floor right now</span>
        <span className="inline-block h-px flex-1 bg-bcc-border" />
      </div>
      <FeedBody {...query} viewSource="hot" />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// FeedBody — shared loading/error/empty/data layout for both branches.
// Accepts the InfiniteQuery result directly so both useFeed and
// useHotFeed feed it without a wrapper.
// ─────────────────────────────────────────────────────────────────────

export interface FeedBodyProps {
  /** Where these posts are read, for their view counts. */
  viewSource?: PostViewSource | undefined;
  data: { pages: { items: FeedItem[] }[] } | undefined;
  isLoading: boolean;
  isError: boolean;
  /**
   * The three-way split. Optional because this interface is also the
   * contract for hand-built props in tests; every production caller
   * spreads the whole query (`<FeedBody {...query} />`), so they arrive
   * for free. Absent means "treat it as a first load", which is the old
   * behaviour and the safe default.
   */
  isLoadingError?: boolean;
  isRefetchError?: boolean;
  isFetchNextPageError?: boolean;
  error: Error | null;
  isFetchingNextPage: boolean;
  /** The loaded pages are being read again. Optional as the flags above. */
  isRefetching?: boolean;
  hasNextPage: boolean;
  fetchNextPage: (options?: NextPageOptions) => unknown;
  /** Names the list when one mounted FeedBody shows several, one per tab. */
  listKey?: string;
  refetch: () => void;
  /**
   * Override the empty-result surface. Defaults to <DiscoverPanel /> —
   * the §F5 cold-start bridge for the main Floor feed. Tag/scoped feeds
   * pass their own quiet empty tile instead.
   */
  emptyState?: React.ReactNode;
}

export function FeedBody(props: FeedBodyProps) {
  const {
    data, isLoading, isError, error, isFetchingNextPage, hasNextPage,
    fetchNextPage, refetch, emptyState,
  } = props;

  // Absent flags fall back to the old all-or-nothing behaviour rather than
  // silently retaining content a caller never told us about.
  const isLoadingError = props.isLoadingError ?? isError;
  const isRefetchError = props.isRefetchError ?? false;
  const isFetchNextPageError = props.isFetchNextPageError ?? false;

  // Sentinel for IntersectionObserver auto-load. Sits just above the
  // "Load more" button so it scrolls into view (with the 400px root
  // margin) before the button visually crests the viewport.
  //
  // A callback ref into state, not a useRef: the sentinel mounts only once
  // rows exist, which can happen with no change to the observer effect's
  // other deps. A plain ref would leave that late-mounted node unobserved.
  const [sentinel, setSentinel] = useState<HTMLDivElement | null>(null);

  const denied = isPermissionDenial(error);

  // Every way to a further page goes through this one: the sentinel, the
  // button, the Retry after a failed page and the empty-page run.
  const { loadMore: handleLoadMore, isLoadingMore } = useNextPageAfterRefresh({
    listKey: props.listKey ?? "",
    isRefreshing: props.isRefetching ?? false,
    isFetchingNextPage,
    canLoadMore: hasNextPage && !denied,
    fetchNextPage,
  });

  // Auto-load: when the sentinel intersects (rootMargin 400px), kick
  // the next page request. handleLoadMore ignores repeats, which
  // prevents duplicate fetches even if the sentinel stays in view
  // (e.g. very short feeds where the sentinel is permanently visible).
  // Defensive: skip the observer entirely on platforms without
  // IntersectionObserver — the "Load more" button below remains the
  // fallback path.
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return undefined;
    const node = sentinel;
    if (node === null) return undefined;
    if (!hasNextPage) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry !== undefined && entry.isIntersecting) {
          handleLoadMore();
        }
      },
      { rootMargin: "400px 0px" }
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
    };
  }, [sentinel, handleLoadMore, hasNextPage]);

  // Flatten paginated pages into one list — memoized so it isn't rebuilt into a
  // new array (and new downstream identities) on every render (perf-audit F5).
  // Placed above the early returns to satisfy the rules of hooks.
  const items = useMemo(
    () => (data?.pages ?? []).flatMap((page) => page.items),
    [data?.pages]
  );

  // Every page so far is empty, yet the server says more exist (the
  // per-viewer filter emptied them). That is not an empty feed. The rule,
  // its bound and the auto-fetch effect are shared with the group wall.
  const { emptyRun, keepAutoFetching } = useEmptyPageAutoFetch({
    itemCount: items.length,
    pageCount: data?.pages.length ?? 1,
    hasNextPage,
    isError,
    isFetchingNextPage: isLoadingMore,
    fetchNextPage: handleLoadMore,
  });

  // Past the bound, a manual Load more does NOT fall back to the skeleton:
  // that would unmount the button the viewer just pressed and drop focus.
  if (isLoading || keepAutoFetching) {
    return <FeedSkeleton />;
  }

  // §γ — copy is keyed on err.code; never render err.message.
  const failureCopy = humanizeCode(
    error,
    {
      bcc_unauthorized: "Sign in to see your feed.",
      bcc_rate_limited: "Loading too fast — give it a moment and try again.",
      bcc_unavailable: "The feed is temporarily unavailable. Try again shortly.",
      // All three denial codes, or the copy falls through to a default
      // ending in "Try again in a moment" — advice withheld with the
      // control.
      bcc_forbidden: "You can’t read this feed.",
      bcc_permission_denied: "You can’t read this feed.",
      bcc_blocked: "You can’t read this feed.",
    },
    "Couldn't load the feed. Try again in a moment.",
  );

  const refetchProps = denied ? {} : { onRetry: refetch };
  const nextPageProps = denied ? {} : { onRetry: handleLoadMore };

  // ONLY a first-load failure may replace the feed. A blanket `isError` was
  // true for all three failures and returned here BEFORE reading
  // `data.pages`, so one failed auto-load — which the IntersectionObserver
  // fires without any user action — replaced a scrolled feed with an error
  // panel. The other two are handled at the foot of the list.
  if (isLoadingError) {
    return (
      <div className="bcc-panel mt-2">
        <LoadFailure message={failureCopy} {...refetchProps} />
      </div>
    );
  }

  // The auto-fetch bound was reached and every page was still filtered
  // empty. The server says more exist, so this is not the empty state:
  // the viewer pages on by hand (no sentinel, so nothing spins).
  //
  // The block stays mounted while that manual fetch runs and is swapped
  // out only when rows arrive, so keyboard focus stays on the button.
  // `aria-disabled` + `aria-busy`, not `disabled`: the browser blurs a
  // focused control that turns disabled (same reason as
  // ProfileUnavailable's isBusy). handleLoadMore already ignores a press
  // while a fetch is in flight.
  if (emptyRun) {
    return (
      <div className="flex flex-col items-center gap-3 py-8">
        <p className="bcc-mono text-center text-[11px] text-bcc-text-secondary">No posts to show so far.</p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleLoadMore}
            aria-disabled={isLoadingMore}
            aria-busy={isLoadingMore}
            className={buttonRoleClass("quiet", isLoadingMore)}
          >
            Load more
          </button>
          {isLoadingMore && (
            <span className="text-[var(--bcc-accent-text)]">
              <Spinner size={18} />
            </span>
          )}
        </div>
      </div>
    );
  }

  // An empty feed is a claim about the SERVER having nothing. A failed read
  // does not support it, and DiscoverPanel's cold-start copy is actively
  // wrong there — it tells someone the room is quiet when the request failed.
  // Nor does a page the per-viewer filter emptied while more exist
  // (`hasNextPage`), which is handled above.
  if (items.length === 0 && !isError && !hasNextPage) {
    // §F5 / Sprint 3 — cold-start bridge surface. DiscoverPanel mounts
    // ONLY here (parent gates on items.length === 0). It is NOT a
    // default feed for inactive users; it's a one-shot map showing the
    // room is still here and offering three paths forward. See
    // DiscoverPanel.tsx for the full constitutional comment + locked
    // phrases. On loading/error/all-empty it falls back to a quiet
    // Floor panel that preserves the prior empty-state voice.
    //
    // Callers (tag/scoped feeds) may override with their own quiet
    // empty tile; the main Floor feed keeps DiscoverPanel as default.
    return <>{emptyState ?? <DiscoverPanel enabled />}</>;
  }

  return (
    <div className="flex flex-col gap-4 pb-4 pt-1">
      {items.map((item) => (
        <FeedRow key={item.id} item={item} viewSource={props.viewSource} />
      ))}

      {/* A failed REFRESH keeps the feed and localises the recovery; the
          cursor is still coherent so paging stays open. */}
      {isRefetchError && (
        <div className="mt-4">
          <LoadFailure message={failureCopy} {...refetchProps} />
        </div>
      )}

      {/* Cursor safety: while the NEXT page is failed, both the sentinel
          and the button are withdrawn. The sentinel matters most — leaving
          it mounted would let the IntersectionObserver re-fire the same
          failing page on every scroll, with no user action at all. */}
      {isFetchNextPageError && (
        <div className="mt-4">
          <LoadFailure message={failureCopy} {...nextPageProps} />
        </div>
      )}

      {hasNextPage && !isFetchNextPageError && !denied && (
        <>
          {/* Sentinel for the IntersectionObserver. h-px keeps it
              effectively invisible but still observable. Only with rows
              above it: on an empty list it would sit in view and page
              forever past the empty-run bound. */}
          {items.length > 0 && <div ref={setSentinel} aria-hidden className="h-px" />}
          {isLoadingMore ? (
            <div className="mt-4 flex justify-center py-2.5 text-[var(--bcc-accent-text)]">
              <Spinner size={22} />
            </div>
          ) : (
            <button
              type="button"
              onClick={handleLoadMore}
              className={`${BUTTON_ROLE.quiet} mx-auto mt-4`}
            >
              Load more
            </button>
          )}
        </>
      )}

      {/* "End of the floor" is a claim about the SERVER having no more
          posts. A failed next page means we do not know that. */}
      {!hasNextPage && !isFetchNextPageError && items.length > 0 && (
        <p className="bcc-mono mt-4 text-center text-bcc-text-secondary">
          End of the floor.
        </p>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Memoized row wrapper. The reaction patches in useReactions clone
// only the affected item (siblings keep reference identity), so React
// will skip re-rendering siblings under shallow-equality memo. Mirror
// of GroupFeedSection's GroupFeedItem.
// ─────────────────────────────────────────────────────────────────────

/**
 * Skeleton rows match DirectoryGrid's idiom: bcc-panel + animate-pulse +
 * opacity-40, sized to the average FeedItemCard height so there's no
 * layout shift when data arrives. Two stacked grey bars per row hint at
 * the header line + body line of a real card without inventing chrome.
 */
function FeedSkeleton() {
  return (
    <ul aria-label="Loading the Floor" className="flex flex-col gap-4 py-4">
      {Array.from({ length: 4 }).map((_, idx) => (
        <li key={idx} aria-hidden className={SKELETON_CLASS + " h-40"}>
          <div className="flex h-full flex-col justify-between p-4">
            <span className="block h-3 w-1/3 rounded-sm bg-bcc-surface-hover" />
            <span className="block h-3 w-4/5 rounded-sm bg-bcc-surface-hover" />
          </div>
        </li>
      ))}
    </ul>
  );
}

const FeedRow = memo(function FeedRow({ item, viewSource }: { item: FeedItem; viewSource: PostViewSource | undefined }) {
  return <FeedItemCard item={item} viewSource={viewSource} />;
});
