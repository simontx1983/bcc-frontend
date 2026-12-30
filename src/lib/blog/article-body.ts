/**
 * Readers for a `blog_excerpt` item's body, which arrives as untyped JSON:
 * a missing or odd field reads as absent. Hook-free and JSX-free, so server
 * and client components share them.
 */

import type { ArticleBody, ArticleChainTag } from "@/lib/api/article-types";
import type { FeedItem } from "@/lib/api/types";

/** The chains an article is tagged with; a row without a slug is dropped. */
export function readBlogChainTags(body: Record<string, unknown>): ArticleChainTag[] {
  const raw = body["chain_tags"];
  if (!Array.isArray(raw)) return [];
  const out: ArticleChainTag[] = [];
  for (const item of raw) {
    if (typeof item !== "object" || item === null) continue;
    const obj = item as Record<string, unknown>;
    const slug = readText(obj, "slug");
    if (slug === null) continue;
    out.push({
      slug,
      name: typeof obj["name"] === "string" ? obj["name"] : slug,
      color: readText(obj, "color"),
    });
  }
  return out;
}

/** What an article card shows, from the item's body. */
export function readArticleBody(body: Record<string, unknown>): ArticleBody {
  const minutes = body["reading_minutes"];
  return {
    title: readText(body, "title"),
    excerpt: readText(body, "excerpt"),
    category: readText(body, "category"),
    chain_tags: readBlogChainTags(body),
    cover_image_url: readText(body, "cover_image_url"),
    reading_minutes: typeof minutes === "number" && Number.isFinite(minutes) && minutes > 0 ? minutes : null,
  };
}

/**
 * The article's text (markdown), or null when the server sent none: a feed
 * carries the summary only, and so does a page whose reader may not have
 * the text.
 */
export function readFullText(body: Record<string, unknown>): string | null {
  return readText(body, "full_text");
}

/** An article held with its summary only, as every feed holds it. */
export function isArticleSummary(item: Pick<FeedItem, "post_kind" | "body">): boolean {
  return item.post_kind === "blog_excerpt" && readFullText(item.body) === null;
}

const DAY_MS = 86_400_000;

/**
 * When the article was last changed, for the line under its title: null
 * unless that is a day or more after `postedAt`. Sooner would only repeat
 * the date beside it.
 */
export function readUpdatedAt(body: Record<string, unknown>, postedAt: string): string | null {
  const updated = readText(body, "updated_at");
  return updated !== null && Date.parse(updated) - Date.parse(postedAt) >= DAY_MS ? updated : null;
}

/** The author's free tags, shown as plain text. */
export function readArticleTags(body: Record<string, unknown>): string[] {
  return readTextList(body, "tags");
}

/** The sources the author listed, in their order. */
export function readArticleSources(body: Record<string, unknown>): string[] {
  return readTextList(body, "sources");
}

/** The author's disclosure, or null when the server sent none. */
export function readArticleDisclosure(body: Record<string, unknown>): { tickers: string[]; note: string } | null {
  const raw = body["disclosure"];
  if (typeof raw !== "object" || raw === null) return null;
  const obj = raw as Record<string, unknown>;
  const note = obj["note"];
  return { tickers: readTextList(obj, "tickers"), note: typeof note === "string" ? note : "" };
}

function readTextList(from: Record<string, unknown>, key: string): string[] {
  const raw = from[key];
  return Array.isArray(raw) ? raw.filter((s): s is string => typeof s === "string" && s !== "") : [];
}

function readText(from: Record<string, unknown>, key: string): string | null {
  const value = from[key];
  return typeof value === "string" && value !== "" ? value : null;
}
