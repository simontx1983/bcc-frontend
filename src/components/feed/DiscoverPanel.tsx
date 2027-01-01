"use client";

/**
 * DiscoverPanel — §F5 / Sprint 3 cold-start bridge surface.
 *
 * Mounts inside FeedView's empty state branch. CIVIC MAP, NOT a
 * recommendation engine. The room is showing the operator that it's
 * still here and offering three paths forward — halls to join,
 * operators recently active, posts that have been happening.
 *
 * ─────────────────────────────────────────────────────────────────────
 * LOCKED PHRASES — do not edit without re-running the constitutional
 * audit. Each phrase is one editor's "small copy improvement" away
 * from drift.
 *
 *   - "Quiet on the Floor"                       — kept from prior empty state
 *   - "The room's still here. Three places to start."  — civic, present-tense, no urgency
 *   - "HALLS YOU MIGHT JOIN"                     — "might join" is suggestion, not CTA
 *   - "RECENTLY ACTIVE OPERATORS"                — recency, not ranking
 *   - "WHAT'S BEEN HAPPENING"                    — past-tense, NOT "happening now" or "hot"
 *   - "VIEW MORE ON THE FLOOR →"                 — navigation, not "see more"
 *   - "The floor's just opening up. Check back soon."  — honest terminal state
 *
 * Equally locked: what each phrase MUST NOT become.
 *   - HALLS YOU MIGHT JOIN      ✗ "RECOMMENDED" / "POPULAR" / "FOR YOU"
 *   - RECENTLY ACTIVE OPERATORS ✗ "TOP" / "TRUSTED" / "WORTH WATCHING" / "TO FOLLOW"
 *   - WHAT'S BEEN HAPPENING     ✗ "HOT" / "TRENDING" / "LIVE NOW"
 *
 * Equally locked: what this surface MUST NOT grow.
 *   - No metrics displayed beside operators (follower count, review
 *     count, reputation score, etc.).
 *   - No follow / save / favorite affordances on operator rows.
 *   - No "Load more." Counts are bounded.
 *   - No analytics on click-through, time-spent, per-operator
 *     surfacing count, or per-block performance.
 *   - No A/B test infrastructure.
 *
 * If the operators block ever ranks, personalizes, or grows: retire
 * it before the other two — it is the highest-drift-risk block.
 * ─────────────────────────────────────────────────────────────────────
 *
 * Failure modes:
 *   - loading → render the original "Quiet on the Floor" fallback
 *     (silent on the cold-start blocks; no skeleton — the surface is
 *     supplementary).
 *   - error with no prior data → LoadFailure with a real retry. This used
 *     to render the same "Quiet on the Floor" panel as a successful empty
 *     response, which stated as fact that nothing was happening when the
 *     request had simply failed. On a cold-start platform that is exactly
 *     the difference between "new" and "broken", so the two states are now
 *     distinguishable.
 *   - error WITH prior data (background refetch failed) → keep rendering
 *     the content already loaded; throwing it away is worse than a stale
 *     panel.
 *   - all three blocks empty → "The floor's just opening up.
 *     Check back soon." terminal copy.
 */

import { memo } from "react";

import type { Route } from "next";
import Link from "next/link";

import { HALLS_TAB_HREF } from "@/components/communities/halls-tab-href";
import { FILL_COLUMNS } from "@/components/feed/fillColumns";
import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { Avatar } from "@/components/identity/Avatar";
import { FeedItemCard } from "@/components/feed/FeedItemCard";
import { RankChip } from "@/components/profile/RankChip";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { useColdStart } from "@/hooks/useColdStart";
import type {
  ColdStartHall,
  ColdStartOperator,
  ColdStartResponse,
} from "@/lib/api/types";
import { hallKicker, shownChain } from "@/lib/communities/chain-catalog";
import { communityPath } from "@/lib/communities/community-path";

interface DiscoverPanelProps {
  /** Parent passes `feed.items.length === 0` — gate mounting here. */
  enabled: boolean;
}

