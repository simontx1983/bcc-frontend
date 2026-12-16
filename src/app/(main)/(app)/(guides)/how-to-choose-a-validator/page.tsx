/**
 * /how-to-choose-a-validator: seven checks to make before staking, and where
 * to make each one. Server-rendered; the words are in
 * lib/validators/how-to-choose and the layout in LongPageView. Like the staking
 * pages, the tab title is the heading itself.
 */

import { LongPageView } from "@/components/long-page/LongPageView";
import { staticPageMetadata } from "@/lib/seo/page-metadata";
import { HOW_TO_CHOOSE, HOW_TO_CHOOSE_DESCRIPTION, HOW_TO_CHOOSE_PATH } from "@/lib/validators/how-to-choose";

export const metadata = staticPageMetadata({
  title: HOW_TO_CHOOSE.heading,
  description: HOW_TO_CHOOSE_DESCRIPTION,
  path: HOW_TO_CHOOSE_PATH,
  absoluteTitle: true,
});

export default function HowToChooseAValidatorPage() {
  return <LongPageView page={HOW_TO_CHOOSE} />;
}
