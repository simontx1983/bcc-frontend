import type { Metadata } from "next";

import { EXPLORE_GROUP_LISTS } from "@/components/communities/explore-group-lists";
import { listPageMetadata } from "@/lib/seo/empty-pages";
import { staticPageMetadata } from "@/lib/seo/page-metadata";

import { exploreGroupListPage, type ExploreSearchParams } from "../ExploreGroupListPage";

/**
 * Explore ▸ Validators Communities: the delegator groups validators open
 * (GET /groups?kind=validator). An old /communities?tab=delegators link
 * redirects here. A later page, a chain or a search is the same list: its
 * canonical is this page. Out of search while it is empty
 * (lib/seo/empty-pages).
 */
const METADATA = staticPageMetadata({
  title: EXPLORE_GROUP_LISTS.delegators.title,
  description: EXPLORE_GROUP_LISTS.delegators.description,
  path: EXPLORE_GROUP_LISTS.delegators.path,
});

export function generateMetadata(): Promise<Metadata> {
  return listPageMetadata("/explore/validator-communities", METADATA);
}

export default async function ExploreValidatorCommunitiesPage({ searchParams }: { searchParams: Promise<ExploreSearchParams> }) {
  return exploreGroupListPage({ list: "delegators", params: await searchParams });
}
