"use client";

/**
 * The wallet pickers' chain options: the client's signing-capability
 * catalog (lib/wallet/chain-catalog.ts) narrowed by the server's enabled
 * list (useChains). The merge is `groupedWalletChains(enabledSlugs)`, a
 * plain function: this hook only feeds it.
 *
 * `data` is always a usable list. While /chains loads, and when it errors,
 * is slow or answers 429, it is the whole catalog, so sign-in and wallet
 * linking never wait on or depend on that endpoint. `isFallback` says the
 * server list is not applied.
 */

import { useMemo } from "react";

import { useChains } from "@/hooks/useChains";
import { groupedWalletChains } from "@/lib/wallet/chain-catalog";

export function useWalletChainGroups() {
  const chains = useChains();
  const enabledSlugs = useMemo(
    () => (chains.data !== undefined ? new Set(chains.data.map((c) => c.slug)) : null),
    [chains.data],
  );
  const data = useMemo(() => groupedWalletChains(enabledSlugs), [enabledSlugs]);
  return { data, isLoading: chains.isLoading, error: chains.error, isFallback: enabledSlugs === null };
}
