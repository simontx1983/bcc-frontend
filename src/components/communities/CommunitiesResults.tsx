/**
 * The parts of /communities' results that the server-rendered list and the
 * browser-side name search (CommunitySearchResults) share: the summary
 * above the results, the failure copy and the pager. Not a client
 * component, so it renders in either.
 */

import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { humanizeCode } from "@/lib/api/errors";
import type { GroupsDiscoveryPagination } from "@/lib/api/types";

/**
 * Below the filters, so picking a type never moves the chips: what the
 * type is (`lede`), then how many match. Nothing when there's neither.
 */
export function CommunitiesResultSummary({ lede, total, q }: { lede: ReactNode; total: number | undefined; q: string }) {
  const counted = total !== undefined && total > 0;
  if (lede === null && !counted) return null;
  return (
    <section className="mx-auto mt-6 flex max-w-[1440px] flex-col gap-2 px-6 sm:px-8">
      {lede}
      {counted && (
        // break-words: a long query with no spaces, from a pasted link,
        // wraps instead of running off a phone's screen.
        <p className="bcc-mono break-words text-bcc-text-secondary">
          {total.toLocaleString()} {total === 1 ? "COMMUNITY" : "COMMUNITIES"}
          {q !== "" && ` MATCHING "${q.toUpperCase()}"`}
        </p>
      )}
    </section>
  );
}

/** What a failed community list says; copy is keyed on the code (§γ), never the message. */
export function communitiesFailureCopy(err: unknown): string {
  return humanizeCode(
    err,
    {
      bcc_rate_limited: "Loading too fast — give it a moment and try again.",
      bcc_unavailable: "Communities are temporarily unavailable. Try again shortly.",
    },
    "Couldn't load communities. Try again in a moment.",
  );
}

/** PREVIOUS / PAGE x / y / NEXT as links, so a page is a URL (Back, share). */
export function CommunitiesPager({
  pagination,
  pageHref,
}: {
  pagination: GroupsDiscoveryPagination;
  pageHref: (page: number) => Route;
}) {
  const { page, total_pages } = pagination;

  const hasPrev = page > 1;
  const hasNext = page < total_pages;

  return (
    <nav className="flex items-center justify-between" aria-label="Pagination">
      {hasPrev ? (
        <Link
          href={pageHref(page - 1)}
          rel="prev"
          className={`${HIT_AREA_44} bcc-mono text-bcc-text-secondary hover:underline`}
        >
          ← Previous
        </Link>
      ) : (
        <span className="bcc-mono text-bcc-text-muted">← Previous</span>
      )}

      <span className="bcc-mono text-[10px] text-bcc-text-secondary">
        PAGE {page} / {total_pages}
      </span>

      {hasNext ? (
        <Link
          href={pageHref(page + 1)}
          rel="next"
          className={`${HIT_AREA_44} bcc-mono text-bcc-text-secondary hover:underline`}
        >
          Next →
        </Link>
      ) : (
        <span className="bcc-mono text-bcc-text-muted">Next →</span>
      )}
    </nav>
  );
}
