/**
 * post-og-image — the share card for a feed post, behind both permalink
 * routes: the canonical `/u/[handle]/post/[shortcode]` and the id fallback
 * `/post/[id]` (F-674). Each route's `opengraph-image.tsx` is a thin
 * file-convention shell over this, so the two cards cannot drift.
 *
 * Fetches the post anonymously (the permalink is PUBLIC) and renders it
 * through the shared `@/lib/og/card-image` renderer, mapped by
 * `postCardData`. Any fetch failure → the shared generic branded card,
 * never a throw: a throw here would 500 the social-preview fetch.
 */

import type { ImageResponse } from "next/og";

import { getFeedItemById } from "@/lib/api/feed-endpoints";
import { loadBrandFonts, renderGenericCard, renderOgCard } from "@/lib/og/card-image";
import { postCardData } from "@/lib/og/post-card-data";

/** The routes' `alt` export, so both say the same thing. */
export const POST_OG_ALT = "Blue Collar Crypto post";

/**
 * `routeId` is what the route received: the numeric id or the 8-letter
 * shortcode. `GET /feed/{id}` resolves both (bcc-trust #82).
 */
export async function renderPostOgImage(routeId: string): Promise<ImageResponse> {
  const fonts = await loadBrandFonts();

  let item;
  try {
    item = await getFeedItemById(routeId, null);
  } catch {
    return renderGenericCard(fonts);
  }

  return renderOgCard(postCardData(item), fonts);
}
