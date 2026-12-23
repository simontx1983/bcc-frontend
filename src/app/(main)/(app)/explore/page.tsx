/**
 * /explore — Explore ▸ Chain Halls, Explore's first tab and what it opens
 * on (the owner, 2026-12-18). The Halls list moved here from
 * /communities?tab=halls; ExploreGroupListPage draws it. A later page, a
 * chain or a search is the same list: its canonical is /explore.
 *
 * Explore ▸ Validators owned this address until then and moved to
 * /explore/validators. A link here with any key the validator list reads
 * (VALIDATOR_LIST_KEYS: a chain, a search, a page, a sort, a trust or a
 * status) is an old validator link, saved or crawled, so it goes there with
 * its whole query (the owner, 2026-12-18: an old `/explore?chain=X` opens
 * that chain's validators). Chain Halls names its own keys apart
 * (`hall_chain`, `hall_q`, `hall_page`, group-list-url.ts), so its filters
 * never trip this. Not a route move (route-moves.ts): those are cached
 * permanent redirects of retired paths, and /explore itself is not retired.
 */

import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";

import { EXPLORE_GROUP_LISTS } from "@/components/communities/explore-group-lists";
import { VALIDATOR_LIST_KEYS } from "@/lib/directory/validator-list-url";
import { staticPageMetadata } from "@/lib/seo/page-metadata";

import { exploreGroupListPage, type ExploreSearchParams } from "./ExploreGroupListPage";

interface PageProps {
  searchParams: Promise<ExploreSearchParams>;
}

export const metadata: Metadata = staticPageMetadata({
  title: EXPLORE_GROUP_LISTS.halls.title,
  description: EXPLORE_GROUP_LISTS.halls.description,
  path: EXPLORE_GROUP_LISTS.halls.path,
});

export default async function ExploreChainHallsPage({ searchParams }: PageProps) {
  const params = await searchParams;

  if (VALIDATOR_LIST_KEYS.some((name) => params[name] !== undefined)) {
    const query = new URLSearchParams();
    for (const [name, value] of Object.entries(params)) {
      for (const one of Array.isArray(value) ? value : value !== undefined ? [value] : []) query.append(name, one);
    }
    redirect(`/explore/validators?${query.toString()}` as Route);
  }

  return exploreGroupListPage({ list: "halls", params });
}
