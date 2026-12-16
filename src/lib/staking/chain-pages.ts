/**
 * The words of the three "Staking on ..." pages (/staking/cosmos,
 * /staking/osmosis, /staking/akash), and nothing else: the route and the
 * view only lay them out. A changed chain rule is a one-file edit here.
 *
 * RE-CHECK: the figures below (waits, penalties, places, commission floors,
 * the community pool share) are each chain's own settings, and a vote on the
 * chain can change them. Re-check all of them monthly, against the chain's
 * staking, slashing and distribution settings and its official guide. When
 * one changes, the title and description change with it: "21-day" and "70%"
 * are in them. What Akash's community pool pays for, and Osmosis paying
 * stakers from fees, are re-read every three months. The byline's date moves
 * only when the whole page has been re-checked.
 *
 * Sentences that would need a live figure from our server (how many
 * validators are active, how many charge the same rate, hours offline) are
 * left out on purpose. Nothing here is typed in by hand to stand in for
 * them, and nothing in the frontend counts anything.
 *
 * The market value sentence ("the market value of ... can rise or fall")
 * is on each page exactly once, right after its penalties, and is approved
 * for these pages only. staking-chain-pages.test.ts holds both rules.
 */

import type { Route } from "next";

/** The chains with a page: the same slugs as /explore?chain=. */
export const STAKING_CHAIN_SLUGS = ["cosmos", "osmosis", "akash"] as const;

export type StakingChainSlug = (typeof STAKING_CHAIN_SLUGS)[number];

/** Text, or text with a bold lead-in. */
export type StakingInline = string | { readonly strong: string };

export type StakingBlock =
  | { readonly kind: "p"; readonly text: readonly StakingInline[] }
  | { readonly kind: "list"; readonly items: readonly (readonly StakingInline[])[] };

export interface StakingSection {
  readonly heading: string;
  readonly blocks: readonly StakingBlock[];
}

export interface StakingQuestion {
  readonly question: string;
  readonly answer: string;
}

/** A link in "Where to go next": a path on this site, and the words on it. */
export interface StakingNextLink {
  readonly href: string;
  readonly label: string;
}

export interface StakingChainPage {
  readonly slug: StakingChainSlug;
  /** The chain's name as the directory shows it. */
  readonly chainName: string;
  /** The tab title, the h1 and the share-card title: one string. */
  readonly heading: string;
  /** The meta description (160 characters at most). */
  readonly description: string;
  /** The opening paragraph, before the first heading. */
  readonly intro: readonly StakingInline[];
  readonly sections: readonly StakingSection[];
  readonly questions: readonly StakingQuestion[];
  readonly next: readonly StakingNextLink[];
}

/** On every page, under the heading. The date is when the figures were last checked. */
export const STAKING_BYLINE =
  "Written by Blue Collar Crypto from public records, 16 December 2026. This is information, not advice.";

const FOR_VALIDATORS: StakingNextLink = { href: "/for-validators", label: "Do you run a validator?" };

