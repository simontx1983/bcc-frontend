/**
 * The words of the "Staking on ..." pages, and nothing else: the route and
 * the view only lay them out. A changed chain rule is a one-file edit here
 * (the waits are also listed in lib/staking/unstaking-times).
 *
 * A page is keyed by the CHAIN's slug, as the directory, the Halls and the
 * cards name it; `address` is its place under /staking. The two differ for
 * Cronos POS, whose slug is `cryptoorgchain`. A page whose address differs
 * from its slug also needs a row in lib/route-moves.
 *
 * RE-CHECK: the figures below (waits, penalties, places, commission floors,
 * the community pool share) are each chain's own settings, and a vote on the
 * chain can change them. Re-check all of them monthly, against the chain's
 * staking, slashing and distribution settings and its official guide. When
 * one changes, the title and description change with it: "21-day" and "70%"
 * are in them. What Akash's community pool pays for, and Osmosis paying
 * stakers from fees, are re-read every three months. So is the number of
 * votes Cronos POS stakers have held to destroy CRO. If that chain stops
 * creating new CRO, "new CRO" comes out of its "Who gets what". How its
 * locks count down is re-read after each major upgrade.
 * Akash: monthly, its votes and its blog, for the day of the cutover to Solana
 * and for the smallest amount that can be moved there: once a vote lowers it, the
 * sentence about small amounts needs another look.
 * Once a vote sets it, the section about the move and every page that says how
 * staking works on Akash need new words (staking rewards end that day).
 * Polkadot votes changed most of its rules in 2026, so re-read them all
 * monthly: the two minimums in DOT (the one token amount allowed on these
 * pages), the active places, the wait, commission, the pool limit, the 45% and
 * 12% split and the 84 days; in January, its planned validator changes.
 * Injective: monthly, also the votes on the number of places (they have come
 * more often) and the bridge's 0.01% cut; every three months, the dated
 * validator figures and Injective Hub's address, where a wrong one could send
 * people to a fake site.
 * NEAR: monthly, the epoch's length and the wait in hours (both measured from
 * the network's speed), and whether the cut in new NEAR is in force yet (due
 * about February 2027); every three months, that it still takes no stake, the
 * dated fee figures, who could replace a validator's contract, and whether
 * guides still give longer waits.
 * Solana: monthly, the epoch's length, whether validators now share
 * transaction fees through the network (a third commission), and whether new
 * SOL is being cut faster; every three months, that it takes no stake, the
 * 1 SOL minimum (a token amount, like Polkadot's), the delay on a commission
 * change, the dated figures and whether guides still give longer waits; when
 * our pages change, what its page says they show.
 * The byline's date moves only when the whole page has been re-checked.
 *
 * Sentences that would need a live figure from our server (how many
 * validators are active, how many charge the same rate, hours offline) are
 * left out on purpose. Nothing here is typed in by hand to stand in for
 * them, and nothing in the frontend counts anything.
 *
 * The market value sentence ("the market value of ... can rise or fall")
 * is on each page exactly once, right after its penalties, and is approved
 * for these pages and /staking-risks only. staking-pages.test.tsx holds both
 * rules.
 */

import type { Route } from "next";

import type { LongBlock, LongInline, LongNextLink, LongQuestion, LongSection } from "@/lib/long-page";

/** The chains with a page: the same slugs as /explore/validators?chain=. */
export const STAKING_CHAIN_SLUGS = ["cosmos", "osmosis", "akash", "cryptoorgchain", "polkadot", "injective", "near", "solana"] as const;

export type StakingChainSlug = (typeof STAKING_CHAIN_SLUGS)[number];

export interface StakingChainPage {
  readonly slug: StakingChainSlug;
  /** The page's own part of the address: /staking/<address>. */
  readonly address: string;
  /** The chain's name as the directory shows it. */
  readonly chainName: string;
  /** The tab title, the h1 and the share-card title: one string. */
  readonly heading: string;
  /** The meta description (160 characters at most). */
  readonly description: string;
  /** The opening paragraph, before the first heading. */
  readonly intro: readonly LongInline[];
  /** Further opening paragraphs, under the first. */
  readonly introMore?: readonly (readonly LongInline[])[];
  readonly sections: readonly LongSection[];
  readonly questions: readonly LongQuestion[];
  readonly next: readonly LongNextLink[];
}

/** On every page, under the heading. The date is when the figures were last checked. */
export const STAKING_BYLINE =
  "Written by Blue Collar Crypto from public records, 16 December 2026. This is information, not advice.";

const FOR_VALIDATORS: LongNextLink = { href: "/for-validators", label: "Do you run a validator?" };
const WHAT_IS_STAKING: LongNextLink = { href: "/what-is-staking", label: "What is staking?" };
const WHAT_IS_A_VALIDATOR: LongNextLink = { href: "/what-is-a-validator", label: "What is a validator?" };

/** Beside each page's own wait. */
const UNSTAKING_TIMES_LINK_LABEL = "How long unstaking takes on each chain";
const UNSTAKING_TIMES_LINK: LongBlock = { kind: "link", href: "/unstaking-times", label: UNSTAKING_TIMES_LINK_LABEL };

