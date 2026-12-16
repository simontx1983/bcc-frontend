/**
 * /unstaking-times: how long unstaking takes on each chain we cover.
 * Server-rendered; the words are in lib/staking/unstaking-times and the
 * layout in components/long-page/LongPageView. Like the staking pages, the
 * tab title is the heading itself, and the page is in the static sitemap.
 */

import type { Metadata } from "next";

import { LongPageView } from "@/components/long-page/LongPageView";
import { staticPageMetadata } from "@/lib/seo/page-metadata";
import { UNSTAKING_TIMES, UNSTAKING_TIMES_DESCRIPTION, UNSTAKING_TIMES_PATH } from "@/lib/staking/unstaking-times";

export const metadata: Metadata = staticPageMetadata({
  title: UNSTAKING_TIMES.heading,
  description: UNSTAKING_TIMES_DESCRIPTION,
  path: UNSTAKING_TIMES_PATH,
  absoluteTitle: true,
});

export default function UnstakingTimesPage() {
  return <LongPageView page={UNSTAKING_TIMES} />;
}
