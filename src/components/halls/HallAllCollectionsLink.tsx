/**
 * "All 19 →" on a Hall's NFT Collections tab (the project owner,
 * 2026-12-26): opens Explore ▸ NFT Collections, filtered to the Hall's chain.
 *
 * The number is that list's own total, so it always matches what the link
 * opens. It is NOT the Hall's `collection_count`: that one counts every
 * collection known on the chain, also those with no page to open.
 *
 * One item is read, never the list: a chain can have thousands. The copy is
 * the shared guest one. No link when:
 *   - the read fails;
 *   - the list has nothing beyond what the Hall already shows;
 *   - Explore can't filter by this chain (it would open every chain's list).
 *
 * Async server component: wrap it in <Suspense>, so the Hall never waits.
 */

import { EXPLORE_GROUP_LISTS } from "@/components/communities/explore-group-lists";
import { groupListHref, readGroupChain } from "@/components/communities/group-list-url";
import { AllLink } from "@/components/halls/HallChainContent";
import { ANON_SSR_REVALIDATE_SECONDS } from "@/lib/api/cache-policy";
import { getGroupsDiscoveryAnon } from "@/lib/api/groups-discovery-endpoints";

export async function HallAllCollectionsLink({
  chain,
  shown,
}: {
  chain: string | null;
  /** How many collections the Hall itself shows. */
  shown: number;
}) {
  const listChain = readGroupChain(chain ?? undefined);
  if (listChain === null) return null;

  const total = await getGroupsDiscoveryAnon(
    { kind: "nft", chain: listChain, page_size: 1 },
    ANON_SSR_REVALIDATE_SECONDS,
  )
    .then((list) => list.pagination.total)
    .catch(() => null);
  // Asked this way round, a missing total draws no link either.
  if (!(total !== null && total > shown)) return null;

  return (
    <AllLink
      href={groupListHref(EXPLORE_GROUP_LISTS.holders.path, { chain: listChain })}
      total={total}
      what="collections"
    />
  );
}
