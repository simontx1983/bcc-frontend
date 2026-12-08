/**
 * HallsTabPanel — Communities ▸ Halls (`/communities?tab=halls`, §E3 +
 * §G1). The former /halls directory, moved under Communities (Site
 * Structure A); /halls forwards here (src/lib/route-moves.ts).
 *
 * Server component. The URL is the source of truth for the chain filter
 * and the page index — keeps Back/Forward + share-link working without
 * bolting on client-side router state. Every link this panel builds
 * keeps `tab=halls`.
 *
 * Filter UI: a strip of chain chips (All + the §B4 home-chain set).
 *
 * Pagination: backend offset pagination (per §1.5) — Prev / Next links
 * bump the `page` query param.
 *
 * Auth: anon allowed. When a session exists the bearer is forwarded so
 * each item's `viewer_membership` block is populated.
 */

import type { Route } from "next";
import Link from "next/link";

import { CommunityCardGrid } from "@/components/communities/CommunityCardGrid";
import { hallsTabHref } from "@/components/communities/halls-tab-href";
import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { filterChipClass } from "@/components/ui/filter-kit";
import { humanizeCode } from "@/lib/api/errors";
import { getHalls } from "@/lib/api/halls-endpoints";
import type { Card, HallItem, HallsResponse } from "@/lib/api/types";

interface ChainFilter {
  /** URL value; null = "All" (no filter). */
  value: string | null;
  label: string;
}

const CHAIN_FILTERS: ReadonlyArray<ChainFilter> = [
  { value: null,        label: "All" },
  { value: "cosmos",    label: "Cosmos" },
  { value: "osmosis",   label: "Osmosis" },
  { value: "injective", label: "Injective" },
  { value: "ethereum",  label: "Ethereum" },
  { value: "solana",    label: "Solana" },
];

/** One read of the Halls list. The page holds it so the tab can show the total. */
export interface HallsLoad {
  result: HallsResponse | null;
  /** Copy for a failed read (keyed on the error code), or null. */
  fetchError: string | null;
}

/**
 * The server-rendered Halls list. A name search isn't read here: it runs
 * in the browser (CommunitySearchResults, useHallsSearch), so each
 * visitor's search is rate-limited on its own.
 */
export async function loadHalls({
  chain,
  page,
  token,
}: {
  chain: string | null;
  page: number;
  token: string | null;
}): Promise<HallsLoad> {
  // Failure non-fatal: render an empty grid + a small error note. The
  // directory shouldn't 500 the whole page on a transient backend
  // hiccup; a refresh recovers.
  let result: HallsResponse | null;
  let fetchError: string | null = null;
  try {
    result = await getHalls(
      { ...(chain !== null ? { chain } : {}), page, page_size: 24 },
      token
    );
  } catch (err) {
    result = null;
    fetchError = hallsFailureCopy(err);
  }
  return { result, fetchError };
}

/** What a failed Halls read says; copy is keyed on the code (§γ), never the message. */
export function hallsFailureCopy(err: unknown): string {
  return humanizeCode(
    err,
    {
      bcc_rate_limited: "Loading too fast — give it a moment and try again.",
      bcc_unavailable: "Halls are temporarily unavailable. Try again shortly.",
    },
    "Couldn't load Halls. Try again in a moment.",
  );
}

export function HallsTabPanel({ chain, load, showFilters = true, q = "" }: { chain: string | null; load: HallsLoad; showFilters?: boolean; q?: string }) {
  const { result, fetchError } = load;
  const items = result?.items ?? [];
  const pagination = result?.pagination ?? null;

  return (
    <>
      {showFilters && <>
      <section className="mx-auto mt-8 max-w-[1440px] px-6 sm:px-8">
        {/*
          Set a primary Hall from that Hall's own page, next to Join; there
          is no settings surface for it.
        */}
        <p className="max-w-2xl font-serif text-bcc-text-secondary">
          Per-chain rooms where members organize, hang, and bias their
          feeds. Open a Hall to join it, and set one as your primary from
          that Hall&rsquo;s page; you can hold membership in many.
        </p>
      </section>

      <section className="mx-auto mt-6 max-w-[1440px] px-6 sm:px-8">
        <ChainFilterStrip activeChain={chain} />
      </section>
      </>}

      <section aria-labelledby="hall-results-heading" className="mx-auto mt-6 max-w-[1440px] px-6 sm:px-8">
        <h2 id="hall-results-heading" className="sr-only">Hall results</h2>
        {fetchError !== null ? (
          <p role="alert" className="bcc-mono text-bcc-text-error">
            {fetchError}
          </p>
        ) : items.length === 0 ? (
          q !== "" ? (
            <div className="bcc-panel p-8 text-center">
              <h2 className="bcc-stencil text-2xl">No matching Halls.</h2>
              <p className="mt-3 text-bcc-text-secondary">Try a different name or clear the filters.</p>
            </div>
          ) : <EmptyState chain={chain} />
        ) : (
          <HallsList items={items} />
        )}
      </section>

      {pagination !== null && pagination.total_pages > 1 && (
        <section className="mx-auto mt-8 max-w-[1440px] px-6 sm:px-8">
          <Pagination chain={chain} pagination={pagination} q={q} />
        </section>
      )}
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────

function ChainFilterStrip({ activeChain }: { activeChain: string | null }) {
  // The filter kit's chip (selected = accent fill), 36px tall; HIT_AREA_44
  // makes each tap target 44px (F-317 M-gr3, same as /communities).
  // gap-y-4 keeps the areas of a wrapped row clear of the row above.
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-4">
      {CHAIN_FILTERS.map((filter) => {
        const isActive = filter.value === activeChain;
        const href = hallsTabHref({ chain: filter.value });
        return (
          <Link
            key={filter.label}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={`${HIT_AREA_44} inline-flex min-h-[36px] items-center ${filterChipClass(isActive)}`}
          >
            {filter.label.toUpperCase()}
          </Link>
        );
      })}
    </div>
  );
}

/**
 * The same community card as every other list (Phillip: one card
 * everywhere), when the server sends each Hall's card. Until it does (or
 * if any item lacks one) the tab keeps its plain Hall panels: one look per
 * page, never a mix.
 */
export function HallsList({ items }: { items: HallItem[] }) {
  const cards = items.flatMap((item): Card[] => (item.card != null ? [item.card] : []));
  if (cards.length === items.length) {
    return <CommunityCardGrid cards={cards} />;
  }
  return <HallsGrid items={items} />;
}

function HallsGrid({ items }: { items: HallItem[] }) {
  return (
    <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <li key={item.id}>
          <HallCard item={item} />
        </li>
      ))}
    </ul>
  );
}

