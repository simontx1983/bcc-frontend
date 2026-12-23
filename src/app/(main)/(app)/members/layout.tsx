import { staticPageMetadata } from "@/lib/seo/page-metadata";

/**
 * Metadata only: /members and /members/mentors are client pages and can't
 * export their own. Gives a shared link a title, a line and the site's
 * branded card (vibe audit #3).
 */
export const metadata = staticPageMetadata({
  title: "Members",
  description:
    "Look up the people on Blue Collar Crypto. Filter by role, or by who has verified an X account, a GitHub account or a wallet.",
  path: "/members",
});

export default function MembersLayout({ children }: { children: React.ReactNode }) {
  return children;
}
