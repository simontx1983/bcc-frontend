/**
 * /what-your-wallet-asks: what connecting, signing, sending and approving can do.
 * Server-rendered; the words are in lib/wallet-guides/what-your-wallet-asks and the
 * layout in LongPageView. The search title differs from the page's heading and
 * carries no site name: with it, a search result would cut the title off.
 */

import { LongPageView } from "@/components/long-page/LongPageView";
import { staticPageMetadata } from "@/lib/seo/page-metadata";
import { WALLET_ASKS, WALLET_ASKS_DESCRIPTION, WALLET_ASKS_PATH, WALLET_ASKS_TITLE } from "@/lib/wallet-guides/what-your-wallet-asks";

export const metadata = staticPageMetadata({
  title: WALLET_ASKS_TITLE,
  description: WALLET_ASKS_DESCRIPTION,
  path: WALLET_ASKS_PATH,
  absoluteTitle: true,
});

export default function WhatYourWalletAsksPage() {
  return <LongPageView page={WALLET_ASKS} />;
}
