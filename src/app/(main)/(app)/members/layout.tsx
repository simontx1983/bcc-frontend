import { staticPageMetadata } from "@/lib/seo/page-metadata";

import { MEMBERS_SECTION } from "./members-tabs";

/**
 * Metadata only: /members and /members/mentors are client pages and can't
 * export their own. Gives a shared link a title, a line and the site's
 * branded card (vibe audit #3).
 */
export const metadata = staticPageMetadata({
  title: "Members · Blue Collar Crypto",
  description: MEMBERS_SECTION.lede,
  path: "/members",
});

export default function MembersLayout({ children }: { children: React.ReactNode }) {
  return children;
}
