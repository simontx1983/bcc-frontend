"use client";

/**
 * useDirectory — paginated cards-list query for the §G1/§G2 directory.
 *
 * Built on TanStack `useInfiniteQuery` so a "Load more" button is a
 * single `fetchNextPage()` call and pages stay coherent across
 * filter changes (the query key includes the filter signature, so
 * changing a filter invalidates the cache for that filter set
 * automatically without leaking pages from the prior shape).
 *
 * Pagination model:
 *   - Page-based (1-based), matches the cards-list endpoint contract.
 *   - `getNextPageParam` returns the next page number when `has_more`
 *     is true, or `undefined` when exhausted.
 *
 * Stale time: 60s — directory data changes slowly (trust scores
 * recompute every 5 min server-side; new validators / creators land
 * over hours, not seconds). Longer stale time means smoother
 * filter-toggle UX without spurious refetches.
 *
 * Anon-OK: the cards-list endpoint does not require auth, so the hook
 * fires for both signed-in and anonymous viewers. Per-viewer
 * `permissions` on each Card vary by session.
 */

import {
  hashKey,
  useInfiniteQuery,
  type InfiniteData,
  type QueryKey,
} from "@tanstack/react-query";

import { anonSeedQueryOptions, mapAnonSeed, type AnonSeed } from "@/lib/api/anon-seed";
import { getCardsList } from "@/lib/api/cards-list-endpoints";
import { rateLimitedRetryDelay, retryRateLimitedRead } from "@/lib/api/errors";
import { cardsListParams } from "@/lib/directory/cards-list-params";
import type {
  BccApiError,
  CardsListResponse,
  DirectoryKind,
  DirectorySort,
  DirectoryTier,
  ValidatorStatusFilter,
} from "@/lib/api/types";

/** Filter signature consumed by the hook — matches the URL param surface. */
export interface DirectoryFilters {
  kind: DirectoryKind | null;
  tier: DirectoryTier | null;
  sort: DirectorySort;
  q: string;
  /**
   * §G2 — when true, the server restricts results to tier ≥ neutral
   * (good standing). Composes with `tier` via AND server-side.
   */
  goodStandingOnly: boolean;
  /**
   * Chain slug filter — null when no chain is selected. Server-side
   * the chain JOIN only fires for validator-backed pages, so this is
   * effective today only when `kind === 'validator'`. The page-level
   * filter UI hides the chain pill outside that kind so a user can't
   * accidentally select a chain that would just zero out their results.
   */
  chain: string | null;
  /**
   * Validator-only axes — set by Explore ▸ Validators (`/explore/validators`), left
   * null on the Projects and Creators tabs (they never expose these).
   * The server treats them as no-ops on non-validator kinds.
   */
  status?: ValidatorStatusFilter | null;
  minSelfStake?: number | null;
  /**
   * The page the list opens on (`?page=3`), so "Load more" goes on to 4.
   * Absent on page 1.
   */
  startPage?: number;
}

/**
 * The list's first page as the server read it, with the filters it is for
 * (the visitor can change filters while the page still holds the seed) and
 * how old the shared copy is (`lib/api/anon-seed`), so staleness counts
 * from the read.
 */
export interface DirectorySeed extends AnonSeed<CardsListResponse> {
  filters: DirectoryFilters;
}

export const DIRECTORY_QUERY_KEY_ROOT = ["directory"] as const;

/**
 * Build a stable cache key for the current filter set. The hook key
 * includes the filter signature so different filter combos cache
 * independently and React Query doesn't bleed pages across changes.
 */
export function directoryQueryKey(filters: DirectoryFilters): QueryKey {
  return [
    ...DIRECTORY_QUERY_KEY_ROOT,
    filters.kind ?? "all",
    filters.tier ?? "all",
    filters.sort,
    filters.q,
    filters.goodStandingOnly ? "gs" : "any",
    filters.chain ?? "any-chain",
    filters.status ?? "any-status",
    filters.minSelfStake ?? "any-stake",
    ...(filters.startPage !== undefined ? ["from", filters.startPage] : []),
  ] as const;
}

export function useDirectory(filters: DirectoryFilters, seed?: DirectorySeed) {
  const queryKey = directoryQueryKey(filters);
  const startPage = filters.startPage ?? 1;
  const seeded = seed !== undefined && hashKey(directoryQueryKey(seed.filters)) === hashKey(queryKey);

  return useInfiniteQuery<
    CardsListResponse,
    BccApiError,
    InfiniteData<CardsListResponse>,
    QueryKey,
    number
  >({
    queryKey,
    initialPageParam: startPage,
    queryFn: ({ pageParam, signal }) =>
      getCardsList(cardsListParams(filters, pageParam), signal),
    getNextPageParam: (lastPage) =>
      lastPage.pagination.has_more
        ? lastPage.pagination.page + 1
        : undefined,
    staleTime: 60_000,
    // bcc-trust #716: a search (`q`) is throttled at 10 per 5 s per caller.
    // A 429 waits and tries again instead of showing a load failure;
    // DirectoryGrid says so meanwhile. Covers /directory and /validators.
    retry: retryRateLimitedRead,
    retryDelay: rateLimitedRetryDelay,
    ...anonSeedQueryOptions(
      seeded ? mapAnonSeed(seed, (data) => ({ pages: [data], pageParams: [startPage] })) : undefined,
    ),
  });
}