function DiscoverPanelImpl({ enabled }: DiscoverPanelProps) {
  const query = useColdStart({ enabled });

  // Loading keeps its deliberate quiet treatment — the surface is
  // supplementary and a skeleton here would shout.
  if (!enabled || query.isLoading) {
    return <QuietOnTheFloorPanel />;
  }

  // A FAILED request is not a confirmed empty floor. Rendering the same
  // "Quiet on the Floor" panel for both told the visitor there was nothing
  // here when in truth we never found out — and on a cold-start platform
  // that is the difference between "new" and "broken".
  //
  // `query.data` may still hold a previously-loaded page (React Query keeps
  // the last success on a background refetch failure). When it does, keep
  // showing it and surface the failure quietly rather than throwing content
  // away.
  if (query.isError && query.data === undefined) {
    return (
      <div className="py-12">
        <div className="bcc-panel mx-auto max-w-md px-6">
          <LoadFailure
            message="Couldn't load what's happening on the Floor."
            onRetry={() => { void query.refetch(); }}
          />
        </div>
      </div>
    );
  }

  const data = query.data;
  if (data === undefined) {
    return <QuietOnTheFloorPanel />;
  }

  const allEmpty =
    data.halls.length === 0 &&
    data.recent_operators.length === 0 &&
    data.hot_posts.length === 0;

  if (allEmpty) {
    return <QuietOnTheFloorPanel terminal />;
  }

  return (
    <section
      aria-label="Three places to start"
      className="mt-2"
    >
      <div className="bcc-panel flex flex-col gap-0 overflow-hidden">
        <header className="px-5 py-4">
          <h2 className="bcc-stencil text-2xl text-bcc-text">Quiet on the Floor</h2>
          <p className="font-serif text-bcc-text-secondary">
            The room&apos;s still here. {composeKicker(data)}
          </p>
        </header>

        {data.halls.length > 0 && (
          <BlockSection
            label="HALLS YOU MIGHT JOIN"
            viewAllHref={HALLS_TAB_HREF}
          >
            <ul className={`${FILL_COLUMNS} gap-2`}>
              {data.halls.map((hall) => (
                <HallCard key={hall.slug} hall={hall} />
              ))}
            </ul>
          </BlockSection>
        )}

        {data.recent_operators.length > 0 && (
          <BlockSection
            label="RECENTLY ACTIVE MEMBERS"
            viewAllHref={"/members" as Route}
          >
            <ul className="flex flex-col">
              {data.recent_operators.map((op) => (
                <OperatorRow key={op.handle} op={op} />
              ))}
            </ul>
          </BlockSection>
        )}

        {data.hot_posts.length > 0 && (
          <BlockSection label="WHAT'S BEEN HAPPENING" viewAllHref={null}>
            <div className="flex flex-col gap-3">
              {data.hot_posts.map((item) => (
                <FeedItemCard key={item.id} item={item} viewSource="feed" />
              ))}
            </div>
            <div className="mt-3 flex justify-end">
              {/*
                "VIEW MORE ON THE FLOOR" routes back into the home feed
                with the hot-bucket query string the FE doesn't have to
                interpret — the server merges hot into /feed/for_you.
                Refresh of the empty-state mount point shows the feed
                with whatever has accumulated, which is the honest
                "more on the floor" path.
              */}
              <button
                type="button"
                onClick={() => {
                  void query.refetch();
                }}
                className={`bcc-mono text-[10px] tracking-[0.18em] text-bcc-accent-text hover:underline ${HIT_AREA_44}`}
              >
                Refresh the floor →
              </button>
            </div>
          </BlockSection>
        )}
      </div>
    </section>
  );
}

export const DiscoverPanel = memo(DiscoverPanelImpl);
DiscoverPanel.displayName = "DiscoverPanel";

// ─────────────────────────────────────────────────────────────────────
// Kicker copy — adapts to the number of populated blocks so the
// "Three places to start" promise doesn't read broken if one or two
// blocks happen to be empty server-side.
// ─────────────────────────────────────────────────────────────────────

function composeKicker(data: ColdStartResponse): string {
  const filled =
    (data.halls.length > 0 ? 1 : 0) +
    (data.recent_operators.length > 0 ? 1 : 0) +
    (data.hot_posts.length > 0 ? 1 : 0);
  if (filled === 3) return "Three places to start.";
  if (filled === 2) return "A couple of places to start.";
  if (filled === 1) return "Here's where the floor is alive today.";
  // filled === 0 is handled by the terminal-state branch above.
  return "";
}

// ─────────────────────────────────────────────────────────────────────
// Empty/loading/error fallback — mirrors the prior empty-state shape
// so a cold-start endpoint failure leaves the page coherent. Terminal
// branch flips the copy when the cold-start endpoint succeeded but
// returned zero items across all three blocks (genuine floor-quiet).
// ─────────────────────────────────────────────────────────────────────

