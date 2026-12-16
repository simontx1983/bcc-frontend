import type { Metadata } from "next";

import { ConnectReturn } from "@/components/oauth/ConnectReturn";

/**
 * /connect/return — where the GitHub / X link flow lands.
 *
 * Do NOT call `redirect()` or `getServerSession` here or in a layout above
 * this page: a server redirect would drop the query and the URL fragment
 * (the one-time ticket) before the client could read them. The page is a
 * thin server shell; everything happens in <ConnectReturn>.
 */
export const metadata: Metadata = {
  title: "Finishing your connection",
  robots: { index: false, follow: false },
};

export default function ConnectReturnPage() {
  return <ConnectReturn />;
}
