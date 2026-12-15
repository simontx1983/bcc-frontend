import type { Metadata } from "next";

import { SITE_TITLE_TEMPLATE } from "@/lib/seo/page-metadata";

/**
 * Metadata only: /communities/new is a client page (the create form) and
 * can't export its own. It renders a sign-in prompt to a guest, at HTTP
 * 200, so it is kept out of the index here (F-673). The title is the
 * page's h1; as a layout title it carries the template on, or any child
 * route would lose the brand (see SITE_TITLE_TEMPLATE).
 */
export const metadata: Metadata = {
  title: { default: "Start a community", template: SITE_TITLE_TEMPLATE },
  robots: { index: false, follow: false },
};

export default function NewCommunityLayout({ children }: { children: React.ReactNode }) {
  return children;
}
