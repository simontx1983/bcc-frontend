/**
 * /what-is-a-crypto-wallet: what a crypto wallet is, for someone new to it.
 * Server-rendered; the words are in lib/wallet-guides/what-is-a-crypto-wallet and the
 * layout in LongPageView. The search title differs from the page's heading and
 * carries no site name: with it, a search result would cut the title off.
 */

import { LongPageView } from "@/components/long-page/LongPageView";
import { staticPageMetadata } from "@/lib/seo/page-metadata";
import { WHAT_IS_A_WALLET, WHAT_IS_A_WALLET_DESCRIPTION, WHAT_IS_A_WALLET_PATH, WHAT_IS_A_WALLET_TITLE } from "@/lib/wallet-guides/what-is-a-crypto-wallet";

export const metadata = staticPageMetadata({
  title: WHAT_IS_A_WALLET_TITLE,
  description: WHAT_IS_A_WALLET_DESCRIPTION,
  path: WHAT_IS_A_WALLET_PATH,
  absoluteTitle: true,
});

export default function WhatIsACryptoWalletPage() {
  return <LongPageView page={WHAT_IS_A_WALLET} />;
}
