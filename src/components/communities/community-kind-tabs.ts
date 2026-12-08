import type { Route } from "next";

import type { GroupKind } from "@/lib/api/types";

/**
 * Communities' kind tabs: the discovery list narrowed to one kind of group
 * (`kind` on GET /groups, contract §4.7.4). The one place their URLs are
 * spelled. Plain module, like halls-tab-href.ts, so client components can
 * import it too.
 *
 *   - Gated NFTs (`?tab=gated`): holder groups, `kind=nft`. An old
 *     /communities?verified=1 link redirects here: the Verified chip became
 *     this tab.
 *   - Delegators (`?tab=delegators`): delegator groups, `kind=validator`,
 *     which a validator's operator opens for the people who delegate to it.
 *
 * Not `verified=1` for Gated NFTs: that set is holder AND delegator groups
 * (GroupsDiscoveryEndpoint), so delegator groups would show under an NFT
 * label once they exist.
 */
export const COMMUNITY_KIND_TABS = {
  halls: { kind: "hall", label: "Halls" },
  member: { kind: "user", label: "Member-created groups" },
  gated: { kind: "nft", label: "NFT holder groups" },
  delegators: { kind: "validator", label: "Delegator groups" },
} as const satisfies Record<string, { kind: GroupKind; label: string }>;

export type CommunityKindTab = keyof typeof COMMUNITY_KIND_TABS;

export function isCommunityKindTab(tab: string | undefined): tab is CommunityKindTab {
  return tab !== undefined && Object.hasOwn(COMMUNITY_KIND_TABS, tab);
}

/** A kind tab's URL, with an optional chain and page (page 1 is left off). */
export function kindTabHref(
  tab: CommunityKindTab,
  { chain = null, page, q, mine }: { chain?: string | null | undefined; page?: number | undefined; q?: string; mine?: boolean } = {},
): Route {
  const parts = [`tab=${tab}`];
  if (chain !== null && chain !== "") parts.push(`chain=${encodeURIComponent(chain)}`);
  if (q !== undefined && q !== "") parts.push(`q=${encodeURIComponent(q)}`);
  if (mine === true) parts.push("mine=1");
  if (page !== undefined && page > 1) parts.push(`page=${page}`);
  return `/communities?${parts.join("&")}` as Route;
}

export const GATED_TAB_HREF = kindTabHref("gated");
export const DELEGATORS_TAB_HREF = kindTabHref("delegators");
