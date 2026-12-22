/**
 * What members see for an article's category. The key is the stored value;
 * the words are ours. `guide` reads "How-to" because the staff guides under
 * Education are what the site calls guides (project owner, 2026-12-22).
 */

import type { BlogCategory } from "@/lib/api/types";

export const BLOG_CATEGORY_LABELS: Readonly<Record<BlogCategory, string>> = {
  news: "News",
  analysis: "Analysis",
  guide: "How-to",
  opinion: "Opinion",
  tools: "Tools",
  events: "Events",
};

/** The label for a category off the wire; one this build doesn't know shows as sent. */
export function blogCategoryLabel(category: string): string {
  return Object.hasOwn(BLOG_CATEGORY_LABELS, category) ? BLOG_CATEGORY_LABELS[category as BlogCategory] : category;
}
