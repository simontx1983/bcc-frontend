/**
 * Introductions for 671 validator pages, written by Blue Collar Crypto
 * from public records and approved by the project owner. The first nineteen
 * are here (2026-12-16; Cosmos Spaces and polkachu.com on Osmosis corrected
 * 2026-12-25, after Osmosis raised its lowest commission; Smart Stake on
 * Akash taken out 2026-12-27, when it shut down); the second twenty are in
 * `introductions-2.ts`, twenty for Solana in `introductions-3.ts`, eleven for
 * NEAR with nine more for Cosmos Hub in `introductions-4.ts` (facts read
 * 2026-12-25), twenty for five other chains in `introductions-5.ts`,
 * sixteen for Polkadot, Jackal, Dungeon Chain and Juno in
 * `introductions-6.ts` (facts read 2026-12-27), eighteen for Akash,
 * Cronos POS, Osmosis and Injective in `introductions-7.ts`, 115 for
 * Cosmos Hub in `introductions-8.ts`, `introductions-9.ts` and
 * `introductions-10.ts`, 42 for Injective and Osmosis in
 * `introductions-11.ts` (facts read 2026-12-28), 39 for Juno, Jackal,
 * Dungeon Chain and Cosmos Hub in `introductions-12.ts` (facts read
 * 2026-12-29 and 2026-12-30), 77 more for Solana in
 * `introductions-13.ts` (facts read 2026-12-30 and 2026-12-31) and
 * `introductions-14.ts` (facts read 2026-12-31), seventeen more for
 * Polkadot in `introductions-15.ts` (facts read 2026-12-31), eighteen more
 * for Solana in `introductions-16.ts` (facts read 2027-01-01), twenty
 * more for Solana in `introductions-17.ts` (facts read 2027-01-01),
 * eighteen more for NEAR in `introductions-18.ts`, thirty-one more for
 * Solana in `introductions-19.ts`, seventy more for NEAR in
 * `introductions-20.ts` and `introductions-22.ts`, nine more for Cronos POS
 * in `introductions-21.ts`, twenty-three for Solana, Cosmos Hub and Osmosis
 * in `introductions-23.ts`, twenty-eight more for Polkadot in
 * `introductions-24.ts`, twenty more for Solana in `introductions-25.ts`,
 * and eleven for Cronos POS, Cosmos Hub, Osmosis, Juno and Polkadot in
 * `introductions-27.ts` (facts read 2027-01-01).
 *
 * A page gets its introduction when ALL of these hold:
 *   - its path AND its current name are exactly the ones recorded here. The
 *     card never sends the operator address, so the address is kept as the
 *     record of who was written about (its last six characters end the
 *     path, in small letters). A renamed validator shows nothing until it
 *     is read again.
 *   - nobody has claimed the page.
 *   - the chain's record says the validator is active. Any other status
 *     shows the replacement text, on Solana, NEAR and Polkadot only where the
 *     entry carries its own (`closedParagraphs`); an unknown status shows
 *     neither.
 *
 * The texts name no live figure the server does not send, and nothing here
 * counts or compares anything (§A2). Don't reword a text here: the wording
 * is approved as it stands. A new figure needs a new reading of the record.
 */

import { cardChainLabel, cardChainSlug } from "@/components/cards/card-face-stats";
import type { IntroductionLinkRow } from "@/components/common/PageIntroduction";
import { decodeSafely } from "@/lib/format";
import type { LongQuestion } from "@/lib/long-page";
import { VALIDATOR_INTRODUCTIONS_2 } from "@/lib/validators/introductions-2";
import { VALIDATOR_INTRODUCTIONS_3 } from "@/lib/validators/introductions-3";
import { VALIDATOR_INTRODUCTIONS_4 } from "@/lib/validators/introductions-4";
import { VALIDATOR_INTRODUCTIONS_5 } from "@/lib/validators/introductions-5";
import { VALIDATOR_INTRODUCTIONS_6 } from "@/lib/validators/introductions-6";
import { VALIDATOR_INTRODUCTIONS_7 } from "@/lib/validators/introductions-7";
import { VALIDATOR_INTRODUCTIONS_8 } from "@/lib/validators/introductions-8";
import { VALIDATOR_INTRODUCTIONS_9 } from "@/lib/validators/introductions-9";
import { VALIDATOR_INTRODUCTIONS_10 } from "@/lib/validators/introductions-10";
import { VALIDATOR_INTRODUCTIONS_11 } from "@/lib/validators/introductions-11";
import { VALIDATOR_INTRODUCTIONS_12 } from "@/lib/validators/introductions-12";
import { VALIDATOR_INTRODUCTIONS_13 } from "@/lib/validators/introductions-13";
import { VALIDATOR_INTRODUCTIONS_14 } from "@/lib/validators/introductions-14";
import { VALIDATOR_INTRODUCTIONS_15 } from "@/lib/validators/introductions-15";
import { VALIDATOR_INTRODUCTIONS_16 } from "@/lib/validators/introductions-16";
import { VALIDATOR_INTRODUCTIONS_17 } from "@/lib/validators/introductions-17";
import { VALIDATOR_INTRODUCTIONS_18 } from "@/lib/validators/introductions-18";
import { VALIDATOR_INTRODUCTIONS_19 } from "@/lib/validators/introductions-19";
import { VALIDATOR_INTRODUCTIONS_20 } from "@/lib/validators/introductions-20";
import { VALIDATOR_INTRODUCTIONS_21 } from "@/lib/validators/introductions-21";
import { VALIDATOR_INTRODUCTIONS_22 } from "@/lib/validators/introductions-22";
import { VALIDATOR_INTRODUCTIONS_23 } from "@/lib/validators/introductions-23";
import { VALIDATOR_INTRODUCTIONS_24 } from "@/lib/validators/introductions-24";
import { VALIDATOR_INTRODUCTIONS_25 } from "@/lib/validators/introductions-25";
import { VALIDATOR_INTRODUCTIONS_27 } from "@/lib/validators/introductions-27";
import type { Card } from "@/lib/api/types";

