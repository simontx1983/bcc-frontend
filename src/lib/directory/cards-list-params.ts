/**
 * The /cards request a filter set makes. A plain module, so the browser
 * hook (`useDirectory`) and the server read of the same list
 * (`validator-list-seed.ts`) ask for the same thing.
 */

import type { DirectoryFilters } from "@/hooks/useDirectory";
import type { CardsListQueryParams } from "@/lib/api/types";

const PAGE_SIZE = 24;

export function cardsListParams(filters: DirectoryFilters, page: number): CardsListQueryParams {
  const params: CardsListQueryParams = {
    sort: filters.sort,
    page,
    per_page: PAGE_SIZE,
  };
  if (filters.kind !== null) {
    params.kind = filters.kind;
  }
  if (filters.tier !== null) {
    params.tier = filters.tier;
  }
  if (filters.q !== "") {
    params.q = filters.q;
  }
  if (filters.goodStandingOnly) {
    params.good_standing_only = true;
  }
  if (filters.chain !== null && filters.chain !== "") {
    params.chain = filters.chain;
  }
  if (filters.status !== null && filters.status !== undefined) {
    params.status = filters.status;
  }
  if (filters.minSelfStake !== null && filters.minSelfStake !== undefined) {
    params.min_self_stake = filters.minSelfStake;
  }
  return params;
}
