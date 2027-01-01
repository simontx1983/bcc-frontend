"use client";

/**
 * PageStreamPanel — the validator page's Activity tab: the operator's
 * everyday posts, newest first. Announcements are not here; they sit in the
 * header, above the counts (AnnouncementsSection).
 *
 * Reading is public and is not tied to who operates the validator today. A
 * post keeps its place and its label after its author stops being the
 * operator, so the feed is gated on nothing the viewer is or does.
 *
 * Writing is gated on `canPost`, the server's own answer from
 * `card.page_stream.can_post`. The composer is a sibling of the feed body so
 * a failed read never takes a half-written post with it.
 *
 * ## An unclaimed page
 *
 * `LockedStreamPanel` is what a never-claimed page shows, and it holds that
 * slot while the first read is in flight so those pages do not flash a
 * skeleton. A page whose claim lapsed can still have posts, and those stay:
 * if the server returns any, they render in place of the lock.
 *
 * ## Failure modes
 *
 * Same split as GroupFeedSection, and for the same reason: only a first-load
 * failure may replace the list. A failed refresh or a failed next page
 * annotates the posts already on screen. There is no denial gate, because
 * this route is public and declares no 403; `isPermissionDenial` only keeps
 * a Retry from being offered if one ever arrives.
 */

import { Composer } from "@/components/composer/Composer";
import { LockedStreamPanel } from "@/components/entity/LockedStreamPanel";
import { FeedItemCard } from "@/components/feed/FeedItemCard";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { PanelEmpty, PanelTitle } from "@/components/ui/PanelParts";
import { Skeleton } from "@/components/ui/Skeleton";
import { usePageFeed } from "@/hooks/useFeed";
import { useNextPageAfterRefresh } from "@/hooks/useNextPageAfterRefresh";
import { humanizeCode, isPermissionDenial } from "@/lib/api/errors";

/** Posts keep their reading width; the empty and locked panels fill the tab, as every other tab's do. */
const POSTS_COLUMN = "mx-auto w-full max-w-3xl";

interface PageStreamPanelProps {
  pageId: number;
  pageName: string;
  canPost: boolean;
  /** `card.is_claimed === false`. */
  unclaimed: boolean;
  /** Shown on a claimed page with no posts. */
  emptyState: { title: string; body: string };
}

export function PageStreamPanel({
  pageId,
  pageName,
  canPost,
  unclaimed,
  emptyState,
}: PageStreamPanelProps) {
  return (
    <div className="flex flex-col gap-6">
      {canPost && (
        <div className={POSTS_COLUMN}>
          <Composer
            variant="inline"
            hosted
            pageId={pageId}
            groupScopeLabel={`POST ON ${pageName.toUpperCase()}`}
          />
        </div>
      )}
      <PageStreamBody
        pageId={pageId}
        pageName={pageName}
        unclaimed={unclaimed}
        emptyState={emptyState}
      />
    </div>
  );
}

function PageStreamBody({
  pageId,
  pageName,
  unclaimed,
  emptyState,
}: Omit<PageStreamPanelProps, "canPost">) {
  const query = usePageFeed(pageId);
  const denied = isPermissionDenial(query.error);

  // Home's rule: a further page waits for a running refresh, so the
  // viewer's own new post isn't dropped with it.
  const { loadMore, isLoadingMore } = useNextPageAfterRefresh({
    listKey: String(pageId),
    isRefreshing: query.isRefetching,
    isFetchingNextPage: query.isFetchingNextPage,
    canLoadMore: query.hasNextPage && !denied,
    fetchNextPage: query.fetchNextPage,
  });

  if (query.isPending) {
    return unclaimed ? (
      <LockedStreamPanel pageName={pageName} />
    ) : (
      <div className={`${POSTS_COLUMN} flex flex-col gap-4`}>
        <Skeleton className="h-28" count={3} />
      </div>
    );
  }

  // §γ — copy is keyed on err.code; never render err.message.
  const failureCopy = humanizeCode(
    query.error,
    {
      bcc_rate_limited: "Loading too fast — give it a moment and try again.",
      bcc_unavailable: "This page's posts are temporarily unavailable. Try again shortly.",
    },
    "Couldn't load this page's posts. Try again in a moment.",
  );

  const refetchProps = denied ? {} : { onRetry: () => void query.refetch() };
  const nextPageProps = denied ? {} : { onRetry: loadMore };

  if (query.isLoadingError) {
    return <LoadFailure message={failureCopy} {...refetchProps} />;
  }

  const items = (query.data?.pages ?? []).flatMap((page) => page.items);

  // Both empties are claims about what the server holds, and a failed read
  // does not support them.
  if (items.length === 0 && !query.isError) {
    if (unclaimed) return <LockedStreamPanel pageName={pageName} />;
    return (
      <article className="bcc-panel">
        <PanelTitle>Activity</PanelTitle>
        <PanelEmpty heading={emptyState.title} headingAs="h2" hint={emptyState.body} />
      </article>
    );
  }

  return (
    <div className={`${POSTS_COLUMN} flex flex-col gap-4`}>
      {items.map((item) => (
        <FeedItemCard key={item.id} item={item} viewSource="profile" />
      ))}

      {query.isRefetchError && <LoadFailure message={failureCopy} {...refetchProps} />}

      {/* Cursor safety: while the NEXT page is failed, LOAD MORE is withdrawn
          so it cannot advance past the page that failed. */}
      {query.isFetchNextPageError ? (
        <LoadFailure message={failureCopy} {...nextPageProps} />
      ) : (
        query.hasNextPage &&
        !denied && (
          <button
            type="button"
            onClick={loadMore}
            disabled={isLoadingMore}
            className={`${BUTTON_ROLE.quiet} mx-auto mt-4`}
          >
            {isLoadingMore ? "Loading…" : "Load more"}
          </button>
        )
      )}

      {/* "End of the feed" is a claim about the server having no more posts.
          A failed next page means we do not know that. */}
      {!query.hasNextPage && !query.isFetchNextPageError && items.length > 0 && (
        <p className="bcc-mono mt-4 text-center text-bcc-text-secondary">
          End of the feed.
        </p>
      )}
    </div>
  );
}
