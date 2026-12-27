/**
 * The words of /staking-risks, and nothing else: what each chain we cover can
 * take from a stake, how often it has happened, and the other ways to lose
 * coins. Fixed text; nothing is read live.
 *
 * RE-CHECK the table every month, with lib/staking/unstaking-times, and change
 * the date in the text when the whole table has been re-read. Every three
 * months: the "How often does it happen?" figures, which carry their date, and
 * Ethereum's and THORChain's rules. Penalties are also said on the "Staking
 * on ..." pages.
 */

import type { LongPage } from "@/lib/long-page";
import { chainPageOrListHref } from "@/lib/staking/chain-pages";

export const STAKING_RISKS_PATH = "/staking-risks";

export const STAKING_RISKS_DESCRIPTION =
  "On some chains, staking can cost you coins when your validator breaks the rules. See what 12 chains can take today, how often it happens, and the other risks.";

const NOTHING = "Nothing";

/** One row per chain: its slug, its name in the table, the cut for being offline, and the most for one serious offence. */
export const STAKING_PENALTIES: readonly (readonly [string, string, string, string])[] = [
  ["akash", "Akash (AKT)", "0.01%", "5%"],
  ["cosmos", "Cosmos Hub (ATOM)", "0.01%", "5%"],
  ["cryptoorgchain", "Cronos POS (CRO)", NOTHING, "5%"],
  ["dungeon", "Dungeon Chain (DGN)", NOTHING, NOTHING],
  ["injective", "Injective (INJ)", NOTHING, "0.01%, for failing at its bridge to Ethereum"],
  ["jackal", "Jackal (JKL)", "0.01%", "5%"],
  ["juno", "Juno (JUNO)", "0.01%", "5%"],
  ["near", "NEAR", NOTHING, NOTHING],
  ["osmosis", "Osmosis (OSMO)", NOTHING, "5%"],
  ["polkadot", "Polkadot (DOT)", NOTHING, NOTHING],
  ["solana", "Solana (SOL)", NOTHING, NOTHING],
  ["thorchain", "THORChain (RUNE)", "Rewards only", "Part of what's behind the node. It can be more than 5%"],
];

