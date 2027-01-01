/**
 * The signed-in member's own picture and name, as the site last heard them.
 *
 * One entry in the query cache, read by `useViewerCard` (the site header and
 * the side menu). Three places write it:
 *   - every `/me/badges` answer (`noteReadCard`), which is asked anyway;
 *   - Home's server read (`SeedViewerCard`), so the picture is there at once;
 *   - a save (`noteSavedCard`, `noteNewHandle`), so a change shows at once.
 *
 * An answer never replaces something newer than itself: a poll that left
 * before a save may arrive after it, with the old picture.
 *
 * Per viewer: a sign-out or an account switch clears it with the rest of the
 * cache (`lib/auth/session-boundary`), and `useViewerCard` shows it only to
 * the member whose id it carries.
 */

import type { QueryClient } from "@tanstack/react-query";

import type { ViewerCard } from "@/lib/api/types";

export type KnownCard = Pick<ViewerCard, "user_id" | "handle" | "display_name" | "avatar_url">;

export const VIEWER_CARD_QUERY_KEY = ["me", "card"] as const;

function known(card: KnownCard): KnownCard {
  return {
    user_id: card.user_id,
    handle: card.handle,
    display_name: card.display_name,
    avatar_url: card.avatar_url,
  };
}

/** An answer to a read that began at `readAt`. Without a card it says nothing. */
export function noteReadCard(
  queryClient: QueryClient,
  card: ViewerCard | null | undefined,
  readAt: number,
): void {
  if (card === null || card === undefined) return;
  const held = queryClient.getQueryState<KnownCard>(VIEWER_CARD_QUERY_KEY);
  if (held?.data !== undefined && held.dataUpdatedAt >= readAt) return;
  queryClient.setQueryData<KnownCard>(VIEWER_CARD_QUERY_KEY, known(card), { updatedAt: readAt });
}

/** The server's answer to a save of the member's own profile. */
export function noteSavedCard(queryClient: QueryClient, profile: KnownCard): void {
  queryClient.setQueryData<KnownCard>(VIEWER_CARD_QUERY_KEY, known(profile));
}

/** A new handle. A member without a name of their own is named by it. */
export function noteNewHandle(queryClient: QueryClient, handle: string): void {
  const held = queryClient.getQueryData<KnownCard>(VIEWER_CARD_QUERY_KEY);
  if (held === undefined) return;
  queryClient.setQueryData<KnownCard>(VIEWER_CARD_QUERY_KEY, {
    ...held,
    handle,
    display_name: held.display_name === held.handle ? handle : held.display_name,
  });
}
