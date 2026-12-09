/**
 * /t/[tag] — posts carrying a single PeepSo hashtag.
 *
 * Server component. It only resolves + sanitizes the route param and
 * mounts the client <TagFeedView>; the actual fetch/render machinery
 * (useTagFeed + shared FeedBody) is client-side, matching the Floor
 * feed which is client-rendered (no SSR prefetch contract yet).
 *
 * The `tag` segment may arrive URL-encoded and/or with a leading "#"
 * (e.g. a `/t/%23validators` link); we decode and strip the "#" so the
 * value passed downstream is the bare word the API expects. An empty
 * result → notFound() rather than rendering a degenerate "#" header.
 *
 * The canonical is the bare word's URL in lower case, so `/t/%23Validators`,
 * `/t/VALIDATORS` and `/t/validators` are one page to a crawler (F-673,
 * F-685). The tag feed matches a tag in any case (the API compares post
 * text case-insensitively), so every spelling lists the same posts. The
 * title keeps the tag as the link wrote it.
 *
 * The page is `noindex, follow` (F-685): it is a query more than a page.
 * Any word makes a tag URL, and its posts are read in the browser, not in
 * the server's HTML. The posts it links to are indexed on their own pages.
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { TagFeedView } from "@/components/feed/TagFeedView";
import { noindexFollow } from "@/lib/seo/indexing";
import { metaDescription } from "@/lib/seo/meta-description";
import { staticPageMetadata } from "@/lib/seo/page-metadata";

interface PageProps {
  params: Promise<{ tag: string }>;
}

function cleanTag(raw: string): string {
  return decodeURIComponent(raw).replace(/^#/, "");
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { tag } = await params;
  const clean = cleanTag(tag);
  if (clean === "") {
    return { title: "Hashtag" };
  }
  return {
    ...staticPageMetadata({
      title: `#${clean}`,
      // A tag has no length limit in the URL; the description is cut to fit.
      description: metaDescription(`Posts tagged #${clean} on the Floor.`),
      path: `/t/${encodeURIComponent(clean.toLowerCase())}`,
    }),
    robots: noindexFollow(),
  };
}

export default async function TagPage({ params }: PageProps) {
  const { tag } = await params;
  const clean = cleanTag(tag);

  if (clean === "") {
    notFound();
  }

  return (
    <div className="pb-24 pt-6">
      <TagFeedView tag={clean} />
    </div>
  );
}
