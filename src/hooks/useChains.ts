"use client";

/**
 * The server's enabled-chain list (GET /chains, contract §4).
 *
 * Nothing may depend on this loading: it only NARROWS what the client
 * already knows it can sign (hooks/useWalletChainGroups.ts), so a slow,
 * failed or rate-limited (429) call leaves the local list as is. So no
 * retry storm: one retry, then it settles as an error, and the 1h
 * stale time keeps a settled answer for the session.
 */

import { useQuery } from "@tanstack/react-query";

import { getChains } from "@/lib/api/chains-endpoints";
import type { ChainsResponse } from "@/lib/api/types";

export const CHAINS_QUERY_KEY = ["chains"] as const;

export function useChains() {
  return useQuery<ChainsResponse>({
    queryKey: CHAINS_QUERY_KEY,
    queryFn: ({ signal }) => getChains(signal),
    staleTime: 60 * 60 * 1000, // 1h: the list changes at the speed of an admin edit
    gcTime: 24 * 60 * 60 * 1000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
}
