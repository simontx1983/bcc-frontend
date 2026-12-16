import type { Metadata } from "next";

import { SITE_TITLE_TEMPLATE } from "@/lib/seo/page-metadata";

/**
 * Metadata only: the two-factor sign-in page is a client page and cannot export its own title. The
 * title is a fixed word, never a name, handle or id: a private page's title
 * lands in browser history, tab strips and screen shares. As a layout title
 * it carries the template on, or any child route would lose the brand (see
 * SITE_TITLE_TEMPLATE).
 */
export const metadata: Metadata = {
  title: { default: "Two-factor sign-in", template: SITE_TITLE_TEMPLATE },
};

export default function TwoFactorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
