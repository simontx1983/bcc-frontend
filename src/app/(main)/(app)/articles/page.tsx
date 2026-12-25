/**
 * /articles — published articles from every member, newest first.
 *
 * Server component; the browser asks for nothing. Signed out, the read is
 * shared for a minute; signed in, it is the viewer's own (load-articles).
 * Paging is by cursor in the address, so Back and a shared link work.
 *
 * The heading comes at once and the list streams in behind its skeleton,
 * with <Suspense> rather than a loading.tsx. That file would make Next run
 * `generateMetadata`, and its backend read, each time the menu's Articles
 * link is prefetched: one read on every page a visitor opens.
 */

import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { Suspense } from "react";

import { ArticlesResults, ArticlesSkeleton } from "@/components/blog/ArticlesResults";
import { WriteArticleLink } from "@/components/blog/WriteArticleLink";
import { RouteRail } from "@/components/layout/RouteRail";
import { SectionHeader } from "@/components/layout/SectionHeader";
import { authOptions } from "@/lib/auth";
import { loadArticles, readArticlesCursor } from "@/lib/blog/load-articles";
import { EMPTY_PAGE_ROBOTS } from "@/lib/seo/empty-pages";
import { isIndexableEnvironment } from "@/lib/seo/indexing";
import { staticPageMetadata } from "@/lib/seo/page-metadata";

interface PageProps {
  searchParams: Promise<{ cursor?: string | string[] }>;
}

const METADATA: Metadata = staticPageMetadata({
  title: "Articles",
  description: "Articles written by Blue Collar Crypto members: news, analysis, how-tos and opinion, newest first.",
  path: "/articles",
});

/**
 * Only the first page belongs in search, and not while the server says there
 * are no articles. A failed read never hides it (`lib/seo/empty-pages`). Off
 * the indexable deployment nothing is added: the root layout's "noindex,
 * nofollow" stands there.
 */
export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  if (!isIndexableEnvironment()) return METADATA;
  const cursor = readArticlesCursor((await searchParams).cursor);
  if (cursor === null) {
    const load = await loadArticles(null);
    const isEmpty = load.kind === "ok" && load.items.length === 0 && load.nextCursor === null;
    if (!isEmpty) return METADATA;
  }
  return { ...METADATA, robots: EMPTY_PAGE_ROBOTS };
}

export default async function ArticlesPage({ searchParams }: PageProps) {
  const cursor = readArticlesCursor((await searchParams).cursor);
  const session = await getServerSession(authOptions);

  return (
    <div className="min-h-screen pb-24">
      {/* On a phone the rail's lines repeat the title, as on Explore and Members. */}
      <div className="max-sm:hidden">
        <RouteRail kicker={"FLOOR \u00a0//\u00a0 ARTICLES"} label={"FILE INDEX \u00a0//\u00a0 ALL ARTICLES"} />
      </div>
      <SectionHeader
        eyebrow="ARTICLES · WRITING"
        title="Articles"
        lede="Written by members."
        action={
          <WriteArticleLink
            handle={session === null ? null : session.user.handle}
            role="primary"
            label="Write an article"
            signedOutLabel="Sign in to write"
          />
        }
        containerClassName="px-4"
      />
      <section aria-label="Articles" className="mt-8 px-4">
        <Suspense key={cursor ?? ""} fallback={<ArticlesSkeleton />}>
          <ArticlesResults cursor={cursor} />
        </Suspense>
      </section>
    </div>
  );
}
