/**
 * /communities — cross-kind community discovery (§4.7.4).
 *
 * Tabs (Site Structure A): All (this discovery list) · Halls
 * (`?tab=halls`, the former /halls directory, rendered by
 * HallsTabPanel; /halls forwards there). The kind tabs (Holder Groups,
 * Delegator Groups, Member-made) follow once /groups takes `kind`.
 *
 * Server component. URL is the source of truth for tab + filter + page
 * index so Back/Forward + share-link "just work" without bolting on
 * client router state.
 *
 * Filter UI: a single binary chip strip — All / On-Chain Verified.
 * The verified=1 backend filter restricts to NFT-gated holder groups
 * per contract §4.7.4 line 1678.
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

import { authOptions } from "@/lib/auth";
import { tokenFromSession } from "@/lib/api/client";
import { humanizeCode } from "@/lib/api/errors";
import { getGroupsDiscovery } from "@/lib/api/groups-discovery-endpoints";
import { staticPageMetadata } from "@/lib/seo/page-metadata";
import { COMMUNITY_CHAIN_CATALOG, communityChainLabel } from "@/lib/communities/chain-catalog";
import { CommunityCardGrid } from "@/components/communities/CommunityCardGrid";
import { HALLS_TAB_HREF } from "@/components/communities/halls-tab-href";
import { HallsTabPanel, loadHalls } from "@/components/communities/HallsTabPanel";
import { MyGroupInvitations } from "@/components/communities/MyGroupInvitations";
import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { RouteRail } from "@/components/layout/RouteRail";
import { SectionHeader } from "@/components/layout/SectionHeader";
import { AutoSubmitSelect } from "@/components/ui/AutoSubmitSelect";
import { FILTER_LABEL_CLASS, FILTER_SELECT_CLASS, filterChipClass } from "@/components/ui/filter-kit";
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

/**
 * The All tab and the Halls tab are different listings at one route, so
 * each has its own title and canonical; a pasted Halls link previews as
 * Halls. Only `tab` matters here: chain and page stay on the tab's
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
  return staticPageMetadata({
    title: "Communities · Blue Collar Crypto",
    description: COMMUNITIES_SECTION.lede,
    path: "/communities",
  });
}

const COMMUNITIES_TABS: readonly SectionTab[] = [
  { label: "All", href: ALL_TAB_HREF },
  { label: "Halls", href: HALLS_TAB_HREF },
];

export default async function CommunitiesDiscoveryPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const page = clampPage(params.page);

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

  const verifiedOnly = params.verified === "1";
  const mineOnly = params.mine === "1";
  const chain = normalizeChainSlug(params.chain);

  let result;
  let fetchError: string | null = null;
  try {
    result = await getGroupsDiscovery(
      {
        verified: verifiedOnly,
        mine: mineOnly,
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
        tabs={withActiveCount(COMMUNITIES_TABS, ALL_TAB_HREF, pagination?.total)}
        current={ALL_TAB_HREF}
      />

      {/* F-272: the member's open invitations — the only way into a secret
          community (user decision: here, not Settings). Renders nothing
          when there are none. */}
      {!isAnon && <MyGroupInvitations />}

      {/* Chain dropdown — own row above the scope pills so the chain
          choice reads as the primary filter axis. Scope pills below
          compose with whichever chain is active. */}
      <section className="mx-auto mt-8 max-w-[1440px] px-6 sm:px-8">
        <ChainDropdown
          chain={chain}
          scope={mineOnly ? "mine" : verifiedOnly ? "verified" : "all"}
        />
      </section>

      <section className="mx-auto mt-4 max-w-[1440px] px-6 sm:px-8">
        <FilterStrip
          verifiedOnly={verifiedOnly}
          mineOnly={mineOnly}
          chain={chain}
          isAnon={isAnon}
        />
      </section>

      <section className="mx-auto mt-6 max-w-[1440px] px-6 sm:px-8">
        {fetchError !== null ? (
          <p role="alert" className="bcc-mono text-bcc-text-error">
            {fetchError}
          </p>
        ) : items.length === 0 ? (
          <EmptyState
            verifiedOnly={verifiedOnly}
            mineOnly={mineOnly}
            chain={chain}
            isAnon={isAnon}
          />
        ) : (
          <CommunityCardGrid cards={items.map((item) => item.card)} />
        )}
      </section>

      {pagination !== null && pagination.total_pages > 1 && (
        <section className="mx-auto mt-8 max-w-[1440px] px-6 sm:px-8">
          <Pagination
            verifiedOnly={verifiedOnly}
            mineOnly={mineOnly}
            chain={chain}
            pagination={pagination}
          />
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
 * Three mutually-exclusive scope pills + a chain dropdown.
 *
 *   - All        → /communities                       (default)
 *   - Verified   → /communities?verified=1            (NFT-gated only)
 *   - My         → /communities?mine=1                (viewer's memberships)
 *
 * The chain dropdown composes with whichever scope pill is active —
 * picking a chain preserves the current `verified` / `mine` selection.
 * Picking a chain on the All scope simply adds `?chain=<slug>`. When
 * a chain is selected and the result is empty (e.g. no member
 * communities on Osmosis), the empty-state copy explains the
 * combined filter rather than the scope alone.
 *
 * Same dropdown vocabulary as /directory's CHAIN filter so the two
 * surfaces feel like the same product, and the same chip look
 * (filterChipClass: selected = accent fill), vibe audit #9.
 *
 * A signed-out visitor isn't offered "My communities": they have none to
 * show. A direct /communities?mine=1 visit still gets the sign-in empty
 * state below.
 */
function FilterStrip({
  verifiedOnly,
  mineOnly,
  chain,
  isAnon,
}: {
  verifiedOnly: boolean;
  mineOnly: boolean;
  chain: string | null;
  isAnon: boolean;
}) {
  const filters: ReadonlyArray<{
    key: "all" | "verified" | "mine";
    label: string;
    isActive: boolean;
  }> = [
    {
      key: "all",
      label: "All",
      isActive: !verifiedOnly && !mineOnly,
    },
    {
      key: "verified",
      label: "Verified",
      isActive: verifiedOnly && !mineOnly,
    },
    {
      key: "mine",
      label: "My communities",
      isActive: mineOnly,
    },
  ];
  const shown = isAnon ? filters.filter((f) => f.key !== "mine") : filters;

  // The chips are drawn 36px tall (the compact chip size); HIT_AREA_44
  // makes each tap target 44px (F-317 M-gr3). gap-y-4 keeps the areas of a
  // wrapped second row clear of the first.
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-4">
      {shown.map((filter) => (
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
 * Anon viewers see a "Sign in to create" disabled treatment instead
 * of being dumped at a create page they can't submit.
 */
function CreateCommunityCta({ isAnon }: { isAnon: boolean }) {
  if (isAnon) {
    return (
      <Link
        href={"/login" as Route}
        className="bcc-stencil inline-flex shrink-0 items-center gap-2 rounded-sm border-2 border-bcc-border bg-bcc-surface-hover px-5 py-3 text-sm tracking-[0.12em] text-bcc-text-secondary transition hover:border-bcc-border-strong hover:text-bcc-text"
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
      // Same two-ground pairing as the submit button on /communities/new,
      // and deliberately identical to it — this CTA and that one are the
      // same affordance. Rest: dark on solid safety (5.59:1). Hover: the
      // ground becomes fixed --ink, so the foreground becomes cardstock
      // (15.51:1) — the pairing the empty state's bg-ink button below uses.
      className="bcc-stencil inline-flex shrink-0 items-center gap-2 rounded-sm bg-safety px-5 py-3 text-sm tracking-[0.12em] text-bcc-on-accent transition hover:bg-ink hover:text-cardstock"
    >
      <span aria-hidden>＋</span>
      Create community
    </Link>
  );
}

/**
 * Chain picker: a GET form builds the URL from its fields, and hidden
 * inputs keep the current scope, so a chain pick on /communities?mine=1
 * stays mine=1. The select applies on change (AutoSubmitSelect); APPLY is
 * kept for visitors without JavaScript only.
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
  scope: "all" | "verified" | "mine";
}) {
  return (
    <Form action="/communities" className="flex flex-wrap items-end gap-2">
      {scope === "verified" && <input type="hidden" name="verified" value="1" />}
      {scope === "mine" && <input type="hidden" name="mine" value="1" />}
      <div className="flex w-full flex-col gap-2 sm:w-56">
        <label htmlFor="communities-chain" className={FILTER_LABEL_CLASS}>
          CHAIN
        </label>
        {/* 16px text: anything smaller zooms the page on focus in iOS
            Safari. A <select> draws no ::before, so it takes a real 44px
            box, and CLEAR beside it matches (F-317 M-gr3). */}
        <AutoSubmitSelect
          id="communities-chain"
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
        <Link
          href={buildCommunitiesHref({ scope, chain: null })}
          className={`inline-flex min-h-[44px] items-center ${filterChipClass(false)}`}
        >
          CLEAR
        </Link>
      )}
    </Form>
  );
}

function buildCommunitiesHref({
  scope,
  chain,
  page,
}: {
  scope: "all" | "verified" | "mine";
  chain: string | null;
  page?: number;
}): Route {
  const parts: string[] = [];
  if (scope === "verified") parts.push("verified=1");
  if (scope === "mine") parts.push("mine=1");
  if (chain !== null && chain !== "") parts.push(`chain=${encodeURIComponent(chain)}`);
  if (page !== undefined && page > 1) parts.push(`page=${page}`);
  return (parts.length === 0
    ? "/communities"
    : `/communities?${parts.join("&")}`) as Route;
}

function EmptyState({
  verifiedOnly,
  mineOnly,
  chain,
  isAnon,
}: {
  verifiedOnly: boolean;
  mineOnly: boolean;
  chain: string | null;
  isAnon: boolean;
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
      "Hop into a room from All or Verified — once you join, it'll show up here for one-click access.";
  } else if (chain !== null && verifiedOnly) {
    label = "NO COMMUNITIES";
    title = `No verified ${chainLabel} communities yet.`;
    body =
      "Drop the chain filter or show all to see the rest of the floor.";
  } else if (chain !== null) {
    label = "NO COMMUNITIES";
    title = `No ${chainLabel} communities yet.`;
    body = "Pick a different chain or clear the filter to see what's on the floor.";
  } else if (verifiedOnly) {
    label = "NO COMMUNITIES";
    title = "No verified communities yet.";
    body =
      "Show all to see the rest of the floor — verified ones will surface here once collections are admin-approved.";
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
          <Link
            href={"/login" as Route}
            className="bcc-mono rounded-full bg-ink px-4 py-2 text-[11px] tracking-[0.16em] text-cardstock transition hover:bg-safety"
          >
            SIGN IN →
          </Link>
        </p>
      )}
    </div>
  );
}

function Pagination({
  verifiedOnly,
  mineOnly,
  chain,
  pagination,
}: {
  verifiedOnly: boolean;
  mineOnly: boolean;
  chain: string | null;
  pagination: GroupsDiscoveryPagination;
}) {
  const { page, total_pages } = pagination;
  const scope: "all" | "verified" | "mine" = mineOnly
    ? "mine"
    : verifiedOnly
    ? "verified"
    : "all";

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

