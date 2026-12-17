import type { Metadata } from "next";

import { listPageMetadata } from "@/lib/seo/empty-pages";
import { staticPageMetadata } from "@/lib/seo/page-metadata";

import { KindDirectoryPage } from "../KindDirectoryPage";

/** Explore ▸ NFT Collections. /directory?kind=creator forwards here. */
const METADATA = staticPageMetadata({
  title: "Explore NFT collections",
  description: "NFT collections, who made them, and the holder groups you can join once you prove you own one.",
  path: "/explore/creators",
});

export function generateMetadata(): Promise<Metadata> {
  return listPageMetadata("/explore/creators", METADATA);
}

export default function ExploreCreatorsPage() {
  return <KindDirectoryPage kind="creator" />;
}
