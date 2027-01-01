/**
 * /keep-your-wallet-safe: keeping a recovery phrase safe, and what to do when it got out.
 * Server-rendered; the words are in lib/wallet-guides/keep-your-wallet-safe and the
 * layout in LongPageView. The search title differs from the page's heading and
 * carries no site name: with it, a search result would cut the title off.
 */

import { LongPageView } from "@/components/long-page/LongPageView";
import { staticPageMetadata } from "@/lib/seo/page-metadata";
import { KEEP_WALLET_SAFE, KEEP_WALLET_SAFE_DESCRIPTION, KEEP_WALLET_SAFE_PATH, KEEP_WALLET_SAFE_TITLE } from "@/lib/wallet-guides/keep-your-wallet-safe";

export const metadata = staticPageMetadata({
  title: KEEP_WALLET_SAFE_TITLE,
  description: KEEP_WALLET_SAFE_DESCRIPTION,
  path: KEEP_WALLET_SAFE_PATH,
  absoluteTitle: true,
});

export default function KeepYourWalletSafePage() {
  return <LongPageView page={KEEP_WALLET_SAFE} />;
}
