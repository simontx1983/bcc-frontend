/**
 * A link to a chain's "Staking on ..." page, or nothing when the chain has
 * none. The words are the short ones ("Staking on Cosmos Hub"); where the
 * link goes and what it says come from lib/staking/chain-pages, so a
 * surface that knows its chain only passes the slug.
 */

import Link from "next/link";

import { stakingChainPage, stakingPageHref, stakingPageLinkLabel } from "@/lib/staking/chain-pages";

export function StakingPageLink({ chain, className }: { chain: string | null | undefined; className?: string }) {
  const page = chain === null || chain === undefined ? null : stakingChainPage(chain);
  const href = stakingPageHref(chain);
  if (page === null || href === null) return null;
  return (
    <Link href={href} className={className ?? "inline-flex min-h-[44px] items-center font-serif text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety"}>
      {stakingPageLinkLabel(page)}
    </Link>
  );
}
