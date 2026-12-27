/**
 * /llms.txt: what this site is, for AI assistants. The words are in
 * lib/seo/llms-txt.
 *
 * Only the indexable deployment has one: the same gate as robots.txt, the
 * sitemap and the noindex meta. Anywhere else it answers 404.
 */

import { appOrigin } from "@/lib/app-origin";
import { isIndexableEnvironment } from "@/lib/seo/indexing";
import { llmsTxt } from "@/lib/seo/llms-txt";
import { notFoundResponse } from "@/lib/seo/sitemap-xml";

/** Evaluated per request: prerendered, it would keep the build's answer (see robots.ts). */
export const dynamic = "force-dynamic";

/** The CDN keeps a good answer for an hour, as it does the sitemap. */
const CDN_SECONDS = 3600;

export function GET(): Response {
  if (!isIndexableEnvironment()) return notFoundResponse();
  return new Response(llmsTxt(appOrigin()), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": `public, s-maxage=${CDN_SECONDS}`,
    },
  });
}