/** Where a page compares validators. Osmosis has no such part, so it is among its links on. */
const HOW_TO_CHOOSE: LongNextLink = { href: "/how-to-choose-a-validator", label: "How to choose a validator" };
const HOW_TO_CHOOSE_LINK: LongBlock = { kind: "link", ...HOW_TO_CHOOSE };

/** At the end of each page's part on penalties. */
const STAKING_RISKS_NEXT: LongNextLink = { href: "/staking-risks", label: "Can you lose crypto by staking?" };
const RISKS_LINK: LongBlock = { kind: "link", ...STAKING_RISKS_NEXT };

const COSMOS: StakingChainPage = {
  slug: "cosmos",
  address: "cosmos",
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
            "When you unstake, your ATOM goes into a 21-day wait. It earns nothing during that time, and you can't send or sell it. If you change your mind, you can cancel the unstaking and put it back with the same validator, unless it has been locked out.",
          ],
        },
        {
          kind: "p",
          text: [
            "Switching to another validator is different. It takes effect at once, with no wait. After a switch, you can't move that stake on to a third validator for 21 days.",
          ],
        },
        UNSTAKING_TIMES_LINK,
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
        RISKS_LINK,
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
        HOW_TO_CHOOSE_LINK,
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
    { href: "/explore/validators?chain=cosmos", label: "See all Cosmos Hub validators" },
    { href: "/staking/osmosis", label: "Staking OSMO on Osmosis" },
    { href: "/staking/akash", label: "Staking AKT on Akash" },
    WHAT_IS_STAKING,
    WHAT_IS_A_VALIDATOR,
    FOR_VALIDATORS,
  ],
};

const OSMOSIS: StakingChainPage = {
  slug: "osmosis",
  address: "osmosis",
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
            "You pick a validator, one of the operators that run the chain, and your OSMO counts towards its share of the rewards. The validator keeps a share of your rewards, called its commission. On 25 December 2026, the lowest Osmosis allowed was 10%. The chain can change that. The rest waits for you to claim it. Some chains first send part of the rewards to a community pool, a shared fund that stakers vote on how to spend. Osmosis doesn't.",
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
        RISKS_LINK,
      ],
    },
    {
      heading: "Leaving",
      blocks: [
        {
          kind: "p",
          text: [
            "Unstaking takes 14 days. Until it's finished, your OSMO earns nothing and can't be moved. You can cancel part-way and go back to the same validator, unless it has been locked out.",
          ],
        },
        UNSTAKING_TIMES_LINK,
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
    { href: "/explore/validators?chain=osmosis", label: "See all Osmosis validators" },
    { href: "/staking/cosmos", label: "Staking ATOM on Cosmos Hub" },
    HOW_TO_CHOOSE,
    WHAT_IS_STAKING,
    WHAT_IS_A_VALIDATOR,
    FOR_VALIDATORS,
  ],
};

const AKASH: StakingChainPage = {
  slug: "akash",
  address: "akash",
  chainName: "Akash",
  heading: "Staking AKT on Akash: the community pool and your rewards",
  description:
    "On Akash, 70% of staking rewards goes to a shared fund before stakers are paid. See what the fund is for, who decides, and what else to know before you stake.",
  intro: [
    "On Akash, a shared fund gets paid first. It's called the community pool, and stakers vote on how to spend it. 70% of staking rewards goes there before anything reaches stakers or validators, the operators that run the chain.",
  ],
  sections: [
    {
      heading: "Akash is moving to Solana",
      blocks: [
        {
          kind: "p",
          text: [
            "Akash's stakers passed a vote on 2 November 2026 to move the network to Solana, another blockchain. The step that ends staking on today's chain is called the cutover. It has no date yet and needs a vote of its own.",
          ],
        },
        {
          kind: "p",
          text: [
            "Until then, staking works as this page describes, and rewards go on. Under the plan, staking rewards end at the cutover, and today's chain stops 90 days later.",
          ],
        },
        {
          kind: "p",
          text: [
            "AKT itself can already be moved, in one direction only. Staked AKT can be moved too, but it comes out of staking first, which takes 21 days. Small amounts can't be moved for now, so check the limit before you unstake. Akash says it will be lowered again. AKT can't be staked on Solana today.",
          ],
        },
        {
          kind: "p",
          text: [
            "Some things are still open, such as how staking will work on Solana, and what happens to AKT that isn't moved within two years.",
          ],
        },
        {
          kind: "p",
          text: [
            "We read this on 26 December 2026, in ",
            { label: "the vote on the chain", href: "https://www.mintscan.io/akash/proposals/346" },
            " and ",
            { label: "Akash's report for November", href: "https://akash.network/blog/november-2026-at-akash/" },
            ".",
          ],
        },
      ],
    },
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
        RISKS_LINK,
      ],
    },
    {
      heading: "Leaving or switching",
      blocks: [
        {
          kind: "p",
          text: [
            "Plan for 21 days to unstake. You can't use that AKT in the meantime, and it earns nothing. You can call it off and return to the same validator, unless it has been locked out. Moving straight to a different validator has no wait, but you can only do it once every 21 days with the same stake.",
          ],
        },
        UNSTAKING_TIMES_LINK,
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
        HOW_TO_CHOOSE_LINK,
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
    { href: "/explore/validators?chain=akash", label: "See all Akash validators" },
    { href: "/staking/cosmos", label: "Staking ATOM on Cosmos Hub" },
    WHAT_IS_STAKING,
    WHAT_IS_A_VALIDATOR,
    FOR_VALIDATORS,
  ],
};

