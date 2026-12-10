import { staticPageMetadata } from "@/lib/seo/page-metadata";

import { KindDirectoryPage } from "../KindDirectoryPage";

/** Explore ▸ Projects. /directory?kind=project forwards here. */
export const metadata = staticPageMetadata({
  title: "Explore projects",
  description: "Browse the projects graded on Blue Collar Crypto and find their pages.",
  path: "/explore/projects",
});

export default function ExploreProjectsPage() {
  return <KindDirectoryPage kind="project" />;
}
