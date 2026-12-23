/**
 * Typed wrapper for GET /bcc/v1/cards (§G1/§G2 directory list).
 *
 * Sibling to the per-card cards/:type/:id endpoint — same per-item
 * Card shape, just batched + filtered. The endpoint is anonymous-OK
 * (no session required to browse), but viewer-aware permissions
 * (`can_watch`, `can_review`, …) only resolve correctly when the
 * server sees the Bearer token. We use `bccFetchAsClient` so that
 * NextAuth's session is read in the browser and forwarded as
 * Authorization: Bearer automatically — signed-in viewers get
 * `allowed: true` on Keep Tabs; anon viewers still get the page
 * back, just with permissions locked.
 */

import type { AnonSeed } from "@/lib/api/anon-seed";
import { bccFetch, bccFetchAnonSeed, bccFetchAsClient } from "@/lib/api/client";
import type { CardsListQueryParams, CardsListResponse } from "@/lib/api/types";

function cardsListPath(params: CardsListQueryParams): string {
  const search = new URLSearchParams();

  if (params.kind !== undefined) {
    search.set("kind", params.kind);
  }
  if (params.tier !== undefined) {
    search.set("tier", params.tier);
  }
  if (params.sort !== undefined) {
    search.set("sort", params.sort);
  }
  if (params.q !== undefined && params.q !== "") {
    search.set("q", params.q);
  }
  if (params.page !== undefined) {
    search.set("page", String(params.page));
  }
  if (params.per_page !== undefined) {
    search.set("per_page", String(params.per_page));
  }
  if (params.good_standing_only === true) {
    search.set("good_standing_only", "1");
  }
  if (params.chain !== undefined && params.chain !== "") {
    search.set("chain", params.chain);
  }
  if (params.status !== undefined) {
    search.set("status", params.status);
  }
  if (params.min_self_stake !== undefined) {
    search.set("min_self_stake", String(params.min_self_stake));
  }

  const qs = search.toString();
  return qs === "" ? "cards" : `cards?${qs}`;
}

export function getCardsList(
  params: CardsListQueryParams,
  signal?: AbortSignal
): Promise<CardsListResponse> {
  return bccFetchAsClient<CardsListResponse>(cardsListPath(params), {
    method: "GET",
    ...(signal !== undefined ? { signal } : {}),
  });
}

/**
 * ANONYMOUS server-side read of the same list, so its cards are in the
 * page's HTML. It takes no token: the answer goes into a Data Cache entry
 * every signed-out reader shares.
 */
export function getCardsListAnon(params: CardsListQueryParams, revalidate: number): Promise<CardsListResponse> {
  return bccFetch<CardsListResponse>(cardsListPath(params), { method: "GET", token: null, revalidate });
}

/** The same read as a seed (`anon-seed.ts`): the page, with how old the shared copy is. */
export function getCardsListAnonSeed(
  params: CardsListQueryParams,
  revalidate: number,
): Promise<AnonSeed<CardsListResponse>> {
  return bccFetchAnonSeed<CardsListResponse>(cardsListPath(params), revalidate);
}
