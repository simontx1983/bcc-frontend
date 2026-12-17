/**
 * /staking-risks: what each chain can take from a stake, and the other ways
 * to lose coins. Server-rendered; the words are in lib/staking/staking-risks
 * and the layout in LongPageView. Like the staking pages, the tab title is
 * the heading itself.
 */

import { LongPageView } from "@/components/long-page/LongPageView";
import { staticPageMetadata } from "@/lib/seo/page-metadata";
import { STAKING_RISKS, STAKING_RISKS_DESCRIPTION, STAKING_RISKS_PATH } from "@/lib/staking/staking-risks";

export const metadata = staticPageMetadata({
  title: STAKING_RISKS.heading,
  description: STAKING_RISKS_DESCRIPTION,
  path: STAKING_RISKS_PATH,
  absoluteTitle: true,
});

export default function StakingRisksPage() {
  return <LongPageView page={STAKING_RISKS} />;
}
