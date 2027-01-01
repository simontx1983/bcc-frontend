/** Which pages get an introduction, what it may say, and the record behind it. */

import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const { VALIDATOR_INTRODUCTIONS: ENTRIES, validatorIntroduction, LOCKOUTS_BLOCK_IS_LIVE } = await import(
  "@/lib/validators/introductions"
);
const { HALL_INTRODUCTIONS } = await import("@/lib/communities/hall-introductions");
const { NFT_INTRODUCTIONS } = await import("@/lib/communities/nft-introductions");
const { validatorSearchText } = await import("@/lib/og/validator-search-text");
const { validatorChainLabel } = await import("@/lib/validators/chain-catalog");
const { STAKING_CHAIN_PAGES, stakingPageAt } = await import("@/lib/staking/chain-pages");
const { GUIDE_PATHS } = await import("@/lib/education/guides");
const { META_DESCRIPTION_MAX } = await import("@/lib/seo/meta-description");

const entry = (path: string) => {
  const found = ENTRIES.find((e) => e.path === path);
  if (found === undefined) throw new Error(path);
  return found;
};

const KRAKEN = "/v/kraken01-cosmos-e0meuw";
const UPBIT = "/v/upbit-staking-cosmos-wdgw30";
const GOOGLE_CLOUD = "/v/google-cloud-injective-uu33qe";
const INJECTIVE_FOUNDATION = "/v/injective-foundation-injective-r8xcve";
const MARGUS_ONE = "/v/margus-8tfj-solana-go8tfj";
const CROSNEST = "/v/crosnest-cosmos-ujp9wv";
const ALLNODES = "/v/allnodes-cosmos-3vp77d";
const KEPLR = "/v/keplr-osmosis-khr3rs";
const FIGMENT = "/v/figment-cryptoorgchain-4sr32t";
const COSMOS_SPACES = "/v/cosmos-spaces-☮️💜⚛️-osmosis-2gvyaa";

interface Over {
  signals?: Record<string, unknown> | null;
  [key: string]: unknown;
}

/** The card the server sends for an unclaimed, active validator in the list. */
function card(path: string, { signals, ...over }: Over = {}) {
  const chain = /-(cosmos|osmosis|akash|juno|cryptoorgchain|injective|dungeon|jackal|polkadot|solana|near)-[a-z0-9]+$/.exec(path)?.[1];
  return {
    card_kind: "validator",
    name: entry(path).name,
    handle: path.slice(3),
    handle_is_machine_made: true,
    is_claimed: false,
    bio: "",
    stats: [],
    links: { self: encodeURI(path) },
    crest: { background_kind: "tier", background_value: "neutral" },
    claim_target: { chain_slug: chain },
    onchain_signals:
      signals === null
        ? null
        : {
            status: "active",
            commission_rate: entry(path).onlyAtFullCommission === true ? 1 : 0.05,
            voting_power_rank: 7,
            ...signals,
          },
    ...over,
  } as never;
}

const questions = (path: string, over: Over = {}) =>
  (validatorIntroduction(card(path, over))?.questions ?? []).map((q) => q.question);

