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
 *   - the cache holds nothing newer for that viewer.
 * A later sign-out or account switch clears the entry like any other
 * (`lib/auth/session-boundary`).
 *
 * It writes during render, not in an effect. The header renders before the
 * page, and its query would start its own read when it subscribes, which
 * comes first. TanStack's HydrationBoundary places new queries the same
 * way. TanStack tells observers on a timer, so no other component updates
 * during this render. Once the entry holds this read, nothing is written
 * again.
 *
 * The stamp is when the server started its read, capped at now: a page
 * shown again later keeps its real age, and a server clock ahead of the
 * browser's cannot make the copy look newer than it is.
 *
 * Renders nothing.
 */

import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";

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

  if (status === "authenticated" && session.user.handle === handle && !isEndingSession()) {
    const key = userQueryKey(handle);
    const updatedAt = Math.min(Date.now(), readAt);
    const cachedAt = queryClient.getQueryState(key)?.dataUpdatedAt ?? 0;
    if (cachedAt < updatedAt) {
      queryClient.setQueryData(key, profile, { updatedAt });
    }
  }
  return null;
}
