import { useLayoutEffect, type RefObject } from "react";

/** The selected item of a strip: a link to the current page, or a pressed chip. */
const ACTIVE_ITEM = '[aria-current="page"], [aria-pressed="true"]';

/**
 * Where a sideways-scrolling strip's `scrollLeft` must go to show `item`
 * whole, or null when it already shows. The one reveal calculation for a
 * strip: this hook (section tabs, chip rows) and TabRail (tab strips) both
 * use it, each with its own timing and scrolling.
 *
 *   - "nearest" moves by exactly how far the item runs past an edge (the
 *     right edge first, when an item wider than the strip runs past both);
 *   - "center" centres the item, so its neighbours stay in view as context.
 *
 * Never below 0. Only the strip moves: there's no `scrollIntoView`, which
 * would scroll every scrollable ancestor, the page included.
 *
 * `inset` keeps that many pixels between the item and either edge (a
 * focused chip keeps the row's side padding, so its focus ring isn't cut).
 */
export function stripRevealLeft(
  strip: HTMLElement,
  item: HTMLElement,
  align: "nearest" | "center",
  inset = 0,
): number | null {
  const s = strip.getBoundingClientRect();
  const t = item.getBoundingClientRect();
  const pastRight = t.right - (s.right - inset);
  const pastLeft = s.left + inset - t.left;
  if (pastRight <= 0 && pastLeft <= 0) return null;
  const left =
    align === "center"
      ? strip.scrollLeft + (t.left - s.left) - (s.width - t.width) / 2
      : strip.scrollLeft + (pastRight > 0 ? pastRight : -pastLeft);
  return Math.max(0, left);
}

/**
 * Keeps the selected item of a sideways-scrolling strip (section tabs, a
 * phone's one-line chip row) fully in view, moving the strip by the
 * smallest amount (stripRevealLeft, "nearest").
 *
 * A layout effect, so it runs before paint: a phone that loads with the
 * last item selected never shows it cut off and then jumps. React 19
 * doesn't warn about a layout effect during server rendering; it simply
 * runs on the client.
 *
 * `selected` is whatever identifies the selection (an href, a value); the
 * strip is re-checked when it changes.
 */
export function useScrollActiveIntoView(stripRef: RefObject<HTMLElement | null>, selected: unknown): void {
  useLayoutEffect(() => {
    const strip = stripRef.current;
    const item = strip?.querySelector<HTMLElement>(ACTIVE_ITEM);
    if (strip == null || item == null) return;
    const left = stripRevealLeft(strip, item, "nearest");
    if (left !== null) strip.scrollLeft = left;
  }, [stripRef, selected]);
}
