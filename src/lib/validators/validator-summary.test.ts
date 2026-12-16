/**
 * Which words a validator page's summary uses. The versions differ by what a
 * staker can lose, so each chain must get its own, and a page whose chain the
 * card does not say must get none.
 */

import { describe, expect, it } from "vitest";

import type { Card } from "@/lib/api/types";
import { NO_GROUP_YET, validatorSummary } from "@/lib/validators/validator-summary";

const card = (over: Record<string, unknown> = {}) =>
  ({
    card_kind: "validator",
    is_claimed: false,
    claim_target: null,
    chains: null,
    delegator_group: null,
    crest: { background_kind: "tier", background_value: "neutral" },
    ...over,
  }) as unknown as Card;

const on = (slug: string) => card({ claim_target: { entity_type: "validator", entity_id: 1, chain_slug: slug } });

const option = (slug: string) => ({ validator_id: 1, name: "V", chain_slug: slug, chain_name: slug, native_token: null });
const block = (slugs: string[], group: unknown = null) => ({ group, options: slugs.map(option) });
const claimed = (over: Record<string, unknown>) => card({ is_claimed: true, ...over });

const open = (chain: string) =>
  `Validators keep ${chain} running by checking transactions and agreeing on what goes on the record.`;
const LOSE = "The one you stake with matters: if it does its job badly, you can earn less or lose part of your stake.";
const LESS = "The one you stake with matters: if it does its job badly, you can earn less.";

describe("validatorSummary: the version for the chain", () => {
  it.each([
    ["cosmos", "Cosmos Hub"],
    ["osmosis", "Osmosis"],
    ["akash", "Akash"],
    ["juno", "Juno"],
    ["jackal", "Jackal"],
    ["cryptoorgchain", "Cronos POS"],
    ["injective", "Injective"],
  ])("%s can lose stake", (slug, name) => {
    expect(validatorSummary(on(slug))?.text).toBe(`${open(name)} ${LOSE}`);
  });

  it.each([
    ["dungeon", "Dungeon Chain"],
    ["solana", "Solana"],
    ["near", "NEAR Protocol"],
    ["brandnewchain", "BRANDNEWCHAIN"],
  ])("%s can earn less, and nothing about losing stake", (slug, name) => {
    expect(validatorSummary(on(slug))?.text).toBe(`${open(name)} ${LESS}`);
  });

  it("Polkadot and THORChain have their own words", () => {
    expect(validatorSummary(on("polkadot"))?.text).toContain("You can choose several");
    expect(validatorSummary(on("thorchain"))?.text).toMatch(/^Validators run THORChain together.*part of your bond\.$/);
  });

  it.each(["kujira", "stargaze"])("%s gets none", (slug) => {
    expect(validatorSummary(on(slug))).toBeNull();
  });

  it("is only for validator pages", () => {
    expect(validatorSummary(card({ card_kind: "project", claim_target: { chain_slug: "cosmos" } }))).toBeNull();
  });
});

describe("validatorSummary: pages that don't name one chain", () => {
  it("a claimed page with no chain anywhere gets none", () => {
    expect(validatorSummary(claimed({}))).toBeNull();
    expect(validatorSummary(claimed({ delegator_group: block([]) }))).toBeNull();
  });

  it("a claimed Cosmos-type page reads its chain from the group block", () => {
    expect(validatorSummary(claimed({ delegator_group: block(["injective"]) }))?.text).toBe(`${open("Injective")} ${LOSE}`);
  });

  it("several chains: shown only when all share one version", () => {
    const chains = (...slugs: string[]) => claimed({ chains: slugs.map((slug) => ({ slug, name: slug })) });
    expect(validatorSummary(chains("cosmos", "osmosis"))?.text).toBe(`${open("Cosmos Hub and Osmosis")} ${LOSE}`);
    expect(validatorSummary(chains("cosmos", "osmosis", "akash"))?.text).toContain("keep Cosmos Hub, Osmosis and Akash running");
    expect(validatorSummary(chains("cosmos", "injective"))?.text).toBe(`${open("Cosmos Hub and Injective")} ${LOSE}`);
    expect(validatorSummary(chains("cosmos", "dungeon"))).toBeNull();
    expect(validatorSummary(chains("cosmos", "solana"))).toBeNull();
    expect(validatorSummary(chains("cosmos", "kujira"))).toBeNull();
  });
});

describe("validatorSummary: the private-group sentence", () => {
  it("shows on a claimed Cosmos-type page with no group", () => {
    expect(validatorSummary(claimed({ delegator_group: block(["cosmos"]) }))?.group).toBe(NO_GROUP_YET);
  });

  it("not with a group, not unclaimed, not without a Cosmos-type option", () => {
    const group = { id: 1, validator: { chain_slug: "cosmos" } };
    expect(validatorSummary(claimed({ delegator_group: block(["cosmos"], group) }))?.group).toBeNull();
    expect(validatorSummary(card({ delegator_group: block(["cosmos"]), claim_target: { chain_slug: "cosmos" } }))?.group).toBeNull();
    expect(validatorSummary(claimed({ delegator_group: block([]), crest: { background_kind: "chain", background_value: "solana" } }))?.group).toBeNull();
  });
});
