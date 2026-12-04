/**
 * /communities — cross-kind community discovery (§4.7.4).
 *
 * All communities / My communities share one filter panel. The Type
 * dropdown keeps the existing ?tab=halls/gated/delegators links working
 * and adds member-created groups. Name, type, chain and membership are
 * combined on the server; a search never filters just one loaded page.
 *
 * Server component. URL is the source of truth for tab + filter + page
 * index so Back/Forward + share-link "just work" without bolting on
 * client router state.
 *
 * An old ?verified=1 link still redirects to NFT holder groups.
 *
 * Pagination: backend offset pagination (page/page_size, max 50/page).
 * The candidate pool is server-capped at 500 before sort+pagination —
 * v1 scale is well under this.
 *
 * Auth: anon allowed. We forward the bearer when present so the
 * 60-second `public, max-age=60` server cache still serves the same
 * shape regardless of viewer (the endpoint returns no per-viewer
 * fields).
 *
 * Cards: every discovery item arrives with a full §L5 `card`
 * view-model (card_kind "community"), so the grid composes
 * CardFactory directly — same trading-card chassis as /directory and
 * /members. Click-through lives in the card's OPEN cell
 * (card.links.self → /communities/[slug] or /halls/[slug],
 * server-resolved); JOIN wiring lives in CommunityCardGrid.
 */

import type { Metadata, Route } from "next";
import { getServerSession } from "next-auth";
import Form from "next/form";
import Link from "next/link";
import { redirect } from "next/navigation";

import { authOptions } from "@/lib/auth";
import { tokenFromSession } from "@/lib/api/client";
import { humanizeCode } from "@/lib/api/errors";
import { getGroupsDiscovery } from "@/lib/api/groups-discovery-endpoints";
import { staticPageMetadata } from "@/lib/seo/page-metadata";
import { COMMUNITY_CHAIN_CATALOG, communityChainLabel } from "@/lib/communities/chain-catalog";
import { CommunityCardGrid } from "@/components/communities/CommunityCardGrid";
import {
  COMMUNITY_KIND_TABS,
  isCommunityKindTab,
  kindTabHref,
  type CommunityKindTab,
} from "@/components/communities/community-kind-tabs";
import { HALLS_TAB_HREF } from "@/components/communities/halls-tab-href";
import { HallsTabPanel, loadHalls } from "@/components/communities/HallsTabPanel";
import { MyGroupInvitations } from "@/components/communities/MyGroupInvitations";
import { DirectoryFilterPanel } from "@/components/directory/DirectoryFilterPanel";
import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { RouteRail } from "@/components/layout/RouteRail";
import { SectionHeader } from "@/components/layout/SectionHeader";
import { AutoSubmitSelect } from "@/components/ui/AutoSubmitSelect";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { FILTER_LABEL_CLASS, FILTER_SELECT_CLASS, FILTER_SEARCH_INPUT_CLASS, filterChipClass } from "@/components/ui/filter-kit";
import { FocusOnClickLink } from "@/components/ui/FocusOnClickLink";
import { SectionTabs, type SectionTab } from "@/components/ui/SectionTabs";
import { withActiveCount } from "@/components/ui/section-tab-counts";
import type { GroupsDiscoveryPagination } from "@/lib/api/types";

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

const ALL_TAB_HREF = "/communities" as Route;
const MINE_TAB_HREF = "/communities?mine=1" as Route;

/** Communities' section header (Site Structure A §10): the menu word as title. */
const COMMUNITIES_SECTION = {
  eyebrow: "COMMUNITIES · GROUPS",
  title: "Communities",
  lede: "Find your place: Halls, NFT holder groups, delegator groups and member-created communities.",
} as const;

/** A kind tab's title, lede and empty-state copy. */
const KIND_TAB_COPY: Record<
  CommunityKindTab,
  {
    title: string;
    lede: string;
    emptyLabel: string;
    emptyTitle: string;
    emptyBody: string;
    emptyChainTitle: (chainLabel: string) => string;
  }