export const STAKING_RISKS: LongPage = {
  path: STAKING_RISKS_PATH,
  crumb: "Staking risks",
  heading: "Can you lose crypto by staking? What 12 chains can take",
  intro: [
    "Yes, on some chains. If your validator, the operator you stake with, breaks the rules there, the chain can take part of your stake. This is called slashing. On other chains, that can't happen to you today. But penalties aren't the only way to lose coins.",
  ],
  introMore: [["New to staking? See ", { label: "what staking is and how it works", href: "/what-is-staking" }, "."]],
  sections: [
    {
      heading: "What each chain can take from you",
      blocks: [
        { kind: "p", text: ["We read these rules on 16 December 2026."] },
        {
          kind: "table",
          head: ["Chain", "If your validator is offline too long", "The most for one serious offence"],
          // A chain's name leads to its staking page, or to its validators while it has none.
          rows: STAKING_PENALTIES.map(([slug, name, offline, serious]) => [
            { label: name, href: chainPageOrListHref(slug) },
            offline,
            serious,
          ]),
        },
        {
          kind: "p",
          text: [
            "\"Nothing\" means no coins. You can still miss out on rewards. The 5% is for approving two conflicting blocks, which are batches of transactions. On the Cosmos-type chains in the table, which is all of them except NEAR, Polkadot, Solana and THORChain, the validator is then shut out for good. That's true even where no coins are taken.",
          ],
        },
        {
          kind: "p",
          text: ["Everyone staked with the same validator loses the same share. All of these rules can change, often by a vote of the people who stake."],
        },
        {
          kind: "p",
          text: [
            "These are the chains' penalties. They aren't the only risk: the market value of a coin can rise or fall while it's locked.",
          ],
        },
      ],
    },
    {
      heading: "How often does it happen?",
      blocks: [
        {
          kind: "p",
          text: [
            "Small cuts are common on some chains. Being shut out for good is rarer. On 16 December 2026 we read the records of the eight Cosmos-type chains in the table:",
          ],
        },
        {
          kind: "list",
          items: [
            [
              { strong: "Stake cuts:" },
              " 131 of the 484 active validators had at least one on record. The largest single cut was 0.1%, but cuts can add up. All 131 are on Akash, Cosmos Hub, Injective, Jackal and Juno.",
            ],
            [
              { strong: "Shut out for good:" },
              " 38 validators in all, including ones no longer active. They're on every one of the eight chains except Akash.",
            ],
          ],
        },
        {
          kind: "p",
          text: [
            "These records don't tell you everything. We counted cuts only for validators that were active that day, so larger ones may be missing: a validator that's shut out for good is no longer active. The records don't give a date or a reason for a cut, either. The oldest lockout we found is from March 2019, on Cosmos Hub. On the other chains, the oldest date from between September 2020 and March 2025.",
          ],
        },
      ],
    },
    {
      heading: "Other ways to lose coins",
      blocks: [
        {
          kind: "list",
          items: [
            [
              { strong: "Someone gets your recovery phrase." },
              " With it, they can take everything in your wallet. Staking never needs it, so a website or person who asks for it is trying to steal from you.",
            ],
            [
              { strong: "You stake through a company that holds your coins," },
              " such as an exchange. If it's hacked or goes out of business, the chain's rules don't protect you.",
            ],
            [
              { strong: "You swap your stake for a token." },
              " Some services give you one to trade while your coins stay staked. That adds their software to the things that can go wrong, and the token can be worth less than the coins behind it.",
            ],
            [
              { strong: "You back a THORChain node run by someone dishonest." },
              " The operator has to add you first, and THORChain warns that one collecting coins from strangers could cheat them.",
            ],
          ],
        },
      ],
    },
    {
      heading: "Losing rewards instead of coins",
      blocks: [
        {
          kind: "p",
          text: [
            "This can happen on every chain, without any penalty. Your stake stops earning if your validator goes offline for long or loses its place among the active ones. Everywhere except Polkadot, it also earns less if the validator raises its commission, the share it keeps. Some are allowed to go to 100%, which would leave you nothing.",
          ],
        },
      ],
    },
    {
      heading: "Before you stake",
      blocks: [
        {
          kind: "list",
          items: [
            [
              "Look at how long it takes to get out: ",
              { label: "waiting times on 12 chains", href: "/unstaking-times" },
              ".",
            ],
            [
              "Look at the validator: ",
              { label: "seven checks, and where to find the answers", href: "/how-to-choose-a-validator" },
              ".",
            ],
          ],
        },
      ],
    },
  ],
  questions: [
    {
      question: "Is staking crypto safe?",
      answer: "Nobody can promise that. It depends on the chain's penalties and on who holds your coins while they're staked.",
    },
    {
      question: "Can you lose money staking Solana?",
      answer:
        "Not through a penalty today: Solana doesn't take stake when a validator fails. You can earn less if your validator misses votes.",
    },
    {
      question: "Can you lose staked ETH?",
      answer:
        "Yes. Ethereum takes small amounts from validators that go offline, and larger amounts from those that break its rules. If many validators break them at once, the loss can be all of it. If you stake through a service, its terms say who pays for that. We don't cover Ethereum's validators on this site.",
    },
    {
      question: "Can you lose everything you staked?",
      answer:
        "Not from one penalty on any chain in the table except THORChain: 5% is the most. THORChain's can be much larger. You can lose everything if someone gets your recovery phrase, or if a company holding your coins fails.",
    },
  ],
  next: [
    { href: "/unstaking-times", label: "How long does unstaking take?" },
    { href: "/how-to-choose-a-validator", label: "How to choose a validator" },
    { href: "/what-is-a-validator", label: "What is a validator?" },
  ],
};
