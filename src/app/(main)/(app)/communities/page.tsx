/**
 * /communities — cross-kind community discovery (§4.7.4).
 *
 * Tabs (Site Structure A): All (this discovery list) · Halls
 * (`?tab=halls`, the former /halls directory, rendered by
 * HallsTabPanel; /halls forwards there) · Gated NFTs (`?tab=gated`) ·
 * Delegators (`?tab=delegators`). The last two are kind tabs: this same
 * list narrowed with `kind` on GET /groups, Gated NFTs to holder groups
 * (`kind=nft`) and Delegators to delegator groups (`kind=validator`); see
 * community-kind-tabs.ts. More kind tabs (Member-made, `kind=user`) can
 * follow the same way.
 *
 * Server component. URL is the source of truth for tab + filter + page
 * index so Back/Forward + share-link "just work" without bolting on
 * client router state.
 *
 * Filter UI: the chain dropdown on All and the kind tabs; on All, signed
 * in, the scope chips All / My communities. The Verified chip became the
 * Gated NFTs tab (owner request, 2026-12-03), so an old ?verified=1 link
 * redirects there, keeping its chain and page.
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
  DELEGATORS_TAB_HREF,
  GATED_TAB_HREF,
  isCommunityKindTab,
  kindTabHref,
  type CommunityKindTab,
} from "@/components/communities/community-kind-tabs";
import { HALLS_TAB_HREF } from "@/components/communities/halls-tab-href";
import { HallsTabPanel, loadHalls } from "@/components/communities/HallsTabPanel";
import { MyGroupInvitations } from "@/components/communities/MyGroupInvitations";
import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { RouteRail } from "@/components/layout/RouteRail";
import { SectionHeader } from "@/components/layout/SectionHeader";
import { AutoSubmitSelect } from "@/components/ui/AutoSubmitSelect";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { FILTER_LABEL_CLASS, FILTER_SELECT_CLASS, filterChipClass } from "@/components/ui/filter-kit";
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
  }>;
}

const ALL_TAB_HREF = "/communities" as Route;

/** Communities' section header (Site Structure A §10): the menu word as title. */
const COMMUNITIES_SECTION = {
  eyebrow: "COMMUNITIES · GROUPS",
  title: "Communities",
  lede: "Places you join: chain Halls, holder and delegator groups, and member-made rooms.",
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
  gated: {
    title: "Gated NFTs · Blue Collar Crypto",
    lede: "Holder groups for NFT collections. You join by holding the collection's NFTs, checked on chain.",
    emptyLabel: "NO GATED GROUPS",
    emptyTitle: "No NFT-gated groups.",
    emptyBody: "Each one is for the holders of an NFT collection, and it opens here once the collection is approved.",
    emptyChainTitle: (chainLabel) => `No NFT-gated groups on ${chainLabel}.`,
  },
  delegators: {
    title: "Delegators · Blue Collar Crypto",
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
  { label: "All", href: ALL_TAB_HREF },
  { label: "Halls", href: HALLS_TAB_HREF },
  { label: COMMUNITY_KIND_TABS.gated.label, href: GATED_TAB_HREF },
  { label: COMMUNITY_KIND_TABS.delegators.label, href: DELEGATORS_TAB_HREF },
];

export default async function CommunitiesDiscoveryPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const page = clampPage(params.page);
  const kindTab = isCommunityKindTab(params.tab) ? params.tab : null;

  // The Verified chip became the Gated NFTs tab: an old ?verified=1 link
  // lands there, keeping its chain and page. Not a route move
  // (route-moves.ts): those are cached permanent redirects of retired
  // paths, and Next would carry `verified=1` into the destination.
  if (params.tab !== "halls" && kindTab === null && params.verified === "1") {
    redirect(kindTabHref("gated", { chain: normalizeChainSlug(params.chain), page }));
  }

  const session = await getServerSession(authOptions);
  const token = tokenFromSession(session);
  const isAnon = session === null;

  if (params.tab === "halls") {
    // The Halls tab keeps the old /halls chain handling: any non-empty
    // slug, passed through (the server answers an unknown one with an
    // empty list).
    const hallsChain = typeof params.chain === "string" && params.chain !== "" ? params.chain : null;
    const halls = await loadHalls({ chain: hallsChain, page, token });
    return (
      <div className="bcc-page-wide min-h-screen pb-24">
        <CommunitiesHeader isAnon={isAnon} />
        <SectionTabs
          label="Communities sections"
          tabs={withActiveCount(COMMUNITIES_TABS, HALLS_TAB_HREF, halls.result?.pagination.total)}
          current={HALLS_TAB_HREF}
        />
        <HallsTabPanel chain={hallsChain} load={halls} />
      </div>
    );
  }

  const scope: Scope = kindTab ?? (params.mine === "1" ? "mine" : "all");
  const chain = normalizeChainSlug(params.chain);
  const currentTab = kindTab !== null ? kindTabHref(kindTab) : ALL_TAB_HREF;

  let result;
  let fetchError: string | null = null;
  try {
    result = await getGroupsDiscovery(
      {
        ...(kindTab !== null ? { kind: COMMUNITY_KIND_TABS[kindTab].kind } : { mine: scope === "mine" }),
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
  const pagination = result?.pagination ?? null;

  return (
    // `bcc-page-wide` opts this grid page out of the app shell's 680px
    // reading-width cap (see globals.css escape hatch) — the trading-
    // card grid needs the full viewport to go multi-column.
    <div className="bcc-page-wide min-h-screen pb-24">
      <CommunitiesHeader isAnon={isAnon} />
      <SectionTabs
        label="Communities sections"
        tabs={withActiveCount(COMMUNITIES_TABS, currentTab, pagination?.total)}
        current={currentTab}
      />

      {/* F-272: the member's open invitations — the only way into a secret
          community (user decision: here, not Settings). Renders nothing
          when there are none. */}
      {kindTab === null && !isAnon && <MyGroupInvitations />}

      {kindTab !== null && (
        <section className="mx-auto mt-8 max-w-[1440px] px-6 sm:px-8">
          <p className="max-w-2xl font-serif text-bcc-text-secondary">{KIND_TAB_COPY[kindTab].lede}</p>
        </section>
      )}

      {/* Chain dropdown — own row above the scope pills so the chain
          choice reads as the primary filter axis. Scope pills below
          compose with whichever chain is active. */}
      <section className="mx-auto mt-8 max-w-[1440px] px-6 sm:px-8">
        <ChainDropdown
          chain={chain}
          scope={scope}
        />
      </section>

      {/* Signed out, All is the only scope left (My communities needs an
          account), and a lone chip is no choice, so no strip. */}
      {kindTab === null && !isAnon && (
        <section className="mx-auto mt-4 max-w-[1440px] px-6 sm:px-8">
          <FilterStrip mineOnly={scope === "mine"} chain={chain} />
        </section>
      )}

      <section aria-labelledby="community-results-heading" className="mx-auto mt-6 max-w-[1440px] px-6 sm:px-8">
        <h2 id="community-results-heading" className="sr-only">Community results</h2>
        {fetchError !== null ? (
          <p role="alert" className="bcc-mono text-bcc-text-error">
            {fetchError}
          </p>
        ) : items.length === 0 ? (
          <EmptyState scope={scope} chain={chain} isAnon={isAnon} />
        ) : (
          <CommunityCardGrid cards={items.map((item) => item.card)} />
        )}
      </section>

      {pagination !== null && pagination.total_pages > 1 && (
        <section className="mx-auto mt-8 max-w-[1440px] px-6 sm:px-8">
          <Pagination scope={scope} chain={chain} pagination={pagination} />
        </section>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────

/** The rail + section header both tabs share; the create CTA is its action. */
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
 * The All tab's scope chips, drawn only when signed in: All / My
 * communities.
 *
 *   - All             → /communities           (default)
 *   - My communities  → /communities?mine=1    (viewer's memberships)
 *
 * The chain dropdown composes with either: a chain pick keeps `mine`.
 * When a chain is selected and the result is empty (e.g. no member
 * communities on Osmosis), the empty-state copy explains the combined
 * filter rather than the scope alone.
 *
 * The Verified chip is gone: it became the Gated NFTs tab. Signed out the
 * strip isn't drawn (All would be its only chip); a direct
 * /communities?mine=1 visit still gets the sign-in empty state below.
 *
 * Same dropdown vocabulary as /directory's CHAIN filter so the two
 * surfaces feel like the same product, and the same chip look
 * (filterChipClass: selected = accent fill), vibe audit #9.
 */
function FilterStrip({ mineOnly, chain }: { mineOnly: boolean; chain: string | null }) {
  const filters: ReadonlyArray<{ key: "all" | "mine"; label: string; isActive: boolean }> = [
    { key: "all", label: "All", isActive: !mineOnly },
    { key: "mine", label: "My communities", isActive: mineOnly },
  ];

  // The chips are drawn 36px tall (the compact chip size); HIT_AREA_44
  // makes each tap target 44px (F-317 M-gr3). gap-y-4 keeps the areas of a
  // wrapped second row clear of the first.
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-4">
      {filters.map((filter) => (
        <Link
          key={filter.key}
          href={buildCommunitiesHref({
            scope: filter.key,
            chain,
          })}
          aria-current={filter.isActive ? "page" : undefined}
          className={`${HIT_AREA_44} inline-flex min-h-[36px] items-center ${filterChipClass(filter.isActive)}`}
        >
          {filter.label.toUpperCase()}
        </Link>
      ))}
    </div>
  );
}

/**
 * Hero-anchored CTA pointing at PeepSo's existing create-group page.
 * V1: links out to PeepSo's `/community/groups/` index where the
 * "+ Create new group" affordance lives — keeps the surface zero-code
 * and gets users to a working create flow today. An in-app inline
 * modal is a V1.5 path (would call PeepSo's REST or a new BCC
 * endpoint; tracked as a separate scope).
 *
 * Anon viewers get "Sign in to create" instead of being dumped at a
 * create page they can't submit.
 *
 * Both are the header's one action, so both are the primary role (UI audit
 * A9 phase 1b), like a Hall's SIGN IN TO JOIN and a validator's CLAIM THIS
 * PAGE. Signed out it was a grey box in secondary text that read as
 * disabled though it's a working link; signed in, a safety-orange slab, the
 * only orange primary on the app.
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

/** The chain select's id: its label's target, and where CLEAR leaves focus. */
const CHAIN_SELECT_ID = "communities-chain";

/**
 * Chain picker: a GET form builds the URL from its fields, and hidden
 * inputs keep the current scope, so a chain pick on /communities?mine=1
 * stays mine=1, and one on a kind tab stays on that tab. The select applies
 * on change (AutoSubmitSelect); APPLY is kept for visitors without
 * JavaScript only.
 *
 * CLEAR shows only while a chain is picked, so it's gone once it has done
 * its job. It moves focus to the select first (FocusOnClickLink); before,
 * focus fell to <body>.
 *
 * It's next/form's <Form>, not a native <form>: on Windows, ArrowDown on a
 * closed select fires `change` at every step, and a native submit reloaded
 * the page and dropped focus to <body>, so a keyboard user couldn't step
 * through the chains (WCAG 3.2.2). <Form> navigates on the client and
 * focus stays on the select. Without JavaScript it's a plain GET form.
 * The filter kit's themed select and chip look (vibe audit #9).
 */
function ChainDropdown({
  chain,
  scope,
}: {
  chain: string | null;
  scope: Scope;
}) {
  return (
    <Form action="/communities" className="flex flex-wrap items-end gap-2">
      {isCommunityKindTab(scope) && <input type="hidden" name="tab" value={scope} />}
      {scope === "mine" && <input type="hidden" name="mine" value="1" />}
      <div className="flex w-full flex-col gap-2 sm:w-56">
        <label htmlFor={CHAIN_SELECT_ID} className={FILTER_LABEL_CLASS}>
          CHAIN
        </label>
        {/* 16px text: anything smaller zooms the page on focus in iOS
            Safari. A <select> draws no ::before, so it takes a real 44px
            box, and CLEAR beside it matches (F-317 M-gr3). */}
        <AutoSubmitSelect
          id={CHAIN_SELECT_ID}
          name="chain"
          defaultValue={chain ?? ""}
          className={FILTER_SELECT_CLASS}
        >
          <option value="">All chains</option>
          {COMMUNITY_CHAIN_CATALOG.map((opt) => (
            <option key={opt.slug} value={opt.slug}>
              {opt.label}
            </option>
          ))}
        </AutoSubmitSelect>
      </div>
      <noscript>
        <button
          type="submit"
          className={`inline-flex min-h-[44px] items-center ${filterChipClass(false)}`}
        >
          APPLY
        </button>
      </noscript>
      {chain !== null && (
        <FocusOnClickLink
          href={buildCommunitiesHref({ scope, chain: null })}
          focusId={CHAIN_SELECT_ID}
          className={`inline-flex min-h-[44px] items-center ${filterChipClass(false)}`}
        >
          CLEAR
        </FocusOnClickLink>
      )}
    </Form>
  );
}

function buildCommunitiesHref({
  scope,
  chain,
  page,
}: {
  scope: Scope;
  chain: string | null;
  page?: number;
}): Route {
  if (isCommunityKindTab(scope)) return kindTabHref(scope, { chain, page });
  const parts: string[] = [];
  if (scope === "mine") parts.push("mine=1");
  if (chain !== null && chain !== "") parts.push(`chain=${encodeURIComponent(chain)}`);
  if (page !== undefined && page > 1) parts.push(`page=${page}`);
  return (parts.length === 0
    ? "/communities"
    : `/communities?${parts.join("&")}`) as Route;
}

function EmptyState({
  scope,
  chain,
  isAnon,
}: {
  scope: Scope;
  chain: string | null;
  isAnon: boolean;
}) {
  const mineOnly = scope === "mine";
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
}: {
  scope: Scope;
  chain: string | null;
  pagination: GroupsDiscoveryPagination;
}) {
  const { page, total_pages } = pagination;

  const buildHref = (target: number): Route =>
    buildCommunitiesHref({ scope, chain, page: target });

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

