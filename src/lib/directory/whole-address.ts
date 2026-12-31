/**
 * Does a searched text look like a whole address on a chain? Then it stays
 * out of our own page address (lib/directory/validator-list-url).
 *
 * The first two patterns are the ones bcc-trust searches validator addresses
 * by: change them together. The third is only ours: no validator page has
 * such an address.
 */

/** Solana, Polkadot: upper and lower case mean different things. */
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,50}$/;
/** The Cosmos family and THORChain, a NEAR name, 64 hex characters. */
const LOWER_CASE = /^(?:[a-z]{1,20}1[a-z0-9]{38,75}|[a-z0-9._-]{1,59}\.near|[a-f0-9]{64})$/;
/** Ethereum and its relatives. */
const EVM = /^0x[a-f0-9]{40}$/;

export function looksLikeWholeAddress(text: string): boolean {
  const typed = text.trim();
  const lower = typed.toLowerCase();
  return BASE58.test(typed) || LOWER_CASE.test(lower) || EVM.test(lower);
}
