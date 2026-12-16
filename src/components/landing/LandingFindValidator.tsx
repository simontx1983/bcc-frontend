/**
 * LandingFindValidator — the landing page's way to the validators: one link
 * per chain's list, then four Halls. Without it the page led a visitor only
 * to sign up, and linked a search engine to no list (SEO check, 2026-12-15).
 *
 * The chain row is a nav of plain links: it wraps from `sm` up and scrolls
 * sideways on a phone (ChipScrollRow).
 */

import type { Route } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { LandingHalls } from "@/components/landing/LandingHalls";
import { LandingReveal } from "@/components/landing/LandingReveal";
import { ChipScrollRow } from "@/components/ui/ChipScrollRow";
import { filterChipClass } from "@/components/ui/filter-kit";
import { VALIDATOR_CHAIN_CATALOG } from "@/lib/validators/chain-catalog";

const CHIP = `${HIT_AREA_44} inline-flex min-h-[36px] items-center ${filterChipClass(false)}`;

export function LandingFindValidator() {
  return (
    <>
      <div className="bcc-ldg-looptop" style={{ marginBottom: 28 }}>
        <LandingReveal as="h2">Find a validator</LandingReveal>
        <LandingReveal as="p">Pick a chain to see its validators.</LandingReveal>
      </div>
      <nav aria-label="Validators by chain">
        <ChipScrollRow selected="">
          <Link href="/explore" className={CHIP}>
            All chains
          </Link>
          {VALIDATOR_CHAIN_CATALOG.map(({ slug, label }) => (
            <Link key={slug} href={`/explore?chain=${slug}` as Route} prefetch={false} className={CHIP}>
              {label}
            </Link>
          ))}
        </ChipScrollRow>
      </nav>

      {/* The page above streams without waiting for the read. */}
      <Suspense fallback={null}>
        <LandingHalls />
      </Suspense>
    </>
  );
}