function HallCard({ item }: { item: HallItem }) {
  // Server-supplied path → typedRoutes-safe via Route cast (same pattern
  // as CardFactory's `links.self`). The server still says /halls/{slug},
  // which forwards to /communities/{slug}.
  const href = item.links.self as Route;

  return (
    <Link
      href={href}
      className="bcc-panel block px-5 py-4 transition hover:border-bcc-border-strong"
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary">
          {item.chain !== null ? item.chain.toUpperCase() : "GENERAL"}
        </span>
      </div>

      <h2 className="bcc-stencil mt-2 text-xl text-bcc-text">{item.name}</h2>

      {/*
        Indexed chain content, shown alongside membership. A Hall with one
        member reads as dead; "261 validators · 95 collections" reads as
        somewhere worth opening — and that is true on day one, because the
        on-chain indexers already populated it.
      */}
      {(item.validator_count > 0 || item.collection_count > 0) && (
        <p className="bcc-mono mt-2 text-[10px] text-bcc-text-secondary">
          {[
            item.validator_count > 0
              ? `${item.validator_count.toLocaleString()} validator${item.validator_count === 1 ? "" : "s"}`
              : null,
            item.collection_count > 0
              ? `${item.collection_count.toLocaleString()} collection${item.collection_count === 1 ? "" : "s"}`
              : null,
          ]
            .filter((part): part is string => part !== null)
            .join(" · ")}
        </p>
      )}

      <div className="mt-3 flex items-center justify-between">
        <span className="bcc-mono text-[10px] text-bcc-text-secondary">
          {item.member_count} member{item.member_count === 1 ? "" : "s"}
        </span>
        <ViewerBadge membership={item.viewer_membership} />
      </div>
    </Link>
  );
}

function ViewerBadge({ membership }: { membership: HallItem["viewer_membership"] }) {
  if (membership === null || !membership.is_member) {
    return null;
  }
  if (membership.is_primary) {
    return (
      <span
        className="bcc-mono rounded-sm px-2 py-0.5 text-[9px] tracking-[0.18em]"
        style={{
          // No verified tint behind verified text — the tint is decorative,
          // and on a dark surface it lifts the background enough to drag this
          // text under 4.5:1. The border carries the chip shape instead.
          color: "var(--verified)",
          border: "1px solid rgb(var(--verified-rgb) / 0.32)",
        }}
      >
        ★ PRIMARY
      </span>
    );
  }
  return (
    <span
      className="bcc-mono rounded-sm px-2 py-0.5 text-[9px] tracking-[0.18em] text-bcc-text-secondary"
      style={{
        background: "var(--bcc-surface-hover)",
        border: "1px solid var(--bcc-border)",
      }}
    >
      MEMBER
    </span>
  );
}

function EmptyState({ chain }: { chain: string | null }) {
  return (
    <div className="bcc-panel mx-auto max-w-xl p-8 text-center">
      <p className="bcc-mono text-bcc-text-safety">NO HALLS</p>
      <h2 className="bcc-stencil mt-2 text-3xl text-bcc-text">
        {chain !== null
          ? `Nothing chartered on ${chain}.`
          : "No Halls chartered yet."}
      </h2>
      <p className="mt-3 font-serif leading-relaxed text-bcc-text-secondary">
        {chain !== null
          ? "Try a different chain, or drop the filter and see what's already on the books."
          : "Halls are how members of the same chain or scene cluster up. None on the books yet — first one's coming."}
      </p>
    </div>
  );
}

function Pagination({
  chain,
  pagination,
  q = "",
}: {
  chain: string | null;
  pagination: { page: number; total_pages: number };
  q?: string;
}) {
  const { page, total_pages } = pagination;

  const hasPrev = page > 1;
  const hasNext = page < total_pages;

  return (
    <nav className="flex items-center justify-between" aria-label="Pagination">
      {hasPrev ? (
        <Link
          href={hallsTabHref({ chain, page: page - 1, q })}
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
          href={hallsTabHref({ chain, page: page + 1, q })}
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
