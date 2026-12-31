/**
 * The day our own words on a page last changed, for `<lastmod>` in the
 * sitemap: the introductions of validators, Halls and NFT collections, and the
 * guides on /education. The introductions carry the day themselves (`changed`), the
 * guides have it here. A page that isn't ours, or that isn't listed, has none:
 * a made-up day would teach search engines to ignore all of them.
 *
 * text-dates.test.ts keeps a fingerprint of every text, so words can't change
 * without somebody deciding about the day.
 *
 * One limit: the sitemap knows addresses only. When an introduction stops
 * showing (its validator was claimed, renamed or is no longer active), its
 * page keeps the day of our last change. That day is true, but not the newest.
 */

import { HALL_INTRODUCTIONS } from "@/lib/communities/hall-introductions";
import { NFT_INTRODUCTIONS } from "@/lib/communities/nft-introductions";
import { decodeSafely } from "@/lib/format";
import { VALIDATOR_INTRODUCTIONS } from "@/lib/validators/introductions";

/** The guides: the day their words last changed on the live site. */
export const GUIDE_DATES: Readonly<Record<string, string>> = {
  "/what-is-staking": "2026-12-27",
  "/what-is-a-validator": "2026-12-27",
  "/how-to-choose-a-validator": "2026-12-17",
  "/unstaking-times": "2026-12-27",
  "/staking-risks": "2026-12-27",
  "/what-is-a-crypto-wallet": "2026-12-31",
  "/keep-your-wallet-safe": "2026-12-31",
  "/what-your-wallet-asks": "2026-12-31",
  "/which-wallet-for-which-chain": "2026-12-31",
  "/staking/cosmos": "2026-12-16",
  "/staking/osmosis": "2026-12-25",
  "/staking/akash": "2026-12-27",
  "/staking/cronos-pos": "2026-12-16",
  "/staking/polkadot": "2026-12-27",
  "/staking/injective": "2026-12-16",
  "/staking/near": "2026-12-17",
  "/staking/solana": "2026-12-27",
};

/**
 * One spelling for a path. A validator's can hold an emoji: it is plain in our
 * lists, and the server sends it as codes in small letters (`%f0%9f`), where
 * `new URL()` writes capitals.
 */
function plainPath(url: string): string {
  return decodeSafely(new URL(url, "https://bluecollarcrypto.io").pathname);
}

const DATES: ReadonlyMap<string, string> = new Map([
  ...Object.entries(GUIDE_DATES).map(([path, day]): [string, string] => [plainPath(path), day]),
  ...[...VALIDATOR_INTRODUCTIONS, ...HALL_INTRODUCTIONS, ...NFT_INTRODUCTIONS].map(
    ({ path, changed }): [string, string] => [plainPath(path), changed],
  ),
]);

/** The day (YYYY-MM-DD) our words on the page at `url` last changed, or null when we don't know one. */
export function textChangedOn(url: string): string | null {
  return DATES.get(plainPath(url)) ?? null;
}
