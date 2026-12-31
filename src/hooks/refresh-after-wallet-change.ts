import type { QueryClient } from "@tanstack/react-query";

import { COLLECTION_STANCE_PANEL_QUERY_KEY } from "@/hooks/useCollectionStances";
import {
  NFT_PICKER_QUERY_KEY_ROOT,
  NFT_SELECTIONS_QUERY_KEY_ROOT,
} from "@/hooks/useNftSelections";

/**
 * A wallet was linked to, or removed from, the member's account: their
 * profile and what the server lists from the wallets' NFTs are out of date.
 * Called by each way in and out, so a wallet linked in Settings, in a claim
 * or on a community page shows the same everywhere.
 *
 * Not here: the member's wallet list itself, which is the caller's to refresh
 * (MY_WALLETS_QUERY_KEY in hooks/useWallets.ts), and the lists of communities
 * they can join, which are read again when they are next opened after 30
 * seconds.
 */
export function refreshAfterWalletChange(queryClient: QueryClient): void {
  for (const queryKey of [
    // The user view-model holds the wallet badges: useUser keys on
    // ["user", handle]; ["users", …] is the per-profile panel namespace
    // (activity, groups, …).
    ["user"],
    ["users"],
    // What the wallets hold: the NFT window, the saved showcase, and
    // "Your collections".
    NFT_PICKER_QUERY_KEY_ROOT,
    NFT_SELECTIONS_QUERY_KEY_ROOT,
    COLLECTION_STANCE_PANEL_QUERY_KEY,
  ]) {
    void queryClient.invalidateQueries({ queryKey });
  }
}
