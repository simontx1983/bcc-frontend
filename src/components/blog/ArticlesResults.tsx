/**
 * ArticlesResults — the list on /articles, read on the server: one page of
 * articles, the way to the older ones and back to the newest. A failed read
 * says so and offers Retry; it never reads as "no articles".
 *
 * With no article at all, it says what members write here and how to start.
 */

import type { Route } from "next";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";

import { ArticleCard } from "@/components/blog/ArticleCard";
import { WriteArticleLink } from "@/components/blog/WriteArticleLink";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { PanelEmpty, StateBox } from "@/components/ui/PanelParts";
import { RefreshLoadFailure } from "@/components/ui/RefreshLoadFailure";
import { Skeleton } from "@/components/ui/Skeleton";
import { authOptions } from "@/lib/auth";
import { loadArticles } from "@/lib/blog/load-articles";

export async function ArticlesResults({ cursor }: { cursor: string | null }) {
  const load = await loadArticles(cursor);
  // An old or mistyped cursor shows the newest articles, not an error.
  if (load.kind === "bad_cursor") redirect("/articles" as Route);
  if (load.kind === "failed") {
    return (
      <div className="bcc-panel px-4">
        <RefreshLoadFailure message={load.message} />
      </div>
    );
  }

  const { items, nextCursor } = load;
  if (items.length === 0 && cursor === null && nextCursor === null) return <NoArticlesYet />;
  return (
    <>
      {items.length > 0 ? (
        <ul className="flex flex-col gap-4">
          {items.map((item) => (
            <li key={item.id}>
              <ArticleCard item={item} />
            </li>
          ))}
        </ul>
      ) : (
        // A page can come back empty with older ones behind it, when every
        // article on it is hidden from this viewer.
        <div className="bcc-panel px-4">
          <PanelEmpty headingAs="h2" heading="No articles here yet." hint={null} />
        </div>
      )}
      {(cursor !== null || nextCursor !== null) && (
        <nav aria-label="More articles" className="mt-6 flex flex-wrap justify-between gap-3">
          {cursor !== null && (
            <Link href={"/articles" as Route} prefetch={false} className={BUTTON_ROLE.quiet}>
              Newest articles
            </Link>
          )}
          {nextCursor !== null && (
            <Link
              href={`/articles?cursor=${encodeURIComponent(nextCursor)}` as Route}
              prefetch={false}
              className={`${BUTTON_ROLE.quiet} ml-auto`}
            >
              Older articles
            </Link>
          )}
        </nav>
      )}
    </>
  );
}

/** The site has no article this reader can see: what belongs here, and the way to write one. */
async function NoArticlesYet() {
  const session = await getServerSession(authOptions);
  return (
    <StateBox
      heading="No articles yet"
      hint="This is where members write about what they know: how to run a node, how a chain works, or a view they want to explain."
    >
      <WriteArticleLink
        handle={session === null ? null : session.user.handle}
        role="secondary"
        label="Write the first article"
        signedOutLabel="Sign in to write the first article"
      />
    </StateBox>
  );
}

/** Stands in for the list while the server reads it. */
export function ArticlesSkeleton() {
  return (
    <div role="status" aria-label="Loading articles" className="flex flex-col gap-4">
      <Skeleton className="h-56" count={4} />
    </div>
  );
}
