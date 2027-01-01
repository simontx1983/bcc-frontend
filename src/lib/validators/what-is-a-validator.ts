/**
 * The words of /what-is-a-validator, and nothing else. It explains the idea;
 * the numbers (waiting times, percentages, limits) belong to the "Staking
 * on ..." pages, so the two do not compete in search.
 *
 * RE-CHECK every three months: the table of what happens when a validator
 * fails. Networks change their penalty rules by vote.
 */

import type { LongNextLink, LongPage } from "@/lib/long-page";
import { STAKING_CHAIN_PAGES, stakingPageLinkLabel, stakingPagePath } from "@/lib/staking/chain-pages";

export const WHAT_IS_A_VALIDATOR_PATH = "/what-is-a-validator";

export const WHAT_IS_A_VALIDATOR_DESCRIPTION =
  "A validator helps run a blockchain by checking its transactions. See what validators do, how they get paid, and what happens to your stake if one fails.";

/** The staking pages this page's wording names; a new one is added when its text says so. */
const STAKING_LINKS: readonly LongNextLink[] = (["cosmos", "osmosis", "akash"] as const).map((slug) => ({
  href: stakingPagePath(STAKING_CHAIN_PAGES[slug]),
  label: stakingPageLinkLabel(STAKING_CHAIN_PAGES[slug]),
}));

