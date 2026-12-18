import type { Metadata } from "next";

import { EXPLORE_GROUP_LISTS } from "@/components/communities/explore-group-lists";
import { staticPageMetadata } from "@/lib/seo/page-metadata";

import { exploreGroupListPage, type ExploreSearchParams } from "../../ExploreGroupListPage";
import { NftCollectionsViews } from "../../NftCollectionsViews";

/**
 * Explore ▸ NFT Collections ▸ Groups: the holder groups of NFT collections
 * (GET /groups?kind=nft), the tab's second view beside Collections. An old
 * /communities?tab=gated or ?verified=1 link redirects here. A later page, a
 * chain or a search is the same list: its canonical is this page.
 */
export const metadata: Metadata = staticPageMetadata({
  title: EXPLORE_GROUP_LISTS.holders.title,
  description: EXPLORE_GROUP_LISTS.holders.description,
  path: EXPLORE_GROUP_LISTS.holders.path,
});

export default async function ExploreNftHolderGroupsPage({ searchParams }: { searchParams: Promise<ExploreSearchParams> }) {
  return exploreGroupListPage({
    list: "holders",
    params: await searchParams,
    views: <NftCollectionsViews current={EXPLORE_GROUP_LISTS.holders.path} />,
  });
}
