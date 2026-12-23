/**
 * The NFT-collection figures BCC shows: holders and supply. Never price or
 * market data (floor, volume, listings, royalty): BCC never puts price
 * forward (Phillip; the community card's back followed the page in
 * 2026-12).
 *
 * The one rule for both places a collection appears: the community card's
 * back (CommunityDossier, a client component) and the community page's
 * Collection block (GroupDetailShell, a server component). So this is a
 * plain module, with no "use client" and no hooks: a server component
 * can't call a function exported from a client module.
 *
 * Server display strings verbatim (§A2); a figure the server sends as null
 * is left out.
 */
import type { CollectionStats } from "@/lib/api/types";

export interface CollectionFact {
  key: "holders" | "supply";
  /** Sentence case; the card back upper-cases it. */
  label: string;
  value: string;
}

export function collectionFacts(
  stats: Pick<CollectionStats, "holders_display" | "supply_display">,
): CollectionFact[] {
  const facts: CollectionFact[] = [];
  if (stats.holders_display !== null) facts.push({ key: "holders", label: "Holders", value: stats.holders_display });
  if (stats.supply_display !== null) facts.push({ key: "supply", label: "Supply", value: stats.supply_display });
  return facts;
}