export const WHAT_IS_A_VALIDATOR: LongPage = {
  path: WHAT_IS_A_VALIDATOR_PATH,
  crumb: "What is a validator?",
  heading: "What is a validator in crypto?",
  intro: [
    "A validator is an operator that helps run a blockchain. Its computers check transactions, and together with other validators it decides what goes on the record. When you stake, you put your coins behind one or more of them. See ",
    { label: "what staking is and how it works", href: "/what-is-staking" },
    ".",
  ],
  sections: [
    {
      heading: "What does a crypto validator do?",
      blocks: [
        {
          kind: "p",
          text: [
            "Transactions on a blockchain are grouped into batches called blocks. Validators create those blocks, check each other's, and vote on them. Once enough of them agree, the block becomes part of the record.",
          ],
        },
        {
          kind: "p",
          text: [
            "The details differ by network. On THORChain, for example, validators also look after the coins that people swap there. Several of them have to sign before any of those coins can move.",
          ],
        },
      ],
    },
    {
      heading: "Why does a network need so many?",
      blocks: [
        {
          kind: "p",
          text: [
            "If one validator did all the work, it could block your transactions, or the whole network would stop when its computers did. Sharing the work means no one has to be trusted alone. On NEAR, for example, every block needs approval from validators that hold more than two thirds of the stake.",
          ],
        },
        {
          kind: "p",
          text: [
            "The number of validators isn't the whole story. On many networks, a vote counts for more when more is staked behind it. So a few very large validators can have more say than a long list of small ones.",
          ],
        },
      ],
    },
    {
      heading: "How do validators make money?",
      blocks: [
        {
          kind: "p",
          text: [
            "The network pays rewards for the work. On most networks, the validator can keep a share of the rewards, called its commission or fee, and the rest goes to the people staking with it. Each operator sets its own, and it can change after you stake. Some networks send part of the rewards to a shared fund first.",
          ],
        },
      ],
    },
    {
      heading: "What happens when a validator fails at its job?",
      blocks: [
        {
          kind: "p",
          text: [
            "It depends on the network, and it can cost you too. Most networks limit how many validators work at one time. Here, we call those the active group.",
          ],
        },
        {
          kind: "table",
          head: ["Network", "What can happen"],
          rows: [
            [
              [
                { label: "Cosmos Hub", href: "/staking/cosmos" },
                ", ",
                { label: "Osmosis", href: "/staking/osmosis" },
                ", ",
                { label: "Akash", href: "/staking/akash" },
                " and other Cosmos-type chains",
              ],
              "The validator can be locked out, and stake with it earns nothing until it returns. On most of these chains, part of the stake behind it can also be taken, yours included.",
            ],
            [
              [{ label: "Solana", href: "/staking/solana" }],
              "A validator that misses votes earns less, and so do the people staking with it. Solana doesn't take stake as a penalty today.",
            ],
            [
              [{ label: "NEAR", href: "/staking/near" }],
              "It can lose rewards, so you can earn less. It can also be dropped from the active group. NEAR doesn't take stake as a penalty.",
            ],
            [
              [{ label: "Polkadot", href: "/staking/polkadot" }],
              "It can be switched off, and part of its own stake can be taken. Under today's rules, its stakers' DOT isn't cut.",
            ],
            [
              "THORChain",
              "It loses rewards when it misses its duties, and can be locked out. Part of the coins backing it can be taken for serious offences, yours included.",
            ],
          ],
        },
      ],
    },
    {
      heading: "What can you check before you stake?",
      blocks: [
        {
          kind: "list",
          items: [
            [{ strong: "Is it the real one?" }, " Names are easy to copy. See if the operator's own website lists the exact address."],
            [{ strong: "What does it charge?" }, " Look at the commission today. On Cosmos-type chains you can also see how high it could go."],
            [{ strong: "Is it active?" }, " A validator outside the active group usually earns nothing for the people staking with it."],
            [{ strong: "What's on its record?" }, " Some chains publish lockouts and cuts to stake. Others keep very little."],
            [{ strong: "What does its rank mean?" }, " Only how much is staked with it. It isn't a rating."],
          ],
        },
        { kind: "link", href: "/how-to-choose-a-validator", label: "How to choose a validator" },
      ],
    },
    {
      heading: "What you'll find here",
      blocks: [
        {
          kind: "p",
          text: [
            "Blue Collar Crypto has a page for each validator we list, built from public chain data. Once its operator has claimed the page, members can review it there. Claiming a page is free for its operator, and each page says whether claiming is open on that network yet. Nobody can pay for a better score.",
          ],
        },
        {
          kind: "p",
          text: [
            "On Cosmos-type chains, an operator who has claimed a page can also open a private delegator group, for the people who stake with them. The operator sets the minimum. We check on the chain that you stake at least that much before you join, and keep checking afterwards. It's up to each operator whether to open one.",
          ],
        },
      ],
    },
  ],
  questions: [
    {
      question: "Can a validator steal your crypto?",
      answer:
        "Not by staking with it, on Cosmos-type chains, Solana or Polkadot: your coins aren't handed to the validator. On NEAR they go into the validator's staking contract, and the standard one doesn't let the operator withdraw them. THORChain is different. You can only join if an operator adds you, and THORChain keeps it that way partly because an operator collecting coins from strangers could cheat them. On any network, never share your recovery phrase.",
    },
    {
      question: "What is slashing in crypto staking?",
      answer: [
        "Slashing means a network takes part of the stake behind a validator as a penalty. Some networks do it, and some don't. ",
        { label: "Can you lose crypto by staking?", href: "/staking-risks" },
      ],
    },
    {
      question: "What's the difference between a validator and a miner?",
      answer: "Both add blocks. Miners, as on Bitcoin, compete using computing power. Validators are chosen by the stake behind them.",
    },
    {
      question: "What's the difference between a validator and a node?",
      answer: "A node is a computer running the network's software. Validators run nodes, but most people who run a node aren't validators.",
    },
    {
      question: "Do you need to run a validator to stake?",
      answer: "No. On most of the networks we list, you can stake with someone else's. On THORChain, the operator has to add you first.",
    },
  ],
  // The delegator-groups tab is left out until it has a group in it.
  next: [
    { href: "/explore/validators", label: "Find a validator" },
    ...STAKING_LINKS,
    { href: "/unstaking-times", label: "How long unstaking takes on each chain" },
    { href: "/for-validators", label: "Do you run a validator?" },
  ],
};
