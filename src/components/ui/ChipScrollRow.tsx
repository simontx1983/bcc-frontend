"use client";

/**
 * A row of filter chips: it wraps from `sm` up, and on a phone it's one
 * line that scrolls sideways, so a filter group costs one chip's height
 * instead of two or three rows that push the results off the first screen.
 * The selected chip (`aria-current="page"` on a link, `aria-pressed` on a
 * button) is kept in view inside the row (useScrollActiveIntoView). The
 * chips themselves can be server-rendered links.
 *
 * A chip focused from the KEYBOARD is brought fully into view too: a
 * browser leaves a partly visible one where it is, so its label and focus
 * ring stayed cut off. Only `:focus-visible` focus moves the row, so a
 * mouse click or a tap never makes it jump. It moves at once (no smooth
 * scroll, nothing to reduce) and only the row moves, never the page.
 *
 * On a phone the row bleeds 16px past its container on both sides, into
 * the page's side gutter (DirectoryFilterPanel drops its box there), so
 * chips scroll out to the screen's edge instead of stopping short of it.
 * Its chips are 36px with a 44px tap area (HIT_AREA_44): FilterChipRow's,
 * the Communities type chips and Members' chips all are. The row's 4px
 * vertical padding leaves room for that area, since a scrolling box clips
 * anything outside it. A chip shorter than 36px would need more.
 */

import { useRef, type FocusEvent, type ReactNode } from "react";

import { stripRevealLeft, useScrollActiveIntoView } from "@/hooks/useScrollActiveIntoView";

export const CHIP_SCROLL_ROW_CLASS =
  "flex gap-x-2 gap-y-4 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden " +
  "[&>*]:shrink-0 [&>*]:whitespace-nowrap max-sm:-mx-4 max-sm:px-4 max-sm:py-1 " +
  "sm:flex-wrap sm:overflow-visible";

export function ChipScrollRow({
  selected,
  labelledBy,
  children,
}: {
  /** Identifies the selected chip; the row re-checks its scroll when it changes. */
  selected: string;
  /** The id of the group's visible label. */
  labelledBy?: string;
  children: ReactNode;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  useScrollActiveIntoView(rowRef, selected);

  function revealFocused(event: FocusEvent<HTMLDivElement>) {
    const row = rowRef.current;
    const chip: HTMLElement = event.target;
    if (row === null || chip === row || !chip.matches(":focus-visible")) return;
    const gutter = parseFloat(getComputedStyle(row).paddingLeft) || 0;
    const left = stripRevealLeft(row, chip, "nearest", gutter);
    if (left !== null) row.scrollLeft = left;
  }

  return (
    <div
      ref={rowRef}
      role="group"
      aria-labelledby={labelledBy}
      className={CHIP_SCROLL_ROW_CLASS}
      onFocus={revealFocused}
    >
      {children}
    </div>
  );
}
