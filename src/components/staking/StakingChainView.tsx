/**
 * One "Staking on ..." page, laid out by LongPageView. Its words come from
 * lib/staking/chain-pages.
 */

import { LongPageView } from "@/components/long-page/LongPageView";
import {
  STAKING_BYLINE,
  stakingPageLinkLabel,
  stakingPagePath,
  type StakingChainPage,
} from "@/lib/staking/chain-pages";

export function StakingChainView({ page }: { page: StakingChainPage }) {
  return (
    <LongPageView
      page={{ ...page, path: stakingPagePath(page), crumb: stakingPageLinkLabel(page), byline: STAKING_BYLINE }}
    />
  );
}
