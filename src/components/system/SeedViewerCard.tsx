"use client";

/**
 * SeedViewerCard: hands Home's server read of the member's own card to the
 * header and the side menu (`useViewerCard`), so their picture is there
 * before the first `/me/badges` answer. `useSeedOnce` holds the rules.
 *
 * Renders nothing.
 */

import { useSession } from "next-auth/react";

import { useSeedOnce } from "@/components/system/SeedUserQuery";
import type { ViewerCard } from "@/lib/api/types";
import { VIEWER_CARD_QUERY_KEY } from "@/lib/viewer-card";

export function SeedViewerCard({ card, readAt }: { card: ViewerCard; readAt: number }) {
  const { data: session, status } = useSession();
  const isOwn = status === "authenticated" && session.user.id === String(card.user_id);
  useSeedOnce(isOwn, VIEWER_CARD_QUERY_KEY, card, readAt);

  return null;
}
