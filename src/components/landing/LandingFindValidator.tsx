/**
 * LandingFindValidator — the landing page's way to the validators: four
 * chains' lists, "Explore more" for the rest, then four Halls. Without it the
 * page led a visitor only to sign up, and linked a search engine to no list
 * (SEO check, 2026-12-15).
 *
 * The chain row is a nav of plain links that wraps at every width.
 */

import type { Route } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { LandingHalls } from "@/components/landing/LandingHalls";
import { LandingReveal } from "@/components/landing/LandingReveal";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { filterChipClass } from "@/components/ui/filter-kit";
import { VALIDATOR_CHAIN_CATALOG } from "@/lib/validators/chain-catalog";

const CHIP = `${HIT_AREA_44} inline-flex min-h-[36px] items-center ${filterChipClass(false)}`;

/**
 * The homepage's chains, in the order shown (owner's pick, 2026-12-16).
 * Names come from the catalog, so a chain that leaves it leaves this row.
 */
const HOME_CHAIN_SLUGS = ["cosmos", "solana", "polkadot", "injective"];
const HOME_CHAINS = HOME_CHAIN_SLUGS.flatMap((slug) =>
  VALIDATOR_CHAIN_CATALOG.filter((chain) => chain.slug === slug),
);

export function LandingFindValidator() {
  return (
    <>
      <div className="bcc-ldg-looptop" style={{ marginBottom: 28 }}>
        <LandingReveal as="h2">Find a validator</LandingReveal>
        <LandingReveal as="p">Pick a chain to see its validators.</LandingReveal>
      </div>
      <nav aria-label="Validators by chain">
        {/* gap-y-2 keeps the chips' 44px tap areas apart when the row wraps. */}
        <div className="flex flex-wrap gap-2">
          {HOME_CHAINS.map(({ slug, label }) => (
            <Link key={slug} href={`/explore/validators?chain=${slug}` as Route} prefetch={false} className={CHIP}>
              {label}
            </Link>
          ))}
        </div>
      </nav>
      <Link href="/explore/validators" aria-label="Explore more validators" className={`${BUTTON_ROLE.quiet} mt-4`}>
        Explore more
      </Link>

      {/* The page above streams without waiting for the read. */}
      <Suspense fallback={null}>
        <LandingHalls />
      </Suspense>
    </>
  );
}
