/**
 * /what-is-a-validator: what validators do, how they are paid and what can
 * happen to a stake when one fails. Server-rendered; the words are in
 * lib/validators/what-is-a-validator and the layout in LongPageView.
 */

import { LongPageView } from "@/components/long-page/LongPageView";
import { staticPageMetadata } from "@/lib/seo/page-metadata";
import {
  WHAT_IS_A_VALIDATOR,
  WHAT_IS_A_VALIDATOR_DESCRIPTION,
  WHAT_IS_A_VALIDATOR_PATH,
} from "@/lib/validators/what-is-a-validator";

export const metadata = staticPageMetadata({
  title: WHAT_IS_A_VALIDATOR.heading,
  description: WHAT_IS_A_VALIDATOR_DESCRIPTION,
  path: WHAT_IS_A_VALIDATOR_PATH,
});

export default function WhatIsAValidatorPage() {
  return <LongPageView page={WHAT_IS_A_VALIDATOR} />;
}
