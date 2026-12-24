/**
 * Types for GET /bcc/v1/articles: published articles from every member,
 * newest first. Kept beside `types.ts`, whose feed shapes it reuses.
 */

import type { BlogChainTag, FeedResponse } from "@/lib/api/types";

/**
 * The feed envelope: `items` are FeedItems of `post_kind` "blog_excerpt"
 * whose `body` holds the {@link ArticleBody} fields. No total is sent.
 */
export type ArticlesResponse = FeedResponse;

export interface ArticlesQuery {
  /** Opaque `pagination.next_cursor` of the page before; null for the newest. */
  cursor: string | null;
  /** Items per page; the server caps it at 20. */
  limit: number;
}

/** The part of a chain tag its chip draws. */
export type ArticleChainTag = Pick<BlogChainTag, "slug" | "name" | "color">;

/** An article's body as a card reads it (`lib/blog/article-body`). */
export interface ArticleBody {
  title: string | null;
  excerpt: string | null;
  category: string | null;
  chain_tags: ArticleChainTag[];
  cover_image_url: string | null;
  /** Worked out by the server from the word count. Null when it sends none. */
  reading_minutes: number | null;
}
