/**
 * Typed wrapper for /groups (§4.7.4 — cross-kind discovery).
 *
 * Server-safe (uses `bccFetch` directly) so the group lists' server
 * pages (/communities, Explore's group tabs) can fetch during SSR. Anonymous reads are explicitly
 * supported by the backend — pass `null` for the token when no
 * session is present. A name search goes through the browser variant,
 * getGroupsDiscoveryAsClient.
 *
 * Pagination is offset-based (page / page_size). The candidate pool
 * is server-capped at 500 before sort+pagination — deep pagination
 * beyond that has imperfect cross-page sort. v1 scale is well under
 * this; if/when total exceeds 500 the backend swaps to SQL-side sort
 * and the client doesn't change.
 */

import type { AnonSeed } from "@/lib/api/anon-seed";
import { bccFetch, bccFetchAnonSeed, bccFetchAsClient } from "@/lib/api/client";
import type { GroupKind, GroupsDiscoveryResponse } from "@/lib/api/types";

export interface GroupsDiscoveryQueryParams {
  /** Name search, at most 100 characters (contract §4.7.4, v1.239). */
  q?: string;
  /**
   * Only groups of one kind (contract §4.7.4, v1.239), by the items' `type`:
   * `nft` (holder groups), `validator` (delegator groups), `hall`, `user`
   * (member-made) or `system`. Each group list sends one: /communities
   * `user`, Explore's group tabs `validator` and `nft` (GroupListResults).
   */
  kind?: GroupKind;
  /**
   * V1.6 — when true, restricts to communities the viewer is a member
   * of. Requires a token; anonymous viewers get an empty result back.
   * The response is viewer-scoped so the server emits
   * `Cache-Control: private, no-store` instead of the public 60s cache.
   */
  mine?: boolean;
  /**
   * Chain slug for Halls and chain-tagged or on-chain-gated groups.
   * Unbound groups drop out; unknown slugs return an empty list.
   */
  chain?: string;
  /** 1-based page index. Defaults server-side to 1. */
  page?: number;
  /** Items per page. Server caps at 50; default 20. */
  page_size?: number;
}

export function getGroupsDiscovery(
  params: GroupsDiscoveryQueryParams = {},
  token: string | null,
  signal?: AbortSignal
): Promise<GroupsDiscoveryResponse> {
  return bccFetch<GroupsDiscoveryResponse>(groupsDiscoveryPath(params), {
    method: "GET",
    token,
    ...(signal !== undefined ? { signal } : {}),
  });
}

/**
 * A group list as a signed-out visitor sees it. Token-less, so the cached
 * answer holds nothing about a viewer and every visitor can share it: the
 * empty-page rule's counts (lib/seo/empty-pages) and the landing page's
 * Halls.
 */
export function getGroupsDiscoveryAnon(
  params: GroupsDiscoveryQueryParams,
  revalidate: number
): Promise<GroupsDiscoveryResponse> {
  return bccFetch<GroupsDiscoveryResponse>(groupsDiscoveryPath(params), {
    method: "GET",
    token: null,
    revalidate,
  });
}

/**
 * The same shared copy as `getGroupsDiscoveryAnon`, with when it was read.
 * The sitemap needs that: during an outage the cache serves its last good
 * copy, however old (lib/seo/public-index).
 */
export function getGroupsDiscoveryAnonSeed(
  params: GroupsDiscoveryQueryParams,
  revalidate: number
): Promise<AnonSeed<GroupsDiscoveryResponse>> {
  return bccFetchAnonSeed<GroupsDiscoveryResponse>(groupsDiscoveryPath(params), revalidate);
}

/** The Halls with the most recent activity, as a signed-out visitor sees them, for the landing page. */
export function getActiveHallsAnon(count: number, revalidate: number): Promise<GroupsDiscoveryResponse> {
  return getGroupsDiscoveryAnon({ kind: "hall", page_size: count }, revalidate);
}

/**
 * The same read from the browser, with the viewer's own session. The
 * Communities name search uses it (useGroupsDiscoverySearch): a search is
 * rate-limited per viewer, and the server's requests all come from the
 * frontend's host, so signed-out searches made there would share one limit.
 */
export function getGroupsDiscoveryAsClient(
  params: GroupsDiscoveryQueryParams = {},
  signal?: AbortSignal
): Promise<GroupsDiscoveryResponse> {
  return bccFetchAsClient<GroupsDiscoveryResponse>(groupsDiscoveryPath(params), {
    method: "GET",
    ...(signal !== undefined ? { signal } : {}),
  });
}

function groupsDiscoveryPath(params: GroupsDiscoveryQueryParams): string {
  const search = new URLSearchParams();
  if (params.q !== undefined && params.q !== "") {
    search.set("q", params.q);
  }
  if (params.kind !== undefined) {
    search.set("kind", params.kind);
  }
  if (params.mine === true) {
    search.set("mine", "1");
  }
  if (params.chain !== undefined && params.chain !== "") {
    search.set("chain", params.chain);
  }
  if (params.page !== undefined) {
    search.set("page", String(params.page));
  }
  if (params.page_size !== undefined) {
    search.set("page_size", String(params.page_size));
  }
  const qs = search.toString();
  return qs === "" ? "groups" : `groups?${qs}`;
}
