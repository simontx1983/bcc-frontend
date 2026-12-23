"use client";

/**
 * Joining a group whose join checks the chain (NFT holders, delegators),
 * with a wallet connected on the way when one is missing.
 *
 * The join only looks at wallets the member has ALREADY linked and verified.
 * Someone without one on the group's chain would be refused for not holding
 * anything, so they connect one first. Choosing which button to show is a UI
 * affordance, not an eligibility rule: the server decides when the join runs.
 */

import { useLinkWalletMutation, useMyWallets } from "@/hooks/useWallets";
import type { BccApiError, GroupDetailResponse } from "@/lib/api/types";
import { findWalletChain, type WalletChainOption } from "@/lib/wallet/chain-catalog";
import { needsWalletFirst } from "@/lib/wallet/needs-wallet-first";

/** The kind's join-if-eligible mutation. */
export interface GatedJoinMutation {
  isPending: boolean;
  error: BccApiError | null;
  reset: () => void;
  mutate: (groupId: number) => void;
  mutateAsync: (groupId: number) => Promise<unknown>;
}

export interface GatedJoin {
  link: ReturnType<typeof useLinkWalletMutation>;
  /** The group's chain, when a wallet can be connected for it here. */
  chain: WalletChainOption | undefined;
  needsWallet: boolean;
  busy: boolean;
  /** Join with the wallets already linked. */
  checkAndJoin: () => void;
  /** Connect, sign and link a wallet on the group's chain, then join. */
  connectAndJoin: () => void;
}

export function useGatedJoin(
  group: Pick<GroupDetailResponse, "id" | "chain_tag">,
  join: GatedJoinMutation,
  { keepAnswerWhileConnecting = false }: { keepAnswerWhileConnecting?: boolean } = {},
): GatedJoin {
  const link = useLinkWalletMutation();
  const wallets = useMyWallets();
  const chain = group.chain_tag !== null ? findWalletChain(group.chain_tag) : undefined;

  // One after the other: linking has set the wallet as verified before it
  // answers, so the join's lookup sees it.
  async function run(option: WalletChainOption) {
    link.reset();
    if (!keepAnswerWhileConnecting) join.reset();
    try {
      await link.mutateAsync({ chainSlug: option.slug, chainType: option.chainType });
      await join.mutateAsync(group.id);
    } catch {
      // Shown from link.error / join.error.
    }
  }

  return {
    link,
    chain,
    needsWallet: needsWalletFirst(group.chain_tag, wallets.isSuccess ? wallets.data.items : undefined),
    busy: link.isPending || join.isPending,
    checkAndJoin: () => {
      link.reset();
      join.reset();
      join.mutate(group.id);
    },
    connectAndJoin: () => {
      if (chain !== undefined) void run(chain);
    },
  };
}