const CRONOS_POS: StakingChainPage = {
  slug: "cryptoorgchain",
  address: "cronos-pos",
  chainName: "Cronos POS",
  heading: "Staking CRO on Cronos POS: the 28-day wait and longer locks",
  description:
    "Unstaking CRO takes 28 days. A 1, 2 or 4-year lock adds its own time first, counted from the day you ask to leave. See what you could lose.",
  intro: [
    "There are two ways to stake CRO on Cronos POS, and the big difference is how you get out. Ordinary staking takes 28 days to leave. Locked staking takes at least a year.",
  ],
  sections: [
    {
      heading: "Ordinary staking",
      blocks: [
        {
          kind: "p",
          text: [
            "You pick a validator, one of the operators that run the chain, and stay as long as you like. Once you ask to unstake, your CRO is out of reach for 28 days and earns nothing.",
          ],
        },
        {
          kind: "p",
          text: [
            "Changing validators skips that wait. The CRO you moved then has to stay with the new one for 28 days before you can move it again.",
          ],
        },
        UNSTAKING_TIMES_LINK,
      ],
    },
    {
      heading: "Locked staking: 1, 2 or 4 years",
      blocks: [
        {
          kind: "p",
          text: [
            "You can also lock your CRO for 1, 2 or 4 years and get a bonus on top of the ordinary rewards. The chain's own guide calls this tiered staking.",
          ],
        },
        {
          kind: "p",
          text: [
            "The time doesn't count from the day you lock. It counts from the day you ask to leave. Say you choose one year and ask to leave after six months: you still have a full year to go. You can also start the countdown on the day you lock. Either way, you keep earning while it runs. If you cancel it and ask again later, the full time starts over.",
          ],
        },
        {
          kind: "p",
          text: [
            "When the time is up, the bonus stops. You can go back to ordinary staking at once. To send or sell your CRO, you need the 28 days as well, and then you have to take it out yourself. So with the longest lock, it takes four years and 28 days from the day you ask.",
          ],
        },
        {
          kind: "p",
          text: [
            "The bonus comes from a fund, and the fund can run short. If it can't cover what you're owed, you can't claim your rewards or leave the lock until it's refilled.",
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
              " if your validator approves two conflicting blocks for the same place in the chain. Blocks are batches of transactions. That validator is then shut out for good.",
            ],
            [
              { strong: "Rewards, but no CRO," },
              " if your validator goes offline. It has to sign at least half of the last 12,000 blocks. After that it's out for at least eight hours. You earn nothing until it returns, the bonus for locking included.",
            ],
          ],
        },
        {
          kind: "p",
          text: [
            "Some guides still say that being offline costs you part of your stake. The chain's setting for that is zero today. Locked CRO follows the same rules as the rest.",
          ],
        },
        {
          kind: "p",
          text: [
            "These are the chain's penalties. They aren't the only risk: the market value of CRO can rise or fall while it's locked.",
          ],
        },
        {
          kind: "p",
          text: [
            "Unstaking or changing validators doesn't wipe the slate clean. For the next 28 days, you can still lose CRO for something your old validator did while you were with it.",
          ],
        },
        RISKS_LINK,
      ],
    },
    {
      heading: "Who gets what",
      blocks: [
        {
          kind: "p",
          text: [
            "Rewards come from transaction fees, and from new CRO for as long as the chain creates it. 15% of both goes to the community pool. Stakers decide what happens to that money, and they have voted five times to destroy CRO from it for good. If the rest falls short of the chain's target, the same fund that pays the bonus makes up the difference.",
          ],
        },
        {
          kind: "p",
          text: [
            "Your validator keeps a share of your ordinary rewards, called its commission. It's at least 5% on this chain. It isn't taken from the bonus for locking.",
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
            "Look at the ceiling, the most a validator can ever charge. On Cronos POS some ceilings are 100%, and at that rate you'd get no ordinary rewards at all. Then check that the operator's own website lists the exact address you're about to use.",
          ],
        },
        HOW_TO_CHOOSE_LINK,
      ],
    },
  ],
  questions: [
    {
      question: "How long does it take to unstake CRO?",
      answer:
        "28 days with ordinary staking. If you chose a lock, its 1, 2 or 4 years come first, counted from the day you ask to leave.",
    },
    {
      question: "Is Cronos POS the same as Cronos?",
      answer:
        "No. They are two separate chains that both use CRO. This page is about Cronos POS, where you choose a validator to stake with. The other one, Cronos EVM, is built to work with Ethereum apps.",
    },
    {
      question: "Does this apply to CRO I stake with Crypto.com?",
      answer:
        "It depends on the product. Crypto.com's Onchain Wallet stakes on this chain, and you choose from validators it has approved. Its other products can have their own waits and rules, so read the terms shown there before you stake.",
    },
  ],
  next: [
    { href: "/explore/validators?chain=cryptoorgchain", label: "See all Cronos POS validators" },
    { href: "/staking/cosmos", label: "Staking ATOM on Cosmos Hub" },
    { href: "/unstaking-times", label: UNSTAKING_TIMES_LINK_LABEL },
    WHAT_IS_STAKING,
    FOR_VALIDATORS,
  ],
};

