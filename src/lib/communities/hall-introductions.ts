/**
 * Introductions for the Halls of chains, written by Blue Collar Crypto from
 * public sources and approved by the project owner (2026-12-26).
 *
 * A Hall gets its introduction when ALL of these hold:
 *   - it is a Hall, with the group number, chain and name recorded here. The
 *     number alone is not enough: another database (a test site) can give it
 *     to another group.
 *   - nobody wrote a description for it. Someone's own words always win, and
 *     then nothing of ours shows.
 *
 * One function decides, for the page and for its title and description in
 * search results, so the two never disagree.
 *
 * Don't reword a text here: the wording is approved as it stands. No text
 * names a price. Several say what holds "today": they are read again every
 * month against their sources.
 */

import type { PageIntroductionProps } from "@/components/common/PageIntroduction";
import type { GroupDetailResponse } from "@/lib/api/types";
import { isGeneratedDescription } from "@/lib/communities/generated-description";
import { hallSentence } from "@/lib/communities/hall-words";
import { formatDayInWords } from "@/lib/format";
import { oneLine } from "@/lib/seo/meta-description";

export interface HallIntroductionEntry {
  readonly groupId: number;
  /** The page's address and the day its words last changed on the live site (YYYY-MM-DD), for the line under the text and the sitemap (lib/seo/text-dates). */
  readonly path: string;
  readonly changed: string;
  /** The chain's slug, as the server's `chain_tag` has it. */
  readonly chain: string;
  /** The Hall's name, as the server has it. */
  readonly name: string;
  /** The page's title and description in search results and pasted links. */
  readonly title: string;
  readonly description: string;
  readonly paragraphs: PageIntroductionProps["paragraphs"];
  readonly questions: PageIntroductionProps["questions"];
  readonly links: PageIntroductionProps["links"];
  /**
   * The description staff stored for this Hall on the owner's word. It counts
   * as ours, character for character, not as somebody's own.
   */
  readonly storedSentence?: string;
}

/** Shown under an introduction, with the day its own words last changed. */
export function hallIntroductionByline({ changed }: Pick<HallIntroductionEntry, "changed">): string {
  return `Written by Blue Collar Crypto from public sources, last changed ${formatDayInWords(changed)}. This is information, not advice.`;
}