const COSMOS: StakingChainPage = {
  slug: "cosmos",
  chainName: "Cosmos Hub",
  heading: "Staking ATOM on Cosmos Hub: the 21-day wait and the risks",
  description:
    "Unstaking ATOM takes 21 days, and it earns nothing while you wait. See what you could lose, how commission works and how to compare validators.",
  intro: [
    "Staking ATOM means backing a validator, one of the operators that run the chain. You share in the rewards, and you share some of the risk. The first thing to know is that getting out takes 21 days.",
  ],
  sections: [
    {
      heading: "Getting your ATOM back",
      blocks: [
        {
          kind: "p",
          text: [
            "When you unstake, your ATOM goes into a 21-day wait. It earns nothing during that time, and you can't send or sell it. If you change your mind, you can cancel the unstaking and put it back with the same validator.",
          ],
        },
        {
          kind: "p",
          text: [
            "Switching to another validator is different. It takes effect at once, with no wait. After a switch, you can't move that stake on to a third validator for 21 days.",
          ],
        },
      ],
    },
    {
      heading: "What you could lose",
      blocks: [
        {
          kind: "list",
          items: [
            [
              { strong: "5% of your stake," },
              " if your validator approves two conflicting blocks for the same place in the chain. Blocks are batches of transactions, made every few seconds. The chain also bans that validator for good.",
            ],
            [
              { strong: "0.01% of your stake," },
              " if your validator is offline too long. On Cosmos Hub that means missing 95% of the last 10,000 blocks. You earn nothing until it's back.",
            ],
          ],
        },
        {
          kind: "p",
          text: [
            "These are the chain's penalties. They aren't the only risk: the market value of ATOM can rise or fall while it's locked.",
          ],
        },
        {
          kind: "p",
          text: [
            "Leaving a validator doesn't get you out of a penalty for something it did while you were staked with it. That's true whether you unstake or switch, and the penalty can still be taken during the 21 days that follow.",
          ],
        },
      ],
    },
    {
      heading: "Who gets what",
      blocks: [
        {
          kind: "p",
          text: [
            "Rewards come from newly created ATOM and from transaction fees. First, 2% goes to the community pool, a shared fund that stakers vote on how to spend. Then your validator takes its commission, the share of your rewards it keeps. It can't be lower than 5% here. The rest is yours. It builds up until you claim it.",
          ],
        },
      ],
    },
    {
      heading: "Choosing a validator",
      blocks: [
        {
          kind: "p",
          text: [
            "Check how high the commission could go, and whether the operator's own website lists that exact address. Rank only tells you how much is staked with a validator.",
          ],
        },
      ],
    },
  ],
  questions: [
    {
      question: "Is staking ATOM safe?",
      answer:
        "Nobody can promise that. Your ATOM stays yours, but part of it can be taken as a penalty, and you can't sell it during the 21 days it takes to leave.",
    },
    {
      question: "Can I get my ATOM out faster than 21 days?",
      answer:
        "Not by ordinary unstaking. Some services give you a token that stands for your staked ATOM, which you can trade instead. They bring risks of their own, and this page doesn't cover them.",
    },
    {
      question: "Do I send my ATOM to the validator?",
      answer:
        "No. You choose the validator in your wallet, and it can't spend your ATOM. Never give anyone your recovery phrase, whoever they say they are.",
    },
  ],
  next: [
    { href: "/explore?chain=cosmos", label: "See all Cosmos Hub validators" },
    { href: "/staking/osmosis", label: "Staking OSMO on Osmosis" },
    { href: "/staking/akash", label: "Staking AKT on Akash" },
    FOR_VALIDATORS,
  ],
};

const OSMOSIS: StakingChainPage = {
  slug: "osmosis",
  chainName: "Osmosis",
  heading: "Staking OSMO on Osmosis: how rewards work, and the risks",
  description:
    "Osmosis no longer creates new OSMO to pay stakers. Rewards come from fees instead. See how that works, why unstaking takes 14 days and what you could lose.",
  intro: [
    "Cosmos Hub and Akash both create new tokens to reward stakers. Osmosis has stopped doing that. Its stakers are paid from what the chain takes in. Part of the pay comes from trading fees, so what stakers receive depends partly on how much is traded.",
  ],
  sections: [
    {
      heading: "How you get paid",
      blocks: [
        {
          kind: "p",
          text: [
            "You pick a validator, one of the operators that run the chain, and your OSMO counts towards its share of the rewards. The validator keeps a share of your rewards, called its commission. On this chain that's at least 5%. The rest waits for you to claim it. Some chains first send part of the rewards to a community pool, a shared fund that stakers vote on how to spend. Osmosis doesn't.",
          ],
        },
      ],
    },
    {
      heading: "Only 30 validators are active",
      blocks: [
        {
          kind: "p",
          text: [
            "Places go to the 30 validators with the most stake. If yours drops out of that group, you stop earning until it gets back in or you move. You can switch to another one straight away. That stake then has to stay put for 14 days before you can switch it again.",
          ],
        },
      ],
    },
    {
      heading: "What you could lose",
      blocks: [
        { kind: "p", text: ["Osmosis treats two kinds of failure very differently."] },
        {
          kind: "p",
          text: [
            "Going offline costs you rewards, not OSMO. But the limit is tight. Blocks are batches of transactions, and a validator has to sign at least 80% of the last 80,000.",
          ],
        },
        {
          kind: "p",
          text: [
            "Approving two conflicting blocks for the same place in the chain costs 5% of everything staked with that validator, yours included. The validator is then shut out permanently.",
          ],
        },
        {
          kind: "p",
          text: [
            "These are the chain's penalties. They aren't the only risk: the market value of OSMO can rise or fall while it's locked.",
          ],
        },
        {
          kind: "p",
          text: [
            "You can't avoid a penalty by leaving after the event. If the validator did it while you were staked there, your OSMO can still be cut for 14 days after you unstake or switch.",
          ],
        },
      ],
    },
    {
      heading: "Leaving",
      blocks: [
        {
          kind: "p",
          text: [
            "Unstaking takes 14 days. Until it's finished, your OSMO earns nothing and can't be moved. You can cancel part-way and go back to the same validator.",
          ],
        },
      ],
    },
  ],
  questions: [
    {
      question: "Do I lose OSMO if my validator goes offline?",
      answer:
        "No, not under today's rules. You miss the rewards for that time. The chain could change the rule by a vote.",
    },
    {
      question: "How do I tell the validators apart?",
      answer:
        "Look at how high each one could raise its commission. That limit is set when the validator is created, and the operator can't raise it later.",
    },
  ],
  next: [
    { href: "/explore?chain=osmosis", label: "See all Osmosis validators" },
    { href: "/staking/cosmos", label: "Staking ATOM on Cosmos Hub" },
    FOR_VALIDATORS,
  ],
};

