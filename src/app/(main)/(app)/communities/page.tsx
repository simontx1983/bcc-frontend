/**
 * /communities — the groups members make (§4.7.4, `kind=user`).
 *
 * The owner, 2026-12-18: "the explore page has every group BCC creates and
 * Community is every group users make". Halls, NFT holder groups and
 * delegator groups moved to Explore (Chain Halls, NFT Collections,
 * Validators Communities), so the Type chips went: All communities lists
 * one kind. Their old links redirect to their new homes (below).
 *
 * My communities is every group the member is in, of every kind (the owner,
 * 2026-12-18): a Hall or a holder group they joined on Explore is theirs
 * too, and this is where they find it again.
 *
 * All communities / My communities share one filter panel
 * (CommunityFilters): a name search and the chain in one row. Name, chain
 * and membership are combined by the API; a search never filters just one
 * loaded page. Creating a community is the header's action.
 *
 * Server component. URL is the source of truth for scope + filter + page
 * index (group-list-url.ts) so Back/Forward + share-link "just work"
 * without bolting on client router state. A name search (`q`) is read in
 * the browser (GroupListSearch), with the viewer's own session; the header
 * and tabs stay server-rendered either way.
 *
 * Auth: anon allowed. We forward the bearer when present: My communities
 * needs it.
 */

import type { Metadata, Route } from "next";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";

import { authOptions } from "@/lib/auth";
import { tokenFromSession } from "@/lib/api/client";
import { staticPageMetadata } from "@/lib/seo/page-metadata";
import { communityChainLabel } from "@/lib/communities/chain-catalog";
import {
  groupListHref,
  readGroupChain,
  readGroupPage,
  readGroupSearch,
  readHallChain,
  type GroupListPath,
} from "@/components/communities/group-list-url";
import {
  GroupListEmptyState,
  GroupListResults,
  groupListTotal,
  loadGroupList,
} from "@/components/communities/GroupListResults";
import { GroupListSearch } from "@/components/communities/GroupListSearch";
import { MyGroupInvitations } from "@/components/communities/MyGroupInvitations";
import { RouteRail } from "@/components/layout/RouteRail";
import { SectionHeader } from "@/components/layout/SectionHeader";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { SectionTabs, type SectionTab } from "@/components/ui/SectionTabs";
import { withActiveCount } from "@/components/ui/section-tab-counts";

interface PageProps {
  // Next 15 App Router: searchParams is async per the routes contract.
  searchParams: Promise<{
    tab?: string;
    verified?: string;
    mine?: string;
    chain?: string;
    page?: string;
    q?: string;
  }>;
}

/** Communities' section header (Site Structure A §10): the menu word as title. */
const COMMUNITIES_SECTION = {
  eyebrow: "COMMUNITIES · GROUPS",
  title: "Communities",
  lede: "Communities started by members around shared interests.",
} as const;

/**
 * One title and canonical: a later page, a chain filter or a search is the
 * same list (F-673, private tracker). An old type link redirects (below), so
 * it never needs its own.
 */
export const metadata: Metadata = staticPageMetadata({
  title: COMMUNITIES_SECTION.title,
  description: "Communities started by members around shared interests. Find yours.",
  path: "/communities",
});

/**
 * Where each old type link lives now. `?tab=member` was this list narrowed
 * to member-made groups, which is all it holds now.
 */
const MOVED_TYPES: Readonly<Record<string, GroupListPath>> = {
  halls: "/explore",
  gated: "/explore/creators",
  delegators: "/explore/validator-communities",
  member: "/communities",
};

export default async function CommunitiesDiscoveryPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const page = readGroupPage(params.page);
  const mineOnly = params.mine === "1";
  const q = readGroupSearch(params.q);

  // An old type link lands on its list's new home, keeping its chain,
  // search and page (and, for member-made groups, the scope). The Verified
  // chip became NFT Collections, so an old ?verified=1 link without a
  // type goes there too. Not a route move (route-moves.ts): those are cached
  // permanent redirects of retired paths, /communities is not retired, and
  // Next would carry `tab` into the destination.
  const movedTo =
    (params.tab !== undefined && Object.hasOwn(MOVED_TYPES, params.tab) ? MOVED_TYPES[params.tab] : undefined) ??
    (params.verified === "1" ? "/explore/creators" : undefined);
  if (movedTo !== undefined) {
    redirect(
      groupListHref(movedTo, {
        // A Hall link keeps a chain the dropdown doesn't offer, as the Hall list does.
        chain: movedTo === "/explore" ? readHallChain(params.chain) : readGroupChain(params.chain),
        q,
        page,
        mine: movedTo === "/communities" && mineOnly,
      }),
    );
  }

  const session = await getServerSession(authOptions);
  const token = tokenFromSession(session);
  const isAnon = session === null;

  const chain = readGroupChain(params.chain);
  // All communities: member-made groups. My communities: every kind.
  const kind = mineOnly ? null : "user";
  const load = await loadGroupList({ kind, mine: mineOnly, chain, page, q, token });
  const currentTab = groupListHref("/communities", { chain, q, mine: mineOnly });
  // The scope tab's count is its whole list's; once a filter narrows it,
  // the count moves to the results line, which says what it counts.
  const filtered = q !== "" || chain !== null;

  return (
    // `bcc-page-wide` opts this grid page out of the app shell's 680px
    // reading-width cap (see globals.css escape hatch) — the trading-
    // card grid needs the full viewport to go multi-column.
    <div className="bcc-page-wide min-h-screen pb-24">
      <CommunitiesHeader isAnon={isAnon} />
      <SectionTabs
        label="Communities sections"
        tabs={withActiveCount(communityScopeTabs(chain, q), currentTab, filtered ? undefined : groupListTotal(load))}
        current={currentTab}
      />

      {/* F-272: the member's open invitations — the only way into a secret
          community (user decision: here, not Settings). Renders nothing
          when there are none. */}
      {!isAnon && <MyGroupInvitations />}

      <GroupListSearch
        path="/communities"
        kind={kind}
        hallsListing={false}
        mineOnly={mineOnly}
        chain={chain}
        q={q}
        page={page}
        lede={null}
        empty={<EmptyState chain={chain} isAnon={isAnon} mineOnly={mineOnly} searched />}
      >
        {q === "" && (
          <GroupListResults
            path="/communities"
            mineOnly={mineOnly}
            chain={chain}
            load={load}
            lede={null}
            empty={<EmptyState chain={chain} isAnon={isAnon} mineOnly={mineOnly} />}
          />
        )}
      </GroupListSearch>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────

/** Both membership scopes share one section header; creating a community is its action. */
function CommunitiesHeader({ isAnon }: { isAnon: boolean }) {
  return (
    <>
      <div className="max-sm:hidden">
        <RouteRail kicker={"FLOOR  //  COMMUNITIES"} label={"FILE INDEX  //  ALL COMMUNITIES"} />
      </div>
      <SectionHeader
        eyebrow={COMMUNITIES_SECTION.eyebrow}
        title={COMMUNITIES_SECTION.title}
        lede={COMMUNITIES_SECTION.lede}
        action={<CreateCommunityCta isAnon={isAnon} />}
        // The communities grid runs at 1440px; the header lines up with it.
        containerClassName="max-w-[1440px] px-6 sm:px-8"
      />
    </>
  );
}

/**
 * The header's one action: the in-app create flow, or sign-in first when
 * signed out, instead of a create page that can't be submitted. Both take
 * the primary role (UI audit A9 phase 1b), like a Hall's SIGN IN TO JOIN
 * and a validator's CLAIM THIS PAGE.
 */
function CreateCommunityCta({ isAnon }: { isAnon: boolean }) {
  if (isAnon) {
    return (
      <Link
        href={"/login" as Route}
        className={BUTTON_ROLE.primary}
        title="Sign in to create a community"
      >
        <span aria-hidden>＋</span>
        Sign in to create
      </Link>
    );
  }

  // V1.6 — in-app create flow at /communities/new. Internal Next
  // route, no target=_blank, no WP-host hop. The page handles the
  // POST /me/groups call + redirect-on-success.
  return (
    <Link
      href={"/communities/new" as Route}
      // Not painted like /communities/new's submit any more: that one sits
      // on a cream paper form, where the roles (built for the theme
      // surfaces) don't apply.
      className={BUTTON_ROLE.primary}
    >
      <span aria-hidden>＋</span>
      Create community
    </Link>
  );
}

/** All communities / My communities, each keeping the chain and the search. */
function communityScopeTabs(chain: string | null, q: string): readonly SectionTab[] {
  return [
    { label: "All communities", href: groupListHref("/communities", { chain, q }) },
    { label: "My communities", href: groupListHref("/communities", { chain, q, mine: true }) },
  ];
}

function EmptyState({
  chain,
  isAnon,
  mineOnly,
  searched = false,
}: {
  chain: string | null;
  isAnon: boolean;
  mineOnly: boolean;
  /** For a name search. */
  searched?: boolean;
}) {
  const chainLabel = chain !== null
    ? (communityChainLabel(chain) ?? chain)
    : null;

  if (mineOnly && isAnon) {
    return (
      <GroupListEmptyState
        label="SIGN IN"
        title="Sign in to see your communities."
        body={
          "My communities lists every room you're a member of — sign in to surface them, " +
          "or browse All to see what's on the floor."
        }
        action={
          // The primary role (A9 phase 1b). It was an ink pill, which on
          // this theme panel all but vanished in dark (testnet audit B2).
          <Link href={"/login" as Route} className={BUTTON_ROLE.primary}>
            SIGN IN →
          </Link>
        }
      />
    );
  }
  if (searched) {
    return <GroupListEmptyState label="NO MATCHES" title="No communities match your search." body="Try a different name or clear the filters." />;
  }
  if (mineOnly && chain !== null) {
    return (
      <GroupListEmptyState
        label="NO MEMBERSHIPS"
        title={`You're not in any ${chainLabel} communities yet.`}
        body={`Drop the chain filter to see every room you've joined, or browse ${chainLabel} from All to find one to join.`}
      />
    );
  }
  if (mineOnly) {
    return (
      <GroupListEmptyState
        label="NO MEMBERSHIPS"
        // cadence-pressure-guard:allow — neutral empty-state fact, no attest cadence or temporal pressure
        title="You haven't joined anything yet."
        body="Hop into a room from All — once you join, it'll show up here for one-click access."
      />
    );
  }
  if (chain !== null) {
    return (
      <GroupListEmptyState
        label="NO COMMUNITIES"
        title={`No ${chainLabel} communities yet.`}
        body="Pick a different chain or clear the filter to see what's on the floor."
      />
    );
  }
  return (
    <GroupListEmptyState
      label="NO COMMUNITIES"
      title="No communities yet."
      body="First one's coming. Check back as the floor fills in."
    />
  );
}
