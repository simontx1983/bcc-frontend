/**
 * HallsTabPanel — Explore ▸ Chain Halls (`/explore`, §E3 + §G1). The
 * former /halls directory: under Communities (Site Structure A), then
 * Explore's first tab (the owner, 2026-12-18); /halls forwards here
 * (src/lib/route-moves.ts).
 *
 * Server component. The URL is the source of truth for the chain filter
 * and the page index — keeps Back/Forward + share-link working without
 * bolting on client-side router state.
 *
 * The chain filter, the name search and the intro are the page's
 * (CommunityFilters and the list's lede, ExploreGroupListPage); this
 * panel draws the results and the pager.
 *
 * Pagination: backend offset pagination (per §1.5) — PagerNavLinks' PREV /
 * NEXT links bump the list's own `hall_page` query param
 * (group-list-url.ts: a plain `page` on /explore is an old validator
 * link's).
 *
 * Auth: anon allowed. When a session exists the bearer is forwarded so
 * each item's `viewer_membership` block is populated.
 *
 * Signed out, the list comes from the shared guest copy, at most two
 * minutes old while the API answers (`lib/api/cache-policy`). That suits
 * Halls because only staff create or archive them; /communities, whose
 * groups members can hide, is read fresh (GroupListResults).
 */

import type { Route } from "next";
import Link from "next/link";

import { CommunityCardGrid } from "@/components/communities/CommunityCardGrid";
import { groupListHref } from "@/components/communities/group-list-url";
import { PagerNavLinks } from "@/components/ui/PagerNavLinks";
import { ANON_SSR_REVALIDATE_SECONDS } from "@/lib/api/cache-policy";
import { humanizeCode } from "@/lib/api/errors";
import { getHalls } from "@/lib/api/halls-endpoints";
import type { Card, HallItem, HallsResponse } from "@/lib/api/types";
import { communityChainLabel } from "@/lib/communities/chain-catalog";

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
      token,
      token === null ? { revalidate: ANON_SSR_REVALIDATE_SECONDS } : undefined
    );
  } catch (err) {
    result = null;
    fetchError = hallsFailureCopy(err);
  }
  return { result, fetchError };
}

/** The API's largest page of Halls. */
const HALLS_MAX_PAGE_SIZE = 50;

/**
 * Every chain that has a Hall, for the chain filter: the Halls themselves
 * say it, so a new Hall's chain is offered without a list to edit. Which
 * chains those are doesn't depend on the viewer, so everyone reads the
 * shared guest copy. Empty when they can't be read.
 */
export async function loadHallChains(): Promise<string[]> {
  try {
    const { items } = await getHalls({ page_size: HALLS_MAX_PAGE_SIZE }, null, { revalidate: ANON_SSR_REVALIDATE_SECONDS });
    return [...new Set(items.flatMap((hall) => (hall.chain !== null ? [hall.chain] : [])))];
  } catch {
    return [];
  }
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

export function HallsTabPanel({ chain, load, q = "" }: { chain: string | null; load: HallsLoad; q?: string }) {
  const { result, fetchError } = load;
  const items = result?.items ?? [];
  const pagination = result?.pagination ?? null;

  return (
    <>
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
        <section className="mx-auto max-w-[1440px] px-6 sm:px-8">
          <PagerNavLinks
            page={pagination.page}
            totalPages={pagination.total_pages}
            hrefFor={(target) => groupListHref("/explore", { chain, page: target, q })}
          />
        </section>
      )}
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────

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
      {((item.validator_count ?? 0) > 0 || item.collection_count > 0) && (
        <p className="bcc-mono mt-2 text-[10px] text-bcc-text-secondary">
          {[
            item.validator_count !== null && item.validator_count > 0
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
        className="bcc-mono rounded-full px-2 py-0.5 text-[9px] tracking-[0.18em]"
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
      className="bcc-mono rounded-full px-2 py-0.5 text-[9px] tracking-[0.18em] text-bcc-text-secondary"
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
          ? `Nothing chartered on ${communityChainLabel(chain) ?? chain}.`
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
