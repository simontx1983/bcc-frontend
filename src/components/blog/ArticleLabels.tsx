/**
 * ArticleLabels — an article's category and the chains it is about, as one
 * wrapping row of chips. Shared by the article card, the feed's excerpt and
 * a member's article list. Renders nothing when there are none.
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
          className={`${CHIP} bg-bcc-surface-hover`}
          style={
            chain.color !== null
              ? { borderColor: chain.color, color: chain.color }
              : { borderColor: "var(--bcc-border)", color: "var(--bcc-text-secondary)" }
          }
        >
          {chain.name.toUpperCase()}
        </span>
      ))}
    </div>
  );
}
