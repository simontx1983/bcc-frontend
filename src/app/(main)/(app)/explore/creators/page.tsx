import type { Metadata } from "next";

import { EXPLORE_GROUP_LISTS } from "@/components/communities/explore-group-lists";
import { listPageMetadata } from "@/lib/seo/empty-pages";
import { staticPageMetadata } from "@/lib/seo/page-metadata";

import { exploreGroupListPage, type ExploreSearchParams } from "../ExploreGroupListPage";

/**
 * Explore ▸ NFT Collections: one card and one page per collection, its
 * holders' community (GET /groups?kind=nft). The owner, 2026-12-23: one
 * list, where there were two (creator pages and holder groups). Old
 * /directory?kind=creator, /communities?tab=gated and ?verified=1 links land
 * here. A later page, a chain or a search is the same list: its canonical is
 * this page. Out of search while it is empty (lib/seo/empty-pages).
 */
const METADATA = staticPageMetadata({
  title: EXPLORE_GROUP_LISTS.holders.title,
  description: EXPLORE_GROUP_LISTS.holders.description,
  path: EXPLORE_GROUP_LISTS.holders.path,
});

export function generateMetadata(): Promise<Metadata> {
  return listPageMetadata("/explore/creators", METADATA);
}

export default async function ExploreNftCollectionsPage({ searchParams }: { searchParams: Promise<ExploreSearchParams> }) {
  return exploreGroupListPage({ list: "holders", params: await searchParams });
}
