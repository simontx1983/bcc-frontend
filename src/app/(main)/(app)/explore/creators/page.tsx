import { staticPageMetadata } from "@/lib/seo/page-metadata";

import { KindDirectoryPage } from "../KindDirectoryPage";

/** Explore ▸ NFT Collections. /directory?kind=creator forwards here. */
export const metadata = staticPageMetadata({
  title: "Explore NFT collections",
  description: "NFT collections, who made them, and the holder groups you can join once you prove you own one.",
  path: "/explore/creators",
});

export default function ExploreCreatorsPage() {
  return <KindDirectoryPage kind="creator" />;
}
