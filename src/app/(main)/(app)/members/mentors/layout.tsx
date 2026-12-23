import type { Metadata } from "next";

import { listPageMetadata } from "@/lib/seo/empty-pages";
import { staticPageMetadata } from "@/lib/seo/page-metadata";

/**
 * Metadata only: /members/mentors is a client page and can't export its
 * own. Without this it inherited /members' title, canonical and share URL
 * from the parent layout, and read as a copy of that page.
 */
const METADATA = staticPageMetadata({
  title: "Mentors",
  description: "These Blue Collar Crypto members have put their hand up to help others. See their Trust Score before you ask.",
  path: "/members/mentors",
});

export function generateMetadata(): Promise<Metadata> {
  return listPageMetadata("/members/mentors", METADATA);
}

export default function MentorsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
