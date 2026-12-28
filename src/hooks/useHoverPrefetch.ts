"use client";

/**
 * Load a post's page ahead once the pointer rests on something that opens
 * it: a feed card, a photo on a profile, a post under "More from". The click
 * then lands at once, and a page full of posts asks the server for nothing.
 * A phone has no resting pointer: a tap there waits for the server.
 *
 * Spread the two handlers on the element. A `<Link>` also needs
 * `prefetch={false}`, or Next loads every link on screen ahead by itself.
 *
 * An AUTO prefetch: it renders only down to the post page's `loading.tsx`,
 * which paints this post from the client cache, so the click looks the same.
 * Without a kind, `router.prefetch` makes a FULL one, which rendered the whole
 * post page on the server, its signed-in API read included, for every card the
 * pointer crossed.
 */

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
// The kind `router.prefetch` takes, and the router type that accepts it;
// Next has no public names for them.
import { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";
import type { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";

/**
 * How long the pointer rests before the post is prefetched: a card the
 * pointer only crosses while scrolling asks for nothing.
 */
export const HOVER_PREFETCH_DWELL_MS = 150;

export function useHoverPrefetch(href: Route): { onMouseEnter: () => void; onMouseLeave: () => void } {
  const router = useRouter();
  const dwell = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancel = useCallback(() => {
    if (dwell.current !== null) {
      clearTimeout(dwell.current);
      dwell.current = null;
    }
  }, []);
  const schedule = useCallback(() => {
    cancel();
    dwell.current = setTimeout(() => {
      dwell.current = null;
      // `typedRoutes` declares `useRouter().prefetch` with the href only,
      // but the router behind it takes `{ kind }`, as `<Link>` passes it.
      // Next's own router type keeps the option.
      const nextRouter: AppRouterInstance = router;
      nextRouter.prefetch(href, { kind: PrefetchKind.AUTO });
    }, HOVER_PREFETCH_DWELL_MS);
  }, [cancel, router, href]);
  useEffect(() => cancel, [cancel]);

  return { onMouseEnter: schedule, onMouseLeave: cancel };
}
