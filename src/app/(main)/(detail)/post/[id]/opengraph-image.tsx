/**
 * /post/[id]/opengraph-image — branded OG card for the id fallback post
 * permalink. The card itself is `@/lib/og/post-og-image`, shared with the
 * canonical `/u/[handle]/post/[shortcode]` route (F-674).
 */

import { OG_CONTENT_TYPE, OG_SIZE } from "@/lib/og/card-image";
import { POST_OG_ALT, renderPostOgImage } from "@/lib/og/post-og-image";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const alt = POST_OG_ALT;

interface OgImageProps {
  params: Promise<{ id: string }>;
}

export default async function OpengraphImage({ params }: OgImageProps) {
  const { id } = await params;
  return renderPostOgImage(id);
}
