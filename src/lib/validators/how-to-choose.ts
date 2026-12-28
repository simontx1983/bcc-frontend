/**
 * The words of /how-to-choose-a-validator, and nothing else. It gives checks,
 * not picks: it names no validator and recommends no kind of one.
 *
 * RE-CHECK every three months: the Cosmos Hub figures, which carry their date.
 * Every month, with the staking pages: penalties and Polkadot's 0%. Whenever
 * the validator page changes: each "Where to look", which names its labels.
 */

import type { LongInline, LongPage, LongSection } from "@/lib/long-page";
import {
  STAKING_CHAIN_PAGES,
  STAKING_CHAIN_SLUGS,
  stakingPageHref,
  stakingPageLinkLabel,
  stakingPagePath,
} from "@/lib/staking/chain-pages";

export const HOW_TO_CHOOSE_PATH = "/how-to-choose-a-validator";

export const HOW_TO_CHOOSE_DESCRIPTION =
  "How to choose a validator before you stake: is it active, what does it charge, how high can that go, and is it the real one? See where to find each answer.";

const WHERE: LongInline = { em: "Where to look:" };

/** One check: its number and question, what it means, and where to look. */
function check(heading: string, meaning: readonly string[], where: readonly LongInline[]): LongSection {
  return {
    heading,
    blocks: [
      ...meaning.map((text) => ({ kind: "p" as const, text: [text] })),
      { kind: "p", text: [WHERE, " ", ...where] },
    ],
  };
}

/** The chains of one table row, each linking to its staking page when it has one. */
function chains(...named: readonly (readonly [string, string])[]): readonly LongInline[] {
  return named.flatMap(([slug, name], i) => {
    const href = stakingPageHref(slug);
    const part: LongInline = href === null ? name : { label: name, href };
    return i === 0 ? [part] : [", ", part];
  });
}

