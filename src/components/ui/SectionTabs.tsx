"use client";

/**
 * SectionTabs — the tab strip of a section page whose tabs are ROUTES
 * (Explore ▸ Chain Halls · Validators · … · NFT Collections, Members ▸
 * Everyone · Mentors). Site Structure A, design §10 slot 5.
 *
 * Links, not an ARIA tablist: each tab is its own page with its own URL,
 * so this is navigation (`<nav>` + `aria-current="page"`). The
 * panel-switching strips (SubTabNav,
 * WatchingTabs) use role="tab" + useRovingTabs instead; don't mix the two.
 *
 * Visuals reuse the existing `.bcc-tab` / `.active` rules in globals.css.
 * `min-h-[44px]` guarantees the tap target the 12px+13px+3px box only
 * just reaches.
 *
 * On a narrow screen the strip scrolls sideways (its scrollbar hidden):
 * Explore's five tabs are wider than a 360px phone. Below `sm` the tabs
 * take 12px side padding instead of 16, and the active tab is scrolled
 * into view, so it's never cut off with no cue. Only the strip scrolls,
 * not the page.
 * `min-w-[44px]` keeps a short label's tab a 44px target at 12px padding
 * ("ALL" alone was 43.9px wide).
 *
 * `phoneMenu` (Explore, the owner, 2026-12-18): below `sm` the strip gives
 * way to one full-width button naming the current tab ("Chain Halls ▾"),
 * which opens a menu of every tab's link. The current tab is always on
 * screen, and none hides off the edge. A menu button (useMenuButton, the
 * keyboard and focus contract ActionMenu and PostOverflowMenu share):
 * Enter / Space / ArrowDown open it, the arrows move, Escape closes it and
 * focus returns to the button. The links keep `aria-current`. Nothing
 * animates.
 *
 * Active = exact pathname match, so `/explore` is not also active on
 * `/explore/projects`. Tabs keyed by a query (Communities ▸ All · My
 * communities, `/communities?mine=1`) can't be told apart by pathname, so
 * their page passes `current`: the href of the tab it is showing. So does
 * a page under a tab (NFT Collections ▸ Groups, /explore/creators/groups).
 */

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, type KeyboardEvent } from "react";

import { useMenuButton } from "@/hooks/useMenuButton";
import { useScrollActiveIntoView } from "@/hooks/useScrollActiveIntoView";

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
  phoneMenu = false,
}: {
  /** Accessible name of the strip, e.g. "Explore sections". */
  label: string;
  tabs: readonly SectionTab[];
  /** The active tab's href, for tabs a pathname can't tell apart. */
  current?: Route;
  /** Below `sm`, a menu button naming the current tab instead of the strip. */
  phoneMenu?: boolean;
}) {
  const pathname = usePathname() ?? "";
  const activeHref = current ?? pathname;
  const stripRef = useRef<HTMLDivElement>(null);

  // Only the strip scrolls, before paint (see the hook).
  useScrollActiveIntoView(stripRef, activeHref);

  return (
    <nav aria-label={label} className="mx-auto mt-5 max-w-[1560px] px-4 sm:px-7">
      {phoneMenu && <SectionTabsMenu label={label} tabs={tabs} activeHref={activeHref} />}
      <div
        ref={stripRef}
        className={`${phoneMenu ? "max-sm:hidden " : ""}flex gap-1 overflow-x-auto border-b border-dashed border-bcc-border [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}
      >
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

/** The phone's tab menu: the current tab as a button, every tab in its menu. */
function SectionTabsMenu({
  label,
  tabs,
  activeHref,
}: {
  label: string;
  tabs: readonly SectionTab[];
  activeHref: string;
}) {
  const menu = useMenuButton({ itemCount: tabs.length });
  const currentTab = tabs.find((tab) => tab.href === activeHref);

  // A link takes Enter by itself; Space, which a menu item also takes,
  // would scroll the page instead.
  function onItemKeyDown(e: KeyboardEvent<HTMLAnchorElement>) {
    if (e.key === " ") {
      e.preventDefault();
      e.currentTarget.click();
    }
  }

  return (
    <div className="relative border-b border-dashed border-bcc-border sm:hidden">
      <button
        type="button"
        ref={menu.triggerRef}
        aria-haspopup="menu"
        aria-expanded={menu.open}
        aria-controls={menu.open ? menu.menuId : undefined}
        onClick={menu.toggle}
        onKeyDown={menu.onTriggerKeyDown}
        className="bcc-tab active min-h-[44px] w-full justify-between"
      >
        <span className="inline-flex items-center gap-2">
          {currentTab?.label ?? label}
          {currentTab?.count !== undefined && (
            <span className="bcc-tab-count">{currentTab.count.toLocaleString()}</span>
          )}
        </span>
        <span aria-hidden>▾</span>
      </button>

      {menu.open && (
        <div
          id={menu.menuId}
          ref={menu.menuRef}
          role="menu"
          aria-label={label}
          onKeyDown={menu.onMenuKeyDown}
          // The menu panel ActionMenu draws, full width under the button.
          className="absolute inset-x-0 z-30 mt-1 border border-bcc-border bg-bcc-surface-raised p-1 shadow-lg"
        >
          {tabs.map((tab, i) => {
            const active = activeHref === tab.href;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                role="menuitem"
                ref={menu.itemRef(i)}
                tabIndex={i === menu.activeIndex ? 0 : -1}
                aria-current={active ? "page" : undefined}
                onClick={() => menu.close(false)}
                onKeyDown={onItemKeyDown}
                onMouseEnter={() => menu.hover(i)}
                className={`bcc-tab min-h-[44px] w-full${active ? " active" : ""}`}
              >
                {tab.label}
                {tab.count !== undefined && (
                  <span className="bcc-tab-count">{tab.count.toLocaleString()}</span>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
