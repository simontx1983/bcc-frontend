/**
 * "What does a validator do?", the short summary every validator page shows
 * below its own facts, with a link to /what-is-a-validator. The words differ
 * by chain because what a staker can lose differs by chain, so the wrong
 * version would tell people something false about their stake. A page whose
 * chain the card does not say gets no summary: never guess it from the slug,
 * the name or the address.
 *
 * RE-CHECK every three months, with the table on /what-is-a-validator: a
 * chain can change its penalties by vote. A new chain gets the shorter
 * version until someone has read its settings.
 */

import { cardChainSlug } from "@/components/cards/card-face-stats";
import type { Card } from "@/lib/api/types";
import { validatorPageChainLabel } from "@/lib/validators/chain-catalog";

export const VALIDATOR_SUMMARY_HEADING = "What does a validator do?";

/** A Cosmos-type page claimed with no delegator group yet. */
export const NO_GROUP_YET =
  "There's no private group yet. The operator can open one for the people who stake with this validator.";

type Version = "slashing" | "earn-less" | "polkadot" | "thorchain";

/**
 * Chains where stake behind a validator can be taken. Injective's ordinary
 * penalties are set to zero, but its bridge module cuts 0.01% of the stake
 * and locks the validator out when it does not sign in time (the chain's
 * `peggy` settings), so it belongs here.
 */
const SLASHING = new Set(["cosmos", "osmosis", "akash", "juno", "jackal", "cryptoorgchain", "injective"]);

/** No summary: we can't say their validators keep them running. */
const NO_SUMMARY = new Set(["kujira", "stargaze"]);

function versionOf(slug: string): Version | null {
  if (NO_SUMMARY.has(slug)) return null;
  if (slug === "thorchain" || slug === "polkadot") return slug;
  return SLASHING.has(slug) ? "slashing" : "earn-less";
}

function summaryText(version: Version, chain: string): string {
  const opening = `Validators keep ${chain} running by checking transactions and agreeing on what goes on the record.`;
  switch (version) {
    case "slashing":
      return `${opening} The one you stake with matters: if it does its job badly, you can earn less or lose part of your stake.`;
    case "earn-less":
      return `${opening} The one you stake with matters: if it does its job badly, you can earn less.`;
    case "polkadot":
      return `${opening} You can choose several, and each choice matters: if one your stake is backing does its job badly, you can earn less.`;
    case "thorchain":
      return "Validators run THORChain together, swapping coins between blockchains and guarding the ones in its vaults. An operator has to add you before you can put coins behind their node, which is called bonding. If it does its job badly, you can earn less or lose part of your bond.";
  }
}

/**
 * The chains the card names, as slugs. A page on several chains lists them in
 * `chains`; otherwise the card's one chain; otherwise, on a claimed page, the
 * chains its delegator-group block names (Cosmos-type chains only).
 */
function summaryChains(card: Card): string[] {
  const listed = (card.chains ?? []).map((chain) => chain.slug);
  const one = cardChainSlug(card);
  const group = card.delegator_group;
  const offered = [
    ...(group?.options ?? []).map((option) => option.chain_slug),
    ...(group?.group?.validator != null ? [group.group.validator.chain_slug] : []),
  ];
  const slugs = listed.length > 0 ? listed : one !== null ? [one] : offered;
  return [...new Set(slugs.filter((slug) => slug !== ""))];
}

function joinNames(names: readonly string[]): string {
  const last = names[names.length - 1] ?? "";
  return names.length < 2 ? last : `${names.slice(0, -1).join(", ")} and ${last}`;
}

export interface ValidatorSummary {
  text: string;
  /** The private-group sentence, or null. */
  group: string | null;
}

export function validatorSummary(card: Card): ValidatorSummary | null {
  if (card.card_kind !== "validator") return null;
  const slugs = summaryChains(card);
  const versions = new Set(slugs.map(versionOf));
  const version = versions.size === 1 ? [...versions][0] : null;
  if (version === null || version === undefined) return null;

  const names = slugs.map((slug) => validatorPageChainLabel(slug) ?? slug.toUpperCase());
  // The server lists group options for Cosmos-type chains only, so a listed
  // option with no group is exactly "claimed, Cosmos-type, no group yet".
  const block = card.delegator_group;
  const noGroupYet = card.is_claimed === true && block != null && block.group === null && block.options.length > 0;

  return { text: summaryText(version, joinNames(names)), group: noGroupYet ? NO_GROUP_YET : null };
}
