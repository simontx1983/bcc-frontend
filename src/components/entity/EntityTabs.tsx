"use client";

/**
 * EntityTabs — the bottom-of-entity-profile tab strip.
 *
 * Sibling to ProfileTabs (member profile) — same dashed border + safety-
 * orange active underline (the `.bcc-tab` class is the shared CSS oracle)
 * so /v, /p, /c and /u read as one product.
 *
 * Tab roster:
 *   About     — the operator's own text and links (claimed validator pages
 *               only; `PageTabs` decides), first and open when it holds
 *               something
 *   Backing   — AttestationRoster (§J.6 reputation-first roster)
 *   Reviews   — CardReviewsPanel (per-card votes)
 *   Activity  — validator pages: PageStreamPanel (everyday posts, never
 *               announcements, which have their own section above the
 *               counts); other kinds: LockedStreamPanel / §N10 empty
 *   Watchers  — CardWatchersPanel (PeepSo follower graph anchored on
 *               the page's post_author; empty for unclaimed cards)
 *   Delegators — DelegatorGroupPanel (validator pages with a delegator
 *               group; it used to sit above the tabs)
 *   On-chain  — OnchainSignalsBlock (validator-only; tab hidden when
 *               indexer hasn't produced data)
 *   Gallery   — CreatorGallery (creator pages; it used to sit below the
 *               page, Site Structure A §12)
 *   Chains    — ChainTabs (multi-chain operators only)
 *
 * Default active tab: `about` when `aboutOpens`, else `backing` — matches the visitor default on
 * /u/[handle] per §J.6 (trust headline is the first thing answered).
 *
 * Order mirrors /u/[handle]'s ProfileTabs: Backing first (trust
 * headline), Reviews/Activity in the middle (read-then-act), Watchers,
 * entity-only tabs at the end. (A Disputes tab was retired 2026-07-08 —
 * active-dispute context now lives in the §J negative-signals summary.)
 */

import { useMemo, useState } from "react";
import type { ReactNode } from "react";

import { ATTESTATION_COPY } from "@/lib/copy/trust-layer";
import { useRovingTabs } from "@/hooks/useRovingTabs";

type EntityTabKey =
  | "about"
  | "backing"
  | "reviews"
  | "activity"
  | "watchers"
  | "delegators"
  | "onchain"
  | "gallery"
  | "chains";

interface EntityTabDef {
  key: EntityTabKey;
  label: string;
}

export interface EntityTabsProps {
  /** Optional About panel, the first tab — when null, the tab is hidden. */
  aboutPanel?: ReactNode | null;
  /** The page opens on About; read once, so a later answer never moves a reader. */
  aboutOpens?: boolean;
  /** Always-on Backing panel content. */
  backingPanel: ReactNode;
  /** Always-on Reviews panel content. */
  reviewsPanel: ReactNode;
  /** Always-on Activity (stream) panel content. */
  activityPanel: ReactNode;
  /** Always-on Watchers panel content. */
  watchersPanel: ReactNode;
  /** Optional Delegators panel (validator pages) — when null, the tab is hidden. */
  delegatorsPanel?: ReactNode | null;
  /** Optional On-chain panel — when null, the tab is hidden. */
  onchainPanel?: ReactNode | null;
  /** Optional Gallery panel (creator pages) — when null, the tab is hidden. */
  galleryPanel?: ReactNode | null;
  /** Optional Chains panel — when null, the tab is hidden. */
  chainsPanel?: ReactNode | null;
}