/** Shown with every introduction and with the text that replaces one. */
const byline = (written: string) =>
  `Written by Blue Collar Crypto from public records, ${written}. The operator didn't write or check it.`;

/**
 * Turn on when the "Lockouts and stake cuts" block is on the validator page.
 * It says from live data what `recordSentence` says by hand, so those
 * sentences stop showing (they can then be deleted).
 */
export const LOCKOUTS_BLOCK_IS_LIVE: boolean = false;

export interface IntroductionQuestion extends LongQuestion {
  /** Words only: `{commission}` is filled into the string. */
  readonly answer: string;
  /** In `answer`, `{commission}` is the card's commission; without one the question is left out. */
  readonly onlyAtRankOne?: boolean;
  /** Points to the chain's record: shown only beside `recordSentence` or the block. */
  readonly needsRecord?: boolean;
}

export interface ValidatorIntroductionEntry {
  readonly path: string;
  readonly operatorAddress: string;
  /** The on-chain name, exactly as the card sends it. */
  readonly name: string;
  /** The name as the texts write it. */
  readonly shortName: string;
  /** The day its facts were read, as the byline shows it. It moves only when every fact was read again. */
  readonly written: string;
  /**
   * The day the page's words last changed on the live site, YYYY-MM-DD, for
   * the sitemap (lib/seo/text-dates). A new reading of the same words doesn't
   * move it; a changed word does, and a test asks for it.
   */
  readonly changed: string;
  readonly title: string;
  /**
   * Set only where every figure in the approved description is one the
   * server sends; `{commission}` is the card's commission. Where it is not
   * set, the page keeps the standard description.
   */
  readonly description?: string;
  readonly paragraphs: readonly { readonly text: string; readonly onlyAtFullCommission?: boolean }[];
  /**
   * A past lockout or stake cut, read from the chain by hand: the last
   * paragraph while the introduction shows. Hide it (delete the field) if
   * the record changes and until the sentence is corrected.
   */
  readonly recordSentence?: string;
  readonly questions: readonly IntroductionQuestion[];
  readonly links: readonly IntroductionLinkRow[];
  /** This validator's own text for when it is no longer active. */
  readonly closedParagraphs?: readonly string[];
  /** It is closing, so the claim box offers no private group (project owner, 2026-12-16). */
  readonly noGroupOffer?: true;
  /**
   * The whole text rests on a commission of 100%. At any other rate, or an
   * unknown one, the page keeps its standard title and description and shows
   * no introduction until the text is read again.
   */
  readonly onlyAtFullCommission?: true;
}

