/**
 * ArticleCard — one article in a list: category and chains, cover, title,
 * the first lines, who wrote it and when. The title opens the article.
 *
 * Reads only what the server sent. "N min read" shows when the server
 * worked it out and is left out otherwise.
 *
 * The title link doesn't prefetch: a prefetched post page runs its own
 * metadata read, so a page of articles would cost a read per card.
 */

import type { Route } from "next";
import Link from "next/link";
import { memo } from "react";

import { ArticleLabels } from "@/components/blog/ArticleLabels";
import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { AuthorBadge } from "@/components/identity/AuthorBadge";
import { FallbackImg } from "@/components/ui/FallbackImg";
import type { FeedItem } from "@/lib/api/types";
import { readArticleBody } from "@/lib/blog/article-body";
import { formatShortDate } from "@/lib/format";

export const ArticleCard = memo(function ArticleCard({ item }: { item: FeedItem }) {
  const { title, excerpt, category, chain_tags, cover_image_url, reading_minutes } = readArticleBody(item.body);
  const posted = Number.isNaN(Date.parse(item.posted_at)) ? null : item.posted_at;

  return (
    <article className="bcc-panel flex flex-col gap-4 p-4 sm:flex-row-reverse sm:p-5">
      {cover_image_url !== null && (
        <FallbackImg
          src={cover_image_url}
          alt=""
          loading="lazy"
          decoding="async"
          className="aspect-[16/9] w-full rounded-bcc-md border border-bcc-border object-cover sm:w-44 sm:shrink-0 sm:self-start"
        />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <ArticleLabels category={category} chainTags={chain_tags} />
        <h2 className="bcc-stencil break-words text-xl leading-tight text-bcc-text">
          <Link href={item.links.self as Route} prefetch={false} className={`${HIT_AREA_44} hover:underline`}>
            {title ?? "Untitled article"}
          </Link>
        </h2>
        {excerpt !== null && (
          <p className="line-clamp-2 break-words font-serif text-bcc-text-secondary">{excerpt}</p>
        )}
        <AuthorBadge author={item.author} chip="trust" className="mt-2" />
        {(posted !== null || reading_minutes !== null) && (
          <p className="bcc-mono flex flex-wrap gap-x-2 text-[11px] text-bcc-text-secondary">
            {posted !== null && <time dateTime={posted}>{formatShortDate(posted)}</time>}
            {posted !== null && reading_minutes !== null && <span aria-hidden>·</span>}
            {reading_minutes !== null && <span>{reading_minutes} min read</span>}
          </p>
        )}
      </div>
    </article>
  );
});