export const HOW_TO_CHOOSE: LongPage = {
  path: HOW_TO_CHOOSE_PATH,
  crumb: "How to choose a validator",
  heading: "How to choose a validator for staking: 7 checks",
  intro: [
    "Start with two questions: is the validator active, and what does it charge? Then make sure it's the real one. Most of the answers are public, and this page shows where to find them.",
  ],
  introMore: [
    [
      "Two things don't depend on your choice. The chain sets how long unstaking takes, and it sets the penalties. ",
      { label: "See the waiting times on 12 chains", href: "/unstaking-times" },
      ".",
    ],
  ],
  sections: [
    check(
      "1. Is it active?",
      [
        "A validator outside the active group usually earns nothing for the people staking with it. Sometimes the chain has locked it out for a while. Wallets and explorers call that \"jailed\".",
      ],
      [
        { strong: "Status" },
        ", under Facts on the validator's page. Status shows what we saw when we last checked. On Cosmos-type chains, \"Locked out\" means the chain had shut the validator out, for a while or for good. \"Inactive\" means it was outside the active group. You can also filter ",
        { label: "the list", href: "/explore/validators" },
        " to show only active validators. If the page says \"Unknown\", check in your wallet.",
      ],
    ),
    check(
      "2. What does it charge?",
      [
        "Commission is the validator's share of the rewards. At 5%, it keeps 5 of every 100 coins your stake earns. It isn't 5% of what you staked.",
        "The rate only means something next to others on the same chain. On Cosmos Hub, the lowest allowed is 5%. On 16 December 2026, 109 of the 180 active validators charged exactly that, and two charged 100%, which leaves nothing for the people staking with them. On Polkadot every validator charges 0%, so there's nothing to compare.",
      ],
      [{ strong: "Commission" }, ", under Facts. We don't show it for THORChain yet."],
    ),
    check(
      "3. How high could it go?",
      [
        "Today's rate can change after you stake. On Cosmos-type chains, each validator sets two limits when it starts: the highest rate it can ever charge, and the most it can add in one day. It can't change either one later. Some set the highest rate at 10%, others at 100%.",
      ],
      [
        "some of our pages give both limits in the introduction. For the rest, use a block explorer, a site that shows a chain's public records. They're often called \"max rate\" and \"max change rate\".",
      ],
    ),
    check(
      "4. Is it the real one?",
      [
        "Anyone can copy a name and a logo. The address is what counts. Find the operator's own website and see if it lists the address your wallet shows.",
      ],
      [
        "on Cosmos-type chains, the web address of our page ends with the last six characters of the validator's address. That helps you match the two, but it isn't proof, because another address can end the same way. Compare the full address with the operator's website before you stake.",
      ],
    ),
    check(
      "5. What's on its record?",
      [
        "Cosmos-type chains keep the date of a validator's latest lockout, and how many times the stake with it was cut. They don't record why. If you find nothing, that isn't proof it was never penalised: the records don't go back forever.",
      ],
      [
        "on Cosmos-type chains, the On-chain tab shows ",
        { strong: "Locked out now: Yes" },
        " if the validator was locked out when we last checked. If that line is missing, look at ",
        { strong: "Status" },
        " too. For the past, some of our pages list lockouts and cuts in the introduction. For the rest, try a block explorer. On THORChain, the On-chain tab shows ",
        { strong: "Slash points" },
        ". A node collects them for missed duties, and they cost it rewards.",
      ],
    ),
    check(
      "6. What does its rank tell you?",
      [
        "Only how much is staked with it. It isn't a score. A high rank means many coins are there, perhaps because an exchange put its customers' stake there. At the other end, a validator near the bottom of the active group can lose its place, and then your stake stops earning.",
      ],
      [{ strong: "Rank by stake" }, ", under Facts. It's ", { strong: "Rank by bond" }, " on THORChain."],
    ),
    check(
      "7. What do other people say?",
      ["Numbers don't show whether an operator answers questions or warns people before a change."],
      [
        "the ",
        { strong: "Reviews" },
        ", ",
        { strong: "Vouches" },
        " and ",
        { strong: "Announcements" },
        " tabs. Many pages are still empty, and an empty page says nothing good or bad about the validator. Nobody can pay for a better score.",
      ],
    ),
    {
      heading: "Should you use more than one?",
      blocks: [
        {
          kind: "p",
          text: [
            "On most chains you can split your stake. Then a lockout at one doesn't stop the rest earning, as long as different operators run them. It also means more to keep an eye on. Polkadot works differently: you name several, and the chain picks which one your stake backs.",
          ],
        },
      ],
    },
    {
      heading: "How it differs by chain",
      blocks: [
        {
          kind: "table",
          head: ["Chain", "What's different"],
          rows: [
            [
              chains(
                ["cosmos", "Cosmos Hub"],
                ["osmosis", "Osmosis"],
                ["akash", "Akash"],
                ["cryptoorgchain", "Cronos POS"],
                ["injective", "Injective"],
                ["juno", "Juno"],
                ["jackal", "Jackal"],
              ),
              "You can lose part of your stake when your validator breaks certain rules",
            ],
            [chains(["dungeon", "Dungeon Chain"]), "The same checks apply, but under today's rules no stake is taken"],
            [
              chains(["solana", "Solana"]),
              "An operator can raise its commission after you stake, up to 100%. A change takes about one to two days to count",
            ],
            [chains(["near", "NEAR"]), "Your coins go into the validator's staking contract, so the exact address matters even more"],
            [chains(["polkadot", "Polkadot"]), "Commission is 0% for all. What matters most is that at least one of your picks is active"],
            [chains(["thorchain", "THORChain"]), "You can't just pick one. The operator has to add you first"],
          ],
        },
      ],
    },
  ],
  questions: [
    {
      question: "Which validator should I stake with?",
      answer:
        "We don't pick one for you. Check that it's active, see what it charges and how high that can go, and make sure the address is the real one. After that, it depends on what matters to you.",
    },
    {
      question: "Is a validator with 0% commission better?",
      answer:
        "Not always. You keep more of the rewards today, but the rate can go up later. See how high it's allowed to go. On Polkadot, 0% is the rule for everyone.",
    },
    {
      question: "Can I change validators later?",
      answer:
        "Yes, on most chains. On Cosmos-type chains it takes effect at once, but you can't switch away from the new validator until a full waiting period has passed. On Solana and NEAR, you have to unstake first.",
    },
    {
      question: "How often should I check my validator?",
      answer: "There's no rule. The things that can change are its status and its commission, so those are the two to look at.",
    },
  ],
  next: [
    { href: "/explore/validators", label: "Find a validator" },
    ...STAKING_CHAIN_SLUGS.map((slug) => ({
      href: stakingPagePath(STAKING_CHAIN_PAGES[slug]),
      label: stakingPageLinkLabel(STAKING_CHAIN_PAGES[slug]),
    })),
    { href: "/unstaking-times", label: "How long does unstaking take?" },
    { href: "/what-is-staking", label: "What is staking?" },
    { href: "/what-is-a-validator", label: "What is a validator?" },
  ],
};