/** The first twenty, all read on one day, and changed on it unless an entry says otherwise. */
const FIRST: readonly (Omit<ValidatorIntroductionEntry, "written" | "changed"> & { readonly changed?: string })[] = [
  {
    path: "/v/polkachu-com-cosmos-qeemx8",
    operatorAddress: "cosmosvaloper1gp957czryfgyvxwn3tfnyy2f0t9g2p4pqeemx8",
    name: "polkachu.com",
    shortName: "polkachu.com",
    title: "polkachu.com: Cosmos Hub validator commission and rank",
    paragraphs: [
      { text: "polkachu.com can't charge more than 10% commission on Cosmos Hub. An operator fixes that ceiling when it creates a validator, and can't raise it later. It can add one percentage point a day at most, so it can't jump straight to the ceiling. The operator is also known as Polkachu. It publishes chain snapshots and public connection points for people who run their own Cosmos Hub nodes." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 29 June 2026.",
    questions: [
      {
        question: "Is this the same Polkachu that publishes chain snapshots?",
        answer: "Yes. Polkachu keeps a public file of its validator addresses, and this one is in it. It ends in qeemx8.",
      },
      {
        question: "Could polkachu.com raise its commission after I stake?",
        answer: "Yes, up to 10%. You can see the current rate on this page at any time.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/polkachu-com-osmosis-hpkatp", text: "polkachu.com on Osmosis" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/polkachu-com-osmosis-hpkatp",
    operatorAddress: "osmovaloper1gp957czryfgyvxwn3tfnyy2f0t9g2p4phpkatp",
    name: "polkachu.com",
    shortName: "polkachu.com",
    changed: "2026-12-25",
    title: "polkachu.com: Osmosis validator commission and rank",
    paragraphs: [
      { text: "This validator's commission is capped at 10%. On 25 December 2026, that was also the lowest rate Osmosis allowed, so it couldn't go up or down. You may know the operator as Polkachu. Its public address file lists this validator, the one ending in hpkatp." },
    ],
    questions: [
      {
        question: "Is this the same operator as polkachu.com on Cosmos Hub?",
        answer: "Yes. The same public file lists both addresses.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/polkachu-com-cosmos-qeemx8", text: "polkachu.com on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/everstake-cosmos-6eete3",
    operatorAddress: "cosmosvaloper1tflk30mq5vgqjdly92kkhhq3raev2hnz6eete3",
    name: "Everstake",
    shortName: "Everstake",
    title: "Everstake: Cosmos Hub validator commission and rank",
    paragraphs: [
      { text: "Everstake could raise its commission here to 20%, by up to one point a day. Names are easy to copy on a blockchain. Everstake's own website lists this validator's address, which ends in 6eete3." },
    ],
    questions: [
      {
        question: "Is this the real Everstake?",
        answer: "Yes, if the address matches. Compare the full address in your wallet with the one on Everstake's own Cosmos page before you stake.",
      },
      {
        question: "Is Everstake safe?",
        answer: "We can't promise that about any validator. The chain can cut the stake behind a validator that breaks its rules, and that includes yours. Whether an operator makes up for that is in its own terms, so read those first.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { lead: "Also listed under this name: ", links: [{ href: "/v/everstake-injective-lgpp24", text: "Everstake on Injective" }] },
      { lead: "Also listed under this name: ", links: [{ href: "/v/everstake-near-1near", text: "everstake on NEAR Protocol" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/keplr-osmosis-khr3rs",
    operatorAddress: "osmovaloper130r77dtdgz3yjyyskhrr3j2c90aqezugkhr3rs",
    name: "Keplr",
    shortName: "Keplr",
    changed: "2027-01-01",
    title: "Keplr: Osmosis validator commission and rank",
    paragraphs: [
      { text: "This page is about a validator on Osmosis named Keplr. It isn't the Keplr wallet. You can use the wallet and stake with a different validator. Its commission on Osmosis can't go above 20%, and any increase is limited to one point a day. Keplr, the company behind the wallet, says on its website that it also runs validators. This validator's profile points to that website, and it uses the same identity code as the Cosmos Hub validator Keplr links to. Keplr's web wallet counts this Osmosis address, which ends in khr3rs, among Keplr's own validators." },
      { text: "In November 2026, some Keplr wallets made with a Google or Apple login were hit by theft. We found no report that this validator was affected." },
    ],
    questions: [
      {
        question: "Do I have to stake with Keplr if I use the Keplr wallet?",
        answer: "No. The wallet is a tool for staking. Who you stake with is a separate choice.",
      },
      {
        question: "Was this validator affected by the Keplr wallet thefts in November 2026?",
        answer: "We found no report that it was. The thefts hit some Keplr wallets made with a Google or Apple login. Keplr says the cause was a flaw at Web3Auth, the company that ran that login, and that wallets made with a recovery phrase or a hardware wallet weren't affected. It paused the Google and Apple login.",
      },
      {
        question: "What does ranking 1st mean?",
        answer: "That more is staked with this validator than with any other active one on Osmosis. It isn't a rating, from the chain or from us.",
        onlyAtRankOne: true,
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { lead: "Also listed under this name: ", links: [{ href: "/v/keplr-cosmos-fp9md2", text: "Keplr on Cosmos Hub" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/0base-vc-akash-cyw7r4",
    operatorAddress: "akashvaloper1n3mhyp9fvcmuu8l0q8qvjy07x0rql8q4cyw7r4",
    name: "0base.vc",
    shortName: "0base.vc",
    changed: "2026-12-31",
    title: "0base.vc: Akash validator commission and rank",
    paragraphs: [
      { text: "0base.vc shares free monitoring software for people who run validators. Its GitHub page gives Seoul as its location, and we found little else about who runs it. A public file under its name lists this address, which ends in cyw7r4. Its commission on Akash can rise by up to one point a day, to 20% at most." },
    ],
    questions: [
      {
        question: "Does 0base.vc's low rank mean lower staking rewards?",
        answer: "Not by itself. Akash shares rewards by how much is staked, so the rank doesn't change the rate. The commission does.",
      },
      {
        question: "Is 0base.vc on other chains?",
        answer: "Yes. The same public file lists validators on Cosmos Hub and Juno, and both have a page here.",
      },
    ],
    links: [
      { lead: "Also listed under this name: 0base.vc on ", links: [{ href: "/v/0base-vc-cosmos-6fe2xk", text: "Cosmos Hub" }, { href: "/v/0base-vc-juno-kjctkq", text: "Juno" }] },
      { links: [{ href: "/explore/validators?chain=akash", text: "All Akash validators" }] },
      { links: [{ href: "/staking/akash", text: "Staking on Akash" }] },
    ],
  },
  {
    path: "/v/allnodes-cosmos-3vp77d",
    operatorAddress: "cosmosvaloper1n229vhepft6wnkt5tjpwmxdmcnfz55jv3vp77d",
    name: "Allnodes",
    shortName: "Allnodes",
    changed: "2026-12-31",
    title: "Allnodes: Cosmos Hub validator commission and rank",
    paragraphs: [
      { text: "Allnodes hosts nodes for people who want to run their own. Its public address file lists this validator, ending in 3vp77d. The commission here can go up to 100%, the highest ceiling there is, but Allnodes can't add more than one point a day. At 100%, the people staking would get none of the rewards." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 3 March 2021. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "Is Allnodes safe to stake with?",
        answer: "That isn't something we can answer for you. What this page shows is how far its commission can go, and any lockouts or stake cuts on the chain's record.",
        needsRecord: true,
      },
      {
        question: "Is this the real Allnodes validator?",
        answer: "Its public address file says so. Check that the address in your wallet ends in 3vp77d, then compare the rest.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { lead: "Also listed under this name: Allnodes on ", links: [{ href: "/v/allnodes-osmosis-dulz7n", text: "Osmosis" }, { href: "/v/allnodes-injective-7qm6rm", text: "Injective" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/crosnest-cosmos-ujp9wv",
    operatorAddress: "cosmosvaloper12635uurm2zqmutt32kx86ysyh4lv0q9hujp9wv",
    name: "Crosnest",
    shortName: "Crosnest",
    title: "Crosnest (…ujp9wv): Cosmos Hub validator commission and rank",
    description: "Two Cosmos Hub validators are called Crosnest. This one ends in ujp9wv, takes {commission} commission and can go up to 20%. See how the other one differs.",
    paragraphs: [
      { text: "Two validators on Cosmos Hub are called Crosnest. This page is about the one whose address ends in ujp9wv. The other ends in awxaag. Their limits differ. This one can go up to 20%, by as much as five points a day. The other stops at 10% and can't add more than one point a day. Both carry the same identity code, and the operator's public address file has listed each of them: the other one before, this one now. We found no explanation of why there are two." },
    ],
    questions: [
      {
        question: "Which Crosnest validator is my ATOM with?",
        answer: "Look at the address in your wallet. If it ends in ujp9wv, it's this one. If it ends in awxaag, it's the other.",
      },
      {
        question: "Do I have to move from one to the other?",
        answer: "We found no public notice from Crosnest asking people to.",
      },
    ],
    links: [
      { links: [{ href: "/v/crosnest-cosmos-awxaag", text: "The other Crosnest on Cosmos Hub" }] },
      { lead: "Also listed under this name: Crosnest on ", links: [{ href: "/v/crosnest-osmosis-05lk04", text: "Osmosis" }, { href: "/v/crosnest-juno-ak38wz", text: "Juno" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/eco-stake-🌱-restake-app-juno-dmwtrt",
    operatorAddress: "junovaloper19ur8r2l25qhsy9xvej5zgpuc5cpn6syydmwtrt",
    name: "ECO Stake 🌱 | REStake.app",
    shortName: "ECO Stake",
    title: "ECO Stake | REStake.app: Juno validator commission and rank",
    paragraphs: [
      { text: "ECO Stake built REStake, a tool that lets a validator restake your rewards for you, if you give it permission. This page is about ECO Stake's own validator on Juno. Its commission ceiling is 10%, and the most it can add in a day is one point. To tell this validator from a copy, look for an address ending in dmwtrt. That's the one in ECO Stake's public address file." },
    ],
    questions: [
      {
        question: "Do I have to stake with ECO Stake to use REStake?",
        answer: "No. Other operators can join it. Its documentation explains how.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=juno", text: "All Juno validators" }] },
      { lead: "Also listed under this name: ECO Stake on ", links: [{ href: "/v/eco-stake-🌱-restake-app-osmosis-6m2n5t", text: "Osmosis" }, { href: "/v/eco-stake-🌱-restake-app-cosmos-pyd0gq", text: "Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/cosmos-spaces-☮️💜⚛️-osmosis-2gvyaa",
    operatorAddress: "osmovaloper1t48236ajss9wswamwll4nj7up2gqdns52gvyaa",
    name: "Cosmos Spaces ☮️💜⚛️",
    shortName: "Cosmos Spaces",
    changed: "2026-12-25",
    title: "Cosmos Spaces: Osmosis validator commission and rank",
    paragraphs: [
      { text: "Cosmos Spaces charged 10% commission on Osmosis when we checked on 25 December 2026. It couldn't go lower or higher: 10% was the least the chain allowed, and also this validator's own ceiling. The team started out hosting audio chats on Twitter, and its website lists this validator, which ends in 2gvyaa." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 13 February 2025.",
    questions: [
      {
        question: "Could Cosmos Spaces ever charge more than 10% on Osmosis?",
        answer: "Only if the chain changes its rules. That happened in December 2026: the lowest rate on Osmosis went from 5% to 10%, and this validator's ceiling went up with it.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { lead: "Also listed under this name: ", links: [{ href: "/v/cosmos-spaces-cosmos-qheh26", text: "Cosmos Spaces on Cosmos Hub" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/kraken01-cosmos-e0meuw",
    operatorAddress: "cosmosvaloper1we6knm8qartmmh2r0qfpsz6pq0s7emv3e0meuw",
    name: "Kraken Decommissioning node, re-delegate to another node",
    shortName: "Kraken",
    noGroupOffer: true,
    title: "Kraken decommissioning node: Cosmos Hub validator",
    description: "This Cosmos Hub validator's own record says it's closing and names Kraken03. See what happens to ATOM still staked here, and how switching works.",
    paragraphs: [
      { text: "This validator is closing. Its name on Cosmos Hub now reads \"Kraken Decommissioning node, re-delegate to another node\". Its record says \"Decommissioning. Re-delegate to Kraken03\" and gives Kraken03's full address. Neither gives a date." },
      { text: "If you have ATOM staked here, you can move it to Kraken03 or any other validator. Switching takes effect at once, but that stake then can't be moved again for 21 days. You can also unstake, which takes 21 days and earns nothing while you wait." },
      { text: "ATOM that's still here when the validator stops earns nothing until you move it. If the validator is offline for too long while it's still in the active group, the chain can also take 0.01% of the stake behind it." },
      { text: "Both validators carry Kraken's name, website and identity code. We didn't find either address on Kraken's own site." },
    ],
    questions: [
      {
        question: "Do I have to move to Kraken03?",
        answer: "No. The record suggests it, but the chain lets you switch to any validator.",
      },
      {
        question: "Does this affect ATOM staked in my Kraken account?",
        answer: "This page is about staking from your own wallet. Kraken can tell you where ATOM in your account is staked.",
      },
    ],
    links: [
      { links: [{ href: "/v/kraken03-cosmos-a6fas9", text: "Kraken03 on Cosmos Hub, named in this validator's record" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
    closedParagraphs: [
      "This validator is no longer active on Cosmos Hub, so ATOM staked here earns nothing. Before it stopped, its record said \"Decommissioning. Re-delegate to Kraken03\" and gave that validator's full address.",
      "Your ATOM is still yours. You can switch to another validator with no wait. You can also unstake, but that takes the usual 21 days, even though this validator has stopped.",
    ],
  },
  {
    path: "/v/coinbase01-cosmos-wvh5ne",
    operatorAddress: "cosmosvaloper10sjr8xv2yr83agmzw7acf6xxqrw8e3q6wvh5ne",
    name: "Coinbase01",
    shortName: "Coinbase01",
    changed: "2026-12-31",
    title: "Coinbase01: Cosmos Hub validator commission and rank",
    paragraphs: [
      { text: "Coinbase01 is one of three active validators on Cosmos Hub with Coinbase in their name. All three share the same identity code and website. This one ends in wvh5ne. Its commission can go as high as 100%, and it can get there in one change." },
      { text: "Coinbase's developer guide to staking ATOM from a self-custody wallet names another one: Coinbase02, whose address ends in 007nrl. That's also the only one of the three whose address we found on Coinbase's site." },
    ],
    questions: [
      {
        question: "Is staking with Coinbase01 the same as staking ATOM in the Coinbase app?",
        answer: "No. This page covers staking from your own wallet. In the app, Coinbase takes its own commission, and its fee page gives 35% as the standard rate for ATOM.",
      },
      {
        question: "Can I move from Coinbase01 to Coinbase02?",
        answer: "Yes, if you staked from your own wallet. Switching between validators takes effect at once, but the same stake then can't move again for 21 days.",
      },
    ],
    links: [
      { links: [{ href: "/v/coinbase02-cosmos-007nrl", text: "Coinbase02, the one in Coinbase's guide" }] },
      { links: [{ href: "/v/coinbase03-cosmos-5dw7sg", text: "Coinbase03 on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/upbit-staking-cosmos-wdgw30",
    operatorAddress: "cosmosvaloper1x8efhljzvs52u5xa6m7crcwes7v9u0nlwdgw30",
    name: "Upbit Staking",
    shortName: "Upbit Staking",
    changed: "2026-12-31",
    title: "Upbit Staking: Cosmos Hub validator commission and rank",
    paragraphs: [
      { text: "Upbit Staking gives the website of Upbit, a crypto exchange in South Korea, and has the same identity code as Upbit Staking on Cronos POS. We didn't find this address, which ends in wdgw30, on Upbit's site." },
      { text: "It takes 100% commission on Cosmos Hub. If you stake with it directly, from your own wallet, you get none of the rewards. You still carry the risk: if the validator breaks the chain's rules, part of your stake can be taken.", onlyAtFullCommission: true },
    ],
    questions: [
      {
        question: "How do I know if I staked with it directly?",
        answer: "You did if you picked Upbit Staking in a wallet such as Keplr. If you used the staking service in your Upbit account, Upbit did the staking for you.",
      },
      {
        question: "What about coins I stake through Upbit's own service?",
        answer: "Upbit says those go to validators it runs, and that it keeps 10% of the rewards and pays out the rest.",
      },
      {
        question: "I've staked with it directly. What can I do?",
        answer: "You can switch to another validator at once, or unstake, which takes 21 days.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
      { lead: "Also listed under this name: ", links: [{ href: "/v/upbit-staking-cryptoorgchain-5adhpx", text: "Upbit Staking on Cronos POS" }] },
    ],
  },
  {
    path: "/v/figment-cryptoorgchain-4sr32t",
    operatorAddress: "crocncl1eq8z0hxuyt2rggqrcp8w0nwj4jru078d4sr32t",
    name: "Figment",
    shortName: "Figment",
    changed: "2026-12-31",
    title: "Figment: Cronos POS validator commission and rank",
    paragraphs: [
      { text: "Figment lists this validator in its documentation, with an address ending in 4sr32t. It sets a separate rate on each chain. Here it can raise its commission to 100%, and one change is enough to get there. At 100%, the people staking would get no rewards." },
      { text: "On Ethereum, not on Cronos POS, a mistake in Figment's code sent some rewards to the wrong place for about nine hours in November 2024. Figment then sent them on to Lido, the service they belonged to." },
    ],
    questions: [
      {
        question: "What is Figment's staking fee?",
        answer: "On this validator, it's {commission} of your rewards. Figment sets a separate rate on each chain. An app that stakes with Figment for you may add its own fee.",
      },
      {
        question: "Has Figment reported a problem with staking rewards?",
        answer: "Yes, on Ethereum. In November 2024, a mistake in its code sent some rewards to the wrong place for about nine hours. They belonged to Lido, a service that stakes through Figment and others. Figment says it fixed the mistake, sent the rewards on to Lido and added more checks.",
      },
      {
        question: "How long does it take to unstake CRO on Cronos POS?",
        answer: "28 days with ordinary staking, whichever validator you use. If you locked your CRO for 1, 2 or 4 years, that time comes first. It starts when you ask to leave.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { lead: "Also run by Figment: ", links: [{ href: "/v/figment-cosmos-dn6m9d", text: "Cosmos Hub" }, { href: "/v/figment-injective-rtschp", text: "Injective" }] },
    ],
  },
  {
    path: "/v/posthuman-🧬-stakedrop-osmosis-fpaeam",
    operatorAddress: "osmovaloper1e8238v24qccht9mqc2w0r4luq462yxttfpaeam",
    name: "POSTHUMAN 🧬 StakeDrop",
    shortName: "POSTHUMAN",
    title: "POSTHUMAN StakeDrop: Osmosis validator commission and rank",
    paragraphs: [
      { text: "POSTHUMAN's commission on Osmosis can rise by up to ten points in a day, until it reaches 20%. On Cosmos Hub, Akash, Juno and Dungeon Chain, it can add only one." },
      { text: "\"StakeDrop\" in its name is its own programme. POSTHUMAN says people who stake with it can qualify for rewards in its own token, PHMN, handed out twice a quarter, and its staking page marks Osmosis as one of the chains included. PHMN comes from POSTHUMAN, not from Osmosis." },
      { text: "The same page lists this validator's address, which ends in fpaeam." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 21 October 2025.",
    questions: [
      {
        question: "Does StakeDrop cover every chain POSTHUMAN is on?",
        answer: "Not according to its staking page. Cosmos Hub, Osmosis, Akash and Dungeon Chain are marked, and Juno isn't.",
      },
      {
        question: "How would I know if POSTHUMAN raised its rate on Osmosis?",
        answer: "The rate on this page comes from the chain. The chain allows one change a day at most.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { lead: "Also run by POSTHUMAN: ", links: [{ href: "/v/posthuman-🧬-stakedrop-cosmos-rv8puv", text: "Cosmos Hub" }, { href: "/v/posthuman-🧬-stakedrop-juno-jzn7qt", text: "Juno" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/kiln-cosmos-mkeqee",
    operatorAddress: "cosmosvaloper15gyzcp2kas2yntv9k3p0zm4k8y6e89ecmkeqee",
    name: "Kiln",
    shortName: "Kiln",
    changed: "2027-01-01",
    title: "Kiln: Cosmos Hub validator commission and rank",
    paragraphs: [
      { text: "Kiln has had two validators on Cosmos Hub. This is the current one, and its address ends in mkeqee. The old one ends in vwdul2 and is now named \"Kiln (legacy - shutdown 30/04)\". It stopped in 2026, so ATOM staked there earns nothing." },
      { text: "Kiln's documentation lists both and marks the old one as legacy. But the ATOM staking guide on Kiln's main website still links to the old one." },
      { text: "This one's commission can go up to 20%, by one point a day at most." },
      { text: "In September 2025, Kiln found that someone had broken into its systems. It says the attacker altered a service that prepares staking transactions, and one customer, the company SwissBorg, signed a harmful one and lost Solana. Kiln's posts don't mention Cosmos Hub. They say each service went through a security review before it came back." },
    ],
    questions: [
      {
        question: "My ATOM is with the old Kiln validator. What can I do?",
        answer: "It's still yours. You can switch it to this validator or any other with no wait. You can also unstake it, but that takes the usual 21 days, even though the old one has stopped.",
      },
      {
        question: "Did the 2025 break-in affect this validator?",
        answer: "Kiln's posts don't mention Cosmos Hub. The loss they report was one customer's Solana. When it shut down validators as a precaution, it said that step concerned its Ethereum ones only.",
      },
      {
        question: "I stake ATOM through an app that uses Kiln. Is it with this validator?",
        answer: "It may not be. Look for the validator's address in the app, and compare it with the one on this page.",
      },
    ],
    links: [
      { links: [{ href: "/v/kiln-legacy-shutdown-30-04-cosmos-vwdul2", text: "The old Kiln validator, now stopped" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { lead: "Also run by Kiln: ", links: [{ href: "/v/kiln-injective-we9fx2", text: "Injective" }, { href: "/v/kiln-cryptoorgchain-3nwd3r", text: "Cronos POS" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/lavender-five-nodes-🐝-injective-g3jckk",
    operatorAddress: "injvaloper155yk4wfn0xqye80exlsr6hu4qdfsvsgwg3jckk",
    name: "Lavender.Five Nodes 🐝",
    shortName: "Lavender.Five Nodes",
    title: "Lavender.Five Nodes: Injective validator commission and rank",
    paragraphs: [
      { text: "Lavender.Five Nodes can't take more than 10% commission on Injective. Getting there could be quick: one increase can add five points. It has the same limits on Cosmos Hub, Osmosis and Akash, and its website lists all four validators. The Injective one ends in g3jckk." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 3 February 2023. It also shows five stake cuts, the largest 0.1%.",
    questions: [
      {
        question: "Is this the same Lavender.Five Nodes as on Cosmos Hub, Osmosis and Akash?",
        answer: "Yes. The operator's own website lists all four addresses.",
      },
      {
        question: "How long does it take to unstake INJ?",
        answer: "21 days with any validator, because Injective sets the wait.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { lead: "Also run by Lavender.Five Nodes: ", links: [{ href: "/v/lavender-five-nodes-🐝-osmosis-r5e57n", text: "Osmosis" }, { href: "/v/lavender-five-nodes-🐝-cosmos-fd832j", text: "Cosmos Hub" }, { href: "/v/lavender-five-nodes-🐝-akash-tqs903", text: "Akash" }] },
    ],
  },
  {
    path: "/v/the_cybernetics-juno-nwfhd8",
    operatorAddress: "junovaloper1yfx5x9cs3nvncprlw0kuw2cgs9qq38uqnwfhd8",
    name: "The_Cybernetics",
    shortName: "The_Cybernetics",
    changed: "2026-12-31",
    title: "The_Cybernetics: Juno validator commission and rank",
    paragraphs: [
      { text: "The_Cybernetics is a name you'll find on three networks: Juno, Osmosis and Cosmos Hub. All three validators give the website thecybernetics.org, which calls itself a \"Group of Investors\". We didn't find this address, which ends in nwfhd8, on an operator site or in a public address file." },
      { text: "On Juno it's allowed to take as much as 50% commission, adding up to five points a day. The ceilings of the other two are lower: 20% on Osmosis and 10% on Cosmos Hub." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 11 August 2024. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "What would a 50% commission mean for me?",
        answer: "Half of the rewards your stake earns would go to the validator. Commission is never taken from the JUNO you staked.",
      },
      {
        question: "Is it the same operator as The_Cybernetics on Osmosis and Cosmos Hub?",
        answer: "We can't confirm it. All three use the same name, website and identity code, but an operator fills those in itself.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=juno", text: "All Juno validators" }] },
      { lead: "Also listed under this name: The_Cybernetics on ", links: [{ href: "/v/the_cybernetics-osmosis-m5jcd7", text: "Osmosis" }, { href: "/v/the_cybernetics-cosmos-c9cjq3", text: "Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/stakecito-akash-8v8c3u",
    operatorAddress: "akashvaloper1qe8uuf5x69c526h4nzxwv4ltftr73v7q8v8c3u",
    name: "Stakecito Labs",
    shortName: "Stakecito Labs",
    title: "Stakecito Labs: Akash validator commission and rank",
    paragraphs: [
      { text: "Stakecito Labs can raise its commission on Akash to 20%, in steps of up to two points a day. It sets a separate rate on each chain, so what it charges here can differ from Cosmos Hub or Osmosis. This validator ends in 8v8c3u, and Stakecito's public file of addresses has it." },
    ],
    questions: [
      {
        question: "Are Stakecito and Stakecito Labs the same?",
        answer: "Yes. Stakecito Labs is the name on the chain, and the website it gives is stakecito.com.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=akash", text: "All Akash validators" }] },
      { lead: "Also run by Stakecito Labs: ", links: [{ href: "/v/stakecito-cosmos-faqjfq", text: "Cosmos Hub" }, { href: "/v/stakecito-osmosis-g35lkn", text: "Osmosis" }] },
      { links: [{ href: "/staking/akash", text: "Staking on Akash" }] },
    ],
  },
  {
    path: "/v/kleomedes-dungeon-awg4ss",
    operatorAddress: "dungeonvaloper1syqr85xl83hthhhn7j8jeu8qud8gupz4awg4ss",
    name: "Kleomedes",
    shortName: "Kleomedes",
    title: "Kleomedes: Dungeon Chain validator commission and rank",
    paragraphs: [
      { text: "Kleomedes can raise its commission on Dungeon Chain to 20%, and no faster than one point a day." },
      { text: "Kleomedes is a technology company in Naples, Italy. Its website gives the address of each of its validators, and the one for Dungeon Chain ends in awg4ss." },
    ],
    questions: [
      {
        question: "Can I lose DGN if Kleomedes breaks the chain's rules?",
        answer: "Not under today's settings. Dungeon Chain takes 0% of the stake, whether a validator misses too many blocks or signs two conflicting ones, though the chain can vote to change that. A validator locked out for missed blocks earns you nothing until it returns. One locked out for signing two conflicting blocks never returns.",
      },
      {
        question: "How long does it take to unstake DGN?",
        answer: "20 days on Dungeon Chain, and your DGN earns nothing while you wait.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=dungeon", text: "All Dungeon Chain validators" }] },
      { lead: "Also run by Kleomedes: ", links: [{ href: "/v/kleomedes-juno-k0qmh8", text: "Juno" }, { href: "/v/kleomedes-akash-5xzeqt", text: "Akash" }, { href: "/v/kleomedes-cosmos-k54tp7", text: "Cosmos Hub" }] },
    ],
  },
];

export const VALIDATOR_INTRODUCTIONS: readonly ValidatorIntroductionEntry[] = [
  ...FIRST.map((entry) => ({ changed: "2026-12-16", ...entry, written: "16 December 2026" })),
  ...VALIDATOR_INTRODUCTIONS_2,
  ...VALIDATOR_INTRODUCTIONS_3,
  ...VALIDATOR_INTRODUCTIONS_4,
  ...VALIDATOR_INTRODUCTIONS_5,
  ...VALIDATOR_INTRODUCTIONS_6,
  ...VALIDATOR_INTRODUCTIONS_7,
  ...VALIDATOR_INTRODUCTIONS_8,
  ...VALIDATOR_INTRODUCTIONS_9,
  ...VALIDATOR_INTRODUCTIONS_10,
  ...VALIDATOR_INTRODUCTIONS_11,
  ...VALIDATOR_INTRODUCTIONS_12,
  ...VALIDATOR_INTRODUCTIONS_13,
  ...VALIDATOR_INTRODUCTIONS_14,
  ...VALIDATOR_INTRODUCTIONS_15,
  ...VALIDATOR_INTRODUCTIONS_16,
  ...VALIDATOR_INTRODUCTIONS_17,
  ...VALIDATOR_INTRODUCTIONS_18,
  ...VALIDATOR_INTRODUCTIONS_19,
  ...VALIDATOR_INTRODUCTIONS_20,
  ...VALIDATOR_INTRODUCTIONS_21,
  ...VALIDATOR_INTRODUCTIONS_22,
  ...VALIDATOR_INTRODUCTIONS_23,
  ...VALIDATOR_INTRODUCTIONS_24,
  ...VALIDATOR_INTRODUCTIONS_25,
  ...VALIDATOR_INTRODUCTIONS_27,
];

const BY_PATH = new Map(VALIDATOR_INTRODUCTIONS.map((entry) => [entry.path, entry]));

/**
 * Whether this page's claim box leaves the private group out. By path alone:
 * a new name must not bring the offer back to a validator that is closing.
 */
export function offersNoGroup(card: Card): boolean {
  return BY_PATH.get(decodeSafely(card.links.self))?.noGroupOffer === true;
}

export interface IntroductionView {
  /** "introduction" while the validator is active, "inactive" for the text that replaces it. */
  readonly state: "introduction" | "inactive";
  readonly shortName: string;
  /** The approved title and description; null leaves the standard ones. */
  readonly title: string | null;
  readonly description: string | null;
  readonly paragraphs: readonly string[];
  readonly questions: readonly { readonly question: string; readonly answer: string }[];
  readonly links: readonly IntroductionLinkRow[];
  readonly byline: string;
}

/** What this card's page shows, or null for no introduction at all. */
export function validatorIntroduction(card: Card): IntroductionView | null {
  if (card.card_kind !== "validator" || card.is_claimed !== false) return null;
  const entry = BY_PATH.get(decodeSafely(card.links.self));
  if (entry === undefined || card.name !== entry.name) return null;

  const status = card.onchain_signals?.status;
  if (status === "active") return active(entry, card);
  if (status === "inactive" || status === "jailed") return inactive(entry, card);
  return null;
}

function active(entry: ValidatorIntroductionEntry, card: Card): IntroductionView | null {
  const rate = card.onchain_signals?.commission_rate ?? null;
  if (entry.onlyAtFullCommission === true && rate !== 1) return null;
  const rank = card.onchain_signals?.voting_power_rank ?? null;
  const percent = rate === null ? null : `${Number((rate * 100).toFixed(2))}%`;
  // Null when the text needs a commission the card does not have.
  const filled = (text: string): string | null =>
    !text.includes("{commission}") ? text : percent === null ? null : text.replace("{commission}", percent);

  const record = LOCKOUTS_BLOCK_IS_LIVE ? undefined : entry.recordSentence;
  const recordIsShown = record !== undefined || LOCKOUTS_BLOCK_IS_LIVE;

  return {
    state: "introduction",
    shortName: entry.shortName,
    title: entry.title,
    description: entry.description === undefined ? null : filled(entry.description),
    paragraphs: [
      ...entry.paragraphs
        .filter((paragraph) => paragraph.onlyAtFullCommission !== true || rate === 1)
        .map((paragraph) => paragraph.text),
      ...(record === undefined ? [] : [record]),
    ],
    questions: entry.questions.flatMap((item) => {
      if (item.onlyAtRankOne === true && rank !== 1) return [];
      if (item.needsRecord === true && !recordIsShown) return [];
      const answer = filled(item.answer);
      return answer === null ? [] : [{ question: item.question, answer }];
    }),
    links: entry.links,
    byline: byline(entry.written),
  };
}

function inactive(entry: ValidatorIntroductionEntry, card: Card): IntroductionView | null {
  const chain = cardChainLabel(card);
  const own = entry.closedParagraphs;
  if (own === undefined && chain === null) return null;
  // Solana has no active group to drop out of: "inactive" there means it isn't voting now.
  // On NEAR nobody can switch validators, so the standard advice below would be wrong.
  // On Polkadot validators move in and out of the active group, and people back several at
  // once: one that is out now is no reason to switch.
  const slug = cardChainSlug(card);
  if (own === undefined && (slug === "solana" || slug === "near" || slug === "polkadot")) return null;
  return {
    state: "inactive",
    shortName: entry.shortName,
    title: null,
    description: null,
    paragraphs: own ?? [
      `${entry.shortName} isn't in the active group on ${chain ?? ""}, so stake placed with it earns no rewards. That happens when a validator is locked out, shuts down or has less stake than the others in the group.`,
      "If you have stake here, it's still yours. You can leave it where it is, switch to another validator or unstake.",
    ],
    questions: [],
    // Its own text keeps the pointer to the validator its record names.
    links: own === undefined ? [] : entry.links,
    byline: byline(entry.written),
  };
}
