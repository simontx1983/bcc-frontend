import type { Metadata } from "next";

import { listPageMetadata } from "@/lib/seo/empty-pages";
import { staticPageMetadata } from "@/lib/seo/page-metadata";

import { KindDirectoryPage } from "../KindDirectoryPage";

/** Explore ▸ Projects. /directory?kind=project forwards here. */
const METADATA = staticPageMetadata({
  title: "Explore projects",
  description: "Crypto projects, each with its own page and Trust Score. Trust Scores can’t be bought.",
  path: "/explore/projects",
});

export function generateMetadata(): Promise<Metadata> {
  return listPageMetadata("/explore/projects", METADATA);
}

export default function ExploreProjectsPage() {
  return <KindDirectoryPage kind="project" />;
}
