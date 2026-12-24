"use client";

/**
 * ActivityPanel — per-user wall (§3.1 Activity tab on /u/:handle).
 *
 * Backed by GET /users/:handle/activity, the per-author slice of the
 * same activity stream that drives the Floor feed. Renders rows
 * through <FeedItemCard> so the wall and the Floor look identical —
 * a wall is just a one-author lens on the same data.
 *
 * Owner affordance: when `isOwner` is true, the Composer mounts above
 * the activity list so a user can post without leaving their wall.
 * The Composer's `onSuccess` invalidates USER_ACTIVITY_QUERY_KEY_ROOT
 * (wired in useCreatePostMutation) so a fresh post lands as the top
 * row in 200-300ms. Other viewers see the read-only list.
 *
 * Pagination: cursor (mirrors the Floor feed). "Load more" lives at
 * the bottom; no auto-scroll loading on a profile tab — the tab is
 * one of five, scroll behavior should be predictable.
 *
 * Empty state per §N10: tells the visitor what would appear here once
 * the user posts, rather than reading as a missing surface.
 *
 * A signed-out visitor's first page can come from the server (`seed`): a
 * promise the page started without waiting for it, read here with `use()`
 * inside the panel's own Suspense, so the rest of the profile paints first
 * and the wall shows its usual loading line until the seed arrives (at
 * most the deadline, `SEED_DEADLINE_MS`). A seed that resolves to nothing
 * or rejects leaves the panel reading in the browser, as with no seed.
 */

import { Suspense, use, useEffect } from "react";

import { Composer } from "@/components/composer/Composer";
import { FeedItemCard } from "@/components/feed/FeedItemCard";
import { LivingHeader } from "@/components/profile/LivingHeader";
import { ProfileReadFailure } from "@/components/profile/ProfilePrivateNotice";
import { PanelEmpty } from "@/components/ui/PanelParts";
import { SeedFailOpen } from "@/components/ui/SeedFailOpen";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { useNextPageAfterRefresh } from "@/hooks/useNextPageAfterRefresh";
import {
  USER_ACTIVITY_QUERY_KEY_ROOT,
  useUserActivity,
  type UserActivitySeed,
} from "@/hooks/useUserActivity";
import { humanizeCode, isPermissionDenial } from "@/lib/api/errors";
import {
  isSeedWithdrawn,
  rememberWithdrawnSeed,
  shouldWithdrawOnDenial,
  useDenialGate,
  useReportDenial,
} from "@/lib/api/resource-denial";
import type { MemberLiving, MemberProgression } from "@/lib/api/types";

interface ActivityPanelProps {
  handle: string;
  isOwner?: boolean;
  /** Own-profile-only "today's impact" + streak data. Renders at the
   *  top of the activity panel as the LIVE SHIFT block. Server only
   *  ships these on is_self; pass undefined for visitor views. */
  living?: MemberLiving | undefined;
  progression?: MemberProgression | undefined;
  /** The server's anonymous read of the first page, for a signed-out
   *  visitor (`useUserActivity`): a promise the page did not wait for,
   *  resolving to `undefined` when it has none. Undefined: the panel
   *  reads it. */
  seed?: Promise<UserActivitySeed | undefined> | undefined;
}

/** Shown once the server has withdrawn permission to read this wall. */
const WALL_WITHDRAWN_COPY = "You can’t view this wall.";

/**
 * The denial gate. Owns no query, so latching it unmounts the panel below
 * — which is what makes removing the cache entry safe. See
 * `lib/api/resource-denial`.
 */
