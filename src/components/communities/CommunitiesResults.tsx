/**
 * The parts of /communities' results that the server-rendered list and the
 * browser-side name search (CommunitySearchResults) share: the summary
 * above the results and the failure copy. Not a client component, so it
 * renders in either. Both page with PagerNavLinks.
 */

import type { ReactNode } from "react";

import { humanizeCode } from "@/lib/api/errors";

/** What a list's count counts, in the count's own capitals, and the results' heading for screen readers. */
export interface CountedNoun {
  one: string;
  many: string;
  results: string;
}

export const COMMUNITIES_COUNTED: CountedNoun = { one: "COMMUNITY", many: "COMMUNITIES", results: "Community results" };

/**
 * Below the filters, so picking a type never moves the chips: what the
 * type is (`lede`), then how many match. Nothing when there's neither.
 */
export function CommunitiesResultSummary({
  lede,
  total,
  q,
  counted: noun = COMMUNITIES_COUNTED,
}: {
  lede: ReactNode;
  total: number | undefined;
  q: string;
  counted?: CountedNoun | undefined;
}) {
  const counted = total !== undefined && total > 0;
  if (lede === null && !counted) return null;
  return (
    <section className="mx-auto mt-6 flex max-w-[1440px] flex-col gap-2 px-6 sm:px-8">
      {lede}
      {counted && (
        // break-words: a long query with no spaces, from a pasted link,
        // wraps instead of running off a phone's screen.
        <p className="bcc-mono break-words text-bcc-text-secondary">
          {total.toLocaleString()} {total === 1 ? noun.one : noun.many}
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
