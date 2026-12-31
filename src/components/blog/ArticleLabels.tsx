/**
 * ArticleLabels — an article's category and the chains it is about, as one
 * wrapping row of chips. Shared by the article card, the feed's excerpt and
 * a member's article list. Renders nothing when there are none.
 *
 * The chain's own colour is the chip's border, never its words: many chain
 * colours are too faint to read, some on light pages and some on dark ones.
 */

import type { ArticleChainTag } from "@/lib/api/article-types";
import { blogCategoryLabel } from "@/lib/blog/categories";

const CHIP = "bcc-mono inline-flex items-center rounded-full border px-2 py-1 text-[10px] tracking-[0.18em]";

export function ArticleLabels({
  category,
  chainTags,
}: {
  category: string | null;
  chainTags: readonly ArticleChainTag[];
}) {
  if (category === null && chainTags.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {category !== null && (
        <span className={`${CHIP} border-safety/40 bg-safety/10 text-bcc-text-safety`}>
          {blogCategoryLabel(category).toUpperCase()}
        </span>
      )}
      {chainTags.map((chain) => (
        <span
          key={chain.slug}
          className={`${CHIP} bg-bcc-surface-hover text-bcc-text-secondary`}
          style={{ borderColor: chain.color ?? "var(--bcc-border)" }}
        >
          {chain.name.toUpperCase()}
        </span>
      ))}
    </div>
  );
}