export function ActivityPanel(props: ActivityPanelProps) {
  const { handle } = props;
  const gate = useDenialGate([...USER_ACTIVITY_QUERY_KEY_ROOT, handle]);

  // Once the wall is withdrawn, its seed is not used again in this tab: a
  // tab switch, Back/Forward or an in-app return would otherwise rebuild
  // the removed query from the seed and paint the withdrawn rows again.
  useEffect(() => {
    if (gate.withdrawn) rememberWithdrawnSeed([...USER_ACTIVITY_QUERY_KEY_ROOT, handle]);
  }, [gate.withdrawn, handle]);

  if (gate.withdrawn) {
    return (
      <div className="py-8">
        <ProfileReadFailure error={gate.cause} message={WALL_WITHDRAWN_COPY} />
      </div>
    );
  }

  // A withdrawn seed is dropped, never the browser's read: the next mount
  // is a first load, so a wall that may be read again shows as usual.
  const seed = isSeedWithdrawn([...USER_ACTIVITY_QUERY_KEY_ROOT, handle]) ? undefined : props.seed;
  return (
    <SeedFailOpen fallback={<ActivityPanelData {...props} seed={undefined} onDenied={gate.withdraw} />}>
      <Suspense fallback={<ActivityLoading />}>
        <ActivityPanelData {...props} seed={seed} onDenied={gate.withdraw} />
      </Suspense>
    </SeedFailOpen>
  );
}

