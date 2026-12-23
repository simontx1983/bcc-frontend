import Link from "next/link";

import { HIT_AREA_44 } from "@/components/feed/hitArea";

/** The marketing header's primary CTA. */
export function MarketingHeaderCta() {
  return (
    <Link href="/signup" className={`${HIT_AREA_44} bcc-btn bcc-btn-sm bcc-btn-primary max-[343px]:px-2`}>
      Join the Floor
    </Link>
  );
}
