/**
 * Explore's group tabs: Chain Halls (/explore), Validators Communities
 * (/explore/validator-communities) and NFT Collections (/explore/creators).
 * The groups BCC creates, which were types on /communities until the owner
 * moved them here (2026-12-18).
 *
 * Explore's header and tabs over the same filters and results as
 * /communities (GroupListSearch, GroupListResults): a name search and the
 * chain, the list's description and count, the community cards, the pager.
 * No membership scope: that is Communities'.
 *
 * Server component. The URL is the source of truth for the chain, the name
 * search and the page (group-list-url.ts, under each list's own keys), so
 * Back/Forward and a shared link "just work". A name search is read in the
 * browser (GroupListSearch); the header and tabs stay server-rendered
 * either way.
 *
 * A page past the end is a 404, as on /explore/validators: an empty list
 * there would say there are none, when there are, on an earlier page.
 */

import type { Route } from "next";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";

import { authOptions } from "@/lib/auth";
import { tokenFromSession } from "@/lib/api/client";
import { chainOptions, communityChainLabel } from "@/lib/communities/chain-catalog";
import { EXPLORE_GROUP_LISTS, type ExploreGroupList, type ExploreGroupListKey } from "@/components/communities/explore-group-lists";
import {
  groupListKeys,
  readGroupChain,
  readGroupPage,
  readGroupSearch,
  readHallChain,
} from "@/components/communities/group-list-url";
import {
  GroupListEmptyState,
  GroupListResults,
  isHallListing,
  listedNothing,
  loadGroupList,
} from "@/components/communities/GroupListResults";
import { GroupListSearch } from "@/components/communities/GroupListSearch";
import { loadHallChains } from "@/components/communities/HallsTabPanel";
import { RouteRail } from "@/components/layout/RouteRail";
import { SectionHeader } from "@/components/layout/SectionHeader";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { SectionTabs } from "@/components/ui/SectionTabs";

import { EXPLORE_SECTION, EXPLORE_TABS } from "./explore-tabs";

export type ExploreSearchParams = Record<string, string | string[] | undefined>;

/**
 * One group tab's page, for its route's page.tsx to return. A function the
 * page awaits rather than an async child component, so the page renders
 * whole wherever it is awaited (the tests render it that way).
 */
export async function exploreGroupListPage({
  list,
  params,
}: {
  list: ExploreGroupListKey;
  params: ExploreSearchParams;
}): Promise<ReactElement> {
  const spec: ExploreGroupList = EXPLORE_GROUP_LISTS[list];
  const keys = groupListKeys(spec.path);
  const page = readGroupPage(params[keys.page]);
  const q = readGroupSearch(params[keys.q]);
  // A Hall link keeps a chain the dropdown doesn't offer: the API answers empty.
  const chain = spec.kind === "hall" ? readHallChain(params[keys.chain]) : readGroupChain(params[keys.chain]);

  const session = await getServerSession(authOptions);
  const token = tokenFromSession(session);
  const [load, hallChains] = await Promise.all([
    loadGroupList({ kind: spec.kind, mine: false, chain, page, q, token }),
    spec.kind === "hall" ? loadHallChains() : [],
  ]);

  if (page > 1 && listedNothing(load)) notFound();

  const lede = (
    // The key: the same element goes to the server's list and to the
    // browser's search, and React asks for one where it arrives a second time.
    <p key="lede" className="max-w-2xl font-serif text-bcc-text-secondary">
      {spec.lede}
      {spec.note !== undefined && ` ${spec.note}`}
    </p>
  );

  return (
    // `bcc-page-wide` opts this grid page out of the app shell's 680px
    // reading-width cap (see globals.css escape hatch) — the trading-
    // card grid needs the full viewport to go multi-column.
    <div className="bcc-page-wide min-h-screen pb-24">
      <div className="max-sm:hidden">
        <RouteRail kicker={"FLOOR  //  EXPLORE"} label={spec.railLabel} />
      </div>

      <SectionHeader eyebrow={EXPLORE_SECTION.eyebrow} title={EXPLORE_SECTION.title} lede={EXPLORE_SECTION.lede} />

      <SectionTabs label="Explore sections" tabs={EXPLORE_TABS} current={spec.tab} phoneMenu />

      <GroupListSearch
        path={spec.path}
        kind={spec.kind}
        hallsListing={isHallListing(spec.kind, false)}
        mineOnly={false}
        chain={chain}
        q={q}
        page={page}
        lede={lede}
        empty={
          <GroupListEmptyState
            label="NO MATCHES"
            title={spec.empty?.searchTitle ?? "No communities match your search."}
            body="Try a different name or clear the filters."
          />
        }
        counted={spec.counted}
        {...(hallChains.length > 0 ? { chains: chainOptions(hallChains) } : {})}
      >
        {q === "" && (
          <GroupListResults
            path={spec.path}
            mineOnly={false}
            chain={chain}
            load={load}
            lede={lede}
            empty={<ExploreGroupEmptyState spec={spec} chain={chain} />}
            counted={spec.counted}
          />
        )}
      </GroupListSearch>
    </div>
  );
}

function ExploreGroupEmptyState({ spec, chain }: { spec: ExploreGroupList; chain: string | null }) {
  // A Hall list draws its own empty state (HallsTabPanel); this is never shown for one.
  const copy = spec.empty;
  if (copy === undefined) return null;
  if (chain !== null) {
    return (
      <GroupListEmptyState
        label={copy.label}
        title={copy.chainTitle(communityChainLabel(chain) ?? chain)}
        body="Pick a different chain, or clear the filter."
      />
    );
  }
  return (
    <GroupListEmptyState
      label={copy.label}
      title={copy.title}
      body={copy.body}
      action={
        // Delegator groups start on a validator's page.
        spec.kind === "validator" ? (
          <Link href={"/explore/validators" as Route} className={BUTTON_ROLE.secondary}>
            BROWSE VALIDATORS →
          </Link>
        ) : undefined
      }
    />
  );
}