describe("the record", () => {
  it("has 671 entries, one per page and per operator address", () => {
    expect(ENTRIES).toHaveLength(671);
    expect(new Set(ENTRIES.map((e) => e.path)).size).toBe(671);
    expect(new Set(ENTRIES.map((e) => e.operatorAddress)).size).toBe(671);
  });

  it("shows the day each text's facts were read, also on the text that replaces one", () => {
    const shown = (path: string, status: string) => validatorIntroduction(card(path, { signals: { status } }))?.byline;
    const on = (day: string) =>
      `Written by Blue Collar Crypto from public records, ${day}. The operator didn't write or check it.`;
    for (const status of ["active", "inactive"]) {
      expect(ENTRIES.map((e) => shown(e.path, status))).toEqual([
        ...Array<string>(19).fill(on("16 December 2026")),
        ...Array<string>(20).fill(on("25 December 2026")),
        ...Array<string | undefined>(4).fill(status === "active" ? on("25 December 2026") : undefined),
        status === "active" ? on("30 December 2026") : undefined, // Everstake, read again for its new page
        ...Array<string | undefined>(15).fill(status === "active" ? on("25 December 2026") : undefined),
        ...Array<string | undefined>(11).fill(status === "active" ? on("25 December 2026") : undefined),
        ...Array<string>(9).fill(on("25 December 2026")),
        ...Array<string>(29).fill(on("27 December 2026")),
        ...Array<string | undefined>(7).fill(status === "active" ? on("27 December 2026") : undefined),
        ...Array<string>(175).fill(on("28 December 2026")),
        ...Array<string>(38).fill(on("29 December 2026")),
        on("30 December 2026"),
        ...Array<string | undefined>(39).fill(status === "active" ? on("30 December 2026") : undefined),
        ...Array<string | undefined>(38).fill(status === "active" ? on("31 December 2026") : undefined),
        ...Array<string | undefined>(15).fill(status === "active" ? on("31 December 2026") : undefined),
        ...Array<string>(2).fill(on("31 December 2026")), // ANAMIX and COSMOTRON/01 carry their own text while not active
        ...Array<string | undefined>(18).fill(status === "active" ? on("1 January 2027") : undefined),
        ...Array<string | undefined>(20).fill(status === "active" ? on("1 January 2027") : undefined),
        ...Array<string | undefined>(18).fill(status === "active" ? on("1 January 2027") : undefined),
        ...Array<string | undefined>(31).fill(status === "active" ? on("1 January 2027") : undefined),
        ...Array<string | undefined>(40).fill(status === "active" ? on("1 January 2027") : undefined),
        ...Array<string>(9).fill(on("1 January 2027")),
        ...Array<string | undefined>(30).fill(status === "active" ? on("1 January 2027") : undefined),
        ...Array<string | undefined>(20).fill(status === "active" ? on("1 January 2027") : undefined),
        ...Array<string>(3).fill(on("1 January 2027")),
        ...Array<string | undefined>(28).fill(status === "active" ? on("1 January 2027") : undefined),
        ...Array<string | undefined>(20).fill(status === "active" ? on("1 January 2027") : undefined),
        ...Array<string>(7).fill(on("1 January 2027")),
        ...Array<string | undefined>(4).fill(status === "active" ? on("1 January 2027") : undefined),
      ]);
    }
  });

  it("shows a Polkadot validator that isn't active its own text, and the question only once it is active", () => {
    for (const path of ["/v/15kkg1-ferx-polkadot-29ferx", "/v/16kjnb-fj8y-polkadot-ntfj8y"]) {
      const off = validatorIntroduction(card(path, { signals: { status: "inactive" } }));
      const on = validatorIntroduction(card(path));
      expect(off?.paragraphs).toEqual(entry(path).closedParagraphs);
      expect(off?.paragraphs).toHaveLength(3);
      expect(off?.paragraphs.slice(0, 2)).toEqual(on?.paragraphs);
      expect([off?.questions.length, on?.questions.length]).toEqual([0, 1]);
    }
  });

  it("says nothing twice: no two pages share a paragraph, a record sentence apart", () => {
    const paragraphs = ENTRIES.flatMap((e) => e.paragraphs.map((p) => p.text));
    expect(new Set(paragraphs).size).toBe(paragraphs.length);
  });

  it.each(ENTRIES.map((e) => [e.path, e] as const))("%s is the page of its operator address", (path, e) => {
    // Every NEAR address ends in "1.near" or "l.near", so there the whole address has to match.
    if (e.operatorAddress.endsWith(".near")) {
      expect(path).toBe(`/v/${e.operatorAddress.replace(/\.pool(?:v1)?\.near$/u, "")}-near-${e.operatorAddress.endsWith(".pool.near") ? "l" : "1"}near`);
      return;
    }
    expect(path.endsWith(`-${e.operatorAddress.slice(-6).toLowerCase()}`)).toBe(true);
  });

  it("asks nobody to keep coming back, and puts no commission that can change in a Solana description", () => {
    expect(JSON.stringify(ENTRIES)).not.toMatch(/from time to time|look at this page/);
    for (const e of ENTRIES.filter((it) => it.path.includes("-solana-"))) expect(e.description).not.toMatch(/%|nothing/);
  });

  it("carries no unfilled figure marks, and links only to pages the site has", () => {
    expect(JSON.stringify(ENTRIES)).not.toMatch(/[⟨⟩]/u);
    for (const { href } of ENTRIES.flatMap((e) => e.links.flatMap((row) => row.links))) {
      if (href.startsWith("/explore/validators?chain=")) expect(validatorChainLabel(href.split("=")[1] ?? "")).not.toBeNull();
      else if (href.startsWith("/staking/")) expect(stakingPageAt(href.slice("/staking/".length))).not.toBeNull();
      else if (!GUIDE_PATHS.includes(href)) expect(href).toMatch(/^\/v\/.+-[a-z0-9]{4,6}$/u);
    }
  });
});

