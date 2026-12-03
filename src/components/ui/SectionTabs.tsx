"use client";

/**
 * SectionTabs — the tab strip of a section page whose tabs are ROUTES
 * (Explore ▸ Validators · Projects · Creators, Members ▸ Everyone ·
 * Mentors). Site Structure A, design §10 slot 5.
 *
 * Links, not an ARIA tablist: each tab is its own page with its own URL,
 * so this is navigation (`<nav>` + `aria-current="page"`), the same
 * semantics as LegalTabs. The panel-switching strips (SubTabNav,
 * WatchingTabs) use role="tab" + useRovingTabs instead; don't mix the two.
 *
 * Visuals reuse the existing `.bcc-tab` / `.active` rules in globals.css.
 * `min-h-[44px]` guarantees the tap target the 12px+13px+3px box only
 * just reaches.
 *
 * On a narrow screen the strip scrolls sideways (its scrollbar hidden):
 * Communities' four tabs are wider than a 360px phone. Below `sm` the tabs
 * take 12px side padding instead of 16, so those four fit at 360 with
 * today's counts, and the active tab is scrolled into view as a backstop,
 * so it's never cut off with no cue. Only the strip scrolls, not the page.
 * `min-w-[44px]` keeps a short label's tab a 44px target at 12px padding
 * ("ALL" alone was 43.9px wide).
 *
 * Active = exact pathname match, so `/explore` is not also active on
 * `/explore/projects`. Tabs keyed by a query (Communities ▸ All ·
 * Halls, `/communities?tab=halls`) can't be told apart by pathname, so
 * their page passes `current`: the href of the tab it is showing.
 */

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";

export interface SectionTab {
  label: string;
  href: Route;
  /**
   * The tab's item count, from its list's own `total`. Pages pass it for
   * the ACTIVE tab only (no extra reads for the others), and only when
   * the server sent one: no number rather than a made-up 0.
   */
  count?: number;
}

export function SectionTabs({
  label,
  tabs,
  current,
}: {
  /** Accessible name of the strip, e.g. "Explore sections". */
  label: string;
  tabs: readonly SectionTab[];
  /** The active tab's href, for tabs a pathname can't tell apart. */
  current?: Route;
}) {
  const pathname = usePathname() ?? "";
  const activeHref = current ?? pathname;
  const stripRef = useRef<HTMLDivElement>(null);

  // Before paint, so a phone that loads with the last tab active never shows
  // it cut off and then jumps. (React 19 doesn't warn about a layout effect
  // during server rendering; it simply runs on the client.)
  useLayoutEffect(() => {
    const strip = stripRef.current;
    const tab = strip?.querySelector<HTMLElement>('[aria-current="page"]');
    if (strip == null || tab == null) return;
    const s = strip.getBoundingClientRect();
    const t = tab.getBoundingClientRect();
    if (t.right > s.right) strip.scrollLeft += t.right - s.right;
    else if (t.left < s.left) strip.scrollLeft -= s.left - t.left;
  }, [activeHref]);

  return (
    <nav aria-label={label} className="mx-auto mt-8 max-w-[1560px] px-4 sm:px-7">
      <div ref={stripRef} className="flex gap-1 overflow-x-auto border-b border-dashed border-bcc-border [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map((tab) => {
          const active = activeHref === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`bcc-tab min-h-[44px] min-w-[44px] shrink-0 max-sm:px-3${active ? " active" : ""}`}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span className="bcc-tab-count">{tab.count.toLocaleString()}</span>
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
