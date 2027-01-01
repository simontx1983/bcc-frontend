"use client";

/**
 * useViewerCard: the signed-in member's own picture and name, for the site
 * header and the side menu. No request of its own: both come with the
 * `/me/badges` poll (see `lib/viewer-card`).
 *
 * Only when that poll has answered without them (a server from before the
 * field, a failed read, or no answer at all) and nothing is known yet does it
 * read the member's whole profile, as the header used to.
 *
 * Null until something is known, and for anybody but the member themselves.
 */

import { skipToken, useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";

import { useBadges } from "@/hooks/useBadges";
import { useUser } from "@/hooks/useUser";
import { VIEWER_CARD_QUERY_KEY, type KnownCard } from "@/lib/viewer-card";

export function useViewerCard(): Pick<KnownCard, "display_name" | "avatar_url"> | null {
  const { data: session } = useSession();
  const viewerId = session?.user?.id;
  const handle = session?.user?.handle ?? "";
  const { data: badges, error } = useBadges();
  const { data: held } = useQuery<KnownCard>({
    queryKey: VIEWER_CARD_QUERY_KEY,
    queryFn: skipToken,
    staleTime: Infinity,
  });

  const own = held !== undefined && viewerId !== undefined && String(held.user_id) === viewerId ? held : null;
  const answered = badges !== undefined || error !== null;
  // Not enabled, it still gives a copy the tab already holds (the member's own
  // profile page hands one over).
  const { data: profile } = useUser(handle, { enabled: own === null && answered && handle !== "" });

  if (viewerId === undefined) return null;
  return own ?? profile ?? null;
}
