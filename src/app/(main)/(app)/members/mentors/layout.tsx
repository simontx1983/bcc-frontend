import { staticPageMetadata } from "@/lib/seo/page-metadata";

/**
 * Metadata only: /members/mentors is a client page and can't export its
 * own. Without this it inherited /members' title, canonical and share URL
 * from the parent layout, and read as a copy of that page.
 */
export const metadata = staticPageMetadata({
  title: "Mentors · Blue Collar Crypto",
  description: "The directory of members actively listed as mentors on BCC.",
  path: "/members/mentors",
});

export default function MentorsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
