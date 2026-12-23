/**
 * Static chain catalog for the wallet-link UI.
 *
 * Mirrors the active rows in `wp_bcc_chains` for the chains the
 * frontend has signing flows for today (EVM, Cosmos, Solana). The
 * backend `WalletVerifier::SLUG_TO_TYPE` map is the source of truth
 * for which chain types verify; this catalog is the source of truth
 * for which slugs the picker UI surfaces.
 *
 * Polkadot status (2026-05-27): wallet-link only. The signing flow
 * (lib/wallet/polkadot.ts + dispatch.ts) and the bcc-core verifier
 * (PHP → Next.js delegated to @polkadot/util-crypto) are wired
 * end-to-end. NFT discovery is NOT — no working per-wallet indexer
 * exists across mainstream Polkadot (Subscan paid is collection-
 * level; RMRK is dead; KodaDot 404s). Users CAN link a Polkadot
 * wallet for identity / validator-page claims, but holder-group
 * gating won't fire until an NFT indexer lands. Flip Polkadot
 * back OFF here if that asymmetry causes confusion in practice.
 *
 * NEAR row exists in `wp_bcc_chains` but has no signing-flow adapter
 * yet — intentionally absent.
 *
 * This catalog is the CLIENT'S signing-capability map: a chain with no
 * entry here has no signing flow and never reaches a picker, whatever the
 * server enables. The server's GET /chains list (hooks/useChains.ts) only
 * NARROWS it: `groupedWalletChains(enabledSlugs)` drops an entry the server
 * has turned off, and never adds one. The labels, `chainType` and
 * `chainIdHex` below stay the source for display and dispatch (the server
 * calls THORChain `thorchain`; the signing flow here is Cosmos).
 *
 * Still read synchronously by signing code (dispatch.ts, keplr.ts,
 * claimability.ts), which must not wait on a request.
 */

export type WalletChainType = "evm" | "cosmos" | "solana" | "polkadot";

export interface WalletChainOption {
  /** wp_bcc_chains.slug — the value sent to /auth/wallet-nonce. */
  slug: string;
  /** Display label rendered in the dropdown. */
  label: string;
  /** Dispatch tag — picks the signing flow + the wallet_type label. */
  chainType: WalletChainType;
  /**
   * EIP-155 chain id in 0x-hex form (only EVM). Used to politely ask
   * MetaMask to switch chains before signing. Optional because the
   * backend doesn't require it — signature verification is chain-
   * agnostic on the EVM side (recover address, compare).
   */
  chainIdHex?: string;
}

export const WALLET_CHAIN_CATALOG: ReadonlyArray<WalletChainOption> = [
  // EVM — order matches the most-likely-to-be-picked first.
  { slug: "ethereum",  label: "Ethereum",          chainType: "evm", chainIdHex: "0x1"    },
  { slug: "polygon",   label: "Polygon",           chainType: "evm", chainIdHex: "0x89"   },
  { slug: "base",      label: "Base",              chainType: "evm", chainIdHex: "0x2105" },
  { slug: "arbitrum",  label: "Arbitrum One",      chainType: "evm", chainIdHex: "0xa4b1" },
  { slug: "optimism",  label: "Optimism",          chainType: "evm", chainIdHex: "0xa"    },
  { slug: "avalanche", label: "Avalanche C-Chain", chainType: "evm", chainIdHex: "0xa86a" },
  { slug: "bsc",       label: "BNB Smart Chain",   chainType: "evm", chainIdHex: "0x38"   },

  // Solana — single chain.
  { slug: "solana",    label: "Solana",            chainType: "solana" },

  // Cosmos — order matches keplr.ts COSMOS_CHAIN_IDS plus the staked-on bcc-trust set.
  // THORChain is a Cosmos-SDK chain (secp256k1 + bech32 'thor' HRP);
  // the backend's CosmosSignatureVerifier handles it via ADR-036 the
  // same way as cosmos / osmosis (HRP derived from address, no
  // hardcoded prefix).
  { slug: "cosmos",    label: "Cosmos Hub",        chainType: "cosmos" },
  { slug: "osmosis",   label: "Osmosis",           chainType: "cosmos" },
  { slug: "injective", label: "Injective",         chainType: "cosmos" },
  { slug: "juno",      label: "Juno",              chainType: "cosmos" },
  { slug: "thorchain", label: "THORChain",         chainType: "cosmos" },
  { slug: "akash",     label: "Akash",             chainType: "cosmos" },
  { slug: "cryptoorgchain", label: "Cronos POS",   chainType: "cosmos" },
  { slug: "jackal",    label: "Jackal",            chainType: "cosmos" },
  { slug: "dungeon",   label: "Dungeon Chain",     chainType: "cosmos" },

  // Polkadot — wallet-link only (no NFT discovery yet, see header).
  // The single `polkadot` slug matches the only chain_type='polkadot'
  // row in wp_bcc_chains (schema-chains.php). Substrate sibling chains
  // (Kusama / Astar / Acala) aren't seeded; the wallet adapter would
  // accept their SS58 addresses but there's no chain row to link
  // against, so they stay out of the picker until they're seeded.
  { slug: "polkadot",  label: "Polkadot",          chainType: "polkadot" },
];