/** Words for harm that people suffered: coins or rewards taken, lost or sent astray, or a service that failed them. */
const INCIDENT =
  /\b(?:hack\w*|thefts?|thie(?:f|ves)|stole|stolen|steal(?:s|ing)?|break-ins?|brok(?:e|en) in(?:to)?|got into|attack\w*|exploit\w*|breach\w*|compromised|drained|phishing|misdirected|to the wrong (?:place|address)|lost (?:sol(?:ana)?|eth|atom|coins|their)|outages?)\b/i;

/** Questions that use such a word and aren't about an incident. */
const NOT_AN_INCIDENT = new Set([
  "Why did small networks want to borrow validators?", // PRO Delegators: why a small network is easier to attack
  "Somebody in a group offers to fix my wallet. What should I do?", // Iceberg Nodes/V1: a general warning about scams
]);

describe("a known incident", () => {
  // The questions wait behind a button, so what happened has to stand in the text above it. This finds words,
  // not meaning: one such word anywhere in the paragraphs is enough, even about something else, and an incident
  // told in other words slips through. A green run is no check of the content.
  it("stands in a visible paragraph, not only in a question (validators, Halls, NFT collections)", () => {
    const validators = ENTRIES.map((e) => ({
      path: e.path,
      questions: e.questions,
      visible: e.paragraphs.filter((p) => p.onlyAtFullCommission !== true).map((p) => p.text),
    }));
    const communities = [...HALL_INTRODUCTIONS, ...NFT_INTRODUCTIONS].map((e) => ({
      path: e.path,
      questions: e.questions,
      visible: e.paragraphs,
    }));
    const pages = [...validators, ...communities];
    const onlyInAQuestion = pages
      .filter((e) => !e.visible.some((text) => INCIDENT.test(text)))
      .flatMap((e) =>
        e.questions.flatMap((q) => {
          const word = NOT_AN_INCIDENT.has(q.question) ? undefined : INCIDENT.exec(`${q.question} ${q.answer}`)?.[0];
          return word === undefined
            ? []
            : [`${e.path}: "${word}" stands only in the question "${q.question}". Say it in a paragraph too.`];
        }),
      );
    expect(onlyInAQuestion).toEqual([]);

    const asked = new Set(pages.flatMap((e) => e.questions.map((q) => q.question)));
    expect([...NOT_AN_INCIDENT].filter((question) => !asked.has(question)), "exceptions no page needs any more").toEqual([]);
  });
});

