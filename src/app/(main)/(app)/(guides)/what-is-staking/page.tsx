/**
 * /what-is-staking: the first guide for someone new to staking. Server-rendered;
 * the words are in lib/staking/what-is-staking and the layout in LongPageView.
 *
 * The search title differs from the page's heading, as approved, and carries no
 * site name: with it, a search result would cut the title off.
 */

import { LongPageView } from "@/components/long-page/LongPageView";
import { staticPageMetadata } from "@/lib/seo/page-metadata";
import {
  WHAT_IS_STAKING,
  WHAT_IS_STAKING_DESCRIPTION,
  WHAT_IS_STAKING_PATH,
  WHAT_IS_STAKING_TITLE,
} from "@/lib/staking/what-is-staking";

export const metadata = staticPageMetadata({
  title: WHAT_IS_STAKING_TITLE,
  description: WHAT_IS_STAKING_DESCRIPTION,
  path: WHAT_IS_STAKING_PATH,
  absoluteTitle: true,
});

export default function WhatIsStakingPage() {
  return <LongPageView page={WHAT_IS_STAKING} />;
}
