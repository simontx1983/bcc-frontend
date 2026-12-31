/**
 * /c/[slug]/opengraph-image — branded OG card for an NFT-creator entity
 * page.
 *
 * Same shell as /v and /p: fetches the creator card anonymously (entity
 * pages are PUBLIC) and renders via the shared `@/lib/og/card-image` +
 * `@/lib/og/entity-card-data` modules. Next auto-wires this as the page's
 * og:image / twitter:image (twitter-image.tsx re-exports). Any fetch
 * failure → shared generic branded card, never a throw.
 */

import {
  OG_CONTENT_TYPE,
  OG_SIZE,
  loadBrandFonts,
  renderGenericCard,
  renderOgCard,
} from "@/lib/og/card-image";
import { entityCardData } from "@/lib/og/entity-card-data";
import { ANON_SSR_REVALIDATE_SECONDS } from "@/lib/api/cache-policy";
import { getCardEntity } from "@/lib/api/card-endpoints";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const alt = "Blue Collar Crypto creator file";
// ISR (F2): anonymous + deterministic per slug — cache the rendered PNG for
// 1h so crawler re-fetch / re-share storms skip the satori render + fetch.
// The read itself uses the page's window, so a new picture shows what the page shows.
// A literal is required — route-segment config can't reference an import.
export const revalidate = 3600;

interface OgImageProps {
  params: Promise<{ slug: string }>;
}

export default async function OpengraphImage({ params }: OgImageProps) {
  const { slug } = await params;

  const fonts = await loadBrandFonts();

  let card;
  try {
    card = await getCardEntity("creator", slug, null, { revalidate: ANON_SSR_REVALIDATE_SECONDS });
  } catch {
    return renderGenericCard(fonts);
  }

  return renderOgCard(entityCardData(card, "CREATOR"), fonts);
}
