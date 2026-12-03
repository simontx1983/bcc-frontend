import { ForValidators } from "@/components/landing/ForValidators";
import { staticPageMetadata } from "@/lib/seo/page-metadata";

const TITLE = "For validators · Blue Collar Crypto";
const DESCRIPTION =
  "Your validator already has a page on Blue Collar Crypto. What it is, what the Trust Score means, and how to claim it with one free signature.";

export const metadata = staticPageMetadata({ title: TITLE, description: DESCRIPTION, path: "/for-validators" });

export default function ForValidatorsPage() {
  return <ForValidators />;
}
