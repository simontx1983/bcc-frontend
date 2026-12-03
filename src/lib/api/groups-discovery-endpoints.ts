/**
 * Typed wrapper for /groups (§4.7.4 — cross-kind discovery).
 *
 * Server-safe (uses `bccFetch` directly) so the /communities server
 * component can fetch during SSR. Anonymous reads are explicitly
 * supported by the backend — pass `null` for the token when no
 * session is present.
 *
 * Pagination is offset-based (page / page_size). The candidate pool
 * is server-capped at 500 before sort+pagination — deep pagination
 * beyond that has imperfect cross-page sort. v1 scale is well under
 * this; if/when total exceeds 500 the backend swaps to SQL-side sort
 * and the client doesn't change.
 */

import { bccFetch } from "@/lib/api/client";
import type { GroupKind, GroupsDiscoveryResponse } from "@/lib/api/types";

export interface GroupsDiscoveryQueryParams {
  /**
   * Only groups of one kind (contract §4.7.4, v1.239), by the items' `type`:
   * `nft` (holder groups), `validator` (delegator groups), `hall`, `user`
   * (member-made) or `system`. Communities' kind tabs use it.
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
   * V1.6 — chain slug restricting to NFT-holder communities on that
   * chain (`cosmos`, `solana`, …). Filters via the group's
   * `_bcc_gate_chain_id` post_meta, so user/system groups and Halls
   * (no chain binding) drop out of chain-scoped results. Unknown
   * slugs return an empty list rather than 400.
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
  const search = new URLSearchParams();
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
  const path = qs === "" ? "groups" : `groups?${qs}`;

  return bccFetch<GroupsDiscoveryResponse>(path, {
    method: "GET",
    token,
    ...(signal !== undefined ? { signal } : {}),
  });
}
