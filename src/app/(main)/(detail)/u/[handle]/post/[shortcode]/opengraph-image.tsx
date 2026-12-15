/**
 * /u/[handle]/post/[shortcode]/opengraph-image — branded OG card for the
 * canonical post permalink (F-674). Until this file existed the canonical
 * share URL had og:title / og:description / og:url but no og:image: the
 * image route lived only under `/post/[id]`, and the `(app)/u/[handle]`
 * image is in another route group, so it never applied here.
 *
 * The card itself is `@/lib/og/post-og-image`, shared with `/post/[id]`.
 * `handle` is canonical decoration; the shortcode alone identifies the
 * post, as on the page.
 */

import { OG_CONTENT_TYPE, OG_SIZE } from "@/lib/og/card-image";
import { POST_OG_ALT, renderPostOgImage } from "@/lib/og/post-og-image";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const alt = POST_OG_ALT;

interface OgImageProps {
  params: Promise<{ handle: string; shortcode: string }>;
}

export default async function OpengraphImage({ params }: OgImageProps) {
  const { shortcode } = await params;
  return renderPostOgImage(shortcode);
}
