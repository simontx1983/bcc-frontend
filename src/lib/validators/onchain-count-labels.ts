/**
 * What a validator's two on-chain counts and its rank are called, by chain.
 *
 * `delegator_count` and `jailed_count` are one shape for every chain, but not
 * one meaning. On THORChain the server fills them from the node list
 * (bcc-trust ThorchainFetcher): `delegator_count` is the number of bond
 * providers (the operator included) and `jailed_count` is the node's slash
 * points. Slash points are not lockouts, and a bond provider is not a
 * delegator, so those words differ. THORChain also ranks its nodes by bond,
 * not by stake.
 *
 * On Cosmos chains `jailed_count` is not a count: the server sends 1 while
 * the validator is locked out and 0 otherwise (bcc-trust CosmosFetcher), so
 * the line reads "Locked out now: Yes". No other chain sends a figure.
 *
 * The chain comes from the caller (`cardChainSlug`, or a Hall's own chain),
 * never from the figures. With no chain known (a claimed page's card names
 * none) "Delegators" and "Rank by stake" stay, so a claimed THORChain page
 * still reads them until the server sends a chain. The lockout line then
 * needs more care: see `jailedCountRow`.
 */

import type { ValidatorOnchainStatus } from "@/lib/api/types";

export const THORCHAIN_SLUG = "thorchain";

/** The label for `delegator_count` ("Delegators", or "Bond providers" on THORChain). */
export function delegatorCountLabel(chainSlug: string | null): string {
  return chainSlug === THORCHAIN_SLUG ? "Bond providers" : "Delegators";
}

/**
 * The line `jailed_count` draws, or null when there is nothing to say.
 *
 * With no chain known, "Locked out now" is said only when the figure can be
 * the Cosmos flag: exactly 1, on a validator that is not active (a locked-out
 * one never is). Anything else may be THORChain slash points, so it keeps the
 * number under the old words rather than claim a lockout.
 */
export function jailedCountRow(
  chainSlug: string | null,
  count: number | null,
  status: ValidatorOnchainStatus | null,
): { label: string; value: string } | null {
  if (count === null || count <= 0) return null;
  if (chainSlug === THORCHAIN_SLUG) return { label: "Slash points", value: count.toLocaleString() };
  if (chainSlug !== null || (count === 1 && status !== "active")) return { label: "Locked out now", value: "Yes" };
  return { label: "Jailed Events", value: count.toLocaleString() };
}

/** The label for `voting_power_rank` ("Rank by stake", or "Rank by bond" on THORChain). */
export function rankLabel(chainSlug: string | null): string {
  return chainSlug === THORCHAIN_SLUG ? "Rank by bond" : "Rank by stake";
}
