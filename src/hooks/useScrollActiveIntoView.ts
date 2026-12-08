import { useLayoutEffect, type RefObject } from "react";

/** The selected item of a strip: a link to the current page, or a pressed chip. */
const ACTIVE_ITEM = '[aria-current="page"], [aria-pressed="true"]';

/**
 * Keeps the selected item of a sideways-scrolling strip (section tabs, a
 * phone's one-line chip row) fully in view. The strip's `scrollLeft` moves
 * by exactly how far the item runs past either edge. There's no
 * `scrollIntoView`, so the page itself never scrolls.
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
    const s = strip.getBoundingClientRect();
    const t = item.getBoundingClientRect();
    if (t.right > s.right) strip.scrollLeft += t.right - s.right;
    else if (t.left < s.left) strip.scrollLeft -= s.left - t.left;
  }, [stripRef, selected]);
}
