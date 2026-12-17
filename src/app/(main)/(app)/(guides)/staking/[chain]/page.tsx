/**
 * /staking/<address>: one public page per chain that explains,
 * before someone stakes, how long their tokens are tied up and what they
 * could lose. Server-rendered; the words are in lib/staking/chain-pages and
 * the layout in components/staking/StakingChainView. Any other address is a
 * 404 (an old chain-slug address is forwarded first, by lib/route-moves).
 *
 * The tab title is the page heading exactly (so it carries no site-name
 * suffix), the canonical is the page's own path, and each page is in the
 * static sitemap (lib/seo/public-index).
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { StakingChainView } from "@/components/staking/StakingChainView";
import { staticPageMetadata } from "@/lib/seo/page-metadata";
import {
  STAKING_CHAIN_PAGES,
  STAKING_CHAIN_SLUGS,
  stakingPageAt,
  stakingPagePath,
} from "@/lib/staking/chain-pages";

/** Only the chains with a page; every other path is a 404, not a render. */
export const dynamicParams = false;

export function generateStaticParams(): { chain: string }[] {
  return STAKING_CHAIN_SLUGS.map((slug) => ({ chain: STAKING_CHAIN_PAGES[slug].address }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ chain: string }>;
}): Promise<Metadata> {
  const page = stakingPageAt((await params).chain);
  if (page === null) notFound();
  return staticPageMetadata({
    title: page.heading,
    description: page.description,
    path: stakingPagePath(page),
    absoluteTitle: true,
  });
}

export default async function StakingChainPage({
  params,
}: {
  params: Promise<{ chain: string }>;
}) {
  const page = stakingPageAt((await params).chain);
  if (page === null) notFound();
  return <StakingChainView page={page} />;
}
