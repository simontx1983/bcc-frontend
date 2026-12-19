"use client";

/**
 * SeedUserQuery — hands the server's read of the signed-in viewer's own
 * profile to the client cache, so `useUser(me)` (the site header, the side
 * menu's identity card) does not read it a second time.
 *
 * Per viewer, never shared. The page renders this only after a read made
 * with the viewer's own token (`getUser(me, token)`, which no shared cache
 * holds). Here it writes only when all of these hold:
 *   - this tab's session is that same viewer, so a page shown again after a
 *     sign-out or an account switch (Back/Forward) writes nothing;
 *   - no session teardown is running (`isEndingSession`);
 *   - the cache holds no copy for that viewer yet. The seed only saves the
 *     first read: a page shown again later never replaces a copy this tab
 *     already holds, however the two are stamped.
 * A later sign-out or account switch clears the entry like any other
 * (`lib/auth/session-boundary`).
 *
 * It writes in a layout effect, not during render. On the server the page
 * streams in after the rest of the layout has rendered, the side menu
 * included, while the browser hydrates in tree order: a write during render
 * would give the side menu a profile the server's HTML did not have, and
 * hydration would fail. Layout effects run after hydration and before any
 * query subscribes (subscriptions are passive effects), so the header still
 * finds the entry and reads nothing. The server writes nothing.
 *
 * The stamp is when the server started its read, capped at now: a server
 * clock ahead of the browser's cannot make the copy look newer than it is.
 *
 * Renders nothing.
 */

import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { useLayoutEffect } from "react";

import { userQueryKey } from "@/hooks/useUser";
import type { MemberProfile } from "@/lib/api/types";
import { isEndingSession } from "@/lib/auth/session-boundary";

export function SeedUserQuery({
  handle,
  profile,
  readAt,
}: {
  /** The session handle the server read the profile for. */
  handle: string;
  profile: MemberProfile;
  /** When the server started the read (ms since the epoch). */
  readAt: number;
}) {
  const queryClient = useQueryClient();
  const { data: session, status } = useSession();
  const viewer = status === "authenticated" ? session.user.handle : null;

  useLayoutEffect(() => {
    if (viewer !== handle || isEndingSession()) return;
    const key = userQueryKey(handle);
    if (queryClient.getQueryState(key)?.data !== undefined) return;
    queryClient.setQueryData(key, profile, { updatedAt: Math.min(Date.now(), readAt) });
  }, [queryClient, viewer, handle, profile, readAt]);

  return null;
}
