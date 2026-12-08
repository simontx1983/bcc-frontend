import { staticPageMetadata } from "@/lib/seo/page-metadata";

import { KindDirectoryPage } from "../KindDirectoryPage";

/** Explore ▸ NFT Collections. /directory?kind=creator forwards here. */
export const metadata = staticPageMetadata({
  title: "NFT Collections · Blue Collar Crypto",
  description: "Research NFT collections, the creators behind them and their communities.",
  path: "/explore/creators",
});

export default function ExploreCreatorsPage() {
  return <KindDirectoryPage kind="creator" />;
}
