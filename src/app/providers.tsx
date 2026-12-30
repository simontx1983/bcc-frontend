"use client";

import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import type { Session } from "next-auth";
import { SessionProvider } from "next-auth/react";
import dynamic from "next/dynamic";
import { useEffect, useState, type ReactNode } from "react";

import { AnalyticsConsentBanner } from "@/components/analytics/AnalyticsConsentBanner";
import { AnalyticsPageview } from "@/components/analytics/AnalyticsPageview";
import { PrivateRenderGate } from "@/components/auth/PrivateRenderGate";
import { SessionBoundaryBridge } from "@/components/auth/SessionBoundaryBridge";
import { FeedListsBridge } from "@/components/feed/FeedListsBridge";
import { UnsentCommentNotice } from "@/components/feed/UnsentComments";
import { PushReadBridge } from "@/components/notifications/PushReadBridge";
import { FingerprintReporter } from "@/components/system/FingerprintReporter";
import { BadgesProvider } from "@/hooks/useBadges";
import { retryTransientRead, transientRetryDelay } from "@/lib/api/errors";
import { ArrivalWindowPending } from "@/lib/arrival-window";
import { tidySignupReturnTo } from "@/lib/onboarding/return-to";

// Code-split — the modal renders null for most sessions (only fires on
// the post-auth eligible-communities activation moment), so its chunk
// stays out of the shared first-load bundle and streams in after
// hydration instead. Until then an explainer waits, because this window
// goes first.
const EligibleCommunitiesModal = dynamic(
  () =>
    import("@/components/auth/EligibleCommunitiesModal").then(
      (m) => m.EligibleCommunitiesModal
    ),
  { ssr: false, loading: ArrivalWindowPending }
);

/**
 * Client-side providers — wrap every page.
 *
 * - QueryClientProvider gives every component access to React Query.
 *   The `useState` keeps a stable QueryClient across re-renders and
 *   ensures it's created in the browser (not on the server, which
 *   would cause data leaks across requests).
 * - SessionProvider exposes useSession() everywhere; reads NEXT_AUTH
 *   cookies to know who's logged in.
 * - SessionBoundaryBridge hands the QueryClient, browser storage and
 *   signOut to `lib/auth/session-boundary`, which is what lets the API
 *   client tear down a session without importing this file.
 * - PrivateRenderGate unmounts the whole app subtree while a teardown is
 *   in progress. Clearing the query cache does NOT reset mounted
 *   observers, so unmounting is what actually hides the departing
 *   viewer's data.
 *
 * Default React Query config:
 *   - staleTime: 30s — view-models from the BCC API are cheap to
 *     re-fetch but stable for a few seconds. Server returns Cache-Control
 *     `private, max-age=60` on most read endpoints; 30s here aligns.
 *   - retry: at most once, and only when a second try can pass (5xx,
 *     network failure, 401, 408, a rate limit within the cap); a 403, 404
 *     or other client error is final at once (`retryTransientRead`). Then
 *     surface the error so the user sees a real error state instead of a
 *     hung spinner. Each request starts WordPress and a database
 *     connection, so a retry that cannot succeed is pure load.
 *   - retryDelay: React Query's backoff spread over 0.5×–1.5× so clients
 *     that failed together do not return together; a rate limit waits
 *     what the server says (`transientRetryDelay`).
 *   - refetchOnWindowFocus: false — too aggressive for the kind of
 *     content we render (cards, profiles). Re-enable per-query when
 *     it actually matters (live signals).
 *   - without a connection: a read with nothing to show yet fails, so the
 *     page shows its error text (`failFirstReadsOffline`).
 *   - gcTime: 2min — unmounted query data is garbage-collected after
 *     two minutes instead of React Query's 5-minute default. Tab-heavy
 *     surfaces (profile panels, card tabs) churn through a lot of
 *     one-off queries; the shorter window keeps the cache footprint
 *     bounded without hurting back-navigation within a session.
 */
export function Providers({
  children,
  session,
}: {
  children: ReactNode;
  session: Session | null;
}) {
  const [queryClient] = useState(createQueryClient);
  const signedIn = session !== null;
  useEffect(() => tidySignupReturnTo(signedIn), [signedIn]);

  return (
    <SessionProvider session={session}>
      <QueryClientProvider client={queryClient}>
        {/* Must sit INSIDE both providers: it needs the QueryClient and
            the session. Registers the session-boundary teardown so the
            low-level API client can end a session without importing this
            module. */}
        <SessionBoundaryBridge />
        {/* Everything private sits INSIDE the gate. When a teardown starts
            the gate swaps this subtree for a neutral placeholder, which
            unmounts every observer — the only thing that reliably stops
            the previous viewer's data being rendered. */}
        {/* Device-level, not viewer data: outside the gate so a teardown
            neither hides the analytics choice nor drops a page view. */}
        <AnalyticsPageview />
        <AnalyticsConsentBanner />
        <PrivateRenderGate>
          <BadgesProvider>
            {children}
            <FingerprintReporter />
            <PushReadBridge />
            <FeedListsBridge />
            <UnsentCommentNotice />
            <EligibleCommunitiesModal />
            <ReactQueryDevtools initialIsOpen={false} />
          </BadgesProvider>
        </PrivateRenderGate>
      </QueryClientProvider>
    </SessionProvider>
  );
}

/** The app's QueryClient, with the defaults described above Providers. */
export function createQueryClient(): QueryClient {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 2 * 60 * 1000,
        retry: retryTransientRead,
        retryDelay: transientRetryDelay,
        refetchOnWindowFocus: false,
      },
    },
  });
  failFirstReadsOffline(client);
  return client;
}

/**
 * Without a connection React Query holds a read back: no data, no error,
 * and `isLoading` false, which pages show as an empty list. Here a read
 * that has nothing to show yet isn't held back (`networkMode: "always"`), so
 * it fails and the page says so. When the connection is back it loads by
 * itself: a read without data is stale, and `refetchOnReconnect` stays on.
 *
 * It fails without asking anybody. A request reads the session first, and
 * next-auth then tells the other tabs to read it too: without a connection
 * they get none, and look signed out. The question comes at the moment of
 * the read, because the same function runs when the connection is back.
 *
 * A read that has data still waits for the connection. Run offline it could
 * only fail, and a number of screens show their error text in place of the
 * list on any failure.
 *
 * `networkMode` takes a fixed value and can't look at the data, so this is
 * decided where React Query fills in the defaults: on every render, and so
 * again once the data is there. Mutations are not touched.
 */
function failFirstReadsOffline(client: QueryClient): void {
  const fillIn = client.defaultQueryOptions.bind(client);
  client.defaultQueryOptions = ((options: Parameters<typeof fillIn>[0]) => {
    if (options._defaulted === true) return options;
    const filled = fillIn(options);
    const hasData =
      filled.initialData !== undefined ||
      client.getQueryCache().get(filled.queryHash)?.state.data !== undefined;
    if (filled.networkMode === undefined && !hasData) {
      filled.networkMode = "always";
      const read = filled.queryFn;
      if (typeof read === "function") {
        filled.queryFn = (context) =>
          onlineManager.isOnline() ? read(context) : Promise.reject(new TypeError("Failed to fetch"));
      }
    }
    return filled;
  }) as QueryClient["defaultQueryOptions"];
}
