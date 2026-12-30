import { ForValidators } from "@/components/landing/ForValidators";
import { staticPageMetadata } from "@/lib/seo/page-metadata";

// The page's own heading. "Probably": pages are made from active validators only.
const TITLE = "Your validator probably already has a page here";
const DESCRIPTION =
  "Your validator probably already has a page on Blue Collar Crypto. What it is, what the Trust Score means, and how to claim it with one free signature.";

// Its own opengraph-image / twitter-image files supply the card.
export const metadata = staticPageMetadata({ title: TITLE, description: DESCRIPTION, path: "/for-validators", ownShareImage: true });

export default function ForValidatorsPage() {
  return <ForValidators />;
}
