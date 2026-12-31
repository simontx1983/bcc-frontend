/**
 * A validator page's <title> and description, as a search engine reads
 * them: facts first (Phillip, 2026-12-16). And a project's.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

const getCardEntity = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/card-endpoints", () => ({ getCardEntity: (...a: unknown[]) => getCardEntity(...a) }));
vi.mock("next-auth", () => ({ getServerSession: async () => null }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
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
  crest: TIER_CREST, claim_target: CLAIM_TARGET, onchain_signals: SIGNALS, stats: [], links: { self: `/v/${SLUG}` }, ...extra,
});

async function build(extra: Record<string, unknown> = {}) {
  getCardEntity.mockResolvedValue(card(extra));
  return buildEntityMetadata({ kind: "validator", slug: SLUG, kindLabel: "Validator", pathPrefix: "/v" });
}

afterEach(() => getCardEntity.mockReset());

const signals = (extra: Record<string, unknown>) => ({ onchain_signals: { ...SIGNALS, ...extra } });
const onChain = (slug: string) => ({ claim_target: { ...CLAIM_TARGET, chain_slug: slug } });
const describeCard = async (extra: Record<string, unknown> = {}) => String((await build(extra)).description);

describe("a validator's title", () => {
  it("says what the page holds, and leaves the site's name out when there's no room", async () => {
    const meta = await build();
    expect(meta.title).toEqual({ absolute: "Everstake: Cosmos Hub validator commission and rank" });
    expect(meta.openGraph?.title).toBe("Everstake: Cosmos Hub validator commission and rank");
    expect(meta.twitter?.title).toBe(meta.openGraph?.title);
  });

  it("adds the site's name when it fits in 65 characters; the share title never has it", async () => {
    const meta = await build({ name: "DSRV", ...onChain("osmosis") });
    expect(meta.title).toEqual({ absolute: "DSRV: Osmosis validator commission and rank · Blue Collar Crypto" });
    expect(meta.openGraph?.title).toBe("DSRV: Osmosis validator commission and rank");
  });

  it.each([
    ["a long name drops the ending", { name: "zero_commission_validator" }, "zero_commission_validator: Cosmos Hub validator"],
    ["not active", signals({ status: "inactive" }), "Everstake: Cosmos Hub validator · Blue Collar Crypto"],
    ["no chain record", { onchain_signals: null }, "Everstake: Cosmos Hub validator · Blue Collar Crypto"],
    ["no rank", signals({ voting_power_rank: null }), "Everstake: Cosmos Hub validator commission · Blue Collar Crypto"],
    ["NEAR, which sends no commission", { ...onChain("near"), ...signals({ commission_rate: null }) }, "Everstake: NEAR validator rank · Blue Collar Crypto"],
    ["Polkadot, where a rank says nothing", onChain("polkadot"), "Everstake: Polkadot validator commission · Blue Collar Crypto"],
    ["THORChain", { name: "thor1xrg...xqx2", ...onChain("thorchain") }, "thor1xrg...xqx2: THORChain validator node · Blue Collar Crypto"],
    ["no name on file: by its address", { name: "Unnamed validator 7xKmQp...9bTz", ...onChain("solana") }, "7xKmQp...9bTz: Solana validator commission and rank"],
    ["a name that is only a symbol", { name: "." }, "Unnamed Cosmos Hub validator · Blue Collar Crypto"],
    ["a slogan in the name", { name: "Cosmic Validator | 100% Uptime & Auto-compound" }, "Cosmic Validator: Cosmos Hub validator commission and rank"],
    ["a warning in the name", { name: "Shutting down - REDELEGATE ASAP", ...onChain("juno") }, "“Shutting down - REDELEGATE ASAP”: Juno validator"],
  ])("%s", async (_label, extra, title) => {
    expect((await build(extra)).title).toEqual({ absolute: title });
  });

  it("a claimed page takes the chain from its crest, and shows no handle", async () => {
    const meta = await build({
      handle: "everstake", handle_is_machine_made: false, claim_target: null,
      crest: { background_kind: "chain", background_value: "osmosis" },
    });
    expect(meta.openGraph?.title).toBe("Everstake: Osmosis validator commission and rank");
  });

  it("a chain the server has switched off keeps its name on its validators' pages", async () => {
    expect((await build({ name: "KujiDAO", ...onChain("kujira") })).openGraph?.title).toContain("KujiDAO: Kujira validator");
  });

  it("names reviews from the third on, so one removed review doesn't make it wrong", async () => {
    const reviews = (raw: number) => ({ stats: [{ key: "reviews", label: "Reviews", value: String(raw), raw, format: "count" }] });
    expect((await build(reviews(2))).openGraph?.title).not.toContain("reviews");
    const meta = await build(reviews(3));
    expect(meta.openGraph?.title).toBe("Everstake reviews: Cosmos Hub validator");
    expect(meta.description).toMatch(/^Read what members say about Everstake\. Everstake is the 5th/);
    expect(meta.description).not.toContain("3");
  });
});

describe("a validator's description", () => {
  it.each([
    ["in the top ten", {}, "Everstake is the 5th biggest validator on Cosmos Hub by stake. It takes 8% commission on staking rewards."],
    ["the biggest", signals({ voting_power_rank: 1 }), "Everstake is the biggest validator on Cosmos Hub by stake. It takes 8% commission on staking rewards."],
    ["further down", signals({ voting_power_rank: 96 }), "Everstake ranks 96th by stake on Cosmos Hub. It takes 8% commission on staking rewards."],
    ["a name in lower case never starts it, top ten", { name: "kava_labs", ...onChain("akash"), ...signals({ voting_power_rank: 1 }) }, "Akash’s biggest validator by stake is kava_labs. It takes 8% commission on staking rewards."],
    ["a name in lower case never starts it, further down", { name: "steak", ...signals({ voting_power_rank: 12 }) }, "Cosmos Hub validator steak ranks 12th by stake. It takes 8% commission on staking rewards."],
    ["no rank", signals({ voting_power_rank: null }), "Everstake is a Cosmos Hub validator that takes 8% commission on staking rewards."],
    ["no commission known", signals({ commission_rate: null }), "Everstake is the 5th biggest validator on Cosmos Hub by stake."],
    ["neither", signals({ commission_rate: null, voting_power_rank: null }), "Everstake is a Cosmos Hub validator."],
    ["no chain record", { onchain_signals: null }, "Everstake has a validator page on Blue Collar Crypto, but we have no chain record for it right now."],
    ["a claimed page, whose card names no chain", { claim_target: null }, "Everstake is a validator that takes 8% commission on staking rewards."],
    ["no name on file", { name: "mLoWNN...NRfW", ...onChain("solana"), ...signals({ voting_power_rank: 491 }) }, "mLoWNN...NRfW is a Solana validator with no name on file. It ranks 491st by stake and takes 8% commission on staking rewards."],
    ["no name on file, with the words before the address", { name: "Unnamed validator 7xKmQp...9bTz", ...onChain("solana"), ...signals({ voting_power_rank: 491 }) }, "7xKmQp...9bTz is a Solana validator with no name on file. It ranks 491st by stake and takes 8% commission on staking rewards."],
    ["NEAR", { name: "steak", ...onChain("near"), ...signals({ commission_rate: null, voting_power_rank: 312 }) }, "NEAR validator steak ranks 312th by stake. NEAR staking pools set their own fee, so check it before you stake."],
    ["Polkadot gives no rank", { ...onChain("polkadot"), ...signals({ commission_rate: 0 }) }, "Everstake is a Polkadot validator that takes no commission. Commission can change, so check it before you stake."],
    ["THORChain uses its own words", { name: "thor1xrg...xqx2", ...onChain("thorchain"), ...signals({ commission_rate: null, voting_power_rank: 65 }) }, "thor1xrg...xqx2 ranks 65th by bond among THORChain’s nodes. THORChain nodes go by an address, not a name."],
    ["a bare account id is shortened", { name: "a".repeat(60) + "beef", ...signals({ voting_power_rank: 20 }) }, "aaaaaa...beef is a Cosmos Hub validator with no name on file. It ranks 20th by stake and takes 8% commission on staking rewards."],
    ["a symbol for a name", { name: ".", ...signals({ status: "inactive" }) }, "The Cosmos Hub validator whose on-chain name is just “.” takes 8% commission. Check it’s active before you stake: only active validators earn rewards."],
  ])("%s", async (_label, extra, text) => {
    expect(await describeCard(extra)).toBe(text);
  });

  it.each([
    [11, "11th"], [12, "12th"], [13, "13th"], [21, "21st"], [22, "22nd"], [23, "23rd"], [111, "111th"], [1101, "1,101st"],
  ])("rank %s reads %s", async (rank, words) => {
    expect(await describeCard(signals({ voting_power_rank: rank }))).toContain(`ranks ${words} by stake`);
  });

  it.each([
    [0, "It takes no commission. Commission can change, so check it before you stake."],
    [0.07, "It takes 7% commission on staking rewards."],
    [0.0825, "It takes 8.25% commission on staking rewards."],
    [0.5, "It takes 50% commission, so it keeps half of the staking rewards."],
    [0.9, "It takes 90% commission, so it keeps most of the staking rewards."],
    [1, "It takes 100% commission, so it keeps all the staking rewards."],
  ])("commission %s: the plain fact, with no warning", async (rate, sentence) => {
    expect(await describeCard(signals({ commission_rate: rate }))).toBe(
      `Everstake is the 5th biggest validator on Cosmos Hub by stake. ${sentence}`,
    );
  });

  it.each(["inactive", "jailed"])("%s: says what to check, never the status, which a search result would keep", async (status) => {
    const text = await describeCard(signals({ status }));
    expect(text).toBe("Everstake is a Cosmos Hub validator that takes 8% commission. Check it’s active before you stake: only active validators earn rewards.");
    expect(text).not.toMatch(/inactive|not active|jailed/i);
  });

  it("unknown status: no commission either, which can be months old", async () => {
    expect(await describeCard(signals({ status: "unknown" }))).toBe(
      "Everstake is a Cosmos Hub validator. Check it’s active before you stake: only active validators earn rewards.",
    );
  });

  // ⛔ The stored counts can be out of date until the server's refresh fix is
  // released. Take this test out only with the change that brings them back.
  it.each(["cosmos", "osmosis", "solana", "polkadot", "near", "thorchain"])(
    "%s: never quotes how many delegators (or bond providers) it has, nor uptime",
    async (chain) => {
      for (const extra of [{}, { status: "inactive" }, { status: "unknown" }, { voting_power_rank: null }, { commission_rate: 1 }]) {
        const text = await describeCard({ ...onChain(chain), ...signals({ delegator_count: 67587, ...extra }) });
        expect(text).not.toMatch(/67,?587|delegator|bond provider|accounts? stak|uptime|99/i);
      }
    },
  );

  /** A claimed page has no claim target: its chain comes with its figures. */
  const claimed = (slug: string, extra: Record<string, unknown> = {}) => ({
    is_claimed: true, claim_target: null, chains: null, ...signals({ chain: { slug, name: slug }, ...extra }),
  });

  it("a claimed page names its chain as an unclaimed one does", async () => {
    expect(await describeCard(claimed("cosmos"))).toBe(await describeCard());
    expect((await build(claimed("cosmos"))).title).toEqual((await build()).title);
  });

  it.each(["near", "solana"])("a claimed %s page names its rank as an unclaimed one does", async (chain) => {
    const extra = { commission_rate: null, voting_power_rank: 5 };
    const meta = await build(claimed(chain, extra));
    expect(String(meta.description)).toContain("5th");
    expect(meta.description).toBe(await describeCard({ ...onChain(chain), ...signals(extra) }));
  });

  it("an owner's own words win; a short line is followed by the facts", async () => {
    const long = "We have run validators since 2018, on seventy networks, with a team in three time zones.";
    expect(await describeCard({ bio: long })).toBe(long);
    expect(await describeCard({ bio: "We run validators\non 70 networks" })).toBe(
      "We run validators on 70 networks. Everstake is the 5th biggest validator on Cosmos Hub by stake. It takes 8% commission on staking rewards.",
    );
  });

  it("quotes a name that wouldn't read as one", async () => {
    expect(await describeCard({ name: "bitszn | valopers.com", ...signals({ voting_power_rank: 30 }) })).toMatch(/^“bitszn \| valopers\.com” ranks 30th/);
    expect(await describeCard({ name: "Please Redelegate", ...signals({ voting_power_rank: 30 }) })).toMatch(/^“Please Redelegate” ranks 30th/);
  });

  it("fits one description and one title, whatever the name", async () => {
    for (const name of ["x".repeat(200), "Word ".repeat(40), "Please redelegate ".repeat(12)]) {
      for (const extra of [{}, { status: "inactive" }, { commission_rate: 0 }, { commission_rate: 1 }]) {
        const meta = await build({ name, ...signals(extra) });
        expect(String(meta.description).length).toBeLessThanOrEqual(META_DESCRIPTION_MAX);
        expect((meta.title as { absolute: string }).absolute.length).toBeLessThanOrEqual(75);
      }
    }
  });
});

describe("a project's title and description", () => {
  const project = async (bio: string) => {
    getCardEntity.mockResolvedValue(card({ name: "Anvil", handle: "anvil", handle_is_machine_made: false, card_kind: "project", bio, links: { self: "/p/anvil" } }));
    return buildEntityMetadata({ kind: "project", slug: "anvil", kindLabel: "Project", pathPrefix: "/p" });
  };

  it("no description of its own", async () => {
    const meta = await project("");
    expect(meta.title).toBe("Anvil: crypto project");
    expect(meta.description).toBe("Anvil is a crypto project listed on Blue Collar Crypto. Every page here starts at a Trust Score of 50 and moves from there.");
  });

  it("a short one is quoted; a longer one stands alone", async () => {
    expect((await project("A wallet for teams.")).description).toBe(
      "Anvil is a crypto project listed on Blue Collar Crypto. In its own words: “A wallet for teams.”",
    );
    const long = "Anvil is a shared wallet for teams, with spending limits and a record of who signed what.";
    expect((await project(long)).description).toBe(long);
  });
});