function QuietOnTheFloorPanel({ terminal }: { terminal?: boolean }) {
  return (
    <div className="py-12">
      <div className="bcc-panel mx-auto max-w-md p-6 text-center">
        <h2 className="bcc-stencil text-2xl text-bcc-text">Quiet on the Floor</h2>
        <p className="mt-2 font-serif text-bcc-text-secondary">
          {terminal === true
            ? "The floor's just opening up. Check back soon."
            : "Watch a card or two to start your feed, or check back in a bit — new activity rolls in throughout the day."}
        </p>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// BlockSection — rail-accented labelled block. Mirrors HighlightStrip's
// "What to know" separator-with-rail header pattern so the cold-start
// panel feels of-a-piece with the rest of the Floor.
// ─────────────────────────────────────────────────────────────────────

interface BlockSectionProps {
  label: string;
  viewAllHref: Route | null;
  children: React.ReactNode;
}

function BlockSection({ label, viewAllHref, children }: BlockSectionProps) {
  return (
    <section className="border-t border-bcc-border px-5 py-4 first:border-t-0">
      <header className="bcc-mono mb-3 flex items-center gap-3 text-bcc-text-secondary">
        <span className="inline-block h-px w-6 bg-bcc-border" />
        <span className="text-[10px] tracking-[0.2em]">{label}</span>
        <span className="inline-block h-px flex-1 bg-bcc-border" />
        {viewAllHref !== null && (
          <Link
            href={viewAllHref}
            className={`bcc-mono shrink-0 text-[10px] tracking-[0.16em] text-bcc-accent-text hover:underline ${HIT_AREA_44}`}
          >
            View all →
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────
// HallCard — mini-card for the Halls block. Click → /halls/[slug].
//
// Deliberately quiet — no chain glyph, no member-count chip styled as
// a metric badge. Just name + chain + tally as plain text under a
// thin chain-color accent on the left edge.
// ─────────────────────────────────────────────────────────────────────

function HallCard({ hall }: { hall: ColdStartHall }) {
  // A chainless Hall has no chain_slug: no chain accent, and the same
  // "GENERAL" label Explore ▸ Chain Halls gives it (HallsTabPanel).
  const slug =
    typeof hall.chain_slug === "string" && hall.chain_slug.trim() !== "" ? hall.chain_slug : null;
  const chain = shownChain({ type: "hall", chain_tag: slug });
  return (
    <li>
      <Link
        href={communityPath(hall.slug)}
        className="bcc-panel block px-3 py-3 transition hover:bg-bcc-surface-hover"
        style={{
          borderLeft:
            chain !== null
              ? `3px solid var(--chain-${chain}, var(--bcc-border))`
              : "3px solid var(--bcc-border)",
        }}
      >
        <span className="bcc-stencil block truncate text-sm text-bcc-text">
          {hall.name}
        </span>
        <span className="bcc-mono mt-1 block text-[10px] tracking-[0.14em] text-bcc-text-secondary">
          {hallKicker(slug)} · {hall.member_count}{" "}
          {hall.member_count === 1 ? "member" : "members"}
        </span>
      </Link>
    </li>
  );
}

// ─────────────────────────────────────────────────────────────────────
// OperatorRow — recently-active operator entry. Click → /u/[handle].
//
// LOAD-BEARING: no metrics, no follow button, no review-count, no
// reputation-score. Avatar + handle + server-rendered recent_action +
// rank chip (earned identity, not ranking — RankChip's tier rail
// encodes the §C1 tier color, which is identity not standing).
// ─────────────────────────────────────────────────────────────────────

function OperatorRow({ op }: { op: ColdStartOperator }) {
  return (
    <li>
      <Link
        href={op.link as Route}
        className="flex items-center gap-3 border-b border-bcc-border px-1 py-2.5 transition last:border-b-0 hover:bg-bcc-surface-hover"
      >
        <Avatar
          avatarUrl={op.avatar_url === "" ? null : op.avatar_url}
          handle={op.handle}
          displayName={op.display_name}
          size="sm"
          variant="rounded"
          tier={op.reputation_tier === null ? undefined : op.reputation_tier}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="bcc-stencil break-words text-sm text-bcc-text">
            {op.display_name !== "" ? op.display_name : `@${op.handle}`}
          </span>
          <span className="bcc-mono break-words text-[10px] tracking-[0.12em] text-bcc-text-secondary">
            {op.recent_action}
          </span>
        </div>
        {/* Null (Phase 5 New Member / no data) or "" → no chip. This
            surface ships no member_state, so absence of a label renders
            nothing — never a fabricated state. */}
        {typeof op.rank_label === "string" && op.rank_label !== "" && (
          <RankChip
            reputationTier={op.reputation_tier}
            tierLabel={op.reputation_tier_label}
            rankLabel={op.rank_label}
            size="compact"
            className="shrink-0"
          />
        )}
      </Link>
    </li>
  );
}
