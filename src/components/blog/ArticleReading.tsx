/**
 * ArticleReading — an article on its own page: the heading block above the
 * author's line, and the cover, text, sources and disclosure below it.
 *
 * The server decides who may read the text. When it sends none, the page
 * shows the summary and says that is all there is here; it never guesses why.
 */

import type { Route } from "next";
import Link from "next/link";

import { ArticleEndnotes } from "@/components/blog/ArticleEndnotes";
import { ArticleLabels } from "@/components/blog/ArticleLabels";
import { BlogMarkdownRenderer } from "@/components/blog/markdown/BlogMarkdownRenderer";
import { FallbackImg } from "@/components/ui/FallbackImg";
import type { FeedItem } from "@/lib/api/types";
import { readArticleBody, readArticleTags, readFullText, readUpdatedAt } from "@/lib/blog/article-body";
import { formatShortDate } from "@/lib/format";

/** Category, chains and the title, which is the page's heading. */
export function ArticleHeading({ body }: { body: Record<string, unknown> }) {
  const { title, category, chain_tags } = readArticleBody(body);
  return (
    <>
      <ArticleLabels category={category} chainTags={chain_tags} />
      {title !== null && (
        <h1 className="bcc-stencil break-words text-2xl leading-tight text-bcc-text sm:text-3xl">{title}</h1>
      )}
    </>
  );
}

export function ArticleReading({ item }: { item: FeedItem }) {
  const { body, posted_at } = item;
  const { excerpt, cover_image_url, reading_minutes } = readArticleBody(body);
  const fullText = readFullText(body);
  const tags = readArticleTags(body);
  const posted = Number.isNaN(Date.parse(posted_at)) ? null : posted_at;
  const updated = readUpdatedAt(body, posted_at);

  if (fullText === null) {
    return (
      <div className="flex min-w-0 flex-col gap-3 break-words">
        {excerpt !== null && <p className="whitespace-pre-line font-serif text-bcc-text">{excerpt}</p>}
        <p className="bcc-mono text-[11px] text-bcc-text-secondary">Only the summary of this article is shown here.</p>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-5 break-words">
      {/* On a direct visit these are the server's dates (UTC): React keeps
          its text. Opened from another page they follow the reader's own
          time zone, so the two can differ by a day. */}
      <p className="bcc-mono flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-bcc-text-secondary">
        {posted !== null && (
          <time dateTime={posted} suppressHydrationWarning>{formatShortDate(posted)}</time>
        )}
        {updated !== null && (
          <span>
            Updated <time dateTime={updated} suppressHydrationWarning>{formatShortDate(updated)}</time>
          </span>
        )}
        {reading_minutes !== null && <span>{reading_minutes} min read</span>}
      </p>

      {cover_image_url !== null && (
        <FallbackImg
          src={cover_image_url}
          alt=""
          className="aspect-[16/9] w-full rounded-bcc-md border border-bcc-border object-cover"
        />
      )}

      {excerpt !== null && <p className="font-serif italic text-bcc-text-secondary">{excerpt}</p>}

      <BlogMarkdownRenderer body={fullText} memberArticle />

      {tags.length > 0 && (
        <p className="bcc-mono text-[11px] text-bcc-text-secondary">Tags: {tags.join(", ")}</p>
      )}

      <ArticleEndnotes body={body} />

      <Link
        href={`/u/${encodeURIComponent(item.author.handle)}/articles` as Route}
        prefetch={false}
        className="bcc-mono inline-flex min-h-[44px] items-center self-start text-[11px] text-bcc-text-secondary hover:text-bcc-text hover:underline"
      >
        More articles from this author →
      </Link>
    </div>
  );
}