export const HALL_INTRODUCTIONS: readonly HallIntroductionEntry[] = [
  {
    groupId: 6704,
    path: "/communities/cosmos-hub-hall",
    changed: "2026-12-27",
    chain: "cosmos",
    name: "Cosmos Hub Hall",
    title: "Cosmos Hub Hall: votes, staking and an open community",
    description: "People who stake ATOM vote on the rules of Cosmos Hub. Read how long a vote lasts and who votes for you if you don't, then join the open community.",
    paragraphs: [
      "The rules of Cosmos Hub can change, and people who stake ATOM vote on them. They even voted on how long a vote lasts: seven days, down from 14. The chain started on 13 March 2019. In 2026 the NFT collections of Stargaze moved here from a chain of their own. You can ask about any of it in this Hall, BCC's open community for Cosmos Hub.",
    ],
    questions: [
      {
        question: "Is Cosmos the same as Cosmos Hub?",
        answer: "No. Cosmos is a network of separate blockchains, and Cosmos Hub is one of them. They can send tokens to each other through a system called IBC.",
      },
      {
        question: "What if I stake ATOM and don't vote?",
        answer: "Then your validator's vote counts for your stake. If you vote yourself, your own choice counts instead.",
      },
      {
        question: "What do I need to join this Hall?",
        answer: "Only a free BCC account. If you sign up with an email address, you confirm it first. You don't have to own ATOM or an NFT, or link a wallet.",
      },
    ],
    links: [
      { links: [{ href: "/staking/cosmos", text: "Staking ATOM: the 21-day wait and the risks" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { lead: "NFT collections on Cosmos Hub: ", links: [{ href: "/communities/holders-bad-kids", text: "Bad Kids" }, { href: "/communities/holders-celestine-sloth-society", text: "Celestine Sloth Society" }] },
      { links: [{ href: "https://docs.cosmos.network/hub/latest/governance/process", text: "How a vote works, in the Cosmos Hub docs" }] },
    ],
  },
  {
    groupId: 6716,
    path: "/communities/ethereum-hall",
    changed: "2026-12-27",
    chain: "ethereum",
    name: "Ethereum Hall",
    title: "Ethereum Hall: no miners, no CEO, and open to everyone",
    description: "Ethereum gave up mining on 15 September 2022. Read what replaced it, who runs the network and when you need 32 ETH, then join the open community.",
    paragraphs: [
      "Ethereum changed its engine while it was running. The chain started on 30 July 2015, and for seven years miners kept it going with computers that used a lot of energy. On 15 September 2022 that ended. Validators, who lock up ETH, took over the job, and energy use fell by about 99.95%. The switch is known as the Merge. You can ask about it in this Hall, BCC's open community for Ethereum.",
    ],
    questions: [
      {
        question: "Who runs Ethereum?",
        answer: "No single company does. Ethereum has no CEO and no board. The Ethereum Foundation, a non-profit, supports the work on it but doesn't control the network.",
      },
      {
        question: "Do I need 32 ETH to stake?",
        answer: "Only for a validator of your own: that takes at least 32 ETH. Ethereum's website also describes ways to take part with less, and says they carry risks of their own.",
      },
      {
        question: "Can I look up Ethereum validators on BCC?",
        answer: "No, we don't list them. What you'll find here are posts and pages for NFT collections on Ethereum.",
      },
    ],
    links: [
      { links: [{ href: "/what-is-a-validator", text: "What is a validator?" }] },
      { lead: "NFT collections on Ethereum: ", links: [{ href: "/communities/holders-boredapeyachtclub", text: "Bored Ape Yacht Club" }, { href: "/communities/holders-pudgypenguins", text: "Pudgy Penguins" }, { href: "/communities/holders-baby-bears", text: "Baby Bears" }] },
      { links: [{ href: "https://ethereum.org/roadmap/merge/", text: "The Merge, explained on ethereum.org" }] },
    ],
  },
  {
    groupId: 6711,
    path: "/communities/osmosis-hall",
    changed: "2026-12-27",
    chain: "osmosis",
    name: "Osmosis Hall",
    title: "Osmosis Hall: pools, votes and an open community",
    description: "In April 2026 there was a vote on merging Osmosis into Cosmos Hub. Read how it ended and how Osmosis decides on changes, then join the open community.",
    paragraphs: [
      "On Osmosis, nobody has to approve a new trading pool. Anyone can open one, for a fee that keeps spam away. The larger decisions go to a vote of the people who stake OSMO. In 2026 there was also a vote about Osmosis itself: should it be merged into Cosmos Hub? It was held on Cosmos Hub, and on 16 April 2026 the answer was no. You can ask about any of it in this Hall, BCC's open community for Osmosis.",
    ],
    questions: [
      {
        question: "Is Osmosis part of Cosmos Hub?",
        answer: "No. It's a blockchain of its own, with its own token, validators and votes. The two are connected through IBC, a system for sending tokens between blockchains.",
      },
      {
        question: "How does Osmosis decide on a change?",
        answer: "It's discussed on the Osmosis forum for at least three days. Then it needs a deposit in OSMO, which anyone can add to. After that, people who stake OSMO vote for five days.",
      },
      {
        question: "Has somebody checked the tokens in a pool?",
        answer: "Not necessarily. Anyone can open a pool without asking, so a pool on its own doesn't tell you that a token was checked.",
      },
    ],
    links: [
      { links: [{ href: "/staking/osmosis", text: "Staking OSMO: the 14-day wait and the risks" }] },
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { lead: "The other side of the vote: ", links: [{ href: "/communities/cosmos-hub-hall", text: "Cosmos Hub Hall" }] },
      { links: [{ href: "https://docs.osmosis.zone/learn/staking-and-governance", text: "How a vote works, in the Osmosis docs" }] },
    ],
  },
  {
    groupId: 6703,
    path: "/communities/akash-hall",
    changed: "2026-12-27",
    chain: "akash",
    name: "Akash Hall",
    title: "Akash Hall: the move to Solana and an open community",
    description: "Akash stakers voted to move the network to Solana. Read what has changed so far, what hasn't and what has no date yet, then join the open community.",
    paragraphs: [
      "Akash is moving to Solana, another blockchain. Its stakers passed that vote on 2 November 2026. AKT can already be moved, but not in small amounts for now. The marketplace, staking and votes are still on today's chain. The step that ends staking on today's chain is called the cutover. It has no date yet and needs a vote of its own. You can ask about it in this Hall, BCC's open community for Akash.",
    ],
    questions: [
      {
        question: "Can I still stake AKT?",
        answer: "Yes, on today's chain, until the cutover. AKT can't be staked on Solana today, and moving AKT there works in one direction only.",
      },
      {
        question: "Do I have to move my AKT now?",
        answer: "No. Akash opened its portal for moving AKT on 12 November 2026, and it stays open for two years. What happens to AKT that isn't moved by then is still open.",
      },
      {
        question: "What happens to servers rented on Akash?",
        answer: "Nothing changes for them before the cutover. Under the plan, rentals that are running then can go on for another 90 days, and new ones start on Solana.",
      },
    ],
    links: [
      { links: [{ href: "/staking/akash", text: "Staking AKT: the 21-day wait and the risks" }] },
      { links: [{ href: "/explore/validators?chain=akash", text: "All Akash validators" }] },
      { lead: "Where Akash is going: ", links: [{ href: "/communities/solana-hall", text: "Solana Hall" }] },
      { links: [{ href: "https://akash.network/blog/november-2026-at-akash/", text: "The move in Akash's own words, November 2026" }] },
    ],
  },
  {
    groupId: 6705,
    path: "/communities/cronos-pos-hall",
    changed: "2026-12-27",
    chain: "cryptoorgchain",
    name: "Cronos POS Hall",
    title: "Cronos POS Hall: who votes, and an open community",
    description: "People who stake CRO vote on changes to Cronos POS. Read how a vote starts, how long it runs and where to find the old ones, then join the open community.",
    paragraphs: [
      "Cronos POS changes by vote. People who stake CRO decide on its settings, its upgrades and what the community pool is spent on. A vote runs for 14 days, and until it closes you can still change yours. The chain started on 25 March 2021, and you can look up every proposal since then and how it was decided. You can ask about any of it in this Hall, BCC's open community for Cronos POS.",
    ],
    questions: [
      {
        question: "Who can start a vote on Cronos POS?",
        answer: "Anyone who puts up a deposit. A proposal needs 10,000 CRO before voting begins, and other people can add to it. If it isn't there within 14 days, the proposal is dropped without a vote.",
      },
      {
        question: "Does CRO that isn't staked count?",
        answer: "No, only staked CRO does. More than a third of it has to take part, or the vote isn't valid.",
      },
      {
        question: "Where do I find the Cronos apps and games?",
        answer: "On Cronos EVM, the chain built for them. It's a separate chain that also uses CRO. This Hall is about Cronos POS.",
      },
    ],
    links: [
      { links: [{ href: "/staking/cronos-pos", text: "Staking CRO: the 28-day wait and the risks" }] },
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { links: [{ href: "https://cronos-pos.org/explorer/proposals", text: "Every proposal so far, on cronos-pos.org" }] },
    ],
  },
  {
    groupId: 6720,
    path: "/communities/polkadot-hall",
    changed: "2026-12-27",
    chain: "polkadot",
    name: "Polkadot Hall",
    title: "Polkadot Hall: anyone can start a vote, anyone can join",
    description: "On Polkadot, anyone can put a change to a vote. Read what that costs, why some votes weigh more and who was in charge at first, then join the community.",
    paragraphs: [
      "When Polkadot started on 26 May 2020, a single account was in charge. That didn't last. On 20 July 2020 its special powers were removed, and the say went to the people who hold DOT. Today anyone can put a change to a vote, at any time and as often as they like. Polkadot calls this system OpenGov. You can ask about it in this Hall, BCC's open community for Polkadot.",
    ],
    questions: [
      {
        question: "What does it cost to start a vote on Polkadot?",
        answer: "10 DOT to submit it. You only get them back if the vote passes or is cancelled. A second deposit is needed before the decision. Its size depends on the subject, and anyone can pay it.",
      },
      {
        question: "Does one DOT always count as one vote?",
        answer: "No. The longer you agree to keep your DOT locked, the more your vote weighs, up to six times. Without a lock, it counts for a tenth.",
      },
      {
        question: "Do I have to vote on everything myself?",
        answer: "No. Votes are sorted by subject into tracks, 18 of them at the moment. You can hand your vote to somebody else for one track and keep it for the rest.",
      },
    ],
    links: [
      { links: [{ href: "/staking/polkadot", text: "Staking DOT: how long unstaking takes, and the risks" }] },
      { links: [{ href: "/explore/validators?chain=polkadot&status=active", text: "All active Polkadot validators" }] },
      { links: [{ href: "https://developers.polkadot.com/wiki/learn/learn-polkadot-opengov/", text: "OpenGov, explained by Polkadot" }] },
    ],
  },
  {
    groupId: 6707,
    path: "/communities/injective-hall",
    changed: "2026-12-27",
    chain: "injective",
    name: "Injective Hall",
    title: "Injective Hall: Ethereum apps, votes and open to everyone",
    description: "Since November 2025, Injective also runs apps written for Ethereum. Read which wallet works with them and how votes work, then join the open community.",
    paragraphs: [
      "Injective learned a second language. Since 11 November 2025 it also runs apps written for Ethereum, on the same chain as the apps it had before, and both kinds can work with the same tokens. People who build apps can use the tools they know from Ethereum. The settings of the chain are put to a vote of the people who stake INJ. You can ask about any of it in this Hall, BCC's open community for Injective.",
    ],
    questions: [
      {
        question: "Is Injective part of Ethereum?",
        answer: "No. It's a blockchain of its own, with its own validators. It can run Ethereum apps, but it doesn't run on Ethereum.",
      },
      {
        question: "Can I use an Ethereum wallet on Injective?",
        answer: "For its Ethereum apps, yes. Injective's own docs name MetaMask as one that works.",
      },
      {
        question: "How long does a vote on Injective last?",
        answer: "Four days, and only staked INJ counts. If you stake and don't vote, your validator's vote counts for your stake.",
      },
    ],
    links: [
      { links: [{ href: "/staking/injective", text: "Staking INJ: the 21-day wait and the risks" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { lead: "An NFT collection on Injective: ", links: [{ href: "/communities/holders-injective-kings", text: "Injective Kings" }] },
      { links: [{ href: "https://docs.injective.network/defi/governance", text: "How a vote works, in the Injective docs" }] },
    ],
  },
  {
    groupId: 6719,
    path: "/communities/near-protocol-hall",
    changed: "2026-12-27",
    chain: "near",
    name: "NEAR Protocol Hall",
    title: "NEAR Protocol Hall: names, votes and an open community",
    description: "NEAR holders vote in a place called the House of Stake. Read how a proposal gets there, who can hand one in and how names work, then join the community.",
    paragraphs: [
      "NEAR's votes have a house, at least in name: the House of Stake. Anyone who holds NEAR can hand in a proposal there. On the standard route it's discussed in public for at least seven days, then a committee checks it, and then holders vote for 14 days. After a yes, a security council has another 14 days to stop it. You can ask about any of it in this Hall, BCC's open community for NEAR.",
    ],
    questions: [
      {
        question: "How do I get a vote in the House of Stake?",
        answer: "By locking NEAR there. The longer it stays locked, the more your vote weighs. You can vote yourself or hand your vote to somebody else, called a delegate.",
      },
      {
        question: "Do all NEAR accounts have a name?",
        answer: "No. Some are 64 letters and digits long, and others start with 0x, like an address on Ethereum. All of them are real accounts.",
      },
      {
        question: "Who controls app.alice.near?",
        answer: "Only alice.near can create it. After that they're two separate accounts, and alice.near has no control over the second one.",
      },
    ],
    links: [
      { links: [{ href: "/staking/near", text: "Staking NEAR: how long unstaking takes, and the risks" }] },
      { links: [{ href: "/explore/validators?chain=near&status=active", text: "All active NEAR validators" }] },
      { links: [{ href: "https://docs.houseofstake.org/docs/governance-system/proposal-and-voting-process", text: "From proposal to vote, in the House of Stake docs" }] },
    ],
  },
  {
    groupId: 6721,
    path: "/communities/solana-hall",
    changed: "2026-12-31",
    chain: "solana",
    name: "Solana Hall",
    title: "Solana Hall: named after a beach, open to everyone",
    description: "Solana is named after a small beach town near San Diego. Read how that came about, what its clock was for and how changes are made, then join the community.",
    paragraphs: [
      "Solana is named after Solana Beach, a small town north of San Diego where three of its first builders lived and surfed for three years. It began in November 2017 with a paper about a clock: a way for computers that don't trust each other to agree on the time. The project was first called Loom, but another one had almost the same name. You can ask about it in this Hall, BCC's open community for Solana.",
    ],
    questions: [
      {
        question: "What was Solana's clock for?",
        answer: "It was called Proof of History. When computers agree on the time, it's much simpler to keep them in step, and that was meant to make the network fast. Since October 2026, Solana has used a newer way to agree on blocks, called Alpenglow, which doesn't need a shared clock.",
      },
      {
        question: "How does Solana decide on a change?",
        answer: "Large changes are written down in public first, as proposals called SIMDs. Engineers and people from the community review them on GitHub before they're built in.",
      },
      {
        question: "Do all Solana validators run the same program?",
        answer: "No, there's more than one. Agave comes from a company called Anza. Firedancer was written from scratch by another team, so the network depends less on a single program.",
      },
    ],
    links: [
      { links: [{ href: "/staking/solana", text: "Staking SOL: how long unstaking takes, and the risks" }] },
      { links: [{ href: "/explore/validators?chain=solana&status=active", text: "All active Solana validators" }] },
      { lead: "NFT collections on Solana: ", links: [{ href: "/communities/holders-claynosaurz-the-call-of-saga", text: "Claynosaurz: The Call of Saga" }, { href: "/communities/holders-cyber-frogs", text: "Cyber Frogs" }, { href: "/communities/holders-drifella-2", text: "Drifella 2" }] },
      { links: [{ href: "https://github.com/solana-foundation/solana-improvement-documents", text: "Solana's public list of proposals, on GitHub" }] },
    ],
  },
  {
    groupId: 6723,
    path: "/communities/bitcoin-hall",
    changed: "2026-12-27",
    chain: "bitcoin",
    name: "Bitcoin Hall",
    title: "Bitcoin Hall: nobody owns it, and everyone can join",
    description: "Bitcoin has no boss and no staking. Read who decides on changes, what miners do and why a payment can't be undone, then join the open community.",
    paragraphs: [
      "Bitcoin has no owner and no boss. Its first block dates from 3 January 2009. Its creator, known only by the name Satoshi Nakamoto, left the project in late 2010. Today changes are proposed in public, and they only take effect if the people who run Bitcoin's software choose to adopt them. You can ask about any of it in this Hall, BCC's open community for Bitcoin.",
    ],
    questions: [
      {
        question: "Can I stake bitcoin?",
        answer: "Not on Bitcoin itself. It has no validators and no staking. Miners do that job: they process the transactions and secure the network with special computers.",
      },
      {
        question: "Can a bitcoin payment be undone?",
        answer: "No. No central office can reverse a mistake. Only the person who received the bitcoin can send it back.",
      },
      {
        question: "Is Bitcoin anonymous?",
        answer: "No. Every transaction is public and stays that way, so anyone can see what an address holds. The name behind it stays unknown until something gives it away.",
      },
    ],
    links: [
      { lead: "How other chains do it: ", links: [{ href: "/what-is-a-validator", text: "What is a validator?" }] },
      { links: [{ href: "https://bitcoin.org/en/you-need-to-know", text: "What to know before you start, on bitcoin.org" }] },
      { links: [{ href: "https://github.com/bitcoin/bips", text: "The public list of proposed changes, on GitHub" }] },
    ],
  },
  {
    groupId: 6713,
    path: "/communities/avalanche-c-chain-hall",
    changed: "2026-12-27",
    chain: "avalanche",
    name: "Avalanche C-Chain Hall",
    title: "Avalanche C-Chain Hall: one of three, open to everyone",
    description: "Avalanche's main network is made of three chains, and AVAX can be on each of them. Read what the C-Chain is for, then join the open community.",
    paragraphs: [
      "AVAX can be in three different places. Avalanche's main network is made of three chains: apps run on the C-Chain, staking happens on the P-Chain, and the X-Chain is for creating and trading tokens. So if you're looking for your AVAX, check which chain it's on. You can ask about it in this Hall, BCC's open community for the Avalanche C-Chain.",
    ],
    questions: [
      {
        question: "Can I stake AVAX on the C-Chain?",
        answer: "No, Avalanche's own staking runs on the P-Chain. It takes at least 25 AVAX to stake with a validator, and at least 2,000 to run one yourself.",
      },
      {
        question: "What did the Helicon upgrade change?",
        answer: "Since 22 September 2026, agreeing on a block and working it out are two separate jobs on the C-Chain. One no longer has to wait for the other.",
      },
      {
        question: "What is an Avalanche L1?",
        answer: "A network of its own, built with Avalanche's technology. It has its own validators and sets its own rules.",
      },
    ],
    links: [
      { links: [{ href: "/what-is-a-validator", text: "What is a validator?" }] },
      { links: [{ href: "https://build.avax.network/docs/primary-network", text: "The three chains, in the Avalanche docs" }] },
    ],
  },
  {
    groupId: 6712,
    path: "/communities/arbitrum-one-hall",
    changed: "2026-12-27",
    chain: "arbitrum",
    name: "Arbitrum One Hall",
    title: "Arbitrum One Hall: elections and an open community",
    description: "Arbitrum One has a council that voters elect. Read what it may do, who can vote and why going back to Ethereum takes days, then join the open community.",
    paragraphs: [
      "Arbitrum One holds elections. People who hold ARB, its voting token, choose a Security Council of 12 members, which can step in when something goes wrong. The voters can also remove its members. In August 2026 they voted to make a term two years long instead of one. You can ask about any of it in this Hall, BCC's open community for Arbitrum One.",
    ],
    questions: [
      {
        question: "Do I need ARB to use Arbitrum One?",
        answer: "No, fees are paid in ETH. ARB is for voting. If you hold some, you can vote yourself or hand your vote to a delegate.",
      },
      {
        question: "Why does going back to Ethereum take days?",
        answer: "It usually takes 6.4 days, so that a wrong result can be challenged first. Services that are faster charge a fee. Moving funds from Ethereum to Arbitrum has no such wait.",
      },
      {
        question: "What happened to Arbitrum Nova?",
        answer: "It's a second, separate chain. In September 2026 it was cut back after a vote. This Hall is about Arbitrum One.",
      },
    ],
    links: [
      { lead: "The chain it's built on: ", links: [{ href: "/communities/ethereum-hall", text: "Ethereum Hall" }] },
      { links: [{ href: "https://docs.arbitrum.foundation/concepts/security-council", text: "The Security Council and its elections, in the Arbitrum docs" }] },
    ],
  },
  {
    groupId: 6717,
    path: "/communities/optimism-hall",
    changed: "2026-12-27",
    chain: "optimism",
    name: "Optimism Hall",
    title: "Optimism Hall: who can say no, and an open community",
    description: "On Optimism, voters have seven days to stop an upgrade. Read how that works and what OP Mainnet is, then join the open community.",
    paragraphs: [
      "On Optimism, voters can say no. Before an upgrade goes ahead, people who hold its OP token have seven days to block it. Together they're called the Token House. There was a second group, the Citizens' House, but it was paused in January 2026. You can ask about any of it in this Hall, BCC's open community for Optimism.",
    ],
    questions: [
      {
        question: "What is OP Mainnet?",
        answer: "It's the name of the chain itself. The software behind it is called the OP Stack, and anyone may use it for a chain of their own.",
      },
      {
        question: "How do I vote with OP?",
        answer: "First you name who votes with it: yourself, or somebody else, called a delegate. The votes themselves take place on the chain.",
      },
      {
        question: "How long is the wait from Optimism to Ethereum?",
        answer: "About seven days by the standard way. During that time, a wrong result can be challenged before anything is paid out on Ethereum.",
      },
    ],
    links: [
      { lead: "The chain it's built on: ", links: [{ href: "/communities/ethereum-hall", text: "Ethereum Hall" }] },
      { links: [{ href: "https://docs.optimism.io/governance/protocol-upgrades", text: "How an upgrade gets through, in the Optimism docs" }] },
    ],
  },
  {
    groupId: 6714,
    path: "/communities/base-hall",
    changed: "2026-12-27",
    chain: "base",
    name: "Base Hall",
    title: "Base Hall: software of its own, and an open community",
    description: "Base started on Optimism's software and now has its own. Read who has to approve an upgrade and how you get back to Ethereum, then join the community.",
    paragraphs: [
      "Base went its own way in 2026. It had started on the OP Stack, the software that comes from Optimism. In February its team said that it would bring everything together in software of its own. The first upgrade made that way was called Azul and went live on 28 May 2026. You can ask about it in this Hall, BCC's open community for Base.",
    ],
    questions: [
      {
        question: "Who can change Base?",
        answer: "Not Coinbase alone. An upgrade needs a yes from Coinbase's signers and from at least eight of the 11 members of a Security Council.",
      },
      {
        question: "Can I get from Base to Ethereum in a day?",
        answer: "Sometimes. The standard way takes about a day when two kinds of proof back it up, and about five days when there's only one.",
      },
      {
        question: "Can I read Base's code?",
        answer: "Yes. It's public on GitHub, and its license lets other people use it.",
      },
    ],
    links: [
      { lead: "Where its first software came from: ", links: [{ href: "/communities/optimism-hall", text: "Optimism Hall" }] },
      { links: [{ href: "https://docs.base.org/upgrades/overview", text: "Every upgrade with its date, in the Base docs" }] },
    ],
  },
  {
    groupId: 6718,
    path: "/communities/polygon-hall",
    changed: "2026-12-27",
    chain: "polygon",
    name: "Polygon Hall",
    title: "Polygon Hall: tied to Ethereum, open to everyone",
    description: "Polygon is a chain of its own, but its staking happens on Ethereum. Read how the two are tied together and what closed in 2026, then join the community.",
    paragraphs: [
      "Polygon is a chain of its own, but it keeps one foot in Ethereum. At regular intervals it leaves a kind of receipt there, called a checkpoint. If you move tokens back to Ethereum, you wait for one. Staking happens there too: the POL that people stake is locked on Ethereum, not on Polygon. You can ask about it in this Hall, BCC's open community for Polygon.",
    ],
    questions: [
      {
        question: "What do I need to stake POL?",
        answer: "POL on Ethereum, and some ETH to pay the fees there. After unstaking, your POL stays locked for 80 checkpoints.",
      },
      {
        question: "How many validators does Polygon have?",
        answer: "At most 105 at a time. Whoever wants to become one has to apply for a place.",
      },
      {
        question: "Is Polygon zkEVM still running?",
        answer: "No. It was a separate network, and Polygon closed it in July 2026. What was left in wallets there can be claimed until 31 December 2027.",
      },
    ],
    links: [
      { lead: "The chain it's tied to: ", links: [{ href: "/communities/ethereum-hall", text: "Ethereum Hall" }] },
      { links: [{ href: "https://docs.polygon.technology/pos/overview", text: "How Polygon works, in its docs" }] },
      { links: [{ href: "https://forum.polygon.technology/t/polygon-zkevm-mainnet-beta-sunset-claim-your-funds/21856", text: "The end of zkEVM, on Polygon's forum" }] },
    ],
  },
  {
    groupId: 6715,
    path: "/communities/bnb-smart-chain-hall",
    changed: "2026-12-27",
    chain: "bsc",
    name: "BNB Smart Chain Hall",
    title: "BNB Smart Chain Hall: 45 validators, open to everyone",
    description: "Every day, BNB Smart Chain picks the 45 validators that may make its blocks. Read how that works and how its votes run, then join the open community.",
    paragraphs: [
      "BNB Smart Chain picks its validators anew every day. The 45 with the most BNB staked get in, and 21 of them at a time take turns making blocks. The chain started on 1 September 2020. Staking used to run on a second chain, the BNB Beacon Chain. That one closed in 2024, and staking and votes moved here. You can ask about it in this Hall, BCC's open community for BNB Smart Chain.",
    ],
    questions: [
      {
        question: "How do votes on BNB Smart Chain work?",
        answer: "You vote with staked BNB. A vote runs for seven days, and you can change yours until it ends. To start one, you need at least 200 BNB staked.",
      },
      {
        question: "What if I still have tokens on the BNB Beacon Chain?",
        answer: "That chain has stopped. BNB Chain offers a recovery tool for some of the tokens, and its website explains which ones.",
      },
      {
        question: "Is opBNB the same chain?",
        answer: "No. It's a second network from BNB Chain, built with the OP Stack, the software that comes from Optimism.",
      },
    ],
    links: [
      { links: [{ href: "/what-is-a-validator", text: "What is a validator?" }] },
      { links: [{ href: "https://docs.bnbchain.org/bnb-smart-chain/validator/overview/", text: "How validators are picked, in the BNB Chain docs" }] },
      { links: [{ href: "https://www.bnbchain.org/en/bnb-chain-fusion", text: "The end of the BNB Beacon Chain, and the recovery tool" }] },
    ],
  },
  {
    groupId: 6722,
    path: "/communities/thorchain-hall",
    changed: "2026-12-27",
    chain: "thorchain",
    name: "THORChain Hall",
    title: "THORChain Hall: the May theft and an open community",
    description: "In May 2026, an attacker emptied one of THORChain's vaults. Read what happened, who can stop the network and what a node takes, then join the community.",
    paragraphs: [
      "On 15 May 2026, an attacker took about $10.7 million from one of THORChain's five vaults. The attacker had joined two days earlier as a node operator, which is THORChain's name for a validator. The network stopped, and trading stayed closed for more than a month. THORChain published reports on what went wrong, and it's running again. You can ask about it in this Hall, BCC's open community for THORChain.",
    ],
    questions: [
      {
        question: "Who can stop THORChain?",
        answer: "Any node operator. One command pauses the whole network for 720 blocks, which is more than an hour. Other operators can make the pause longer or shorter.",
      },
      {
        question: "What does it take to run a THORChain node?",
        answer: "At least 300,000 RUNE, locked up as a bond. It often takes more, because nodes with larger bonds go first.",
      },
      {
        question: "Can I put my RUNE behind somebody's node?",
        answer: "Only if the operator adds you first. Be careful who that is: THORChain itself warns that an operator could cheat the people whose RUNE they collect.",
      },
    ],
    links: [
      { links: [{ href: "/staking-risks", text: "Can you lose crypto by staking?" }] },
      { links: [{ href: "/explore/validators?chain=thorchain", text: "All THORChain validators" }] },
      { links: [{ href: "https://blog.thorchain.org/thorchain-exploit-report-1", text: "What happened in May, in THORChain's own report" }] },
    ],
  },
  {
    groupId: 6709,
    path: "/communities/juno-hall",
    changed: "2026-12-27",
    chain: "juno",
    name: "Juno Hall",
    title: "Juno Hall: the December stop and an open community",
    description: "Juno stopped on 18 December 2026 and is running again. Read why, what has changed for new apps and how its votes work, then join the open community.",
    paragraphs: [
      "Juno stopped on 18 December 2026. Somebody had put programs on the chain that made its computers crash. The validators installed an emergency fix, and Juno is running again. One thing is different since then: code for a new app now has to be approved in a vote, while before, anyone could add it. You can ask about it in this Hall, BCC's open community for Juno.",
    ],
    questions: [
      {
        question: "Is Juno moving to another chain?",
        answer: "No. A proposal to look for a new home for the JUNO token was voted down on 3 November 2026.",
      },
      {
        question: "How do votes on Juno work?",
        answer: "A proposal first needs a deposit of 5,000 JUNO. Then people who stake JUNO have five days to vote on it.",
      },
      {
        question: "Who got the first JUNO?",
        answer: "When Juno started on 1 October 2021, 47% of it went to people who staked ATOM on Cosmos Hub. None of it was sold.",
      },
    ],
    links: [
      { links: [{ href: "/unstaking-times", text: "How long unstaking takes on each chain" }] },
      { links: [{ href: "/explore/validators?chain=juno", text: "All Juno validators" }] },
      { lead: "Where the first JUNO went: ", links: [{ href: "/communities/cosmos-hub-hall", text: "Cosmos Hub Hall" }] },
      { links: [{ href: "https://github.com/CosmosContracts/juno/releases/tag/v31.1.0", text: "The emergency fix, in the developers' words" }] },
    ],
  },
  {
    groupId: 6708,
    path: "/communities/jackal-hall",
    changed: "2026-12-27",
    chain: "jackal",
    name: "Jackal Hall",
    title: "Jackal Hall: who keeps your files, and open to everyone",
    description: "On Jackal, storage providers have to prove that they still have your file. Read what happens when one can't, and who can open it, then join the community.",
    paragraphs: [
      "Jackal doesn't take a provider's word for it that your file is still there. The chain keeps asking for proof: a small piece of the file, picked at random. A provider that shows it gets paid. One that misses too often loses the job, and another provider copies the file from somebody who still has it. You can ask about it in this Hall, BCC's open community for Jackal.",
    ],
    questions: [
      {
        question: "Do Jackal's validators keep the files?",
        answer: "No, those are two separate jobs. Validators run the chain, and storage providers keep the files.",
      },
      {
        question: "Can Jackal's team open my files?",
        answer: "Jackal's docs say no: nobody can, not even the team, unless you share them.",
      },
      {
        question: "Can I use a name instead of a long address?",
        answer: "Yes. You can register a readable name on Jackal, and others can use it to send you tokens or share files with you.",
      },
    ],
    links: [
      { links: [{ href: "/unstaking-times", text: "How long unstaking takes on each chain" }] },
      { links: [{ href: "/explore/validators?chain=jackal", text: "All Jackal validators" }] },
      { links: [{ href: "https://docs.jackalprotocol.com/the-blockchain/storage-module.html", text: "How the proof works, in the Jackal docs" }] },
    ],
  },
  {
    groupId: 6706,
    path: "/communities/dungeon-chain-hall",
    changed: "2026-12-27",
    chain: "dungeon",
    name: "Dungeon Chain Hall",
    title: "Dungeon Chain Hall: games, repairs, open to everyone",
    description: "Dungeon Chain has a bridge attack and a stop behind it. Read what happened in late 2026 and whether you need DGN to play, then join the open community.",
    paragraphs: [
      "Dungeon Chain was made for games, but in late 2026 it was busy with repairs. On 7 November, an attacker used a bug in a bridge to create DGN with nothing behind it. A vote then decided how to repair the damage. On 20 December a harmful transaction brought the chain to a stop. It was restarted with a new version and is running again. You can ask about it in this Hall, BCC's open community for Dungeon Chain.",
    ],
    questions: [
      {
        question: "Do I need DGN to play Kosmic Dungeon?",
        answer: "No. The game is free in your browser. The parts that use the chain are optional.",
      },
      {
        question: "Who paid for the bridge attack?",
        answer: "The people who had put coins into the shared DGN and USDC trading pool. 10 million DGN were moved out of it to refill the bridge, after a vote.",
      },
      {
        question: "Are the bridges open again?",
        answer: "They were paused after the attack. We found no clear word on which ones are open again, so check Dungeon's own website before you send anything.",
      },
    ],
    links: [
      { links: [{ href: "/unstaking-times", text: "How long unstaking takes on each chain" }] },
      { links: [{ href: "/explore/validators?chain=dungeon", text: "All Dungeon Chain validators" }] },
      { links: [{ href: "https://github.com/Crypto-Dungeon/dungeonchain-releases/releases", text: "Each repair, in the developers' words" }] },
    ],
  },
  {
    groupId: 6710,
    path: "/communities/rujira-hall",
    changed: "2026-12-27",
    chain: "kujira",
    name: "Rujira Hall",
    title: "Rujira Hall: from Kujira to THORChain, open to everyone",
    description: "Kujira's team stopped its chain and now builds Rujira on THORChain. Read what became of Kujira and its KUJI token, then join the open community.",
    paragraphs: [
      "Kujira lives on as Rujira. The old Kujira chain was already due to close when an attacker found a way to create coins on it that weren't theirs to make. The team then stopped the chain for good, as THORChain's blog reported in August 2026. The team and its products carry on as Rujira, a set of trading and lending apps that runs on THORChain. You can ask about it in this Hall, BCC's open community for Rujira.",
    ],
    questions: [
      {
        question: "Is the Kujira chain still running?",
        answer: "No. On 26 December 2026 we asked the 32 public nodes we found for the latest block, and none of them sent one.",
      },
      {
        question: "Can I still turn KUJI into RUJI?",
        answer: "No. Holders had a year to do that, and it ended on 5 April 2026. RUJI is the token of Rujira.",
      },
      {
        question: "Is Rujira a blockchain of its own?",
        answer: "No. It runs on THORChain, which calls it the App Layer. That's why Rujira has no list of validators here.",
      },
    ],
    links: [
      { lead: "The chain Rujira runs on: ", links: [{ href: "/communities/thorchain-hall", text: "THORChain Hall" }] },
      { links: [{ href: "https://docs.rujira.network/understanding-rujira-history/rujira-and-kujira", text: "Rujira and Kujira, in the Rujira docs" }] },
      { links: [{ href: "https://blog.thorchain.org/rujira-and-thorchain-align-on-the-app-layer-adr31-ccl-and-the-road-to-perps", text: "The end of the Kujira chain, on THORChain's blog" }] },
    ],
    storedSentence: "The open community for everyone who uses Rujira.",
  },
];

/** What the rule reads. */
export type HallRecord = Pick<GroupDetailResponse, "id" | "type" | "name" | "description" | "chain_tag">;

/**
 * Whether the description is somebody's own: not empty, not the server's
 * generated one, not the sentence `asHallGroup` puts in its place before the
 * page is drawn, and not the one stored on the owner's word.
 */
function hasOwnWords(hall: HallRecord, storedSentence: string | undefined): boolean {
  const words = oneLine(hall.description ?? "");
  return (
    words !== "" &&
    !isGeneratedDescription(words) &&
    words !== storedSentence &&
    words !== hallSentence(hall.name, hall.chain_tag)
  );
}

/** The introduction for this Hall's page, or null: see the rules at the top. */
export function hallIntroduction(group: HallRecord): HallIntroductionEntry | null {
  if (group.type !== "hall") return null;
  const entry = HALL_INTRODUCTIONS.find((candidate) => candidate.groupId === group.id);
  if (entry === undefined || entry.chain !== group.chain_tag || entry.name !== group.name || hasOwnWords(group, entry.storedSentence)) {
    return null;
  }
  return entry;
}