const POLKADOT: StakingChainPage = {
  slug: "polkadot",
  address: "polkadot",
  chainName: "Polkadot",
  heading: "Staking DOT on Polkadot: the 2-day wait and what changed",
  description:
    "Unstaking DOT now takes 1 to 2 days, not 28, and stakers aren't penalised. But Polkadot cut its active validators in November 2026. Are yours still in?",
  intro: [
    "Polkadot changed its staking rules in 2026, and many guides still describe the old ones. Unstaking now takes one to two days instead of 28. And under today's rules, you don't lose DOT when a validator misbehaves. The more likely problem is that you earn nothing without noticing.",
  ],
  sections: [
    {
      heading: "Two ways to stake",
      blocks: [
        {
          kind: "list",
          items: [
            [
              { strong: "Choose validators yourself." },
              " Validators are the operators that run the chain. You can pick up to 16. Each day, the chain decides which of them your DOT backs, and it's usually just one. There's a minimum stake, and it can change.",
            ],
            [
              { strong: "Join a pool." },
              " A pool puts many people's DOT together and picks the validators for everyone. You can start with much less.",
            ],
          ],
        },
        {
          kind: "p",
          text: [
            "Today the minimum is 250 DOT to choose validators yourself and 1 DOT to join a pool.",
          ],
        },
      ],
    },
    {
      heading: "When you earn nothing",
      blocks: [
        {
          kind: "p",
          text: [
            "Your DOT earns only while it backs an active validator. In November 2026, Polkadot cut the number of active places from 600 to 320, so many validators lost theirs. If none of your picks is active, your DOT is still yours, but it earns nothing until one of them is, or until you choose others.",
          ],
        },
        {
          kind: "p",
          text: [
            "A small stake can also miss out. The amount you need to earn rewards changes from day to day, and it isn't the same as the minimum to start.",
          ],
        },
        {
          kind: "p",
          text: [
            "Rewards have a deadline too. Someone has to send a transaction to pay them out, and anyone can. Many validators do it for their stakers. Rewards that nobody pays out within about 84 days are lost, or sooner if the validator quits. This covers pools as well, but rewards that have already reached your pool wait for you.",
          ],
        },
      ],
    },
    {
      heading: "Penalties",
      blocks: [
        {
          kind: "p",
          text: [
            "A validator that breaks the rules can lose part of its own DOT. Since July 2026, the people staking with it don't, whether they chose it themselves or joined a pool. There's one exception: you can still be penalised if you ran a validator yourself in the past 28 days or so. A vote could change these rules again.",
          ],
        },
        {
          kind: "p",
          text: [
            "These are the chain's penalties. They aren't the only risk: the market value of DOT can rise or fall while it's locked.",
          ],
        },
        RISKS_LINK,
      ],
    },
    {
      heading: "Getting your DOT back",
      blocks: [
        {
          kind: "p",
          text: [
            "Once you ask to unstake, your DOT stops earning. The wait is one to two days, depending on when in the day you ask. After that, you withdraw it yourself.",
          ],
        },
        { kind: "p", text: ["To change validators, you don't have to unstake. To change pools, you do."] },
        UNSTAKING_TIMES_LINK,
      ],
    },
    {
      heading: "Commission",
      blocks: [
        {
          kind: "p",
          text: [
            "Validators on Polkadot can't charge commission. A vote in June 2026 fixed it at 0% for all of them, so comparing rates no longer tells you anything.",
          ],
        },
        {
          kind: "p",
          text: [
            "Pools are different. They can still charge up to 10% of your rewards. Look at a pool's rate before you join.",
          ],
        },
      ],
    },
    {
      heading: "Comparing validators",
      blocks: [
        {
          kind: "p",
          text: [
            "With commission out of the picture, look at two things. Is the validator active today? And who runs it? Some operators run many validators, often under one name with a number after it. If all your picks belong to one operator, one problem there can affect them all.",
          ],
        },
        {
          kind: "p",
          text: ["Many validators on Polkadot have no name set. They show up as an address, on our list as well."],
        },
        HOW_TO_CHOOSE_LINK,
      ],
    },
  ],
  questions: [
    {
      question: "Why did my Polkadot staking rewards stop?",
      answer:
        "Often it's because none of the validators you picked is active. That got more likely in November 2026, when Polkadot went from 600 active places to 320. Your stake may also be too small to count that day, or nobody has paid out the rewards. Your staking app should show which of your validators are active.",
    },
    {
      question: "Why are my Polkadot rewards smaller than before?",
      answer:
        "Since March 2026, Polkadot has created less than half as much new DOT as before. A vote in June set how that's divided, and votes in November changed it. Today about 45% goes to people who stake, 12% to validators for the DOT they stake themselves, and the rest to a reserve.",
    },
    {
      question: "Why does my app still say 28 days?",
      answer:
        "It may not have been updated, or it's showing an unstake you started before 6 July 2026. Those kept the old 28 days. Validators themselves, and anyone who ran one recently, still wait 28 days.",
    },
  ],
  next: [
    // The list without a status shows every validator, not the active ones the words promise.
    { href: "/explore/validators?chain=polkadot&status=active", label: "See all active Polkadot validators" },
    { href: "/unstaking-times", label: UNSTAKING_TIMES_LINK_LABEL },
    WHAT_IS_STAKING,
    WHAT_IS_A_VALIDATOR,
    FOR_VALIDATORS,
  ],
};

