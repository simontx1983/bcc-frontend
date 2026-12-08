/**
 * /communities — cross-kind community discovery (§4.7.4).
 *
 * All communities / My communities share one filter panel: a name search
 * and the chain in one row, the Type chips below (Halls, member-created,
 * NFT holder and delegator groups). The Type chips keep the existing
 * ?tab=halls/gated/delegators links working. Name, type, chain and
 * membership are combined on the server; a search never filters just one
 * loaded page. Creating a community is the header's action.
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
import { Search } from "lucide-react";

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
import { ChipScrollRow } from "@/components/ui/ChipScrollRow";
import { FILTER_LABEL_CLASS, FILTER_SELECT_CLASS, FILTER_SEARCH_INPUT_CLASS, filterChipClass } from "@/components/ui/filter-kit";
import { FocusOnClickLink } from "@/components/ui/FocusOnClickLink";
import { SectionTabs, type SectionTab } from "@/components/ui/SectionTabs";
import { SyncedInput } from "@/components/ui/SyncedInput";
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
    /** On the page after the lede, not in the share description. */
    note?: string;
    emptyLabel: string;
    emptyTitle: string;
    emptyBody: string;
    emptyChainTitle: (chainLabel: string) => string;
  }
> = {
  halls: {
    title: "Halls · Blue Collar Crypto",
    lede: "Official communities for a chain or a shared subject.",
    // Setting a primary Hall lives only on the Hall's own page, next to
    // Join; there is no settings surface for it.
    note: "Open a Hall to join it, and set one as your primary from that Hall’s page; you can hold membership in many.",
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
      description: KIND_TAB_COPY.halls.lede,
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
  // The scope tab's count is its whole list's; once a filter narrows it,
  // the count moves to the results line, which says what it counts.
  const filtered = q !== "" || kindTab !== null || chain !== null;
  const total = fetchError === null && halls?.result?.pagination !== undefined
    ? halls.result.pagination.total
    : (fetchError === null ? result?.pagination.total : undefined);

  return (
    // `bcc-page-wide` opts this grid page out of the app shell's 680px
    // reading-width cap (see globals.css escape hatch) — the trading-
    // card grid needs the full viewport to go multi-column.
    <div className="bcc-page-wide min-h-screen pb-24">
      <CommunitiesHeader isAnon={isAnon} />
      <SectionTabs
        label="Communities sections"
        tabs={withActiveCount(scopeTabs, currentTab, filtered ? undefined : pagination?.total)}
        current={currentTab}
      />

      {/* F-272: the member's open invitations — the only way into a secret
          community (user decision: here, not Settings). Renders nothing
          when there are none. */}
      {!isAnon && <MyGroupInvitations />}

      <section key="community-filters" className="mx-auto mt-8 max-w-[1440px] px-6 sm:px-8">
        <CommunityFilters scope={scope} mineOnly={mineOnly} chain={chain} q={q} />
      </section>

      {/* Below the filters, so picking a type never moves the chips: what
          the type is, then how many match. */}
      {(kindTab !== null || (total !== undefined && total > 0)) && (
        <section className="mx-auto mt-6 flex max-w-[1440px] flex-col gap-2 px-6 sm:px-8">
          {kindTab !== null && (
            <p className="max-w-2xl font-serif text-bcc-text-secondary">
              {KIND_TAB_COPY[kindTab].lede}
              {KIND_TAB_COPY[kindTab].note !== undefined && ` ${KIND_TAB_COPY[kindTab].note}`}
            </p>
          )}
          {total !== undefined && total > 0 && (
            // break-words: a long query with no spaces, from a pasted link,
            // wraps instead of running off a phone's screen.
            <p className="bcc-mono break-words text-bcc-text-secondary">
              {total.toLocaleString()} {total === 1 ? "COMMUNITY" : "COMMUNITIES"}
              {q !== "" && ` MATCHING "${q.toUpperCase()}"`}
            </p>
          )}
        </section>
      )}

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

/** Both membership scopes share one section header; creating a community is its action. */
function CommunitiesHeader({ isAnon }: { isAnon: boolean }) {
  return (
    <>
      <RouteRail kicker={"FLOOR \u00a0//\u00a0 COMMUNITIES"} label={"FILE INDEX \u00a0//\u00a0 ALL COMMUNITIES"} />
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

/** The chain select's id, the search field's id (where CLEAR FILTERS leaves focus), and the Type label's. */
const CHAIN_SELECT_ID = "communities-chain";
const SEARCH_INPUT_ID = "communities-search";
const TYPE_LABEL_ID = "communities-type";

/**
 * The filter panel. Search and chain share a row, on a phone too (the
 * chain select narrows to 10rem there), so the results start on the first
 * screen. They're a GET form (next/form, which
 * navigates on the client, so focus stays put; without JavaScript it's a
 * plain GET form) with hidden inputs that keep the type and scope:
 * - the search submits on Enter or the magnifier inside the field;
 * - the chain applies on change (AutoSubmitSelect: ArrowDown through the
 *   chains doesn't reload the page, WCAG 3.2.2).
 *
 * Type is a row of chips, each a link to its full URL (search, chain and
 * scope kept), so every type is in view and one tap applies it; on a
 * phone the row is one line that scrolls sideways (ChipScrollRow).
 *
 * CLEAR FILTERS shows only while a filter is set. Following it removes it,
 * so it moves focus to the search field first (FocusOnClickLink); otherwise
 * focus fell to <body>.
 */
function CommunityFilters({
  chain,
  scope,
  mineOnly,
  q,
}: {
  chain: string | null;
  scope: Scope;
  mineOnly: boolean;
  q: string;
}) {
  const type = isCommunityKindTab(scope) ? scope : null;
  const filtered = q !== "" || type !== null || chain !== null;
  const typeChips: ReadonlyArray<{ key: CommunityKindTab | null; label: string }> = [
    { key: null, label: "All" },
    ...Object.entries(COMMUNITY_KIND_TABS).map(([key, kind]) => ({ key: key as CommunityKindTab, label: kind.label })),
  ];

  return (
    <DirectoryFilterPanel label="Community filters">
      <Form action="/communities" className="flex items-end gap-2 sm:gap-4">
        {type !== null && <input type="hidden" name="tab" value={type} />}
        {mineOnly && <input type="hidden" name="mine" value="1" />}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <label htmlFor={SEARCH_INPUT_ID} className={FILTER_LABEL_CLASS}>SEARCH</label>
          <div className="relative">
            {/* Not re-keyed by q: replacing the field would drop the focus a
                search (Enter) or CLEAR FILTERS leaves on it. */}
            <SyncedInput id={SEARCH_INPUT_ID} name="q" type="search" defaultValue={q}
              maxLength={100} placeholder="By name…" autoComplete="off"
              className={FILTER_SEARCH_INPUT_CLASS} />
            {/* The field's right 44px is kept clear for this (pr-11). */}
            <button
              type="submit"
              aria-label="Search"
              className="absolute inset-y-0 right-0 inline-flex h-11 w-11 items-center justify-center text-bcc-text-secondary hover:text-bcc-text"
            >
              <Search size={18} aria-hidden strokeWidth={1.8} />
            </button>
          </div>
        </div>
        <div className="flex w-40 shrink-0 flex-col gap-2 sm:w-56">
          {/* 16px text: anything smaller zooms the page on focus in iOS
              Safari. A <select> draws no ::before, so it takes a real 44px
              box (F-317 M-gr3). */}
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
      </Form>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 flex-col gap-2">
          <span id={TYPE_LABEL_ID} className={FILTER_LABEL_CLASS}>TYPE</span>
          {/* The chips are drawn 36px tall (the compact chip size); HIT_AREA_44
              makes each tap target 44px (F-317 M-gr3). */}
          <ChipScrollRow selected={type ?? "all"} labelledBy={TYPE_LABEL_ID}>
            {typeChips.map((chip) => {
              const isActive = chip.key === type;
              return (
                <Link
                  key={chip.key ?? "all"}
                  href={buildCommunitiesHref({ scope: chip.key ?? (mineOnly ? "mine" : "all"), chain, q, mineOnly })}
                  aria-current={isActive ? "page" : undefined}
                  className={`${HIT_AREA_44} inline-flex min-h-[36px] items-center ${filterChipClass(isActive)}`}
                >
                  {chip.label.toUpperCase()}
                </Link>
              );
            })}
          </ChipScrollRow>
        </div>
        {filtered && (
          <FocusOnClickLink
            href={mineOnly ? MINE_TAB_HREF : ALL_TAB_HREF}
            focusId={SEARCH_INPUT_ID}
            // A quiet text link, not a chip: it isn't one of the choices.
            // 36px tall like the chips, with a 44px tap area.
            className={`${HIT_AREA_44} bcc-mono inline-flex min-h-[36px] shrink-0 items-center self-start text-[10px] tracking-[0.18em] text-bcc-text-secondary underline underline-offset-4 hover:text-bcc-text sm:self-auto`}
          >
            CLEAR FILTERS
          </FocusOnClickLink>
        )}
      </div>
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

