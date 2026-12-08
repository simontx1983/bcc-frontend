/**
 * /communities' URLs: the list's scope, chain, name search, membership and
 * page, in one place, for the server page and the browser-side search
 * (CommunitySearchResults) alike.
 */

import type { Route } from "next";

import { isCommunityKindTab, kindTabHref, type CommunityKindTab } from "@/components/communities/community-kind-tabs";

/** The list the page shows: All (or its My communities scope), or a kind tab. */
export type CommunitiesScope = "all" | "mine" | CommunityKindTab;

export function buildCommunitiesHref({
  scope,
  chain,
  page,
  q = "",
  mineOnly = scope === "mine",
}: {
  scope: CommunitiesScope;
  chain: string | null;
  page?: number;
  q?: string;
  mineOnly?: boolean;
}): Route {
  if (isCommunityKindTab(scope)) return kindTabHref(scope, { chain, page, q, mine: mineOnly });
  const parts: string[] = [];
  if (mineOnly) parts.push("mine=1");
  if (chain !== null && chain !== "") parts.push(`chain=${encodeURIComponent(chain)}`);
  if (q !== "") parts.push(`q=${encodeURIComponent(q)}`);
  if (page !== undefined && page > 1) parts.push(`page=${page}`);
  return (parts.length === 0
    ? "/communities"
    : `/communities?${parts.join("&")}`) as Route;
}
