/**
 * The words of /unstaking-times, and nothing else: how long unstaking takes
 * on each chain we cover. Fixed text; nothing is read live.
 *
 * RE-CHECK every month, against each network's own settings, and change the
 * date in the text when the whole table has been re-read. UNSTAKING_WAITS is
 * the table. The same waits are also said in prose: the description, the
 * opening paragraph and the notes below the table here, and on the "Staking
 * on ..." pages (lib/staking/chain-pages). THORChain's sentence below the
 * table carries its own date: every month, read again whether its node
 * changes are paused and when the last one was. Every three months: the
 * exchange example in the answers.
 */

import type { LongPage } from "@/lib/long-page";
import { chainPageOrListHref } from "@/lib/staking/chain-pages";

export const UNSTAKING_TIMES_PATH = "/unstaking-times";

export const UNSTAKING_TIMES_DESCRIPTION =
  "Unstaking takes about a day on Solana, 21 days on Cosmos Hub and 28 on Cronos POS. Compare 12 chains and see what can still go wrong while you wait.";

const YES = "Yes";
const NOT_TODAY = "Not under today's rules";

/** One row per chain: its slug, its name in the table, the wait, and whether stake can still be taken. */
export const UNSTAKING_WAITS: readonly (readonly [string, string, string, string])[] = [
  ["akash", "Akash (AKT)", "21 days", YES],
  ["cosmos", "Cosmos Hub (ATOM)", "21 days", YES],
  ["cryptoorgchain", "Cronos POS (CRO)", "28 days. If you chose a lock, 1, 2 or 4 years come first", YES],
  ["dungeon", "Dungeon Chain (DGN)", "20 days", NOT_TODAY],
  ["injective", "Injective (INJ)", "21 days", "Ordinary penalties are 0% today. See below"],
  ["jackal", "Jackal (JKL)", "14 days", YES],
  ["juno", "Juno (JUNO)", "28 days", YES],
  ["near", "NEAR", "About 21 to 28 hours", NOT_TODAY],
  ["osmosis", "Osmosis (OSMO)", "14 days", YES],
  ["polkadot", "Polkadot (DOT)", "1 to 2 days", NOT_TODAY],
  ["solana", "Solana (SOL)", "Usually up to about 26 hours", NOT_TODAY],
  ["thorchain", "THORChain (RUNE)", "No fixed time", YES],
];

export const UNSTAKING_TIMES: LongPage = {
  path: UNSTAKING_TIMES_PATH,
  crumb: "Unstaking times",
  heading: "How long does unstaking take? Waiting times on 12 chains",
  intro: [
    "It depends on the chain, not on your wallet or your validator. Solana usually takes about a day. Cosmos Hub takes 21 days. This wait is also called the unstaking period or unbonding period.",
  ],
  introMore: [["New to staking? See ", { label: "what staking is and how it works", href: "/what-is-staking" }, "."]],
  sections: [
    {
      heading: "Unstaking times by chain",
      blocks: [
        { kind: "p", text: ["We read these from each network on 16 December 2026."] },
        {
          kind: "table",
          head: ["Chain", "How long unstaking takes", "Can you still be penalised while you wait?"],
          // A chain's name leads to its staking page, or to its validators while it has none.
          rows: UNSTAKING_WAITS.map(([slug, name, wait, penalised]) => [
            { label: name, href: chainPageOrListHref(slug) },
            wait,
            penalised,
          ]),
        },
        {
          kind: "p",
          text: [
            "On the Akash, Cosmos Hub, Cronos POS, Jackal, Juno and Osmosis rows, \"Yes\" means a penalty for something your validator did before the wait began can still reach your coins. What it does after that can't. If you locked CRO, this wait is only the 28 days: until they start, your coins are still staked.",
          ],
        },
        {
          kind: "p",
          text: [
            "Injective can still take a small cut from staked coins if a validator misses its duties for the chain's bridge to Ethereum. We couldn't confirm whether that reaches coins already on their way out.",
          ],
        },
        { kind: "p", text: ["Any of these can change. On most of these chains, stakers can vote to change the wait."] },
      ],
    },
    {
      heading: "What the table can't show",
      blocks: [
        {
          kind: "list",
          items: [
            [
              { strong: "Solana" },
              " lets you out when its current period ends. Those periods, called epochs, last about 26 hours now. Ask just before one ends and you wait minutes. If very many people leave at once, it can take more than one.",
            ],
            [
              { strong: "NEAR" },
              " counts four epochs, including the one you're in. Each lasts about seven hours. If you unstake more before you've withdrawn the first part, the wait starts again for all of it.",
            ],
            [{ strong: "On Solana, NEAR and Polkadot, there's one more step." }, " When the wait is over, you withdraw the coins yourself."],
            [
              { strong: "THORChain" },
              " has no countdown. Your RUNE is tied to a node, and you can take it out only once that node has left the active group and the network has moved its funds. The network plans to change some of its nodes about every three days, but these changes are often paused, and a node can stay active for months. On 26 December 2026 they were paused; the last one was on 16 December.",
            ],
          ],
        },
      ],
    },
    {
      heading: "Can you skip the wait?",
      blocks: [
        {
          kind: "p",
          text: [
            "Not by ordinary unstaking. If you only want a different validator, you may not have to unstake at all: on the Cosmos-type chains in the table, you can switch with no wait. That's every chain there except NEAR, Polkadot, Solana and THORChain. After a switch, you can't move that stake on to another validator until a full waiting period has passed, but you can still unstake it.",
          ],
        },
        {
          kind: "p",
          text: [
            "Some services offer a faster way out for a fee, or give you a token to trade while your coins stay staked. They bring risks of their own, and this page doesn't cover them.",
          ],
        },
      ],
    },
  ],
  questions: [
    {
      question: "Why does unstaking take so long?",
      answer:
        "It protects the network. On many chains, staked coins work like a deposit: if a validator breaks the rules, some can be taken. If everyone could leave at once, they could be gone before anyone noticed. Polkadot shows the link. When it stopped penalising people who back validators in July 2026, it also cut their wait from 28 days to about two.",
    },
    {
      question: "How long does unstaking take on Coinbase, Crypto.com or another exchange?",
      answer:
        "Often longer than in this table, because the exchange can add time of its own. NEAR itself takes about a day, for example, but Crypto.com's help page estimates 7 days. Look for the time your exchange shows before you confirm.",
    },
    {
      question: "How long does it take to unstake ETH?",
      answer:
        "There's no fixed time. Ethereum's validators leave through a queue, so the wait grows when many want out. It can be days or weeks. Once you're out, it can take some days more for the ETH to arrive. If you staked through a service, its own times apply. We don't cover Ethereum's validators on this site.",
    },
    {
      question: "Do I earn rewards while I wait?",
      answer:
        "Usually not. On the Cosmos-type chains and Polkadot, your coins stop earning as soon as you unstake. There's one exception: if you locked CRO on Cronos POS, you keep earning through the lock's countdown. That stops when the 28 days start.",
    },
    {
      question: "Can I cancel unstaking?",
      answer:
        "On many chains, yes. On Cosmos Hub, Osmosis and Akash, for example, you can cancel and go back to the same validator at any time before the wait ends, unless that validator has been locked out.",
    },
  ],
  next: [
    { href: "/explore/validators", label: "See validators on every chain we cover" },
    { href: "/what-is-a-validator", label: "What is a validator?" },
    { href: "/how-to-choose-a-validator", label: "How to choose a validator" },
  ],
};
