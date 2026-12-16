/**
 * A validator page's <title> and description, as a search engine reads
 * them: the name, the chain, the word "validator", and the chain's own
 * facts. Other kinds keep their title.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

const getCardEntity = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/card-endpoints", () => ({ getCardEntity: (...a: unknown[]) => getCardEntity(...a) }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const { buildEntityMetadata } = await import("@/lib/og/entity-metadata");
const { META_DESCRIPTION_MAX } = await import("@/lib/seo/meta-description");

const SLUG = "everstake-cosmos-6eete3";
const TIER_CREST = { background_kind: "tier", background_value: "neutral" };
const CLAIM_TARGET = {
  entity_type: "validator", entity_id: 97, chain_slug: "cosmos",
  claimable: true, unclaimable_reason_code: null, unclaimable_hint: null,
};
const SIGNALS = {
  status: "active", uptime_30d: 0.99, commission_rate: 0.08, voting_power_rank: 5,
  total_stake: "14596265.74950500", self_stake: "277.90000000", delegator_count: 67587,
  jailed_count: 0, last_fetched_at: "2026-12-15T00:00:00Z",
};

/** The unclaimed validator the server sends: a tier crest, the chain on its claim target. */
const card = (extra: Record<string, unknown> = {}) => ({
  name: "Everstake", handle: SLUG, handle_is_machine_made: true, card_kind: "validator", bio: "",
  crest: TIER_CREST, claim_target: CLAIM_TARGET, onchain_signals: SIGNALS, links: { self: `/v/${SLUG}` }, ...extra,
});

async function build(extra: Record<string, unknown> = {}) {
  getCardEntity.mockResolvedValue(card(extra));
  return buildEntityMetadata({ kind: "validator", slug: SLUG, kindLabel: "Validator", pathPrefix: "/v" });
}

afterEach(() => getCardEntity.mockReset());

describe("a validator's title", () => {
  it("names the chain and says it is a validator, in the share tags too", async () => {
    const meta = await build();
    expect(meta.title).toBe("Everstake: Cosmos Hub validator");
    expect(meta.openGraph?.title).toBe(meta.title);
    expect(meta.twitter?.title).toBe(meta.title);
  });

  it("a claimed page with a chosen handle takes the chain from its crest", async () => {
    const meta = await build({
      handle: "everstake", handle_is_machine_made: false, claim_target: null,
      crest: { background_kind: "chain", background_value: "osmosis" },
    });
    expect(meta.title).toBe("Everstake (@everstake): Osmosis validator");
  });

  it("a chain the server has switched off keeps its name on its validators' pages", async () => {
    const meta = await build({ name: "KujiDAO", claim_target: { ...CLAIM_TARGET, chain_slug: "kujira" } });
    expect(meta.title).toBe("KujiDAO: Kujira validator");
  });

  it("no chain on the card: the kind alone, never a guess from the slug", async () => {
    const meta = await build({ claim_target: null });
    expect(meta.title).toBe("Everstake: validator");
    expect(meta.description).toBe(
      "Everstake is a validator. 8% commission, rank #5, 67,587 delegators. Read member reviews and vouches.",
    );
  });

  it("a project keeps its title and description", async () => {
    getCardEntity.mockResolvedValue(card({ name: "Anvil", handle: "anvil", handle_is_machine_made: false, card_kind: "project", links: { self: "/p/anvil" } }));
    const meta = await buildEntityMetadata({ kind: "project", slug: "anvil", kindLabel: "Project", pathPrefix: "/p" });
    expect(meta.title).toBe("Anvil (@anvil)");
    expect(meta.description).toContain("Anvil · Project on the Floor");
  });
});

describe("a validator's description", () => {
  it("states the chain's facts", async () => {
    expect((await build()).description).toBe(
      "Everstake is a validator on Cosmos Hub. 8% commission, rank #5, 67,587 delegators. Read member reviews and vouches.",
    );
  });

  it.each([
    ["commission", { commission_rate: null }, "rank #5, 67,587 delegators."],
    ["rank", { voting_power_rank: null }, "8% commission, 67,587 delegators."],
    ["delegators", { delegator_count: null }, "8% commission, rank #5."],
  ])("leaves out a null %s", async (_label, nulled, record) => {
    const { description } = await build({ onchain_signals: { ...SIGNALS, ...nulled } });
    expect(description).toBe(`Everstake is a validator on Cosmos Hub. ${record} Read member reviews and vouches.`);
  });

  it.each([
    [0, "0% commission"],
    [0.075, "7.5% commission"],
    [0.0825, "8.25% commission"],
    [0.07, "7% commission"],
  ])("commission %s reads %s", async (rate, copy) => {
    const { description } = await build({ onchain_signals: { ...SIGNALS, commission_rate: rate } });
    expect(description).toContain(`Hub. ${copy},`);
  });

  it("one delegator is singular", async () => {
    const { description } = await build({ onchain_signals: { ...SIGNALS, delegator_count: 1 } });
    expect(description).toContain("1 delegator.");
  });

  it.each(["inactive", "jailed", "unknown"])("%s: no facts and no status, which a search result would keep", async (status) => {
    const { description } = await build({ onchain_signals: { ...SIGNALS, status } });
    expect(description).toBe("Everstake is a validator on Cosmos Hub. Read member reviews and vouches.");
  });

  it.each([null, undefined])("signals %s: the intro alone", async (signals) => {
    const { description } = await build({ onchain_signals: signals });
    expect(description).toBe("Everstake is a validator on Cosmos Hub. Read member reviews and vouches.");
  });

  it("never quotes uptime", async () => {
    const { description } = await build();
    expect(description).not.toMatch(/uptime|99/i);
  });

  it("the operator's own bio still wins", async () => {
    expect((await build({ bio: "We run validators on 70 networks." })).description).toBe("We run validators on 70 networks.");
  });

  it("a long name still fits one description", async () => {
    const { description } = await build({ name: "x".repeat(200) });
    expect([...String(description)].length).toBeLessThanOrEqual(META_DESCRIPTION_MAX);
  });
});
