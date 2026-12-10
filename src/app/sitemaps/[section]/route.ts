/**
 * /sitemaps/{static,members,pages,groups,announcements}.xml: one sitemap file each.
 * `static` is the app's own fixed pages (F-674), read from a constant;
 * the others are sections of the public index (contract §4.33, F-518).
 * All of a section, or a 503; never a partial list.
 */

import { appOrigin } from "@/lib/app-origin";
import { isIndexableEnvironment } from "@/lib/seo/indexing";
import { readSection, SITEMAP_FILES, type SitemapFile } from "@/lib/seo/public-index";
import { notFoundResponse, unavailableResponse, urlsetXml, xmlResponse } from "@/lib/seo/sitemap-xml";

function sectionFromFile(file: string): SitemapFile | null {
  return SITEMAP_FILES.find((s) => `${s}.xml` === file) ?? null;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ section: string }> },
): Promise<Response> {
  const section = sectionFromFile((await params).section);
  if (section === null || !isIndexableEnvironment()) return notFoundResponse();
  const read = await readSection(section);
  if (read.kind === "not_deployed") return notFoundResponse();
  if (read.kind === "unavailable") return unavailableResponse(read.retryAfterSeconds);
  const origin = appOrigin();
  return xmlResponse(urlsetXml(read.value.map((path) => `${origin}${path}`)));
}
