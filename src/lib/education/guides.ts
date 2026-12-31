/**
 * The guides, in one list. /education shows it, the menu's "Education" mark
 * follows it, and a guide's breadcrumb points back to the page. A guide is
 * listed only once it is live, and a group with no live guide is left out.
 * The words are approved copy: change a row when its guide changes.
 */

import type { Route } from "next";

export const EDUCATION_PATH = "/education";
export const EDUCATION_CRUMB = "Education";

export interface Guide {
  readonly href: Route;
  /** The guide's name: the whole of it is the link. */
  readonly name: string;
  /** One plain line under the name. */
  readonly line: string;
}

export interface GuideGroup {
  readonly heading: string;
  readonly guides: readonly Guide[];
}

// One dynamic route, /staking/[chain]: a typed Route needs the cast.
const staking = (chain: string) => `/staking/${chain}` as Route;

export const GUIDE_GROUPS: readonly GuideGroup[] = [
  {
    heading: "Start here",
    guides: [
      {
        href: "/what-is-staking",
        name: "What is staking?",
        line: "How it works, where rewards come from and what can go wrong.",
      },
      {
        href: "/what-is-a-validator",
        name: "What is a validator?",
        line: "Who these operators are, what they do and how they get paid.",
      },
      {
        href: "/how-to-choose-a-validator",
        name: "How to choose a validator",
        line: "What to check before you pick one, and where to find the answers.",
      },
    ],
  },
  {
    heading: "Wallets",
    guides: [
      {
        href: "/what-is-a-crypto-wallet",
        name: "What is a crypto wallet?",
        line: "What it really holds, who has the keys, and what a recovery phrase is.",
      },
      {
        href: "/keep-your-wallet-safe",
        name: "How to keep your crypto wallet safe",
        line: "How people lose coins, where to keep your recovery phrase, and what to do if it got out.",
      },
      {
        href: "/what-your-wallet-asks",
        name: "What is your wallet asking you to agree to?",
        line: "Connect, sign, send or approve: what each one can and can't do.",
      },
      {
        href: "/which-wallet-for-which-chain",
        name: "Which wallet works with which chain?",
        line: "12 chains, the kind of wallet each one needs, and which ones work on this site.",
      },
    ],
  },
  {
    heading: "Before you stake",
    guides: [
      {
        href: "/unstaking-times",
        name: "How long does unstaking take?",
        line: "Your wait on 12 chains, side by side.",
      },
      {
        href: "/staking-risks",
        name: "Can you lose crypto by staking?",
        line: "What 12 chains can take, how often it happens on eight of them, and other ways people lose coins.",
      },
    ],
  },
  {
    heading: "Staking on each chain",
    guides: [
      {
        href: staking("solana"),
        name: "Staking SOL on Solana",
        line: "Getting your SOL back, and the second commission to look for.",
      },
      {
        href: staking("cosmos"),
        name: "Staking ATOM on Cosmos Hub",
        line: "Getting your ATOM back, the penalties, and how commission works.",
      },
      {
        href: staking("osmosis"),
        name: "Staking OSMO on Osmosis",
        line: "Where rewards come from, now that no new OSMO is made for stakers.",
      },
      {
        href: staking("akash"),
        name: "Staking AKT on Akash",
        line: "Why most of the rewards go to a shared fund first.",
      },
      {
        href: staking("cronos-pos"),
        name: "Staking CRO on Cronos POS",
        line: "Ordinary staking, or a lock for years: what each one ties you to.",
      },
      {
        href: staking("polkadot"),
        name: "Staking DOT on Polkadot",
        line: "What changed in 2026. Many guides still describe the old rules.",
      },
      {
        href: staking("injective"),
        name: "Staking INJ on Injective",
        line: "The one penalty that still takes INJ, and what fewer validator places mean for you.",
      },
      {
        href: staking("near"),
        name: "Staking on NEAR",
        line: "Getting your NEAR back, and moving to another validator.",
      },
    ],
  },
  {
    heading: "For operators",
    guides: [
      {
        href: "/for-validators",
        name: "Do you run a validator?",
        line: "It may already have a page here. See what the page shows and how to claim it.",
      },
    ],
  },
];

export const GUIDE_PATHS: readonly string[] = GUIDE_GROUPS.flatMap((group) =>
  group.guides.map((guide) => guide.href),
);

/** Education is marked in the menu on the page and on every page it lists. */
const UNDER_EDUCATION = new Set<string>([EDUCATION_PATH, ...GUIDE_PATHS]);

export function isEducationPath(pathname: string): boolean {
  return UNDER_EDUCATION.has(pathname);
}
