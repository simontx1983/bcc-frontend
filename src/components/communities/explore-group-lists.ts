import type { Route } from "next";

import type { CountedNoun } from "@/components/communities/CommunitiesResults";
import type { GroupListPath } from "@/components/communities/group-list-url";
import type { GroupKind } from "@/lib/api/types";

/**
 * Explore's lists of the groups BCC creates (the owner, 2026-12-18: "the
 * explore page has every group BCC creates and Community is every group
 * users make"). Each was a type on /communities; their old links redirect
 * here (the Communities page). Each list's path, wire kind and copy, in one
 * place: Explore's ExploreGroupListPage draws them, and a group's own page
 * links back to its list (community-detail.tsx).
 *
 *   - Chain Halls (/explore): Explore's first tab and what it opens on.
 *     GET /halls.
 *   - Validators Communities (/explore/validator-communities): the
 *     delegator groups a validator's operator opens, `kind=validator`.
 *   - NFT Collections (/explore/creators): one page per NFT collection, which
 *     is its holders' community, `kind=nft`.
 *
 * A plain module (no "use client"): server and client components read it.
 */
export interface ExploreGroupList {
  path: GroupListPath;
  /** GET /groups' `kind`; "hall" reads GET /halls instead. */
  kind: GroupKind;
  /** The Explore tab the list sits under (SectionTabs' `current`). */
  tab: Route;
  /** The tab title and share title. */
  title: string;
  /** The share description. */
  description: string;
  /** The right-hand label of the page's rail. */
  railLabel: string;
  /** What the list is, above the count. */
  lede: string;
  /** On the page after the lede, not in the share description. */
  note?: string;
  /** What the count counts, when the list says something other than communities. */
  counted?: CountedNoun;
  /** The empty state; a Hall list draws its own (HallsTabPanel). */
  empty?: {
    label: string;
    title: string;
    body: string;
    chainTitle: (chainLabel: string) => string;
    /** A name search with no match; "No communities match your search." when absent. */
    searchTitle?: string;
  };
}

export const EXPLORE_GROUP_LISTS = {
  halls: {
    path: "/explore",
    kind: "hall",
    tab: "/explore",
    title: "Chain Halls",
    description:
      "Halls are open communities, one for each chain from Cosmos Hub to Bitcoin. Ask a question or post your own update.",
    railLabel: "FILE INDEX  //  ALL CHAIN HALLS",
    lede: "Communities run by Blue Collar Crypto, each for a chain or a shared subject.",
    // Setting a primary Hall lives only on the Hall's own page, next to
    // Join; there is no settings surface for it.
    note: "Open a Hall to join it, and set one as your primary from that Hall’s page; you can hold membership in many.",
  },
  delegators: {
    path: "/explore/validator-communities",
    kind: "validator",
    tab: "/explore/validator-communities",
    title: "Validators Communities",
    description:
      "Groups a validator opens for the people who delegate to it. You join once your delegation is verified on chain.",
    railLabel: "FILE INDEX  //  ALL VALIDATORS COMMUNITIES",
    lede: "Groups a validator opens for the people who delegate to it. You join once your delegation is verified on chain.",
    empty: {
      label: "NO DELEGATOR GROUPS",
      title: "No validator has opened a delegator group.",
      body:
        "A validator's operator can create one from the validator's page and set the minimum delegation. " +
        "When one opens, it shows up here.",
      chainTitle: (chainLabel) => `No delegator groups on ${chainLabel}.`,
    },
  },
  holders: {
    path: "/explore/creators",
    kind: "nft",
    tab: "/explore/creators",
    title: "NFT Collections",
    description: "NFT collections: one page each, with a community for the people who own one.",
    railLabel: "FILE INDEX  //  ALL NFT COLLECTIONS",
    lede: "One page for each NFT collection. If you own one of its NFTs, you can join its community.",
    counted: { one: "COLLECTION", many: "COLLECTIONS", results: "NFT collection results" },
    empty: {
      label: "NO COLLECTIONS",
      title: "No NFT collections yet.",
      body: "A collection shows up here once BCC has approved it.",
      chainTitle: (chainLabel) => `No NFT collections on ${chainLabel}.`,
      searchTitle: "No NFT collections match your search.",
    },
  },
} as const satisfies Record<string, ExploreGroupList>;

export type ExploreGroupListKey = keyof typeof EXPLORE_GROUP_LISTS;
