/**
 * List 27 of the validator introductions: eleven for Cronos POS, Cosmos Hub,
 * Osmosis, Juno and Polkadot, where readers should know something first. Words
 * approved by the project owner. The rules, and what each field means, are in
 * `introductions.ts`, which joins the lists. Import them from there.
 */

import type { ValidatorIntroductionEntry } from "@/lib/validators/introductions";

export const VALIDATOR_INTRODUCTIONS_27: readonly ValidatorIntroductionEntry[] = [
  {
    path: "/v/icycro-🧊-cryptoorgchain-l89gnq",
    operatorAddress: "crocncl13sspaluakmld27em3duhmkzxy8g6frrfl89gnq",
    name: "IcyCRO 🧊",
    shortName: "IcyCRO",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "IcyCRO: Cronos POS validator commission and rank",
    description: "IcyCRO helped other small teams become validators on Cronos POS. See who runs it, what it takes and what its rescue service asks for.",
    paragraphs: [
      { text: "IcyCRO has helped other small teams get started as validators on Cronos POS. ECO Stake, Polkachu and Golden Ratio Staking are on its list, for example. It began in 2021, and its website introduces the six people behind it." },
      { text: "One thing to know: the website also offers a rescue service for people whose recovery phrase was stolen while their coins are being unstaked. It asks them to send that phrase by email. IcyCRO says that this is the only way to save the coins, and that it costs nothing. We found no report of anyone losing money through it. But whoever has your recovery phrase controls your wallet, so the rule is to give it to nobody. On 1 January 2027, this validator took 5%, the lowest rate Cronos POS allows. It could go up to 10%, in a single day. Its website lists the address, ending in l89gnq." },
    ],
    questions: [
      {
        question: "Do I need to give my recovery phrase to stake here?",
        answer: "No. You stake from your own wallet, and no validator needs your phrase for that. If a page or a message asks for it, that isn't part of staking.",
      },
    ],
    links: [
      { links: [{ href: "/keep-your-wallet-safe", text: "How to keep your crypto wallet safe" }] },
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { links: [{ href: "/staking/cronos-pos", text: "Staking on Cronos POS" }] },
    ],
  },
  {
    path: "/v/⚫-obsidian-icy-🧊-cryptoorgchain-7mxwkd",
    operatorAddress: "crocncl1j47t9xajph8fxe87mx9n6yjz05u64vr77mxwkd",
    name: "⚫ Obsidian | ICY 🧊",
    shortName: "Obsidian",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Obsidian: Cronos POS validator commission and rank",
    description: "Obsidian is a Cronos POS validator that names IcyCRO's website as its own. See how the two are linked, what it takes and what you should know first.",
    paragraphs: [
      { text: "Obsidian goes with another validator on Cronos POS, IcyCRO: both give the same website, the same email address and the same identity code. Its description says that it's a community validator and that its commission goes into the prize pot of IcyCRO's monthly raffle. IcyCRO's own list of validators doesn't name this one, so we couldn't confirm the link from that side." },
      { text: "That website offers to rescue coins from wallets whose recovery phrase was stolen. To do that, it wants the phrase itself. We know of no case where someone lost coins because of it. Still, a recovery phrase opens the whole wallet, and nobody should ever give it away. On 1 January 2027, Obsidian took 5%, the lowest rate Cronos POS allows. It could go up to 15%, by up to 7.5 points a day. The address ends in 7mxwkd." },
    ],
    questions: [
      {
        question: "Someone has my recovery phrase. What can I do?",
        answer: "Make a new wallet with a new phrase, and move everything you can move right away. Coins that are staked need 28 days to come free. Be careful with offers of help: thieves look for people in this situation.",
      },
    ],
    links: [
      { links: [{ href: "/keep-your-wallet-safe", text: "How to keep your crypto wallet safe" }] },
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { links: [{ href: "/staking/cronos-pos", text: "Staking on Cronos POS" }] },
    ],
  },
  {
    path: "/v/sg-x-staking-cryptoorgchain-h6ghm6",
    operatorAddress: "crocncl14vxzdsxtmat7hvz58trk823adg3pjh4xh6ghm6",
    name: "[SG] X Staking",
    shortName: "X Staking",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "X Staking: Cronos POS validator commission and rank",
    description: "X Staking is a Cronos POS validator from Singapore that tells you how it protects its key. See what it takes and what its recovery service asks for.",
    paragraphs: [
      { text: "X Staking comes from Singapore and took part in Crossfire, the test run before Cronos POS started, by its own account. Its website explains how it looks after the validator: the key that controls it is kept on a hardware wallet, and signing is split between several machines." },
      { text: "The same website offers a recovery service for people who gave away their recovery phrase by mistake. They have to hand over that phrase, so that a script can try to get the coins out before the thief does. It's free for people who have staked there for more than six months; others pay up to 3% of what comes back. By its own count, 12 of 13 attempts worked. We found no report that anyone was harmed by it. The general rule still holds: never give your recovery phrase to anyone. On 1 January 2027, X Staking took 5%, the lowest rate Cronos POS allows. It can go up to 10%, by one point a day at most. Its website names this address, ending in h6ghm6." },
    ],
    questions: [
      {
        question: "Is a recovery service part of staking?",
        answer: "No. It's an offer of its own. You can stake with a validator, switch and unstake without ever typing your recovery phrase on a website.",
      },
    ],
    links: [
      { links: [{ href: "/keep-your-wallet-safe", text: "How to keep your crypto wallet safe" }] },
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { links: [{ href: "/staking/cronos-pos", text: "Staking on Cronos POS" }] },
    ],
  },
  {
    path: "/v/jerrys-pool-cryptoorgchain-j5ngp9",
    operatorAddress: "crocncl1s7cu28403gzdvy5tttyskm3zxjejxcv6j5ngp9",
    name: "Jerry's Pool",
    shortName: "Jerry's Pool",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Jerry's Pool: Cronos POS validator commission and rank",
    description: "Jerry's Pool is a Cronos POS validator run by one person, with a commission that can't go up. See what they share and what you should know first.",
    paragraphs: [
      { text: "Jerry's Pool can't raise its commission. It takes 5%, which is both its ceiling and the lowest rate Cronos POS allows, and it hasn't changed that since 26 March 2021, when the network was a day old. One person runs it and shares some of their tools on GitHub, such as a script that adds rewards to people's stake." },
      { text: "You should also know this: the pool's website links to a page called \"Wallet Rescues\", for people whose wallet was broken into. To move the coins before the thief does, it asks for the 12 or 24 words of the recovery phrase. We didn't find anyone who says they lost coins that way. Even so, those words are the key to a wallet, and the rule is to share them with no one. The person behind the pool is also on the team of IcyCRO, another validator. The pool's website links to this validator, whose address ends in j5ngp9." },
    ],
    questions: [
      {
        question: "Can the commission really never go up?",
        answer: "Not on this validator. The ceiling was set when it started, and Cronos POS doesn't let anyone change it later.",
      },
    ],
    links: [
      { links: [{ href: "/keep-your-wallet-safe", text: "How to keep your crypto wallet safe" }] },
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { links: [{ href: "/staking/cronos-pos", text: "Staking on Cronos POS" }] },
    ],
  },
  {
    path: "/v/icycro-🧊-cosmos-32df9q",
    operatorAddress: "cosmosvaloper1ukpah0340rx7k3x2njnavwyjv6pfpvn632df9q",
    name: "IcyCRO 🧊",
    shortName: "IcyCRO",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "IcyCRO: Cosmos Hub validator commission and rank",
    description: "IcyCRO came to Cosmos Hub from Cronos in 2022 and also carries messages between chains. See what it takes and what its rescue service asks for.",
    paragraphs: [
      { text: "IcyCRO started on Cronos and came to Cosmos Hub in April 2022. Besides its validators, it says that it runs relayers, the programs that carry messages and coins from one Cosmos chain to another. Without relayers, those transfers wouldn't arrive." },
      { text: "Its website has a page for people who gave their recovery phrase to a thief by accident. If their ATOM is still being unstaked, IcyCRO offers to move it to a new wallet first, free of charge, and asks for the phrase by email. Nobody has reported a loss that we could find. All the same, anyone who holds a recovery phrase can empty the wallet, and that's why you should keep yours to yourself. On 1 January 2027, this validator took 5%, the lowest rate Cosmos Hub allows, while its website still spoke of 1% for the first year. It could double that from one day to the next, to 10% at most. The website lists this address, ending in 32df9q." },
    ],
    questions: [
      {
        question: "My recovery phrase got out, and my ATOM is being unstaked. What now?",
        answer: "The coins come free after 21 days, and then whoever is faster can move them. Put a new wallet with a new phrase in place before that day. Don't give the old phrase to a stranger who offers help, because thieves use that trick, too.",
      },
    ],
    links: [
      { links: [{ href: "/keep-your-wallet-safe", text: "How to keep your crypto wallet safe" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/icycro-🧊-osmosis-6ex2gp",
    operatorAddress: "osmovaloper1nna7k5lywn99cd63elcfqm6p8c5c4qcu6ex2gp",
    name: "IcyCRO 🧊",
    shortName: "IcyCRO",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "IcyCRO: Osmosis validator commission and rank",
    description: "IcyCRO has been a validator on Osmosis since December 2023, and can't raise its commission. See what it takes and what its rescue service asks for.",
    paragraphs: [
      { text: "IcyCRO can't raise its commission on Osmosis. On 1 January 2027, it was 10%, which is both this validator's ceiling and the lowest rate Osmosis allows. The team has run a validator here since December 2023 and runs others on Cronos POS and Cosmos Hub." },
      { text: "On its website, IcyCRO also offers to save coins from wallets that a thief can open. It wants the wallet's recovery phrase for that, and says that there's no other way. We looked for reports of losses and found none. But the phrase gives full control, also over everything that isn't staked, so never send it to anybody. The website names this validator's address, which ends in 6ex2gp. It still gave the commission as 5% when we read it on 1 January 2027." },
    ],
    questions: [
      {
        question: "Does IcyCRO hold my OSMO when I stake with it?",
        answer: "It doesn't. Staked OSMO stays in your name, and only your own wallet can move it. That's also why the wallet's recovery phrase matters so much.",
      },
    ],
    links: [
      { links: [{ href: "/keep-your-wallet-safe", text: "How to keep your crypto wallet safe" }] },
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/icycro-🧊-juno-p6gd43",
    operatorAddress: "junovaloper1nna7k5lywn99cd63elcfqm6p8c5c4qcup6gd43",
    name: "IcyCRO 🧊",
    shortName: "IcyCRO",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "IcyCRO: Juno validator commission and rank",
    description: "IcyCRO came to Juno in July 2022 and announced its exit in March 2026. See what that means for your JUNO and what its rescue service asks for.",
    paragraphs: [
      { text: "IcyCRO came to Juno in July 2022. It's a community team that started on Cronos and also runs validators on Cosmos Hub and Osmosis. On 23 March 2026, it announced on its website that it was leaving Juno, because the network now has room for fewer validators. Its page about its validators still listed Juno on 1 January 2027." },
      { text: "Its website offers a rescue service for wallets whose recovery phrase was stolen, and asks for that phrase. We found no report of a loss through it. Nobody should ever give away a recovery phrase, because it opens the whole wallet. On 1 January 2027, the commission was 5%, the lowest rate Juno allows, and it could go up to 10%, by up to five points a day. The website lists this address, ending in p6gd43." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 23 September 2026. It also shows one stake cut, of 0.01%.",
    questions: [],
    links: [
      { links: [{ href: "/keep-your-wallet-safe", text: "How to keep your crypto wallet safe" }] },
      { links: [{ href: "/explore/validators?chain=juno", text: "All Juno validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
    closedParagraphs: [
      "JUNO that you staked with IcyCRO is still yours, but it earns nothing here anymore. IcyCRO announced on its website on 23 March 2026 that it was leaving Juno, because the network now has room for fewer validators. In September, the network locked this validator out. IcyCRO's page about its validators still listed Juno on 1 January 2027.",
      "You can leave your JUNO where it is, switch to another validator with no wait, or unstake, which takes 28 days. You do all of that in your own wallet.",
      "IcyCRO's website also offers a rescue service for wallets whose recovery phrase was stolen, and asks for that phrase. We found no report of a loss through it. Nobody should ever give away a recovery phrase, because it opens the whole wallet. You don't need the service to switch or unstake.",
    ],
  },
  {
    path: "/v/1zugca-3rje-polkadot-yp3rje",
    operatorAddress: "1zugcapKRuHy2C1PceJxTvXWiq6FHEDm2xa5XSU7KYP3rJE",
    name: "Zug Capital",
    shortName: "Zug Capital",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Zug Capital: Polkadot validator, active days and backers",
    description: "Zug Capital is the main one of five Polkadot validators with this name. See what the five have in common and when its operator plans to stop.",
    paragraphs: [
      { text: "Zug Capital is the main one of a small family on Polkadot: 02, 04, 18 and 19 all hang under the identity of this validator. That identity was marked \"reasonable\" by the Web3 Foundation. On 1 January 2027, this validator had been active on 65 of the last 84 days." },
      { text: "The family has a closing date. The website in the identity says that Zug Capital stops on 31 March 2027 and asks its backers to choose other validators before then. That can be done without unstaking. Its terms don't allow US citizens, or anyone in the United States, to back it. The website doesn't show this address, which ends in YP3rJE." },
    ],
    questions: [
      {
        question: "Which validators stop on that day?",
        answer: "The website speaks of everything Zug Capital does, without a list. On Polkadot, five active validators carried the name on 1 January 2027: this one and the numbers 02, 04, 18 and 19.",
      },
    ],
    links: [
      { links: [{ href: "/v/1zugca-mnns-polkadot-ggmnns", text: "Zug Capital/19, with the same closing date" }] },
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
  {
    path: "/v/1zugca-uam8-polkadot-91uam8",
    operatorAddress: "1zugcaaABVRXtyepKmwNR4g5iH2NtTNVBz1McZ81p91uAm8",
    name: "Zug Capital/02",
    shortName: "Zug Capital/02",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Zug Capital/02: Polkadot validator, active days and backers",
    description: "Zug Capital/02 was active on most days at the end of 2026, but this Polkadot validator has a closing date. See what its backers can do until then.",
    paragraphs: [
      { text: "Zug Capital/02 was active on 67 of the 84 days before 1 January 2027, more than most of the five Polkadot validators with this name. It won't go on for long, though: the website named in its identity says that Zug Capital ends its work on 31 March 2027. Until then, it wants to carry on as usual." },
      { text: "If your DOT backs this validator, you have until that day to pick others. On Polkadot, you can change your picks at any time, and your DOT stays staked. People in the United States and US citizens are excluded by Zug Capital's terms. Its website doesn't list its validators' addresses. This one ends in 91uAm8." },
    ],
    questions: [
      {
        question: "How do I change my picks on Polkadot?",
        answer: "In the wallet or app you stake with: look for your nominations and choose new ones. You can pick up to 16. It helps to choose several operators, so that one of them stopping doesn't leave you with nobody.",
      },
    ],
    links: [
      { links: [{ href: "/v/1zugca-mnns-polkadot-ggmnns", text: "Zug Capital/19, with the same closing date" }] },
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
  {
    path: "/v/zug-capital-04-polkadot-5zkqzt",
    operatorAddress: "1zugcaebzKgKLebGSQvtxpmPGCZLFoEVu6AfqwD7W5ZKQZt",
    name: "Zug Capital/04",
    shortName: "Zug Capital/04",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Zug Capital/04: Polkadot validator, active days and backers",
    description: "Zug Capital/04 is a Polkadot validator whose operator has said in advance when it stops. See the date, how often it was active and what backers can do.",
    paragraphs: [
      { text: "Zug Capital says in advance when it stops, so the people who back this validator can plan. Its website gives 31 March 2027 as the last day, and says that nobody has to unstake to switch to another validator." },
      { text: "Of the five Polkadot validators with this name, 04 had the fewest active days: 38 of the 84 before 1 January 2027. On the other days, it wasn't chosen for the active group, and DOT behind it earned something only if another validator its owner picked was active. Zug Capital doesn't accept backers who live in the United States or are US citizens. The name and the website come from its identity on Polkadot; the website doesn't show the address, ending in 5ZKQZt." },
    ],
    questions: [
      {
        question: "What happens to my DOT on 31 March 2027?",
        answer: "It stays yours, and it stays staked. But if no other validator you picked is active, it earns nothing from then on until you choose new ones.",
      },
    ],
    links: [
      { links: [{ href: "/v/1zugca-mnns-polkadot-ggmnns", text: "Zug Capital/19, with the same closing date" }] },
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
  {
    path: "/v/1zugca-cdd8-polkadot-uwcdd8",
    operatorAddress: "1zugcacYFxX3HveFpJVUShjfb3KyaomfVqMTFoxYuUWCdD8",
    name: "Zug Capital/18",
    shortName: "Zug Capital/18",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Zug Capital/18: Polkadot validator, active days and backers",
    description: "Zug Capital/18 is a Polkadot validator that plans to stop on 31 March 2027. See how steady it was lately, who may back it and what to do in time.",
    paragraphs: [
      { text: "On 65 of the 84 days before 1 January 2027, Zug Capital/18 was among Polkadot's active validators. There's a date that its backers should write down: 31 March 2027. That's when Zug Capital stops, according to the website in its identity." },
      { text: "The website asks people to pick other validators before that day, so that they don't miss rewards. Their DOT can stay staked while they switch. We couldn't confirm the address on the website, because it doesn't show any. This one ends in UWCdD8." },
    ],
    questions: [
      {
        question: "Can people in the United States back this validator?",
        answer: "Not by Zug Capital's own terms. They exclude US citizens, and people and companies in the United States.",
      },
    ],
    links: [
      { links: [{ href: "/v/1zugca-mnns-polkadot-ggmnns", text: "Zug Capital/19, with the same closing date" }] },
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
];