describe("which pages get one", () => {
  it.each(ENTRIES.map((e) => e.path))("%s, unclaimed and active", (path) => {
    expect(validatorIntroduction(card(path))?.state).toBe("introduction");
  });

  it.each([
    ["renamed since it was written", { name: "Everstake (copy)" }],
    ["claimed", { is_claimed: true }],
    ["not a validator", { card_kind: "project" }],
    ["status unknown", { signals: { status: "unknown" } }],
    ["no chain record", { signals: null }],
  ] as const)("none when %s", (_label, over) => {
    expect(validatorIntroduction(card("/v/everstake-cosmos-6eete3", over))).toBeNull();
  });

  it("none for another page, even under the same name", () => {
    const copy = card("/v/everstake-cosmos-6eete3", { links: { self: "/v/everstake-cosmos-abc123" } });
    expect(validatorIntroduction(copy)).toBeNull();
  });

  it.each(["inactive", "jailed"])("replaces the text when %s, naming no reason and no figure", (status) => {
    const view = validatorIntroduction(card("/v/eco-stake-🌱-restake-app-juno-dmwtrt", { signals: { status } }));
    expect(view).toMatchObject({ state: "inactive", title: null, description: null, questions: [], links: [] });
    expect(view?.paragraphs).toEqual([
      "ECO Stake isn't in the active group on Juno, so stake placed with it earns no rewards. That happens when a validator is locked out, shuts down or has less stake than the others in the group.",
      "If you have stake here, it's still yours. You can leave it where it is, switch to another validator or unstake.",
    ]);
  });

  it.each(["inactive", "jailed"])("shows nothing for a Solana validator that is %s: there is no active group", (status) => {
    const helius = "/v/hel1us-e2tu-solana-v1e2tu";
    expect(validatorIntroduction(card(helius))?.shortName).toBe("Helius");
    expect(validatorIntroduction(card(helius, { signals: { status } }))).toBeNull();
  });

  it.each(["inactive", "jailed"])("shows nothing for a NEAR validator that is %s: nobody can switch there", (status) => {
    const meteor = "/v/meteor-near-1near";
    expect(validatorIntroduction(card(meteor))?.state).toBe("introduction");
    expect(validatorIntroduction(card(meteor, { signals: { status } }))).toBeNull();
  });

  it.each(["inactive", "jailed"])("shows nothing for a Polkadot validator that is %s: they move in and out there", (status) => {
    const gokun = "/v/16bevx-u5dk-polkadot-12u5dk";
    expect(validatorIntroduction(card(gokun))?.state).toBe("introduction");
    expect(validatorIntroduction(card(gokun, { signals: { status } }))).toBeNull();
  });

  it("gives the closing Kraken validator its own text, which keeps the pointer", () => {
    const view = validatorIntroduction(card(KRAKEN, { signals: { status: "inactive" } }));
    expect(view?.paragraphs[0]).toMatch(/^This validator is no longer active on Cosmos Hub/);
    expect(view?.paragraphs.join(" ")).toContain("Re-delegate to Kraken03");
    expect(view?.links[0]?.links[0]?.href).toBe("/v/kraken03-cosmos-a6fas9");
  });
});

