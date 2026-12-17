"use client";

/**
 * useScrollRestoration — per-path scroll memory for an inner scroll
 * container.
 *
 * The app shell scrolls inside `.bcc-col-center` (an `overflow-y:auto`
 * column), not the window — `body` is `overflow:hidden`. Next.js only
 * restores the *window* scroll on back/forward nav, so it has nothing to
 * restore here and every soft-nav back to the feed landed at the top.
 *
 * This hook makes the column remember where each route was scrolled and
 * puts it back on return.
 *
 * `positions` is a MODULE-level map, not a `useRef` — `(app)`/`(detail)`
 * are separate route groups (Item 7 split) that each mount their own
 * `AppShell`/`.bcc-col-center` instance, so navigating feed → post detail
 * unmounts one and mounts another. A `useRef`'s state dies with its
 * component instance, which would silently wipe scroll memory on every
 * such crossing — the module-level map survives remounts within the same
 * JS session (any live route group can read/write the same map) while
 * still resetting on a real page reload, since that reinitializes the
 * module. Was previously safe as a `useRef` back when `.bcc-col-center`
 * lived in one persistent `(main)` layout shared by every route.
 *
 * Mechanism:
 *   - A passive scroll listener continuously records the current path's
 *     scrollTop into the map (rAF-throttled).
 *   - On pathname change, a layout effect updates the "current path" ref
 *     synchronously (before the browser fires the clamp-scroll event that
 *     content-height changes trigger — otherwise that event would save the
 *     new page's scrollTop under the OLD path and wipe the feed position),
 *     then restores the incoming path's saved position next frame (after
 *     the route's content has committed and its height is measurable —
 *     React Query serves the cached feed synchronously, so full height is
 *     present immediately).
 *   - A column that has only just mounted is never reset to the top. It
 *     starts there already, so any other position is the reader's own
 *     scroll (made before the scripts loaded) or the browser's jump to a
 *     #heading.
 *   - A link to a heading (/page#heading) goes to the heading, on a first
 *     or a later visit. Back and Forward go to where the page was. The two
 *     are told apart by `popstate`, which only history moves fire.
 */

import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { usePathname } from "next/navigation";

const positions = new Map<string, number>();

/** The path Back or Forward last moved to, until a column has acted on it. */
let historyPath: string | null = null;

if (typeof window !== "undefined") {
  // Capture phase: this has to run before the router's own listener renders.
  window.addEventListener(
    "popstate",
    () => {
      historyPath = window.location.pathname;
    },
    true,
  );
}

/** The element the address's #fragment names, when it is inside the column. */
function fragmentTarget(column: HTMLElement): Element | null {
  const id = window.location.hash.slice(1);
  if (id === "") return null;
  const target = document.getElementById(id);
  return target !== null && column.contains(target) ? target : null;
}

export function useScrollRestoration(ref: RefObject<HTMLElement | null>): void {
  const pathname = usePathname();
  // Tracks which path the scroll listener should attribute saves to.
  // Kept in sync via the layout effect below so it's correct BEFORE any
  // post-navigation scroll event fires.
  const currentPath = useRef(pathname);
  // The path the last run below was for; null until the column's first run.
  const restoredPath = useRef<string | null>(null);

  // Continuously record the active path's scroll position.
  useEffect(() => {
    const el = ref.current;
    if (el === null) return undefined;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        positions.set(currentPath.current, el.scrollTop);
      });
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("scroll", onScroll);
    };
  }, [ref]);

  // On route change: retarget saves to the new path (synchronously), then
  // restore that path's remembered position once its content has laid out.
  useLayoutEffect(() => {
    currentPath.current = pathname;
    const el = ref.current;
    if (el === null) return undefined;
    const saved = positions.get(pathname);
    // The same path again is development's double run of the first one.
    const justMounted = restoredPath.current === null || restoredPath.current === pathname;
    restoredPath.current = pathname;
    const fromHistory = historyPath === pathname;
    const raf = requestAnimationFrame(() => {
      // Cleared here, not above, so development's double run still sees it.
      historyPath = null;
      const target = fragmentTarget(el);
      if (saved !== undefined && (fromHistory || target === null)) {
        el.scrollTop = saved;
        return;
      }
      if (justMounted && el.scrollTop > 0) {
        // No scroll event will record a scroll made before the listener.
        positions.set(pathname, el.scrollTop);
        return;
      }
      if (target !== null) target.scrollIntoView();
      else if (!justMounted) el.scrollTop = 0;
    });
    return () => cancelAnimationFrame(raf);
  }, [pathname, ref]);
}