const INJECTIVE: StakingChainPage = {
  slug: "injective",
  address: "injective",
  chainName: "Injective",
  heading: "Staking INJ on Injective: 21-day wait, and what you can lose",
  description:
    "Unstaking INJ takes 21 days. Most penalties on Injective are 0% today, but one can still cost you part of your stake. See which, and compare validators.",
  intro: [
    "Unstaking INJ takes 21 days. Before you stake, it's also worth knowing what happens when a validator does its job badly. On Injective, that depends on which job.",
  ],
  sections: [
    {
      heading: "What you could lose",
      blocks: [
        {
          kind: "p",
          text: [
            "Validators are the operators that run the chain. On Injective they have a second job: looking after a bridge, which moves tokens between Injective and Ethereum.",
          ],
        },
        {
          kind: "list",
          items: [
            [
              { strong: "If your validator neglects the bridge," },
              " you can lose 0.01% of your stake, one part in 10,000. That happens when it doesn't sign the bridge's messages in time, or signs a false one. The chain also locks it out, and you earn nothing until it returns. It can happen more than once.",
            ],
            [
              { strong: "If it goes offline," },
              " you lose rewards but no INJ. The limit is missing more than half of the last 100,000 blocks. Blocks are batches of transactions.",
            ],
            [
              { strong: "If it approves two conflicting blocks" },
              " for the same place in the chain, you don't lose INJ either, under today's rules. Many chains take 5% for that. The validator is locked out for good, though, so you earn nothing until you move.",
            ],
          ],
        },
        {
          kind: "p",
          text: ["The people who stake INJ can vote to change any of this. In 2024 they cut the bridge penalty from 0.1% to 0.01%."],
        },
        {
          kind: "p",
          text: [
            "These are the chain's penalties. They aren't the only risk: the market value of INJ can rise or fall while it's locked.",
          ],
        },
        {
          kind: "p",
          text: [
            "On 16 December 2026, 20 of the 43 active validators had at least one stake cut on record. Some of those cuts can be years old, and the chain doesn't record why they happened.",
          ],
        },
        RISKS_LINK,
      ],
    },
    {
      heading: "There are fewer places for validators now",
      blocks: [
        {
          kind: "p",
          text: [
            "Only 43 validators can be active at once. It was 60 until May 2025. Since then, stakers have voted it down three times: to 50, to 45 and, on 7 December 2026, to 43. If your validator loses its place, you stop earning until it gets back in or you move to another one.",
          ],
        },
        {
          kind: "p",
          text: [
            "Places go to the validators with the most stake, so the lower a validator ranks, the closer it is to losing its place.",
          ],
        },
      ],
    },
    {
      heading: "Getting your INJ back",
      blocks: [
        {
          kind: "p",
          text: [
            "When you unstake, your INJ stops earning and stays out of reach for 21 days. You can cancel during that time and go back to the same validator, unless it has been locked out.",
          ],
        },
        {
          kind: "p",
          text: [
            "You can also move to another validator without waiting. After that, you can't switch away from the new one for 21 days, but you can still unstake.",
          ],
        },
        UNSTAKING_TIMES_LINK,
      ],
    },
    {
      heading: "Who gets what",
      blocks: [
        {
          kind: "p",
          text: [
            "Rewards come from new INJ and from a share of the transaction fees. First, 5% goes to the community pool, a shared fund that stakers vote on how to spend. Then your validator takes its commission, the share of your rewards it keeps. The rest is yours, and it builds up until you claim it.",
          ],
        },
      ],
    },
    {
      heading: "Comparing validators",
      blocks: [
        {
          kind: "p",
          text: [
            "Commission is at least 5% here. On 16 December 2026, 20 of the 43 active validators charged that, and two charged 100%, which leaves nothing for the people staking with them. Check how high a rate can go too: 15 of the 43 are allowed to go to 100%.",
          ],
        },
        {
          kind: "p",
          text: [
            "Validators also vote on changes to the chain. If you don't vote on a proposal yourself and your validator does, your stake counts with its vote.",
          ],
        },
        HOW_TO_CHOOSE_LINK,
      ],
    },
  ],
  questions: [
    {
      question: "Does unstaking INJ take 7 days or 21?",
      answer: "21 days. That's the chain's own setting. At least one guide shows both numbers on the same page.",
    },
    {
      question: "What is Injective Hub?",
      // The address is text on purpose: a reader types it rather than follows it.
      answer:
        "It's the website that Injective's own documentation sends people to for staking INJ. The address it gives is injhub.com. Type it yourself instead of following an ad or a message, and never enter your recovery phrase on a website.",
    },
    {
      question: "Which Injective validator is the best one to stake with?",
      answer: [
        "We don't pick one for you. ",
        { label: "These seven checks", href: "/how-to-choose-a-validator" },
        " show what you can compare and where to find it.",
      ],
    },
  ],
  next: [
    { href: "/explore/validators?chain=injective", label: "See all Injective validators" },
    { href: "/unstaking-times", label: UNSTAKING_TIMES_LINK_LABEL },
    HOW_TO_CHOOSE,
    WHAT_IS_STAKING,
    WHAT_IS_A_VALIDATOR,
    FOR_VALIDATORS,
  ],
};