describe("what depends on a figure", () => {
  it("shows Upbit's paragraph about 100% only while the commission is 100%", () => {
    const at = (commission_rate: number | null) =>
      validatorIntroduction(card(UPBIT, { signals: { commission_rate } }))?.paragraphs ?? [];
    expect(at(1)).toHaveLength(2);
    expect(at(1)[0]).toMatch(/^Upbit Staking gives the website of Upbit/);
    expect(at(1)[1]).toMatch(/^It takes 100% commission/);
    for (const other of [0.05, 0.99, null]) {
      expect(at(other)).toHaveLength(1);
      expect(at(other)[0]).toMatch(/^Upbit Staking gives the website of Upbit/);
    }
  });

  it("shows a text that rests on a commission of 100% only at that rate", () => {
    expect(ENTRIES.filter((e) => e.onlyAtFullCommission === true).map((e) => e.path)).toEqual([
      GOOGLE_CLOUD,
      INJECTIVE_FOUNDATION,
      MARGUS_ONE,
    ]);
    for (const path of [GOOGLE_CLOUD, INJECTIVE_FOUNDATION, MARGUS_ONE]) {
      const at = (commission_rate: number | null) => validatorIntroduction(card(path, { signals: { commission_rate } }));
      expect(at(1)?.state).toBe("introduction");
      for (const other of [0.99, 0.05, null]) expect(at(other)).toBeNull();
      // On Solana, a validator that has stopped shows nothing at all.
      expect(validatorIntroduction(card(path, { signals: { status: "inactive", commission_rate: 0.05 } }))?.state).toBe(
        path === MARGUS_ONE ? undefined : "inactive",
      );
    }
  });

  it("asks what ranking 1st means only of the validator that is 1st", () => {
    const asked = "What does ranking 1st mean?";
    expect(questions(KEPLR, { signals: { voting_power_rank: 1 } })).toContain(asked);
    expect(questions(KEPLR, { signals: { voting_power_rank: 2 } })).not.toContain(asked);
    expect(questions(KEPLR, { signals: { voting_power_rank: null } })).not.toContain(asked);
  });

  it("shows the Allnodes answer beside the sentence about the chain's record", () => {
    expect(LOCKOUTS_BLOCK_IS_LIVE).toBe(false);
    const view = validatorIntroduction(card(ALLNODES));
    expect(view?.paragraphs.at(-1)).toBe(
      "The chain's record shows that this validator was locked out and couldn't return before 3 March 2021. It also shows one stake cut, of 0.01%.",
    );
    expect(view?.questions.map((q) => q.question)).toEqual([
      "Is Allnodes safe to stake with?",
      "Is this the real Allnodes validator?",
    ]);
  });

  it("hides the Allnodes answer if its record sentence is taken out to be corrected", () => {
    const allnodes = entry(ALLNODES) as { recordSentence?: string };
    const sentence = allnodes.recordSentence ?? "";
    delete allnodes.recordSentence;
    try {
      expect(questions(ALLNODES)).toEqual(["Is this the real Allnodes validator?"]);
    } finally {
      allnodes.recordSentence = sentence;
    }
  });

  it("says something about the record on one hundred and thirty pages only, and never in the replacement text", () => {
    const withRecord = ENTRIES.filter((e) => e.recordSentence !== undefined).map((e) => e.shortName);
    expect(withRecord).toEqual([
      "polkachu.com",
      "Allnodes",
      "Cosmos Spaces",
      "POSTHUMAN",
      "Lavender.Five Nodes",
      "The_Cybernetics",
      "Blockdaemon",
      "Binance Node",
      "SG-1",
      "OKXEarn",
      "Informal Systems",
      "Everstake",
      "Binance Staking",
      "Imperator.co",
      "Allnodes",
      "Meria",
      "Sikka",
      "POSTHUMAN",
      "HighStakes.ch",
      "Informal Systems",
      "Solva (CryptoCrew)",
      "staking.cafe",
      "Mad Scientists",
      "Praetor App",
      "Cerebro",
      "Orbital Alchemists",
      "ANODE.TEAM",
      "OtterSync",
      "NodeStake",
      "Crypto Lab Tech",
      "GATA HUB",
      "Icy Road",
      "Forbole",
      "Anseta",
      "Provalidator",
      "NosNode",
      "Anonstake",
      "EZ Staking",
      "Citadel.one",
      "Bitwise Onchain",
      "HighStakes.ch",
      "iqlusion",
      "TaxiStake",
      "Citizen Web3",
      "HashKey Cloud",
      "Ubik Capital",
      "Umbrella",
      "S16 Research Ventures",
      "Ztake.org",
      "Onbloc Node",
      "w3coins",
      "EthicalNode (new)",
      "Old EthicalNode",
      "The Chicken Coop",
      "TTT VN",
      "GATA HUB",
      "kjnodes.com",
      "Oldcat",
      "NexuSecurus",
      "Cryptostake.com",
      "Tessellated",
      "Forbole",
      "Moonlet",
      "Asterlane",
      "Colossus",
      "n1stake",
      "ITRocket",
      "Atlas Staking",
      "Cosmic Validator",
      "Cosmos Spaces",
      "EZ Staking",
      "PathrockNetwork",
      "Blocks United",
      "MANTRA",
      "Lavender.Five Nodes",
      "ChainTools",
      "Bit Cat",
      "CEX.IO Validator",
      "CoinoneNode",
      "Binance Staking",
      "Citadel.one",
      "InfStones",
      "The_Cybernetics",
      "StakeLab.zone",
      "BlockHunters",
      "biglazycat.com",
      "VALIDARIOS",
      "Interstellar",
      "IRISNET",
      "CrowdControl",
      "DPOSelect",
      "Endorphine Stake",
      "Injective Foundation 2",
      "Innovating Capital",
      "SCV-Security",
      "Cointelegraph",
      "Figment",
      "polkachu.com",
      "B-Harvest",
      "Helios Staking",
      "Allnodes",
      "Google Cloud",
      "Deutsche Telekom",
      "Trust Nodes",
      "Injective Foundation",
      "BouBouNode",
      "DSRV",
      "Chiter in Cosmos",
      "Golden Ratio Staking",
      "jabbey",
      "POSTHUMAN",
      "Cosmos Spaces",
      "NodesHub",
      "The Chicken Coop",
      "Astrovault",
      "GOAT V",
      "Apollo",
      "Kalia Network",
      "Oldcat",
      "BreskulPeak",
      "CryptoDungeon",
      "BIERFORGE",
      "CroutonDigital",
      "CryptoDungeon",
      "Europa",
      "ATeamThrive",
      "CRO Army",
      "Stir",
      "Stake Shark",
      "IcyCRO",
    ]);
    for (const e of ENTRIES) {
      expect(e.paragraphs.map((p) => p.text).join(" ")).not.toContain("chain's record shows");
      const stopped = validatorIntroduction(card(e.path, { signals: { status: "inactive" } }));
      expect((stopped?.paragraphs ?? []).join(" ")).not.toContain("chain's record shows");
    }
  });

  it("gives the same lowest Osmosis commission as the staking page, with the day it was read", () => {
    const [intro, guide] = [entry(COSMOS_SPACES), STAKING_CHAIN_PAGES.osmosis].map((words) => JSON.stringify(words));
    expect(intro).toContain("charged 10% commission on Osmosis when we checked on 25 December 2026");
    expect(questions(COSMOS_SPACES)).toEqual(["Could Cosmos Spaces ever charge more than 10% on Osmosis?"]);
    expect(guide).toContain("On 25 December 2026, the lowest Osmosis allowed was 10%");
    expect(guide).not.toContain("at least 5%");
  });

  it("fills the served commission, and drops the answer without one", () => {
    const fee = validatorIntroduction(card(FIGMENT, { signals: { commission_rate: 0.1 } }))?.questions[0];
    expect(fee?.answer).toMatch(/^On this validator, it's 10% of your rewards\./);
    expect(questions(FIGMENT, { signals: { commission_rate: null } })).not.toContain("What is Figment's staking fee?");
  });
});

describe("search text", () => {
  const describe_ = (path: string, over: Over = {}) => validatorSearchText(card(path, over));
  const BIO = "We run validators on many chains and publish every fee change before it happens.";

  it("takes the approved title, and keeps the standard description where a figure isn't served", () => {
    const meta = describe_("/v/polkachu-com-cosmos-qeemx8");
    expect(meta.title).toBe("polkachu.com: Cosmos Hub validator commission and rank");
    expect(meta.description).not.toContain("41st of 180");
    expect(meta.description).toContain("Cosmos Hub");
  });

  it("uses the approved description with the served commission, over a chain bio too", () => {
    const wanted =
      "Two Cosmos Hub validators are called Crosnest. This one ends in ujp9wv, takes 5% commission and can go up to 20%. See how the other one differs.";
    expect(describe_(CROSNEST).description).toBe(wanted);
    expect(describe_(CROSNEST, { bio: BIO }).description).toBe(wanted);
    expect(describe_(CROSNEST, { signals: { commission_rate: null } }).description).not.toBe(wanted);
  });

  // Search results and link previews carry our facts, never the operator's words.
  it.each([
    ["a chain bio", BIO],
    ["no chain bio", ""],
  ])("gives the same title and description with an operator description as without one: %s", (_name, bio) => {
    const own = "We are a two-person team and we run our own hardware in two places.";
    const without = describe_(CROSNEST, { bio, is_claimed: true, operator_profile: null });
    const withOwn = describe_(CROSNEST, { bio, is_claimed: true, operator_profile: { bio: own } });
    expect(withOwn).toEqual(without);
    expect(JSON.stringify(withOwn)).not.toContain("two-person");
  });

  it("leaves a claimed page and a validator that isn't active to the standard text", () => {
    expect(describe_(CROSNEST, { bio: BIO, is_claimed: true }).description).toBe(BIO);
    const stopped = describe_(CROSNEST, { signals: { status: "inactive" } });
    expect(stopped.title).toBe("Crosnest: Cosmos Hub validator");
    expect(stopped.description).not.toContain("Two Cosmos Hub validators");
  });

  it.each(ENTRIES.map((e) => e.path))("%s stays inside the title and description limits", (path) => {
    const meta = describe_(path);
    expect(meta.title.length).toBeLessThanOrEqual(65);
    expect(meta.tabTitle.length).toBeLessThanOrEqual(65);
    expect(meta.description.length).toBeLessThanOrEqual(META_DESCRIPTION_MAX);
  });
});
