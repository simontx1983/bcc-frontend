/**
 * Readers for a `blog_excerpt` item's body, which arrives as untyped JSON:
 * a missing or odd field reads as absent. Hook-free and JSX-free, so server
 * and client components share them.
 */

import type { ArticleBody, ArticleChainTag } from "@/lib/api/article-types";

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

function readText(from: Record<string, unknown>, key: string): string | null {
  const value = from[key];
  return typeof value === "string" && value !== "" ? value : null;
}