const NEAR: StakingChainPage = {
  slug: "near",
  address: "near",
  chainName: "NEAR",
  heading: "Staking on NEAR: how long unstaking takes, and what to check",
  description:
    "Unstaking NEAR takes about 21 to 28 hours, not the two or three days many guides give. See how moving validators works, and why to check the fee again.",
  intro: [
    "Unstaking NEAR takes about a day, much less than many guides say. NEAR doesn't take stake as a penalty today, so your choice of validator is mostly about what you earn.",
  ],
  sections: [
    {
      heading: "Getting your NEAR back",
      blocks: [
        { kind: "p", text: ["It takes two steps, and the second one is yours to do:"] },
        {
          kind: "list",
          ordered: true,
          items: [
            [{ strong: "Unstake." }, " Your NEAR stops earning, and a wait of about 21 to 28 hours begins."],
            [
              { strong: "Withdraw." },
              " When the wait is over, send the NEAR back to your account. Until you do, it stays with the validator and earns nothing.",
            ],
          ],
        },
        {
          kind: "p",
          text: [
            "NEAR measures time in epochs, which last about seven hours at today's speed. The wait is four epochs, counting the one you're in. Guides that give two or three days usually still count 12 hours for each.",
          ],
        },
        {
          kind: "p",
          text: [
            "Take care with a second request. If you unstake more from the same validator before you've withdrawn the first part, the wait starts again for all of it.",
          ],
        },
        {
          kind: "p",
          text: [
            "If you change your mind, you can stake the waiting NEAR again with the same validator. You don't have to withdraw it first.",
          ],
        },
        UNSTAKING_TIMES_LINK,
      ],
    },
    {
      heading: "Moving to another validator",
      blocks: [
        {
          kind: "p",
          text: [
            "There's no shortcut on NEAR. You unstake, wait, withdraw, and then stake with the new validator. Your NEAR earns nothing on the way, so it costs you about a day of rewards.",
          ],
        },
      ],
    },
    {
      heading: "Where your NEAR goes",
      blocks: [
        {
          kind: "p",
          text: [
            "Validators are the operators that run the network. On NEAR, each one has its own staking contract, a program that holds the coins of everyone staking with it. So staking means sending your NEAR to an exact address, usually one that ends in .poolv1.near or .pool.near. Check the whole address before you send, because the name at the front is chosen by whoever set it up.",
          ],
        },
        {
          kind: "p",
          text: [
            "With NEAR's standard contract, the operator can't withdraw what you staked. That promise doesn't cover contracts written by someone else.",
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
            "Not your stake, under today's rules: NEAR doesn't take it as a penalty. You can lose rewards, though. A validator that does too little of its work earns less or nothing, and NEAR can drop it from the active group. The operator can also pause staking, for maintenance for example. In either case you stop earning, but you can still unstake and withdraw.",
          ],
        },
        {
          kind: "p",
          text: ["Penalties aren't the only risk: the market value of NEAR can rise or fall while you wait."],
        },
        RISKS_LINK,
      ],
    },
    {
      heading: "Who gets what",
      blocks: [
        {
          kind: "p",
          text: [
            "Rewards come from new NEAR. One tenth goes to the network's treasury, a shared fund, and the rest is for validators and the people who stake with them. Your validator takes its commission, often called the fee. What's left is added to your stake by itself, so there's nothing to claim.",
          ],
        },
        {
          kind: "p",
          text: [
            "In November 2026, NEAR holders voted to create less new NEAR. That will lower rewards bit by bit over two years. It isn't in force yet: validators first have to adopt the change in an upgrade.",
          ],
        },
      ],
    },
    {
      heading: "Comparing validators",
      blocks: [
        {
          kind: "p",
          text: [
            "On 16 December 2026, 276 of the 318 active validators charged 10% or less, and the middle fee was 7%. At the other end, 24 charged 100%, which leaves nothing for the people staking with them.",
          ],
        },
        {
          kind: "p",
          text: [
            "The operator can change the fee at any time, to anything up to 100%. The standard contract sets no lower ceiling and gives no warning period. So a low fee today isn't a promise, and it's worth looking again after you've staked.",
          ],
        },
        HOW_TO_CHOOSE_LINK,
      ],
    },
  ],
  questions: [
    {
      question: "How long does it take to unstake NEAR on a Ledger?",
      answer:
        "About 21 to 28 hours, the same as anywhere else. The wait comes from the validator's staking contract, not from your wallet. An exchange can take longer, because it can add time of its own.",
    },
    {
      question: "Does NEAR have slashing?",
      answer:
        "No, not today. NEAR's documentation says it doesn't slash staked tokens. The idea is in NEAR's original design, so it could still come, and some guides describe it as if it were already there.",
    },
    {
      question: "Is there a minimum to stake NEAR?",
      answer:
        "NEAR's standard staking contract doesn't set one. Keep a little NEAR in your account, though: you need it to pay for transactions, and the network requires some for the data your account stores.",
    },
    {
      question: "What are the best NEAR validators?",
      answer: [
        "We don't pick any for you. ",
        { label: "These seven checks", href: "/how-to-choose-a-validator" },
        " show what you can compare and where to find it.",
      ],
    },
  ],
  next: [
    { href: "/explore/validators?chain=near&status=active", label: "See all active NEAR validators" },
    { href: "/unstaking-times", label: UNSTAKING_TIMES_LINK_LABEL },
    HOW_TO_CHOOSE,
    STAKING_RISKS_NEXT,
    WHAT_IS_STAKING,
    WHAT_IS_A_VALIDATOR,
    FOR_VALIDATORS,
  ],
};

