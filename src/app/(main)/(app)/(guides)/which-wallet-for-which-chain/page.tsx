/**
 * /which-wallet-for-which-chain: the kind of wallet each chain needs, and which ones work on this site.
 * Server-rendered; the words are in lib/wallet-guides/which-wallet-for-which-chain and the
 * layout in LongPageView. The search title differs from the page's heading and
 * carries no site name: with it, a search result would cut the title off.
 */

import { LongPageView } from "@/components/long-page/LongPageView";
import { staticPageMetadata } from "@/lib/seo/page-metadata";
import { WHICH_WALLET, WHICH_WALLET_DESCRIPTION, WHICH_WALLET_PATH, WHICH_WALLET_TITLE } from "@/lib/wallet-guides/which-wallet-for-which-chain";

export const metadata = staticPageMetadata({
  title: WHICH_WALLET_TITLE,
  description: WHICH_WALLET_DESCRIPTION,
  path: WHICH_WALLET_PATH,
  absoluteTitle: true,
});

export default function WhichWalletForWhichChainPage() {
  return <LongPageView page={WHICH_WALLET} />;
}