export function EntityTabs({
  aboutPanel,
  aboutOpens = false,
  backingPanel,
  reviewsPanel,
  activityPanel,
  watchersPanel,
  delegatorsPanel,
  onchainPanel,
  galleryPanel,
  chainsPanel,
}: EntityTabsProps) {
  const hasAbout = aboutPanel !== undefined && aboutPanel !== null;
  const hasDelegators = delegatorsPanel !== undefined && delegatorsPanel !== null;
  const hasOnchain = onchainPanel !== undefined && onchainPanel !== null;
  const hasGallery = galleryPanel !== undefined && galleryPanel !== null;
  const hasChains  = chainsPanel  !== undefined && chainsPanel  !== null;

  // Memoized because `tabKeys` below feeds useRovingTabs, whose onKeyDown is
  // itself memoized on the key list — rebuilding the array every render would
  // rebuild the handler every render for no reason.
  //
  // Every optional tab is gated on a derived BOOLEAN, never on the panel node
  // itself. A ReactNode's identity changes on each parent render, so listing
  // one in the dependency array would rebuild the array — and the roving-tab
  // handler with it — exactly as often as not memoizing at all.
  const tabs: EntityTabDef[] = useMemo(() => {
    const list: EntityTabDef[] = [
      // See ProfileTabs: labelled "Vouches"; the key stays `backing` for deep links.
      { key: "backing",  label: ATTESTATION_COPY.supporters_tab },
      { key: "reviews",  label: "Reviews"  },
      { key: "activity", label: "Activity" },
      { key: "watchers", label: "Watchers" },
    ];
    if (hasAbout) list.unshift({ key: "about", label: "About" });
    // The kind's own tabs, in the §12 order: Delegators, On-chain, Gallery, Chains.
    if (hasDelegators) list.push({ key: "delegators", label: "Delegators" });
    if (hasOnchain) list.push({ key: "onchain", label: "On-chain" });
    if (hasGallery) list.push({ key: "gallery", label: "Gallery" });
    if (hasChains)  list.push({ key: "chains",  label: "Chains"  });
    return list;
  }, [hasAbout, hasDelegators, hasOnchain, hasGallery, hasChains]);

  const [picked, setActive] = useState<EntityTabKey>(aboutOpens ? "about" : "backing");

  const tabKeys = useMemo(() => tabs.map((tab) => tab.key), [tabs]);
  // A tab can go while the page stays open (the operator removed their text).
  const active = tabKeys.includes(picked) ? picked : "backing";

  /**
   * MANUAL activation, matching both profile strips: Arrow/Home/End move
   * focus, Enter/Space selects. Automatic activation would be wrong here for
   * the same reason it is wrong on ProfileTabs — Reviews, Watchers and
   * Backing each fetch on mount, so selection-following-focus would fire a
   * request for every tab the operator merely arrows past.
   */
  const { setRef, onKeyDown } = useRovingTabs<EntityTabKey>(tabKeys, setActive);

  return (
    <section className="bcc-stage-reveal" style={{ ["--stagger" as string]: "560ms" }}>
      {/* As ProfileTabs, on the same .bcc-tab class: it wraps onto a second
          line on a phone, so no tab waits off-screen (project owner,
          2026-12-27). */}
      <div
        role="tablist"
        aria-label="Entity sections"
        className="flex flex-wrap items-center gap-x-1 border-b border-bcc-border max-sm:[&>.bcc-tab]:px-3"
      >
        {tabs.map((tab, index) => (
          <button
            key={tab.key}
            ref={setRef(tab.key)}
            type="button"
            role="tab"
            id={`entity-tab-${tab.key}`}
            aria-selected={active === tab.key}
            // Only the selected tab's panel is in the DOM (About's always is,
            // hidden while closed, so its text stays in the page). Every tab
            // used to carry `aria-controls`, so all but the selected one pointed at an
            // id that did not exist — a dangling reference. Same resolution
            // ProfileTabs uses: the attribute is present only where its
            // target is. (Phrased without a count so adding a tab cannot make
            // it stale.)
            {...(active === tab.key || tab.key === "about"
              ? { "aria-controls": `entity-tabpanel-${tab.key}` }
              : {})}
            tabIndex={active === tab.key ? 0 : -1}
            onClick={() => setActive(tab.key)}
            onKeyDown={(e) => onKeyDown(e, index)}
            className="bcc-tab shrink-0"
          >
            {tab.label}
          </button>
        ))}
      </div>

      {hasAbout && (
        <div
          role="tabpanel"
          id="entity-tabpanel-about"
          aria-labelledby="entity-tab-about"
          hidden={active !== "about"}
          className="mt-6"
        >
          {aboutPanel}
        </div>
      )}

      {active !== "about" && (
        <div
          role="tabpanel"
          id={`entity-tabpanel-${active}`}
          aria-labelledby={`entity-tab-${active}`}
          aria-live="polite"
          className="mt-6"
        >
          {active === "backing"  && backingPanel}
          {active === "reviews"  && reviewsPanel}
          {active === "activity" && activityPanel}
          {active === "watchers" && watchersPanel}
          {active === "delegators" && hasDelegators && delegatorsPanel}
          {active === "onchain"  && onchainPanel !== undefined && onchainPanel !== null && onchainPanel}
          {active === "gallery"  && hasGallery && galleryPanel}
          {active === "chains"   && chainsPanel  !== undefined && chainsPanel  !== null && chainsPanel}
        </div>
      )}
    </section>
  );
}
