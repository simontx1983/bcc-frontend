import { redirect } from "next/navigation";

import { EXPLORE_GROUP_LISTS } from "@/components/communities/explore-group-lists";
import { groupListHref, readGroupChain, readGroupPage, readGroupSearch } from "@/components/communities/group-list-url";

import type { ExploreSearchParams } from "../../ExploreGroupListPage";

/**
 * The holder groups had their own list here until 2026-12-23; it is the NFT
 * Collections list now. An old link keeps its chain, name search and page.
 * Not a route move (route-moves.ts): those are cached permanently, and this
 * address may be wanted again.
 */
export default async function MovedNftHolderGroupsPage({ searchParams }: { searchParams: Promise<ExploreSearchParams> }) {
  const params = await searchParams;
  redirect(
    groupListHref(EXPLORE_GROUP_LISTS.holders.path, {
      chain: readGroupChain(params["chain"]),
      q: readGroupSearch(params["q"]),
      page: readGroupPage(params["page"]),
    }),
  );
}
