import type { MyWalletsResponse } from "@/lib/api/types";
import { findWalletChain } from "@/lib/wallet/chain-catalog";

/**
 * Does the member have to connect a wallet before a join that checks the
 * chain can work?
 *
 * Exact chain slug, as the server's own lookup (no EVM-family leniency). No
 * when it can't be told: wallets not read (`undefined`), a group without a
 * chain, or a chain no wallet connects to here. An unread wallet list never
 * stands in the way of someone who may join.
 */
export function needsWalletFirst(
  chainSlug: string | null,
  wallets: MyWalletsResponse["items"] | undefined,
): boolean {
  if (chainSlug === null || wallets === undefined || findWalletChain(chainSlug) === undefined) return false;
  return !wallets.some((wallet) => wallet.verified && wallet.chain_slug === chainSlug);
}