> = {
  halls: {
    title: "Halls · Blue Collar Crypto",
    lede: "Official communities for a chain or a shared subject.",
    emptyLabel: "NO HALLS",
    emptyTitle: "No Halls match these filters.",
    emptyBody: "Clear the filters to browse all communities.",
    emptyChainTitle: (chainLabel) => `No Halls on ${chainLabel}.`,
  },
  member: {
    title: "Member-created groups · Blue Collar Crypto",
    lede: "Communities started by members around shared interests.",
    emptyLabel: "NO MEMBER-CREATED GROUPS",
    emptyTitle: "No member-created groups match these filters.",
    emptyBody: "Browse all communities or create a community around your interests.",
    emptyChainTitle: (chainLabel) => `No member-created groups on ${chainLabel}.`,
  },
  gated: {
    title: "NFT holder groups · Blue Collar Crypto",
    lede: "Holder groups for NFT collections. You join by holding the collection's NFTs, checked on chain.",
    emptyLabel: "NO GATED GROUPS",
    emptyTitle: "No NFT-gated groups.",
    emptyBody: "Each one is for the holders of an NFT collection, and it opens here once the collection is approved.",
    emptyChainTitle: (chainLabel) => `No NFT-gated groups on ${chainLabel}.`,
  },
  delegators: {
    title: "Delegator groups · Blue Collar Crypto",
    lede: "Groups a validator opens for the people who delegate to it. You join once your delegation is verified on chain.",
    emptyLabel: "NO DELEGATOR GROUPS",
    emptyTitle: "No validator has opened a delegator group.",
    emptyBody:
      "A validator's operator can create one from the validator's page and set the minimum delegation. " +
      "When one opens, it shows up here.",
    emptyChainTitle: (chainLabel) => `No delegator groups on ${chainLabel}.`,
  },
};

/** The list the page shows: All (or its My communities scope), or a kind tab. */
type Scope = "all" | "mine" | CommunityKindTab;

/**
 * Each tab is a different listing at one route, so each has its own title
 * and canonical; a pasted Halls (or Gated NFTs, Delegators) link previews
 * as that tab. Only `tab` matters here: chain and page stay on the tab's
 * canonical.
 */
export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const params = await searchParams;
  if (params.tab === "halls") {
    return staticPageMetadata({
      title: "Halls · Blue Collar Crypto",
      description: "Per-chain rooms where members organize, hang, and bias their feeds.",
      path: HALLS_TAB_HREF,
    });
  }
  if (isCommunityKindTab(params.tab)) {
    return staticPageMetadata({
      title: KIND_TAB_COPY[params.tab].title,
      description: KIND_TAB_COPY[params.tab].lede,
      path: kindTabHref(params.tab),
    });
  }
  return staticPageMetadata({
    title: "Communities · Blue Collar Crypto",
    description: COMMUNITIES_SECTION.lede,
    path: "/communities",
  });
}

const COMMUNITIES_TABS: readonly SectionTab[] = [
  { label: "All communities", href: ALL_TAB_HREF },
  { label: "My communities", href: MINE_TAB_HREF },
];

export default async function CommunitiesDiscoveryPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const page = clampPage(params.page);
  const kindTab = isCommunityKindTab(params.tab) ? params.tab : null;
  const mineOnly = params.mine === "1";
  const q = typeof params.q === "string" ? params.q.trim() : "";

  // The Verified chip became the Gated NFTs tab: an old ?verified=1 link
  // lands there, keeping its chain and page. Not a route move
  // (route-moves.ts): those are cached permanent redirects of retired
  // paths, and Next would carry `verified=1` into the destination.
  if (params.tab !== "halls" && kindTab === null && params.verified === "1") {
    redirect(kindTabHref("gated", { chain: normalizeChainSlug(params.chain), page, q, mine: mineOnly }));
  }

  const session = await getServerSession(authOptions);
  const token = tokenFromSession(session);
  const isAnon = session === null;

  const scope: Scope = kindTab ?? (mineOnly ? "mine" : "all");
  // Preserve old Hall links with an unknown chain: the API answers empty.
  const chain = kindTab === "halls" && typeof params.chain === "string" && params.chain !== ""
    ? params.chain : normalizeChainSlug(params.chain);
  const scopeTabs = communityScopeTabs(scope, chain, q);
  const currentTab = buildCommunitiesHref({ scope, chain, q, mineOnly });
  const halls = kindTab === "halls" && !mineOnly ? await loadHalls({ chain, page, token, q }) : null;

  let result;
  let fetchError: string | null = null;
  if (halls === null) try {
    result = await getGroupsDiscovery(
      {
        ...(kindTab !== null ? { kind: COMMUNITY_KIND_TABS[kindTab].kind } : {}),
        mine: mineOnly,
        ...(q !== "" ? { q } : {}),
        ...(chain !== null ? { chain } : {}),
        page,
        page_size: 24,
      },
      token
    );
  } catch (err) {
    result = null;
    // §γ — copy is keyed on err.code; never render err.message.
    fetchError = humanizeCode(
      err,
      {
        bcc_rate_limited: "Loading too fast — give it a moment and try again.",
        bcc_unavailable: "Communities are temporarily unavailable. Try again shortly.",
      },
      "Couldn't load communities. Try again in a moment.",
    );
  }

  const items = result?.items ?? [];
  const pagination = halls?.result?.pagination ?? result?.pagination ?? null;

  return (
    // `bcc-page-wide` opts this grid page out of the app shell's 680px
    // reading-width cap (see globals.css escape hatch) — the trading-
    // card grid needs the full viewport to go multi-column.
    <div className="bcc-page-wide min-h-screen pb-24">
      <CommunitiesHeader />
      <SectionTabs
        label="Communities sections"
        tabs={withActiveCount(scopeTabs, currentTab, pagination?.total)}
        current={currentTab}
      />

      {/* F-272: the member's open invitations — the only way into a secret
          community (user decision: here, not Settings). Renders nothing
          when there are none. */}
      {!isAnon && <MyGroupInvitations />}

      {kindTab !== null && (
        <section className="mx-auto mt-8 max-w-[1440px] px-6 sm:px-8">
          <p className="max-w-2xl font-serif text-bcc-text-secondary">{KIND_TAB_COPY[kindTab].lede}</p>
        </section>
      )}

      <section key="community-filters" className="mx-auto mt-8 max-w-[1440px] px-6 sm:px-8">
        <CommunityFilters scope={scope} mineOnly={mineOnly} chain={chain} q={q} isAnon={isAnon} />
      </section>

      {halls !== null ? <HallsTabPanel chain={chain} load={halls} q={q} showFilters={false} /> : (
        <section aria-labelledby="community-results-heading" className="mx-auto mt-6 max-w-[1440px] px-6 sm:px-8">
        <h2 id="community-results-heading" className="sr-only">Community results</h2>
        {fetchError !== null ? (
          <p role="alert" className="bcc-mono text-bcc-text-error">
            {fetchError}
          </p>
        ) : items.length === 0 ? (
          <EmptyState scope={scope} chain={chain} isAnon={isAnon} mineOnly={mineOnly} q={q} />
        ) : (
          <CommunityCardGrid cards={items.map((item) => item.card)} />
        )}
        </section>
      )}

      {halls === null && pagination !== null && pagination.total_pages > 1 && (
        <section className="mx-auto mt-8 max-w-[1440px] px-6 sm:px-8">
          <Pagination scope={scope} chain={chain} pagination={pagination} mineOnly={mineOnly} q={q} />
        </section>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────

/** Both membership scopes share one section header. */
function CommunitiesHeader() {
  return (
    <>
      <RouteRail kicker={"FLOOR \u00a0//\u00a0 COMMUNITIES"} label={"FILE INDEX \u00a0//\u00a0 ALL COMMUNITIES"} />
      <SectionHeader
        eyebrow={COMMUNITIES_SECTION.eyebrow}
        title={COMMUNITIES_SECTION.title}
        lede={COMMUNITIES_SECTION.lede}
        // The communities grid runs at 1440px; the header lines up with it.
        containerClassName="max-w-[1440px] px-6 sm:px-8"
      />
    </>
  );
}

/** The filter footer links to the existing, server-gated creation flow. */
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

/** The chain select's id: its label's target, and where CLEAR leaves focus. */
const CHAIN_SELECT_ID = "communities-chain";
const TYPE_SELECT_ID = "communities-type";
const SEARCH_INPUT_ID = "communities-search";

/** next/form preserves select focus; the Search button also works without JS. */
function CommunityFilters({
  chain,
  scope,
  mineOnly,
  q,
  isAnon,
}: {
  chain: string | null;
  scope: Scope;
  mineOnly: boolean;
  q: string;
  isAnon: boolean;
}) {
  return (
    <DirectoryFilterPanel label="Community filters" footer={
      <>
        <FocusOnClickLink
          href={mineOnly ? MINE_TAB_HREF : ALL_TAB_HREF}
          focusId={TYPE_SELECT_ID}
          className={`inline-flex min-h-[44px] items-center ${filterChipClass(false)}`}
        >
          CLEAR FILTERS
        </FocusOnClickLink>
        <div className="ml-auto w-full sm:w-auto [&>a]:w-full sm:[&>a]:w-auto">
          <CreateCommunityCta isAnon={isAnon} />
        </div>
      </>
    }>
      <Form action="/communities" className="flex flex-col gap-5">
        {mineOnly && <input type="hidden" name="mine" value="1" />}
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <label htmlFor={SEARCH_INPUT_ID} className={FILTER_LABEL_CLASS}>SEARCH</label>
            <input key={q} id={SEARCH_INPUT_ID} name="q" type="search" defaultValue={q}
              maxLength={100} placeholder="Search communities…" autoComplete="off"
              className={FILTER_SEARCH_INPUT_CLASS} />
          </div>
          <button type="submit" className={BUTTON_ROLE.secondary}>Search</button>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <label htmlFor={TYPE_SELECT_ID} className={FILTER_LABEL_CLASS}>TYPE</label>
            <AutoSubmitSelect id={TYPE_SELECT_ID} name="tab"
              defaultValue={isCommunityKindTab(scope) ? scope : ""} className={FILTER_SELECT_CLASS}>
              <option value="">All types</option>
              {Object.entries(COMMUNITY_KIND_TABS).map(([key, kind]) => (
                <option key={key} value={key}>{kind.label}</option>
              ))}
            </AutoSubmitSelect>
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor={CHAIN_SELECT_ID} className={FILTER_LABEL_CLASS}>CHAIN</label>
            <AutoSubmitSelect id={CHAIN_SELECT_ID} name="chain" defaultValue={chain ?? ""}
              className={FILTER_SELECT_CLASS}>
              <option value="">All chains</option>
              {chain !== null && !COMMUNITY_CHAIN_CATALOG.some((option) => option.slug === chain) && (
                <option value={chain}>Unknown chain</option>
              )}
              {COMMUNITY_CHAIN_CATALOG.map((opt) => (
                <option key={opt.slug} value={opt.slug}>{opt.label}</option>
              ))}
            </AutoSubmitSelect>
          </div>
        </div>
      </Form>
    </DirectoryFilterPanel>
  );
}

function buildCommunitiesHref({
  scope,
  chain,
  page,
  q = "",
  mineOnly = scope === "mine",
}: {
  scope: Scope;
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

function communityScopeTabs(scope: Scope, chain: string | null, q: string): readonly SectionTab[] {
  return COMMUNITIES_TABS.map((tab) => ({
    ...tab,
    href: buildCommunitiesHref({ scope, chain, q, mineOnly: tab.href === MINE_TAB_HREF }),
  }));
}

function EmptyState({
  scope,
  chain,
  isAnon,
  mineOnly,
  q,
}: {
  scope: Scope;
  chain: string | null;
  isAnon: boolean;
  mineOnly: boolean;
  q: string;
}) {
  let label: string;
  let title: string;
  let body: string;

  const chainLabel = chain !== null
    ? (communityChainLabel(chain) ?? chain)
    : null;

  if (mineOnly && isAnon) {
    label = "SIGN IN";
    title = "Sign in to see your communities.";
    body =
      "My communities lists every room you're a member of — sign in to surface them, " +
      "or browse All to see what's on the floor.";
  } else if (q !== "") {
    label = "NO MATCHES";
    title = "No communities match your search.";
    body = "Try a different name or clear the filters.";
  } else if (mineOnly && isCommunityKindTab(scope)) {
    label = "NO MATCHES";
    title = "None of your communities match these filters.";
    body = "Clear the filters to see your other communities, or browse All communities.";
  } else if (mineOnly && chain !== null) {
    label = "NO MEMBERSHIPS";
    title = `You're not in any ${chainLabel} communities yet.`;
    body =
      `Drop the chain filter to see every room you've joined, or browse ${chainLabel} from All to find one to join.`;
  } else if (mineOnly) {
    label = "NO MEMBERSHIPS";
    // cadence-pressure-guard:allow — neutral empty-state fact, no attest cadence or temporal pressure
    title = "You haven't joined anything yet.";
    body =
      "Hop into a room from All — once you join, it'll show up here for one-click access.";
  } else if (isCommunityKindTab(scope)) {
    const copy = KIND_TAB_COPY[scope];
    label = copy.emptyLabel;
    if (chain !== null) {
      title = copy.emptyChainTitle(chainLabel ?? chain);
      body = "Pick a different chain, or clear the filter.";
    } else {
      title = copy.emptyTitle;
      body = copy.emptyBody;
    }
  } else if (chain !== null) {
    label = "NO COMMUNITIES";
    title = `No ${chainLabel} communities yet.`;
    body = "Pick a different chain or clear the filter to see what's on the floor.";
  } else {
    label = "NO COMMUNITIES";
    title = "No communities yet.";
    body = "First one's coming. Check back as the floor fills in.";
  }

  return (
    <div className="bcc-panel mx-auto max-w-xl p-8 text-center">
      <p className="bcc-mono text-bcc-text-safety">{label}</p>
      <h2 className="bcc-stencil mt-2 text-3xl text-bcc-text">{title}</h2>
      <p className="mt-3 font-serif leading-relaxed text-bcc-text-secondary">{body}</p>
      {mineOnly && isAnon && (
        <p className="mt-5">
          {/* The primary role (A9 phase 1b). It was an ink pill, which on
              this theme panel all but vanished in dark (testnet audit B2). */}
          <Link href={"/login" as Route} className={BUTTON_ROLE.primary}>
            SIGN IN →
          </Link>
        </p>
      )}
      {scope === "delegators" && chain === null && (
        <p className="mt-5">
          {/* Delegator groups start on a validator's page. */}
          <Link href={"/explore" as Route} className={BUTTON_ROLE.secondary}>
            BROWSE VALIDATORS →
          </Link>
        </p>
      )}
    </div>
  );
}

function Pagination({
  scope,
  chain,
  pagination,
  mineOnly,
  q,
}: {
  scope: Scope;
  chain: string | null;
  pagination: GroupsDiscoveryPagination;
  mineOnly: boolean;
  q: string;
}) {
  const { page, total_pages } = pagination;

  const buildHref = (target: number): Route =>
    buildCommunitiesHref({ scope, chain, page: target, mineOnly, q });

  const hasPrev = page > 1;
  const hasNext = page < total_pages;

  return (
    <nav className="flex items-center justify-between" aria-label="Pagination">
      {hasPrev ? (
        <Link
          href={buildHref(page - 1)}
          rel="prev"
          className={`${HIT_AREA_44} bcc-mono text-bcc-text-secondary hover:underline`}
        >
          ← Previous
        </Link>
      ) : (
        <span className="bcc-mono text-bcc-text-muted">← Previous</span>
      )}

      <span className="bcc-mono text-[10px] text-bcc-text-secondary">
        PAGE {page} / {total_pages}
      </span>

      {hasNext ? (
        <Link
          href={buildHref(page + 1)}
          rel="next"
          className={`${HIT_AREA_44} bcc-mono text-bcc-text-secondary hover:underline`}
        >
          Next →
        </Link>
      ) : (
        <span className="bcc-mono text-bcc-text-muted">Next →</span>
      )}
    </nav>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────

function clampPage(raw: string | undefined): number {
  if (typeof raw !== "string") return 1;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 1) return 1;
  return n;
}

/**
 * Coerce a `?chain=` query param into an allowed slug, or null. Unknown
 * slugs collapse to null so a stale link can't bypass the dropdown
 * surface — the server already returns empty for unknown chains, but
 * normalizing here keeps the active-filter UI honest.
 */
function normalizeChainSlug(raw: string | undefined): string | null {
  if (typeof raw !== "string" || raw === "") return null;
  const match = COMMUNITY_CHAIN_CATALOG.find((opt) => opt.slug === raw);
  return match !== undefined ? match.slug : null;
}

