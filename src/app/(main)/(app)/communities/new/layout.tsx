import type { Metadata } from "next";

/**
 * Metadata only: /communities/new is a client page (the create form) and
 * can't export its own. It renders a sign-in prompt to a guest, at HTTP
 * 200, so it is kept out of the index here (F-673). The title is the
 * page's h1.
 */
export const metadata: Metadata = {
  title: "Start a community",
  robots: { index: false, follow: false },
};

export default function NewCommunityLayout({ children }: { children: React.ReactNode }) {
  return children;
}
