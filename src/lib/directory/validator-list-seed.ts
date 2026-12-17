/**
 * Server read of Explore ▸ Validators' first list page, so the validators
 * and the links to their pages are in the HTML.
 *
 * Signed-out visitors only, and only the plain lists: the read is token-less
 * and its cached copy is shared, signed-in cards carry that member's own
 * state, and a search is throttled per caller while every server read comes
 * from one. So the set of reads is bounded: 13 lists (all, and 12 chains) of
 * at most 20 pages. Anything else, and any failed read, returns undefined and
 * the browser loads the list as it always did.
 *
 * The page and its description share one read per request.
 */

import { cache } from "react";

import type { DirectoryFilters, DirectorySeed } from "@/hooks/useDirectory";
import { ANON_SSR_REVALIDATE_SECONDS } from "@/lib/api/cache-policy";
import { getCardsListAnon } from "@/lib/api/cards-list-endpoints";
import { cardsListParams } from "@/lib/directory/cards-list-params";
import { DEFAULT_VALIDATOR_FILTERS, isPlainValidatorList } from "@/lib/directory/validator-list-url";

const readPlainList = cache((chain: string | null, page: number) =>
  getCardsListAnon(cardsListParams({ ...DEFAULT_VALIDATOR_FILTERS, chain }, page), ANON_SSR_REVALIDATE_SECONDS),
);

export async function readValidatorListSeed(
  filters: DirectoryFilters,
  signedIn: boolean,
): Promise<DirectorySeed | undefined> {
  if (signedIn || !isPlainValidatorList(filters)) return undefined;
  try {
    const updatedAt = Date.now();
    const data = await readPlainList(filters.chain, filters.startPage ?? 1);
    return Array.isArray(data?.items) && data.pagination != null ? { filters, data, updatedAt } : undefined;
  } catch {
    return undefined;
  }
}