const SOLANA: StakingChainPage = {
  slug: "solana",
  address: "solana",
  chainName: "Solana",
  heading: "Staking SOL on Solana: a one-day wait and two commissions",
  description:
    "Unstaking SOL usually takes up to about 26 hours now, not two or three days. See how moving validators works, and the second commission that's easy to miss.",
  intro: [
    "Unstaking SOL usually takes up to about 26 hours. Many guides still say two or three days, because Solana's periods used to be nearly twice as long. They were shortened in steps between August and early October 2026.",
  ],
  introMore: [
    [
      "You stake with a validator, one of the operators that run the network. Solana doesn't take stake as a penalty today, so which one you choose is mostly about what you earn. Part of that is easy to miss: validators can charge a second commission.",
    ],
  ],
  sections: [
    {
      heading: "Getting your SOL back",
      blocks: [
        { kind: "p", text: ["It takes two steps, and the second one is yours to do:"] },
        {
          kind: "list",
          ordered: true,
          items: [
            [{ strong: "Unstake." }, " Your SOL keeps earning until the current epoch ends, and then it's free."],
            [
              { strong: "Withdraw." },
              " Send it from your stake account back to your wallet. There's no deadline, but it earns nothing while it sits there.",
            ],
          ],
        },
        {
          kind: "p",
          text: [
            "Solana measures time in epochs, which last about 26 hours at today's speed. Ask early in an epoch and you wait about a day. Ask just before it ends and you wait minutes. Solana explorers, sites that show the network's public records, show how far the current epoch has got.",
          ],
        },
        {
          kind: "p",
          text: ["If very many people leave at once, it can take longer. No more than 9% of all staked SOL can leave in one epoch."],
        },
        {
          kind: "p",
          text: ["If you change your mind before the epoch ends, you can cancel and stay with the same validator."],
        },
        UNSTAKING_TIMES_LINK,
      ],
    },
    {
      heading: "Starting, and moving to another validator",
      blocks: [
        {
          kind: "p",
          text: [
            "A new stake needs at least 1 SOL. It starts to count when the next epoch begins, and the first rewards come when that epoch ends. So it can take up to about two days before you see any.",
          ],
        },
        {
          kind: "p",
          text: [
            "To move, you unstake, wait for the epoch to end, and then stake with the new validator. You don't have to withdraw in between. Your SOL misses at least one epoch on the way, so a move costs you about a day of rewards.",
          ],
        },
      ],
    },
    {
      heading: "Where your SOL goes",
      blocks: [
        {
          kind: "p",
          text: [
            "It goes into a stake account that you own. The validator can't take it or move it. Be careful before you approve anything that changes who can withdraw from that account. Whoever can withdraw controls the SOL.",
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
            "Not your stake, under today's rules: Solana doesn't take it as a penalty. You can lose rewards, though. A validator that misses votes earns less, and so do you. It also has to pay the network a fee for each epoch. If it can't, it sits that epoch out and you earn nothing.",
          ],
        },
        {
          kind: "p",
          text: [
            "If a validator hasn't voted for five epochs, anyone can unstake the SOL that's with it. It's still yours, but you'd have to stake it again.",
          ],
        },
        {
          kind: "p",
          text: ["Penalties aren't the only risk: the market value of SOL can rise or fall while it's staked."],
        },
        RISKS_LINK,
      ],
    },
    {
      heading: "The two commissions",
      blocks: [
        {
          kind: "p",
          text: ["Your rewards can come from two places, and a validator sets a separate commission for each:"],
        },
        {
          kind: "list",
          items: [
            [
              { strong: "New SOL." },
              " This is nearly all of it. The validator takes its ordinary commission, and the rest is added to your stake by itself.",
            ],
            [
              { strong: "Tips from traders," },
              " often called MEV rewards. Traders pay them to have their transactions handled first. The validator keeps a share, called the MEV commission or Jito commission. Your share lands in your stake account, but it earns nothing until you stake it.",
            ],
          ],
        },
        {
          kind: "p",
          text: [
            "In the epoch that ended on 16 December 2026, tips were only 2% to 3% of all rewards. So the ordinary commission matters much more. Still, 0% doesn't always mean you keep everything: of the 203 active validators that charged 0%, 24 kept part or all of the tips.",
          ],
        },
        {
          kind: "p",
          text: [
            "Validators also earn the fees on transactions. The network doesn't share those with you today, though an operator can choose to.",
          ],
        },
      ],
    },
    {
      heading: "Comparing validators",
      blocks: [
        {
          kind: "p",
          text: [
            "On 16 December 2026, 563 of the 634 active validators charged an ordinary commission of 10% or less, and the middle one was 5%. At the other end, 64 charged 100%. That leaves you none of the new SOL, unless the operator pays you some other way.",
          ],
        },
        {
          kind: "p",
          text: [
            "The operator can raise it at any time, up to 100%. But since June 2026, a change only counts after one to two epochs, which is one to two days. If you unstake before then, you normally don't pay the new rate. Nobody has to warn you, though, so it's worth looking again after you've staked. This delay doesn't cover the MEV commission.",
          ],
        },
        { kind: "p", text: ["Here's what to know when you use our pages:"] },
        {
          kind: "list",
          items: [
            [{ strong: "They show" }, " whether a validator is active, its ordinary commission and its rank by stake."],
            [
              { strong: "They don't show" },
              " the MEV commission yet, or any uptime figure for Solana. For the MEV commission, try a Solana explorer or the operator's own website.",
            ],
            [
              { strong: "A name isn't proof." },
              " On Solana, operators write their own. If two use the same name, we show part of the address next to each.",
            ],
            [
              { strong: "The address you stake to isn't the one we use." },
              " A Solana validator has two: you stake to its vote account, while the web address of our page ends with the last six characters of its identity, in lower case. Solana explorers show both, so you can match them there.",
            ],
          ],
        },
        HOW_TO_CHOOSE_LINK,
      ],
    },
  ],
  questions: [
    {
      question: "How long does it take to unstake Solana on Ledger or Phantom?",
      answer:
        "Usually up to about 26 hours, the same as anywhere else. The wait comes from the network, not from your wallet. After that, you withdraw the SOL yourself. An exchange can take longer, because it can add time of its own.",
    },
    {
      question: "Is there a minimum to stake Solana?",
      answer:
        "Yes, 1 SOL for each new stake since 18 June 2026. Smaller stakes from before that date still work. But if you unstake one, you can't cancel, or stake it again, until it holds at least 1 SOL. Staking through a pool or an exchange can have a different minimum.",
    },
    {
      question: "Does Solana have slashing?",
      answer:
        "No, not today. Slashing means taking stake as a penalty, and Solana's documentation says the network doesn't have it. It also says it could come in the future.",
    },
    {
      question: "What are the best Solana validators?",
      answer: [
        "We don't pick any for you. ",
        { label: "These seven checks", href: "/how-to-choose-a-validator" },
        " show what you can compare and where to find it.",
      ],
    },
  ],
  next: [
    { href: "/explore/validators?chain=solana&status=active", label: "See all active Solana validators" },
    { href: "/unstaking-times", label: UNSTAKING_TIMES_LINK_LABEL },
    HOW_TO_CHOOSE,
    STAKING_RISKS_NEXT,
    WHAT_IS_STAKING,
    WHAT_IS_A_VALIDATOR,
    FOR_VALIDATORS,
  ],
};

