import { useCallback, useEffect, useRef } from "react";

/**
 * After PREV or NEXT the new page starts at the top of its list. Without this
 * the reader stays at the buttons, below the entries they asked for.
 *
 *   - Only a step the member took moves the page: call `pageTurned` when a
 *     button is pressed. A link to a later page, Back, a search and a
 *     background refresh leave the scroll position alone.
 *   - It waits for `settled`: the page asked for has arrived, or has failed.
 *   - The focus stays where it is. Only when the pressed button is gone, and
 *     the focus fell to the document with it, does the list take it.
 *
 * Put `topRef` on the element that holds the list, with `tabIndex={-1}` and
 * the `LIST_TOP` class. It must be on screen in every settled state, a failed
 * page included.
 */
export function useListTop<T extends HTMLElement>(page: number, settled: boolean) {
  const topRef = useRef<T>(null);
  const turned = useRef(false);

  useEffect(() => {
    if (!turned.current || !settled) return;
    turned.current = false;
    topRef.current?.scrollIntoView({ block: "start" });
    if (document.activeElement === document.body) topRef.current?.focus({ preventScroll: true });
  }, [page, settled]);

  const pageTurned = useCallback(() => {
    turned.current = true;
  }, []);

  return { topRef, pageTurned };
}

/** Keeps the top of the list clear of the fixed site header. */
export const LIST_TOP = "scroll-mt-24";
