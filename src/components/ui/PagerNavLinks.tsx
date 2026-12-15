/**
 * PagerNavLinks — PagerNav's pager with links, for a list whose pages are
 * URLs (Back, Forward and a shared link land on the same page). The same
 * row, chips and labels as PagerNav (`pager-chip.ts`); /communities and its
 * Halls listing use it.
 *
 * Not a client component, so a server-rendered list can pass `hrefFor`,
 * which a client component can't take from the server.
 *
 * Renders nothing below two pages. An unavailable chip (PREV on the first
 * page, NEXT on the last) is plain text in the chip's place, dimmed as
 * PagerNav dims it, so the row doesn't shift. PagerNav's focus and
 * double-press handling isn't needed here: following a link is a
 * navigation, and the page it lands on draws its own pager.
 *
 * The live chips keep the 44px tap area (HIT_AREA_44, UI audit B-10) around
 * the sanctioned 36px pager chip.
 */

import type { Route } from "next";
import Link from "next/link";

import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { PAGER_CHIP_CLASS, PAGER_CHIP_UNAVAILABLE, PAGER_NAV_CLASS } from "@/components/ui/pager-chip";

export interface PagerNavLinksProps {
  /** 1-based current page. */
  page: number;
  totalPages: number;
  /** The URL of a page, keeping the list's filters. */
  hrefFor: (page: number) => Route;
}

export function PagerNavLinks({ page, totalPages, hrefFor }: PagerNavLinksProps) {
  if (totalPages <= 1) return null;

  return (
    <nav className={PAGER_NAV_CLASS} aria-label="Pagination">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} rel="prev" className={`${HIT_AREA_44} ${PAGER_CHIP_CLASS}`}>
          ← PREV
        </Link>
      ) : (
        <span className={PAGER_CHIP_CLASS + PAGER_CHIP_UNAVAILABLE}>← PREV</span>
      )}
      <span>
        PAGE {page} / {totalPages}
      </span>
      {page < totalPages ? (
        <Link href={hrefFor(page + 1)} rel="next" className={`${HIT_AREA_44} ${PAGER_CHIP_CLASS}`}>
          NEXT →
        </Link>
      ) : (
        <span className={PAGER_CHIP_CLASS + PAGER_CHIP_UNAVAILABLE}>NEXT →</span>
      )}
    </nav>
  );
}