export const STAKING_CHAIN_PAGES: Readonly<Record<StakingChainSlug, StakingChainPage>> = {
  cosmos: COSMOS,
  osmosis: OSMOSIS,
  akash: AKASH,
  cryptoorgchain: CRONOS_POS,
  polkadot: POLKADOT,
  injective: INJECTIVE,
  near: NEAR,
  solana: SOLANA,
};

/** The page for a chain slug, or null for any chain without one. */
export function stakingChainPage(slug: string): StakingChainPage | null {
  return (STAKING_CHAIN_SLUGS as readonly string[]).includes(slug)
    ? STAKING_CHAIN_PAGES[slug as StakingChainSlug]
    : null;
}

/** The page served at /staking/<address>, or null. */
export function stakingPageAt(address: string): StakingChainPage | null {
  return Object.values(STAKING_CHAIN_PAGES).find((page) => page.address === address) ?? null;
}

export function stakingPagePath(page: StakingChainPage): Route {
  return `/staking/${page.address}` as Route;
}

/** Where the page lives, for a chain slug that has one; null otherwise. */
export function stakingPageHref(slug: string | null | undefined): Route | null {
  if (slug === null || slug === undefined) return null;
  const page = stakingChainPage(slug);
  return page === null ? null : stakingPagePath(page);
}

/** Where a chain's name in a table leads: its page, or its validators while it has none. */
export function chainPageOrListHref(slug: string): string {
  return stakingPageHref(slug) ?? `/explore/validators?chain=${slug}`;
}

/** The words on a link to a chain's page: short, as the chain's name. */
export function stakingPageLinkLabel(page: StakingChainPage): string {
  return `Staking on ${page.chainName}`;
}