function ActivityPanelData({
  handle,
  isOwner = false,
  living,
  progression,
  seed,
  onDenied,
}: ActivityPanelProps & { onDenied: (cause?: unknown) => void }) {
  const query = useUserActivity(handle, seed !== undefined ? use(seed) : undefined);

  // A denied REFRESH of the rows already on screen withdraws them. A denied
  // next page does not — it says nothing about the pages already served.
  useReportDenial(
    shouldWithdrawOnDenial(query.error, query.isRefetchError, query.data !== undefined),
    onDenied,
    query.error,
  );

  // §γ — copy is keyed on err.code; never render err.message.
  const failureCopy = humanizeCode(
    query.error,
    {
      bcc_unauthorized: "Sign in to view this wall.",
      bcc_rate_limited: "Loading too fast — give it a moment and try again.",
      bcc_unavailable: "This wall is temporarily unavailable. Try again shortly.",
      // The denial codes get their own line because the default ends in
      // "Try again in a moment" — advice this panel then refuses to offer,
      // since every Retry control is withheld on a denial.
      bcc_forbidden: "You can’t view this wall.",
      bcc_permission_denied: "You can’t view this wall.",
      bcc_blocked: "You can’t view this wall.",
    },
    "Couldn't load this wall. Try again in a moment.",
  );

  // A permission boundary does not move when the cursor does, so a Retry
  // against one can only fail the same way. Omitting `onRetry` renders no
  // button at all rather than an inert one — the rule #183 shipped.
  //
  // Both shapes are needed because the three branches recover differently:
  // a first-load and a failed refresh call `refetch()`, a failed next page
  // calls `loadMore()` to re-request the SAME cursor. The denial check
  // is the only thing they share.
  const denied = isPermissionDenial(query.error);
  const refetchProps = denied ? {} : { onRetry: () => void query.refetch() };
  // Home's rule: a further page waits for a running refresh, so the
  // viewer's own new post isn't dropped with it.
  const { loadMore, isLoadingMore } = useNextPageAfterRefresh({
    listKey: handle,
    isRefreshing: query.isRefetching,
    isFetchingNextPage: query.isFetchingNextPage,
    canLoadMore: query.hasNextPage && !denied,
    fetchNextPage: query.fetchNextPage,
  });
  const nextPageProps = denied ? {} : { onRetry: loadMore };

  // Which failure this is decides both what survives on screen and what
  // the recovery control must call. A blanket `isError` is true for all
  // three, and this panel used to branch on it BEFORE reading
  // `data.pages` — so one failed LOAD MORE replaced an entire loaded
  // wall with an error, measured at rows=2 → rows=0.
  //
  //   isLoadingError       — the FIRST fetch failed; there is nothing to
  //                          keep, and the fix is refetch().
  //   isFetchNextPageError — a LOAD MORE failed; `data.pages` still holds
  //                          every page already fetched, and the fix is
  //                          loadMore() to resume that same cursor.
  //   isRefetchError       — a REFRESH of the loaded pages failed. Highly
  //                          reachable here: five call sites invalidate
  //                          USER_ACTIVITY_QUERY_KEY_ROOT (Composer,
  //                          useCreatePost ×3, useComments, useSetPhotoAlt),
  //                          and the app-wide `retry: 1` means two
  //                          consecutive failures surface it. Pages are
  //                          retained, so the fix is refetch() — NOT
  //                          loadMore(), which would append instead
  //                          of refreshing.
  //
  // Mirrors PhotosPanel and UserBlogList, which already discriminate.
  //
  // The recovery control keeps LoadFailure's shared "Retry" wording
  // rather than the "Try again" this panel used to render inline. The
  // Account slice is the one documented exception to that default — it
  // sits beside background-refetch banners that already say "Try again"
  // — and a closed-inventory test pins the exception to those two files.
  // Nothing here sits beside such a banner, so there is no reason to
  // widen it.
  if (query.isLoadingError) {
    return (
      <div className="py-8">
        <ProfileReadFailure error={query.error} message={failureCopy} {...refetchProps} />
      </div>
    );
  }

  if (query.isPending) {
    return <ActivityLoading />;
  }

  const items = query.data.pages.flatMap((page) => page.items);
  // LIVE SHIFT — own-profile "today's impact" + streak panel.
  // Pulled in from the FILE 0A SectionFrame above the tab strip per
  // the 2026-05-14 reorganization. Sits ABOVE the composer so the
  // own-profile view reads: live status → write something → recent
  // posts.
  const liveShiftBlock = isOwner && living !== undefined ? (
    <LivingHeader
      living={living}
      {...(progression !== undefined ? { progression } : {})}
    />
  ) : null;

  // Empty stays success-only: a failed refresh is not a quiet wall.
  if (items.length === 0 && !query.isError) {
    return (
      <div className="flex flex-col gap-4 py-4">
        {liveShiftBlock}
        {isOwner && <Composer variant="inline" defaultMode="status" />}
        <ActivityEmpty />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 py-4">
      {liveShiftBlock}
      {isOwner && <Composer variant="inline" defaultMode="status" />}
      {items.map((item) => (
        <FeedItemCard key={item.id} item={item} />
      ))}

      {/* A failed REFRESH is not a failed cursor. The retained pages and
          the cursor derived from the last of them are still coherent, so
          advancing cannot skip anything — LOAD MORE deliberately stays
          available below, and this control refetches.
          EXCEPT on a denial: a permission boundary covers the whole wall,
          not one cursor, so the next page would be refused too. LOAD MORE
          is withdrawn there as well — see the paging branch below. */}
      {query.isRefetchError && (
        <ProfileReadFailure error={query.error} message={failureCopy} {...refetchProps} />
      )}

      {/* Cursor safety: while the NEXT cursor is failed, LOAD MORE is
          withdrawn so it cannot advance past — and skip — the page that
          failed. Retry resumes that same cursor via loadMore();
          ordinary paging returns once the query is progressing again. */}
      {query.isFetchNextPageError ? (
        <ProfileReadFailure error={query.error} message={failureCopy} {...nextPageProps} />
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

      {/* "End of the wall" is a claim about the SERVER having no more
          rows. A failed next page means we do not know that, so the
          claim is withheld until the cursor is healthy again. */}
      {!query.hasNextPage && !query.isFetchNextPageError && items.length > 0 && (
        <p className="bcc-mono mt-4 text-center text-bcc-text-secondary">
          End of the wall.
        </p>
      )}
    </div>
  );
}

/** Before the first page: while the browser reads it, or the server's seed is on its way. */
function ActivityLoading() {
  return (
    <div className="py-8">
      <p className="bcc-mono text-bcc-text-secondary">Loading activity…</p>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// ActivityEmpty — most users have a quiet wall when they first land.
// Frame the empty state as "nothing yet" rather than "missing feature."
// ─────────────────────────────────────────────────────────────────────

function ActivityEmpty() {
  return (
    <div className="bcc-panel mx-auto max-w-2xl">
      <PanelEmpty
        headingAs="h2"
        heading="Nothing here yet."
        hint="Reviews, blog posts, claimed pages, and pulled batches all show up here. Once this member posts on the floor, it lands on this wall."
      />
    </div>
  );
}
