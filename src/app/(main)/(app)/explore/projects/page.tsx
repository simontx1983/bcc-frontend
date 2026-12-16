import { staticPageMetadata } from "@/lib/seo/page-metadata";

import { KindDirectoryPage } from "../KindDirectoryPage";

/** Explore ▸ Projects. /directory?kind=project forwards here. */
export const metadata = staticPageMetadata({
  title: "Explore projects",
  description: "Crypto projects, each with its own page and Trust Score. Trust Scores can’t be bought.",
  path: "/explore/projects",
});

export default function ExploreProjectsPage() {
  return <KindDirectoryPage kind="project" />;
}
