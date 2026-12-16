"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HIT_AREA_44 } from "@/components/feed/hitArea";

/**
 * The marketing header's primary CTA. /for-validators points at its own search
 * rather than sign-up: an operator we contacted cold should look themselves up
 * before anyone asks them to make an account.
 */
export function MarketingHeaderCta() {
  if (usePathname() === "/for-validators") {
    return (
      <a href="#find" className={`${HIT_AREA_44} bcc-btn bcc-btn-sm bcc-btn-primary max-[343px]:px-2`}>
        Find your validator
      </a>
    );
  }
  return (
    <Link href="/signup" className={`${HIT_AREA_44} bcc-btn bcc-btn-sm bcc-btn-primary max-[343px]:px-2`}>
      Join the Floor
    </Link>
  );
}
