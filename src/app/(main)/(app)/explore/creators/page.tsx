import { staticPageMetadata } from "@/lib/seo/page-metadata";

import { KindDirectoryPage } from "../KindDirectoryPage";

/** Explore ▸ Creators. /directory?kind=creator forwards here. */
export const metadata = staticPageMetadata({
  title: "Creators · Blue Collar Crypto",
  description: "Browse the creators graded on Blue Collar Crypto and find their pages.",
  path: "/explore/creators",
});

export default function ExploreCreatorsPage() {
  return <KindDirectoryPage kind="creator" />;
}
