/**
 * What a validator's two on-chain counts and its rank are called, by chain.
 *
 * `delegator_count` and `jailed_count` are one shape for every chain, but not
 * one meaning. On THORChain the server fills them from the node list
 * (bcc-trust ThorchainFetcher): `delegator_count` is the number of bond
 * providers (the operator included) and `jailed_count` is the node's slash
 * points. Slash points are not jailings, and a bond provider is not a
 * delegator, so those two chains words differ. Every other chain keeps the
 * Cosmos words. THORChain also ranks its nodes by bond, not by stake.
 *
 * The chain comes from the caller (`cardChainSlug`, or a Hall's own chain),
 * never from the figures. With no chain known the Cosmos words stay: a
 * claimed THORChain page carries no chain on its card today, so it still
 * reads "Delegators", "Jailed Events" and "Rank by stake" until the server
 * sends one.
 */

export const THORCHAIN_SLUG = "thorchain";

/** The label for `delegator_count` ("Delegators", or "Bond providers" on THORChain). */
export function delegatorCountLabel(chainSlug: string | null): string {
  return chainSlug === THORCHAIN_SLUG ? "Bond providers" : "Delegators";
}

/** The label for `jailed_count` ("Jailed Events", or "Slash points" on THORChain). */
export function jailedCountLabel(chainSlug: string | null): string {
  return chainSlug === THORCHAIN_SLUG ? "Slash points" : "Jailed Events";
}

/** The label for `voting_power_rank` ("Rank by stake", or "Rank by bond" on THORChain). */
export function rankLabel(chainSlug: string | null): string {
  return chainSlug === THORCHAIN_SLUG ? "Rank by bond" : "Rank by stake";
}
