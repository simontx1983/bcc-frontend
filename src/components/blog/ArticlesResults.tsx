/**
 * ArticlesResults — the list on /articles, read on the server: one page of
 * articles, the way to the older ones and back to the newest. A failed read
 * says so and offers Retry; it never reads as "no articles".
 */

import type { Route } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { ArticleCard } from "@/components/blog/ArticleCard";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { PanelEmpty } from "@/components/ui/PanelParts";
import { RefreshLoadFailure } from "@/components/ui/RefreshLoadFailure";
import { Skeleton } from "@/components/ui/Skeleton";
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

/** Stands in for the list while the server reads it. */
export function ArticlesSkeleton() {
  return (
    <div role="status" aria-label="Loading articles" className="flex flex-col gap-4">
      <Skeleton className="h-56" count={4} />
    </div>
  );
}
