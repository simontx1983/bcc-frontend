/**
 * Static chain catalog for the /communities chain filter. (Explore ▸ Chain
 * Halls offers the chains its Halls are for instead: `chainOptions` below.)
 *
 * Mirrors the set of chains that NFT-holder community groups
 * currently bind to via `_bcc_gate_chain_id` post_meta. Same
 * vocabulary as `lib/validators/chain-catalog.ts` (the directory's
 * CHAIN dropdown) — keeps the two filter surfaces consistent.
 *
 * Today the live data set is Cosmos Hub + Solana (Hub CW-721
 * collections replaced Stargaze after the 2026 chain migration;
 * Solana via the NFT indexer). The other entries are
 * forward-looking: when an admin grants holder-gating for a chain
 * the system already indexes (Ethereum, Polygon, Base, etc.), the
 * filter is one row-edit away from working. Selecting a chain with
 * zero matching groups yields an empty result — never an error.
 *
 * Why static (same reasoning as wallet/chain-catalog + validators/
 * chain-catalog): chain config moves at the speed of an indexer
 * deploy, not a request. A live /chains fetch would add a
 * round-trip per page render for ~quarterly-changing data.
 */

import { findWalletChain } from "@/lib/wallet/chain-catalog";
import { isSwitchedOffChain, validatorPageChainLabel } from "@/lib/validators/chain-catalog";

export interface CommunityChainOption {
  /** `bcc_onchain_chains.slug` — the value sent to `/bcc/v1/groups`. */
  slug: string;
  /** Display label rendered in the dropdown + active-filter chip. */
  label: string;
}

export const COMMUNITY_CHAIN_CATALOG: ReadonlyArray<CommunityChainOption> = [
  // Cosmos chains with NFT holder groups (Cosmos Hub live — it hosts
  // the migrated Stargaze collections; the rest pre-wired for V1.5
  // admin-approved gating).
  { slug: "cosmos",    label: "Cosmos Hub" },
  { slug: "osmosis",   label: "Osmosis" },
  { slug: "injective", label: "Injective" },

  // Non-Cosmos chains.
  { slug: "solana",   label: "Solana" },
  { slug: "ethereum", label: "Ethereum" },
  { slug: "polygon",  label: "Polygon" },
  { slug: "base",     label: "Base" },
];

/**
 * The filter's options for these chains, named as everywhere else, by name. A
 * switched-off chain is no choice; a link that names it still works.
 */
export function chainOptions(slugs: readonly string[]): CommunityChainOption[] {
  return slugs
    .filter((slug) => !isSwitchedOffChain(slug))
    .map((slug) => ({ slug, label: communityChainLabel(slug) ?? slug.toUpperCase() }))
    .sort((a, b) => a.label.localeCompare(b.label, "en"));
}

/**
 * Chains that have a Hall but are on none of the site's other lists: names
 * only, never offered as a filter or a place to create a group (that is
 * COMMUNITY_CHAIN_CATALOG above). A Map: the slug can come from a URL.
 */
const OTHER_CHAIN_LABELS: ReadonlyMap<string, string> = new Map([["bitcoin", "Bitcoin"]]);

/**
 * The chain a community is shown with, or null for none. A Hall whose chain is
 * switched off is no longer about that chain (the Kujira chain stopped, and
 * its Hall became the Rujira Hall; the owner, 2026-12-26), so it shows none.
 * Any other community, and every validator's page, still names its chain.
 */
export function shownChain(community: { readonly type: string; readonly chain_tag: string | null }): string | null {
  const { type, chain_tag: chain } = community;
  if (chain === null || chain === "") return null;
  return type === "hall" && isSwitchedOffChain(chain) ? null : chain;
}

/**
 * The small line over a Hall's name in a plain list: its chain's code,
 * "GENERAL" for a Hall without a chain, "HALL" when the chain isn't shown.
 */
export function hallKicker(chain: string | null): string {
  if (chain === null || chain === "") return "GENERAL";
  return shownChain({ type: "hall", chain_tag: chain })?.toUpperCase() ?? "HALL";
}

/**
 * A chain slug's display label ("cosmos" → "Cosmos Hub"), or null when
 * none of the site's chain lists has it. The ONE lookup; each caller picks
 * its own fallback (the slug as sent, or upper-cased).
 *
 * The filter list above is only the 7 chains holder groups bind to, but a
 * Hall exists for every indexed chain (Akash, THORChain, Cronos POS,
 * Arbitrum, ...), so a name that is not in it comes from the validator
 * pages' list, then the wallet picker's (the EVM chains), then the one
 * name neither has (Bitcoin), instead of showing the bare code.
 */
export function communityChainLabel(slug: string): string | null {
  return COMMUNITY_CHAIN_CATALOG.find((o) => o.slug === slug)?.label ?? validatorPageChainLabel(slug) ?? findWalletChain(slug)?.label ?? OTHER_CHAIN_LABELS.get(slug) ?? null;
}