const AKASH: StakingChainPage = {
  slug: "akash",
  chainName: "Akash",
  heading: "Staking AKT on Akash: the community pool and your rewards",
  description:
    "On Akash, 70% of staking rewards goes to a shared fund before stakers are paid. See what the fund is for, who decides, and what else to know before you stake.",
  intro: [
    "On Akash, a shared fund gets paid first. It's called the community pool, and stakers vote on how to spend it. 70% of staking rewards goes there before anything reaches stakers or validators, the operators that run the chain.",
  ],
  sections: [
    {
      heading: "An example",
      blocks: [
        {
          kind: "p",
          text: [
            "Say the chain pays out 100 in rewards. 70 goes to the community pool, which leaves 30. Commission is the share of your rewards the validator keeps, so one charging 5% takes 1.5 of the 30. The other 28.5 goes to the people staking with it.",
          ],
        },
      ],
    },
    {
      heading: "What the fund is for, and who decides",
      blocks: [
        {
          kind: "p",
          text: [
            "Money from the fund has paid for software development, support services and computing power for the network. Stakers vote on the share itself too. The proposal that set it at 70% also cut the number of new AKT being created. The proposal's authors said the larger share would soften the effect of that cut on development funding.",
          ],
        },
        {
          kind: "p",
          text: [
            "So stakers get a smaller part of the rewards, and the community pool gets a larger one. If you stake AKT, you can vote on this too.",
          ],
        },
      ],
    },
    {
      heading: "What you could lose",
      blocks: [
        {
          kind: "p",
          text: [
            "A validator that approves two conflicting blocks for the same place in the chain loses 5% of all the AKT staked with it. That includes yours, and the validator can't come back. Blocks are batches of transactions, made every few seconds.",
          ],
        },
        {
          kind: "p",
          text: [
            "One that stays offline costs you far less: 0.01%. It has to miss 95% of the last 10,000 blocks first. Rewards stop until it returns.",
          ],
        },
        {
          kind: "p",
          text: [
            "These are the chain's penalties. They aren't the only risk: the market value of AKT can rise or fall while it's locked.",
          ],
        },
        {
          kind: "p",
          text: [
            "Moving out doesn't clear the past. For 21 days after you unstake or switch, you can still be charged for something your old validator did while your AKT was with it.",
          ],
        },
      ],
    },
    {
      heading: "Leaving or switching",
      blocks: [
        {
          kind: "p",
          text: [
            "Plan for 21 days to unstake. You can't use that AKT in the meantime, and it earns nothing. You can call it off and return to the same validator. Moving straight to a different validator has no wait, but you can only do it once every 21 days with the same stake.",
          ],
        },
      ],
    },
    {
      heading: "Choosing a validator",
      blocks: [
        {
          kind: "p",
          text: [
            "Commission starts at 5%, the lowest Akash allows. Check how high the commission could go, and whether the operator's own website lists that exact address.",
          ],
        },
      ],
    },
  ],
  questions: [
    {
      question: "Is the 70% the validator's commission?",
      answer: "No. It's taken before commission, and it's the same whichever validator you choose.",
    },
  ],
  next: [
    { href: "/explore?chain=akash", label: "See all Akash validators" },
    { href: "/staking/cosmos", label: "Staking ATOM on Cosmos Hub" },
    FOR_VALIDATORS,
  ],
};

export const STAKING_CHAIN_PAGES: Readonly<Record<StakingChainSlug, StakingChainPage>> = {
  cosmos: COSMOS,
  osmosis: OSMOSIS,
  akash: AKASH,
};

/** The page for a slug, or null for any chain without one. */
export function stakingChainPage(slug: string): StakingChainPage | null {
  return (STAKING_CHAIN_SLUGS as readonly string[]).includes(slug)
    ? STAKING_CHAIN_PAGES[slug as StakingChainSlug]
    : null;
}

/** Where the page lives, for a chain that has one; null otherwise. */
export function stakingPageHref(slug: string | null | undefined): Route | null {
  if (slug === null || slug === undefined) return null;
  const page = stakingChainPage(slug);
  return page === null ? null : (`/staking/${page.slug}` as Route);
}

/** The words on a link to a chain's page: short, as the chain's name. */
export function stakingPageLinkLabel(page: StakingChainPage): string {
  return `Staking on ${page.chainName}`;
}
