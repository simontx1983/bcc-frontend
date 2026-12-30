/**
 * The words around joining an NFT collection's community, for its page
 * (NftJoinBox), its card and the profile's list (useNftListJoin), so all say
 * the same.
 *
 * A plain module (no "use client"): the page's side column, a server
 * component, uses it too.
 */

import type { Route } from "next";

import { ownNfts } from "@/lib/communities/nft-collection";
import type { BccApiError, CollectionStats } from "@/lib/api/types";

/** The join box on the collection's page. */
export const JOIN_BOX_ANCHOR = "join";

/**
 * The collection's page at its join box. `anotherWallet`: the wallets linked
 * so far were checked and don't hold the NFT, so the box offers another one.
 */
export function joinBoxHref(pagePath: string, { anotherWallet = false }: { anotherWallet?: boolean } = {}): Route {
  return `${pagePath}${anotherWallet ? `?${ANOTHER_WALLET_PARAM}=another` : ""}#${JOIN_BOX_ANCHOR}` as Route;
}

export const ANOTHER_WALLET_PARAM = "wallet";

/** "Own 1 NFT from this collection to join." */
export function ownToJoin(stats: Pick<CollectionStats, "min_balance_display"> | null): string {
  return `${ownNfts(stats)} from this collection to join.`;
}

/** Not "nothing changed": a wallet may have been linked just before. */
export const CHECK_FAILED = "We couldn’t check your wallets just now. Try again.";

/**
 * Why a join was refused, as far as it changes what comes next:
 *   - not_found: another wallet may help;
 *   - removed: nothing on this page helps;
 *   - not_set_up: the community can't check anybody yet, so nothing helps;
 *   - check_failed: the same press may work in a moment;
 *   - other: the shared membership words (rate limit, suspension, conflict).
 */
export type JoinRefusal = "not_found" | "removed" | "not_set_up" | "check_failed" | "other";

export function joinRefusal(err: BccApiError): JoinRefusal {
  if (err.code === "bcc_upstream_unavailable") return "check_failed";
  if (err.code === "bcc_gate_not_configured") return "not_set_up";
  if (err.code !== "bcc_permission_denied") return "other";
  return err.data?.["reason_code"] === "opt_out_active" ? "removed" : "not_found";
}

/**
 * "We didn't find an NFT from this collection in your linked wallets. …".
 * How many are needed comes with the refusal (`min_balance`). `canConnect`
 * false (no wallet connects to this chain here): the finding alone, without
 * asking for a wallet nobody can connect.
 */
export function notFoundCopy(err: BccApiError, canConnect = true): string {
  const needed = err.data?.["min_balance"];
  if (typeof needed === "number" && needed > 1) {
    const found = `You need ${needed} NFTs from this collection, and we didn’t find that many in your linked wallets.`;
    return canConnect ? `${found} Are they in another wallet? Connect that one.` : found;
  }
  const found = "We didn’t find an NFT from this collection in your linked wallets.";
  return canConnect ? `${found} Is it in another wallet? Connect that one.` : found;
}