/**
 * Group the catalog by chainType for the dropdown's <optgroup>s.
 * Order is deterministic: EVM first, Solana, Cosmos last (matches
 * the catalog above; just promotes the type-grouping of the same set).
 */
export function groupedWalletChains(
  enabledSlugs: ReadonlySet<string> | null = null,
): ReadonlyArray<{
  chainType: WalletChainType;
  label: string;
  options: WalletChainOption[];
}> {
  // The server list narrows the catalog and nothing else. With no list
  // (loading, error, 429) or one that matches no catalog slug (an empty
  // answer), the whole catalog stands, so sign-in and wallet linking never
  // depend on /chains.
  const narrowed =
    enabledSlugs !== null && WALLET_CHAIN_CATALOG.some((c) => enabledSlugs.has(c.slug))
      ? WALLET_CHAIN_CATALOG.filter((c) => enabledSlugs.has(c.slug))
      : WALLET_CHAIN_CATALOG;

  // A group with zero options would render as an empty <optgroup> in
  // the dropdown — ugly. Filter to keep the surface tight if a chain
  // type is registered (in WalletChainType) but has no seeded slugs
  // yet — e.g. a future "near" type whose rows haven't been added.
  const groups: Array<{
    chainType: WalletChainType;
    label: string;
    options: WalletChainOption[];
  }> = [
    {
      chainType: "evm",
      label: "EVM (MetaMask)",
      options: narrowed.filter((c) => c.chainType === "evm"),
    },
    {
      chainType: "solana",
      label: "Solana (Phantom)",
      options: narrowed.filter((c) => c.chainType === "solana"),
    },
    {
      chainType: "cosmos",
      label: "Cosmos (Keplr)",
      options: narrowed.filter((c) => c.chainType === "cosmos"),
    },
    {
      chainType: "polkadot",
      label: "Polkadot (Polkadot.js / Talisman / Nova)",
      options: narrowed.filter((c) => c.chainType === "polkadot"),
    },
  ];
  return groups.filter((g) => g.options.length > 0);
}

/**
 * Resolve a slug to its catalog entry. Returns `undefined` for
 * unknown slugs so callers can branch (likely show a friendly error
 * — there's no signing flow for chains not in this catalog).
 */
export function findWalletChain(slug: string): WalletChainOption | undefined {
  return WALLET_CHAIN_CATALOG.find((c) => c.slug === slug);
}

/**
 * The slug a picker should hold: `slug` when it is still an option, else
 * the first option. A chain the server turns off after the user picked it
 * must not stay selected (and be signed for) while no longer listed.
 */
export function resolveWalletChainSlug(
  groups: ReturnType<typeof groupedWalletChains>,
  slug: string,
): string {
  const all = groups.flatMap((g) => g.options);
  return all.some((o) => o.slug === slug) ? slug : (all[0]?.slug ?? slug);
}
