/**
 * The nineteenth list of validator introductions: thirty-one more for Solana,
 * approved by the project owner (2027-01-01). The rules, and what each field means, are in
 * `introductions.ts`, which joins the lists. Import them from there.
 */

import type { ValidatorIntroductionEntry } from "@/lib/validators/introductions";

export const VALIDATOR_INTRODUCTIONS_19: readonly ValidatorIntroductionEntry[] = [
  {
    path: "/v/ctvdyh-5umw-solana-225umw",
    operatorAddress: "CtvdyHYt8cMuGVHFarV2RADfoCdnrbd8e9jAsB225uMW",
    name: "SolanaBull 🚀",
    shortName: "SolanaBull",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "SolanaBull: Solana validator commission and rank",
    description: "SolanaBull is a Solana validator with free guides, dashboards and test SOL for people who want to learn. See what's there and what it takes.",
    paragraphs: [
      { text: "SolanaBull makes Solana easier to learn. Its website has more than 90 free guides, from what a blockchain is to how you stake SOL from your own wallet. Its dashboards show what's happening on the network. And if you want to build something, you can ask for up to 10 test SOL at a time, for Solana's practice network." },
      { text: "SolanaBull runs its own Solana validator, and one guide answers a question that many people have: a validator can't withdraw your SOL just because you stake with it. In the past, this one kept a big share of the tips that traders pay to go first: 90% in May 2024, all of them from 11 June to 31 August 2024, and then about 10% until 10 October 2025. On 1 January 2027, it took nothing from the new SOL and nothing from the tips. The vote address on its website ends in y5A4U4." },
    ],
    questions: [
      {
        question: "What is ValidatorCheck on Telegram?",
        answer: "A helper made by SolanaBull. You send it the public address of a validator, and it shows the balance, the stake and the status. You don't have to sign anything with your wallet.",
      },
      {
        question: "Has SolanaBull changed its Solana commission?",
        answer: "Yes. Its share of the new SOL has changed five times since August 2024, between 7% and nothing. The last change was on 3 January 2026, from 4% to nothing.",
      },
    ],
    links: [
      { lead: "Start here: ", links: [{ href: "/what-is-staking", text: "What is staking?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/9gfxqs-xruj-solana-qoxruj",
    operatorAddress: "9gFxqsXbFyrKXUkqpAatonn47uYZ7sEZSnMxhzQoXrUJ",
    name: "LUX8 Labs | 0% fees",
    shortName: "LUX8 Labs",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "LUX8 Labs: Solana validator commission and rank",
    description: "LUX8 Labs runs a Solana validator and wrote a guide on how to choose one. See what it tells you to check, what its wallet does and what it takes.",
    paragraphs: [
      { text: "How do you choose a Solana validator? LUX8 Labs has a good tip: look at how the commission has changed over time, and not just at today's number. Its guide explains what else to check, in short pieces. It also asks people to think of smaller validators, because Solana is harder to stop when the stake is spread out." },
      { text: "So what does its own past look like? SONDA, a site that keeps a record of commissions, shows one change since May 2024: on 18 August 2024, LUX8's share of the tips that traders pay to go first went from 5% to nothing. Before that, it had gone down in steps from 10%. On 1 January 2027, it took nothing from the new SOL and nothing from the tips. The vote address ends in dVQNuf." },
    ],
    questions: [
      {
        question: "Do I need the LUX8 Wallet to stake with LUX8 Labs?",
        answer: "No. Its website tells you to open the Solana wallet you like and look for LUX8 in the list. The LUX8 Wallet is an extra by the same team. You can send, swap and stake SOL with it, also together with a Ledger or a Trezor.",
      },
    ],
    links: [
      { lead: "Also by LUX8 Labs: ", links: [{ href: "/v/lux-near-1near", text: "its validator on NEAR" }] },
      { lead: "Still comparing? ", links: [{ href: "/how-to-choose-a-validator", text: "How to choose a validator" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/bpkafg-nmct-solana-emnmct",
    operatorAddress: "BPKAfGkkzF5u1QRjjB1nWYYbPMUCMPJe1xZPmwEMNMCT",
    name: "GateOmega | SolCircl.app",
    shortName: "GateOmega",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "GateOmega: Solana validator commission and rank",
    description: "GateOmega runs a Solana validator and made SolCircl, a phone app that follows your staked SOL. See who is behind it and what it takes from rewards.",
    paragraphs: [
      { text: "GateOmega made a phone app for people who stake SOL and for people who run a validator. It's called SolCircl. You add a public address, and the app shows what has changed since the last round. You don't have to sign up, and you don't connect your wallet." },
      { text: "The Solana validator belongs to a team of four in Turkey, who also run one on Oasis, another blockchain. In a contest for NEAR validators called Stake Wars III, they won the data science challenge and came 12th out of about 1,300, by their own account. On 1 January 2027, it took 5% of the new SOL and nothing from the tips that traders pay to go first. The vote address on its website ends in ifu25x." },
    ],
    questions: [
      {
        question: "Has GateOmega changed its Solana commission?",
        answer: "Yes. In December 2025, its share of the new SOL went up from nothing to 3% and then to 5%. Three weeks later, its share of the tips went the other way, from 8% to nothing.",
      },
    ],
    links: [
      { lead: "First things first: ", links: [{ href: "/what-is-a-crypto-wallet", text: "What is a crypto wallet?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/giysnf-wpde-solana-x2wpde",
    operatorAddress: "GiYSnFRrXrmkJMC54A1j3K4xT6ZMfx1NSThEe5X2WpDe",
    name: "MonkeDAO",
    shortName: "MonkeDAO",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "MonkeDAO: Solana validator commission and rank",
    description: "MonkeDAO grew out of a monkey NFT collection on Solana and runs a validator of its own. See who decides there, how members meet and what the validator takes.",
    paragraphs: [
      { text: "MonkeDAO is a community that runs its own Solana validator. It says it was the first DAO on Solana to do so. A DAO is a group that decides things together, and here the members vote every year on who leads it. They started out as fans of Solana Monkey Business, one of the first NFT collections on Solana, and today they meet in more than 20 local groups around the world." },
      { text: "On 29 August 2026, the validator was offline for more than an hour in all. Stake earns nothing while a validator is offline. Its share of the tips that traders pay to go first has changed several times since February 2025, between nothing and 10%. On 1 January 2027, it took 5% of the new SOL and 10% of the tips. The vote address ends in JBVmrq." },
    ],
    questions: [
      {
        question: "Do I need a monkey NFT to stake with MonkeDAO?",
        answer: "No, SOL is enough. The NFT is for something else: it opens the door to the community's own chat on Discord.",
      },
    ],
    links: [
      { lead: "What can go wrong: ", links: [{ href: "/staking-risks", text: "Can you lose crypto by staking?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/2x7woa-rthz-solana-jwrthz",
    operatorAddress: "2X7WoaXX9KPqNrNfvguhnwo3rjFPNsfw2t75fGjWRthz",
    name: "Stakely | 0% fee",
    shortName: "Stakely",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Stakely: Solana validator commission and rank",
    description: "Stakely made a free tracker that shows how often the votes of a Solana validator get counted. See who is behind it and what its own validator takes.",
    paragraphs: [
      { text: "A Solana validator earns rewards by voting, but only when its votes make it into the chain in time. Stakely built a free tracker where you can see how often that works, for one validator after another. It also shows which software they run and how many turns they missed." },
      { text: "Stakely has run validators since 2020. Its team of 14 people comes from five countries. Its own Solana validator used to take 5% of the new SOL, and 8% of the tips that traders pay to go first. Both went down to nothing in the summer of 2025, and that's still what it took on 1 January 2027: nothing from the new SOL and nothing from the tips. The vote address ends in i4wE7D." },
    ],
    questions: [
      {
        question: "Does Stakely's staking insurance cover SOL?",
        answer: "Not while the validator takes less than 1%. That's in Stakely's own rules, and on 1 January 2027 it took nothing. For validators that take 1% or more, the insurance pays people back when they lose part of their stake because Stakely made a mistake.",
      },
    ],
    links: [
      { lead: "Also by Stakely: ", links: [{ href: "/v/stakely-io-cosmos-hh54f2", text: "Cosmos Hub" }, { href: "/v/stakely-io-osmosis-cwpt7y", text: "Osmosis" }, { href: "/v/stakely_io-near-1near", text: "NEAR" }] },
      { lead: "Solana and other chains: ", links: [{ href: "/unstaking-times", text: "Unstaking times on 12 chains, side by side" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/8glrba-fez7-solana-yofez7",
    operatorAddress: "8GLRbAstsabZuZUx73AoyfGi1FRCWSUhRgMugFyofEz7",
    name: "Syncnode | 0% Fees | Genesis Validator",
    shortName: "Syncnode",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Syncnode: Solana validator commission and rank",
    description: "Syncnode from Bucharest runs a Solana validator and is one of the 19 guardians of Wormhole. See what a guardian does and what its validator takes.",
    paragraphs: [
      { text: "Syncnode is one of the 19 guardians of Wormhole, a service that carries messages between Solana and other blockchains. A guardian checks each message and signs it, and it takes 13 signatures before a message counts. So no single guardian can decide on its own." },
      { text: "By its own account, the company from Bucharest, Romania, has been around since 2011. It came to blockchains in 2017 and to Solana in 2019, before the main network opened. In between, it took part in the Game of Stakes, a contest for the first Cosmos validators. Its share of the tips that traders pay to go first went from 10% to 5% in May 2025, and to nothing in April 2026. On 1 January 2027, its Solana validator took nothing from the new SOL and nothing from the tips. The vote address ends in XmaA8o." },
    ],
    questions: [
      {
        question: "What does Genesis Validator mean in Syncnode's name?",
        answer: "Genesis is the very start of a blockchain. Syncnode says with it that it was there early. The word is its own choice: on Solana, every validator picks its own name, and nobody checks it.",
      },
    ],
    links: [
      { lead: "New to this? ", links: [{ href: "/what-is-a-validator", text: "What is a validator?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/fphfja-xq1q-solana-kxxq1q",
    operatorAddress: "FphFJA451qptiGyCeCN3xvrDi8cApGAnyR5vw2KxxQ1q",
    name: "ex1arey",
    shortName: "ex1arey",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "ex1arey: Solana validator commission and rank",
    description: "Behind ex1arey there's one person who answers questions on Telegram. See what this Solana validator shows about itself and what it takes from rewards.",
    paragraphs: [
      { text: "With ex1arey, you can talk to the person who runs the Solana validator. One operator looks after it and answers questions on Telegram. The website shows how it's doing with live numbers from Stakewiz, a site that compares Solana validators, and tells you to check them for yourself." },
      { text: "People have staked SOL with ex1arey since February 2023. Its share of the new SOL has changed three times since November 2025: from nothing to 5%, back to nothing in February 2026, and up to 5% again on 31 August 2026. On 1 January 2027, it took 5% of the new SOL and nothing from the tips that traders pay to go first. The vote address on its website ends in RFmdyG." },
    ],
    questions: [
      {
        question: "What does ex1arey do with its 5%?",
        answer: "Its website says that it pays for the hardware. The tips aren't touched: since 6 September 2025, they have all gone to the people who stake.",
      },
    ],
    links: [
      { lead: "Before you click: ", links: [{ href: "/what-your-wallet-asks", text: "What is your wallet asking you to agree to?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/litxav-jzwe-solana-pzjzwe",
    operatorAddress: "LitxAVo3RnYXD2sX1TyRJxfnKy48amXgyGiysPZjZwE",
    name: "Litx - 0% Commission",
    shortName: "Litx",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Litx: Solana validator commission and rank",
    description: "Litx runs a Solana validator in Rotterdam, with a spare in Tokyo that can take over. See what its guide says about rewards and what it takes.",
    paragraphs: [
      { text: "Litx is ready for a bad day. Its Solana validator runs in Rotterdam, and a second computer in Tokyo is set to take over within minutes if the first one stops. The team has built things on Solana since 2020 and has run the validator since 2022." },
      { text: "Its guide says something you don't hear often from a validator: rewards are about the same at most of them, and small differences come and go. So it tells people to look at other things too, such as how well a validator works, how it protects its keys and how big it already is. On 1 January 2027, Litx took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address on its website ends in vvropd." },
    ],
    questions: [
      {
        question: "Can Litx take the SOL I stake?",
        answer: "No. Litx explains that a validator has no access to your staked SOL. It keeps its own keys on hardware wallets, apart from the one that has to be online for voting.",
      },
      {
        question: "Has Litx always had a 0% commission?",
        answer: "No. It took 1% of the new SOL until 20 June 2024. Until 28 October 2025, it also took a share of the tips, 10% at the end.",
      },
    ],
    links: [
      { lead: "Protect your SOL: ", links: [{ href: "/keep-your-wallet-safe", text: "How to keep your crypto wallet safe" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/9fxd1n-fm2e-solana-udfm2e",
    operatorAddress: "9FXD1NXrK6xFU8i4gLAgjj2iMEWTqJhSuQN8tQuDfm2e",
    name: "Grassets Tech | Jito-BAM | IBRL",
    shortName: "Grassets Tech",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Grassets Tech: Solana validator commission and rank",
    description: "Grassets Tech from Dublin runs a Solana validator and sorts blockchain data for apps. See which networks it says yes to and what it takes from rewards.",
    paragraphs: [
      { text: "Grassets Tech from Dublin, Ireland, only works for networks that are open to everyone and that no single company controls. Solana is one of 11 on its list. The team started in 2020, and its engineers look back on more than 20 years of work with big computer systems." },
      { text: "It does more than run validators. For The Graph, it's an indexer: it sorts blockchain data so that apps can find what they need quickly. On 1 January 2027, its Solana validator took nothing from the new SOL and nothing from the tips that traders pay to go first. Until 2 February 2025, it took 5% of the tips. The Solana link on its website leads to the vote address ending in 3i8sCq." },
    ],
    questions: [
      {
        question: "What do BAM and IBRL mean in the name Grassets Tech?",
        answer: "Both are about a faster Solana. BAM is a system by Jito that puts transactions in order before they go into a block. IBRL is short for \"Increase Bandwidth, Reduce Latency\", which means: carry more, and wait less.",
      },
    ],
    links: [
      { lead: "Start here: ", links: [{ href: "/what-is-staking", text: "What is staking?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/sfundn-zlos-solana-spzlos",
    operatorAddress: "SFundNVpuWk89g211WKUZGkuu4BsKSp7PbnmRsPZLos",
    name: "1XP",
    shortName: "1XP",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "1XP: Solana validator commission and rank",
    description: "1XP from South Korea explains what's about to change on Solana and runs a validator from the network's early days. See its free tools and what it takes.",
    paragraphs: [
      { text: "Solana keeps changing, and 1XP helps people follow along. On its free website SIMD.Watch, you can look up more than 150 ideas for changing the network and see how far each one has come. The company near Seoul, South Korea, started in 2020. It also made an app that turns speech into live captions in another language." },
      { text: "Its Solana validator goes back to the network's early days. 1XP took it over from another operator, Staking Fund, and the address stayed the same. Until 24 August 2024, the validator kept all of the tips that traders pay to go first, and then 10% until December 2025. We didn't find when 1XP took over, so the first part may have been before its time. On 1 January 2027, it took 5% of the new SOL and nothing from the tips. The vote address on its website ends in iN1Gow." },
    ],
    questions: [
      {
        question: "Is 1XP the same as 0base.vc?",
        answer: "No, but there's a link. 0base.vc is another Solana validator. 1XP's co-founders run it, separately from the company.",
      },
      {
        question: "Did 1XP change its commission in 2026?",
        answer: "Yes. From 29 March to 3 May, it took nothing from the new SOL. From 2 to 16 December, it took 10% of the tips.",
      },
    ],
    links: [
      { lead: "Run by 1XP's co-founders: ", links: [{ href: "/v/zerot6-uidx-solana-dcuidx", text: "0base.vc on Solana" }] },
      { lead: "Solana and other chains: ", links: [{ href: "/unstaking-times", text: "Unstaking times on 12 chains, side by side" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/zerot6-uidx-solana-dcuidx",
    operatorAddress: "zeroT6PTAEjipvZuACTh1mbGCqTHgA6i1ped9DcuidX",
    name: "0base.vc 🇰🇷 | MEV 🔥",
    shortName: "0base.vc",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "0base.vc: Solana validator commission and rank",
    description: "0base.vc is a Solana validator from South Korea with a free website about what validators earn. See how it works and what it takes itself.",
    paragraphs: [
      { text: "What does a Solana validator earn? 0base.vc lets you look it up. Its free website WhoEarns.live shows the income of validators, round by round, so you can put several next to each other. Everybody may copy the code and the figures. If the website ever closed, anyone could build it again." },
      { text: "0base.vc has run its Solana validator since 2020. The people behind it also founded 1XP, another company from South Korea with a validator, which helps to build WhoEarns.live. From 25 May to 26 August 2024, 0base.vc kept all of the tips that traders pay to go first. On 1 January 2027, 0base.vc took 5% of the new SOL and nothing from the tips. The vote address on WhoEarns.live ends in C6uBPZ." },
    ],
    questions: [
      {
        question: "How often has 0base.vc changed its share of the tips?",
        answer: "Six times since May 2024. The last three: down to nothing on 13 January 2026, up to 10% on 13 November 2026, and back to nothing on 16 December 2026.",
      },
    ],
    links: [
      { lead: "Also by 0base.vc: ", links: [{ href: "/v/0base-vc-akash-cyw7r4", text: "Akash" }, { href: "/v/0base-vc-juno-kjctkq", text: "Juno" }] },
      { lead: "Still comparing? ", links: [{ href: "/how-to-choose-a-validator", text: "How to choose a validator" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/rnxnaj-vwzz-solana-4ovwzz",
    operatorAddress: "RNXnAJV1DeBt6Lytjz4wYzvS3d6bhsfidS5Np4ovwZz",
    name: "RockawayX Firedancer",
    shortName: "RockawayX",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "RockawayX: Solana validator commission and rank",
    description: "RockawayX runs a Solana validator on Firedancer, software written from scratch. See why a second program is good for Solana and what this one takes.",
    paragraphs: [
      { text: "A network is stronger when not everyone uses the same program. That's the idea behind Firedancer, software for Solana validators that a separate team wrote from scratch. If one program has a mistake in it, the other one can keep going. RockawayX runs this validator on Firedancer and was an early user of Frankendancer, a mix of the old and the new software." },
      { text: "RockawayX has worked with Solana since 2020 and also puts money into young crypto companies. Its computers stand in its own data centers and not in a rented cloud. It's also one of the 19 guardians of Wormhole, which carries messages between blockchains. On 1 January 2027, it took 5% of the new SOL and 8% of the tips that traders pay to go first. Its article about Frankendancer links to the vote address ending in RRRohq." },
    ],
    questions: [
      {
        question: "Is RockawayX Infra the same as RockawayX Firedancer?",
        answer: "They're two validators with different addresses. RockawayX Infra uses the same company name, but we didn't find its address on RockawayX's website. So check the address before you stake.",
      },
    ],
    links: [
      { lead: "New to this? ", links: [{ href: "/what-is-a-validator", text: "What is a validator?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/2gdeer-uibx-solana-r8uibx",
    operatorAddress: "2gDeeRa3mwPPtw1CMWPkEhRWo9v5izNBBfEXanr8uibX",
    name: "NuFi",
    shortName: "NuFi",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "NuFi: Solana validator commission and rank",
    description: "NuFi makes a crypto wallet and runs its own Solana validator. See which hardware wallets you can use with it, who is behind it and what it takes.",
    paragraphs: [
      { text: "NuFi helped make it possible to keep SOL on a Trezor, a small device that stores your keys away from the internet. Its own wallet app works with five makes of these devices when you stake SOL: Trezor, Ledger, Keystone, GridPlus and OneKey. The team has made wallets since 2018, when it started with one for Cardano." },
      { text: "The company, NUFI AG, is based in Baar, Switzerland. For its Solana validator, it keeps a second computer ready, and only one of the two votes at a time. Until September 2025, it mostly took 8% of the tips that traders pay to go first, and from 4 December 2025 to 1 February 2026, it took 4% of the new SOL. On 1 January 2027, it took nothing from the new SOL and nothing from the tips. Its staking page links to the vote address ending in M998f7." },
    ],
    questions: [
      {
        question: "Can I stake with NuFi's validator from another wallet?",
        answer: "Yes. Any Solana wallet that lets you pick the validator yourself will do. The validator belongs to the network and not to the wallet.",
      },
    ],
    links: [
      { lead: "Looking for a wallet? ", links: [{ href: "/which-wallet-for-which-chain", text: "Which wallet works with which chain?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/fyrwfm-6d4j-solana-jd6d4j",
    operatorAddress: "FyrwfMaomErzqrFUXMjCJ7mA4u81DsiDdrzC3MJD6d4j",
    name: "1dad | Solfege",
    shortName: "1dad | Solfege",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "1dad | Solfege: Solana validator commission and rank",
    description: "1dad | Solfege uses what its validators earn to help fill Solana's faucet with free test SOL. See who that helps and what its Solana validator takes.",
    paragraphs: [
      { text: "People who build an app on Solana try it out first, with test SOL that only works on a practice network. It comes from a faucet, a website that hands it out for free. 1dad | Solfege helps to keep that faucet full with what its validators earn. When many people ask at once, it can add up to 10 test SOL a minute." },
      { text: "You can watch each payment in and out on its website. Solfege also helps people who are just starting to run a validator, and shares tools with open code. On 1 January 2027, its Solana validator took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address on its website ends in bNusbE." },
    ],
    questions: [
      {
        question: "Can I spend test SOL like normal SOL?",
        answer: "No. It only exists on Solana's practice network, which is called Testnet. It's there so that people can try things out and make mistakes without losing anything.",
      },
      {
        question: "Has 1dad | Solfege taken a share of the tips before?",
        answer: "Yes, between 8% and 10%, from January to April 2024 and from August 2024 to October 2025. Since 14 October 2025, they have all gone to the people who stake.",
      },
    ],
    links: [
      { lead: "New to this? ", links: [{ href: "/what-is-a-validator", text: "What is a validator?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/valigx-niby-solana-doniby",
    operatorAddress: "vALigXFg9wnnhVHN16vNxHxXtAXiBv5QjAE6udoniBY",
    name: "Valigator Open",
    shortName: "Valigator Open",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Valigator Open: Solana validator commission and rank",
    description: "Valigator Open is a Solana validator that publishes a report about itself every month. See what it promises people who stake and what it takes.",
    paragraphs: [
      { text: "Valigator Open publishes a report about itself every month. It says how the Solana validator ran, what it took and what went wrong, if anything did. There are 11 so far, from January to November 2026. In August 2026, the team also explained three proposals for Solana, one by one, and how to vote on them." },
      { text: "It promises people who stake that the commission won't change by surprise. So far, the records fit: we found no change since the validator started in the spring of 2025. On 1 January 2027, it took 4% of the new SOL and 4% of the tips that traders pay to go first. Its policies page links to the vote address ending in wAHFWF." },
    ],
    questions: [
      {
        question: "What's the difference between Valigator Open and Valigator Managed?",
        answer: "Anyone can stake with Valigator Open. Valigator Managed is a private service with a contract, for people and companies that hold a lot of SOL.",
      },
    ],
    links: [
      { lead: "Still comparing? ", links: [{ href: "/how-to-choose-a-validator", text: "How to choose a validator" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/hm19kb-mnjs-solana-dgmnjs",
    operatorAddress: "HM19KBHDJy93DYEJv4iFayMmCbJ1QVAk2EDG6XDgmnJS",
    name: "Hello Moon",
    shortName: "Hello Moon",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Hello Moon: Solana validator commission and rank",
    description: "Hello Moon helps Solana apps get their transactions through quickly, and it runs a Solana validator. See how that works and what the validator takes.",
    paragraphs: [
      { text: "When you press send in a Solana app, somebody has to bring your transaction to the network. That's what Hello Moon does for developers. Its service Lunar Lander takes transactions in 14 places, from Dallas to Dubai and Tokyo, and passes them on as fast as it can." },
      { text: "Hello Moon also lends whole computers to developers and builds tools for Avalanche, another blockchain. Its Solana validator took 10% of the tips that traders pay to go first for four days in October 2025, and none before or after that since early 2025. On 1 January 2027, it took nothing from the new SOL and nothing from the tips. Its staking page links to the vote address ending in egfQLc." },
    ],
    questions: [
      {
        question: "Do I need an API key from Hello Moon to stake SOL?",
        answer: "No. An API key is for developers who use its tools. To stake, you only need a wallet with some SOL in it.",
      },
    ],
    links: [
      { lead: "Before you click: ", links: [{ href: "/what-your-wallet-asks", text: "What is your wallet asking you to agree to?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/3rxkqb-5lns-solana-mf5lns",
    operatorAddress: "3RXKQBRv7xKTQeNdLSPhCiD4QcUfxEQ12rtgUkMf5LnS",
    name: "Chainode Tech & MEV(0% Fee)",
    shortName: "Chainode Tech",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Chainode Tech: Solana validator commission and rank",
    description: "Chainode Tech from Zug, Switzerland, runs a Solana validator and is a guardian of Wormhole. See what else the company does and what it takes.",
    paragraphs: [
      { text: "Chainode Tech has worked with blockchains since 2014, by its own account. The company is based in Zug, Switzerland, and it also helps other companies find out whether a blockchain is of any use to them." },
      { text: "Solana isn't the only network it works on. Its website lists Sui, Ethereum and Monad too, and it's one of the 19 guardians that check the messages between blockchains on Wormhole. On 1 January 2027, its Solana validator took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address ends in gCMotU." },
    ],
    questions: [
      {
        question: "Has Chainode Tech changed its Solana commission?",
        answer: "Not that we could find. One public record goes back to May 2024 and shows no change. Another shows that the tips have all gone to the people who stake since the autumn of 2023.",
      },
    ],
    links: [
      { lead: "Start here: ", links: [{ href: "/what-is-staking", text: "What is staking?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/2wf9v9-umdc-solana-2dumdc",
    operatorAddress: "2Wf9V9rPeVRUTfmWdPedCJuWVr6MFfyLuigEq42DuMDc",
    name: "Blueprint",
    shortName: "Blueprint",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Blueprint: Solana validator commission and rank",
    description: "Blueprint runs a Solana validator and made Solentic, a service that lets AI agents stake SOL. See how it works for people and what it takes.",
    paragraphs: [
      { text: "Blueprint built a way for AI agents to stake SOL. It's called Solentic. An AI agent is a program that does tasks for you, and here it can ask for a transaction, which it then has to sign with its own wallet. Blueprint never sees the private key. You don't need an AI agent, though: people can stake there too." },
      { text: "Solentic lets anyone read the program code it runs on. The company behind it, Blueprint Infrastructure, also makes software that helps funds keep track of what they own. Its validator got its first stake in November 2025. In April 2026, it gave up its commission in two steps, first the 5% of the new SOL and then the 5% of the tips that traders pay to go first. On 1 January 2027, it took nothing from the new SOL and nothing from the tips. The vote address on Solentic's website ends in EhqMg5." },
    ],
    questions: [
      {
        question: "Can I give an AI agent my Solana wallet?",
        answer: "You can, but an agent that can sign with a wallet can also spend everything in it. If you want to try it, make a separate wallet with a small amount, and never type in the recovery phrase of your main one.",
      },
    ],
    links: [
      { lead: "Protect your SOL: ", links: [{ href: "/keep-your-wallet-safe", text: "How to keep your crypto wallet safe" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/9xcxe4-eczt-solana-7peczt",
    operatorAddress: "9xcXe4WRAfbVoVgQmFD5xgFHioL9dD7c74pQZ7PeczT",
    name: "Raiku",
    shortName: "Raiku",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Raiku: Solana validator commission and rank",
    description: "Raiku builds its own version of the software that Solana validators run. See what it's for, what the rkuSOL token is and what the validator takes.",
    paragraphs: [
      { text: "Raiku is working on its own version of the software that Solana validators run. It's for a service called Blackline, which lets the programs of trading firms run right beside the validator, where the blocks are built. Raiku says openly that this is still a prototype." },
      { text: "The company was founded in 2024. In its app, you can stake directly, or you can get rkuSOL, a token that stands for SOL staked with validators that run Raiku's software. Raiku also plans extra rewards for people who stake, but its website says that they aren't live today. From 12 to 18 June 2026, the validator took 5% of the tips that traders pay to go first. On 1 January 2027, it took nothing from the new SOL and nothing from the tips. The vote address ends in H8kbta." },
    ],
    questions: [
      {
        question: "Can I use Blackline if I stake with Raiku?",
        answer: "No. Staking supports Raiku's validators, but Blackline is by invitation only and needs a contract.",
      },
    ],
    links: [
      { lead: "New to this? ", links: [{ href: "/what-is-a-validator", text: "What is a validator?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/mint13-lb8f-solana-xelb8f",
    operatorAddress: "mint13XHZSSxtgHuTSM9qPDEJSbWktpmpM4CZxeLB8f",
    name: "Hanabi Staking 🎆 | Staking Champions | ❌BAM",
    shortName: "Hanabi Staking",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Hanabi Staking: Solana validator commission and rank",
    description: "Hanabi Staking makes free Solana dashboards and shares extra SOL with people who stake. See how Staking Champions works and what the validator takes.",
    paragraphs: [
      { text: "Hanabi Staking thanks the people who stake with it. In Staking Champions, you collect points for your stake, and every epoch, which is one round on Solana, the validator shares out some extra SOL by points. The list is open for everyone to see. Hanabi also makes free dashboards, for example one that shows which validators get SOL from Marinade, a service that spreads stake for its users." },
      { text: "In the past, Hanabi kept a big share of the tips that traders pay to go first: half of them from January 2024, all of them from 20 July 2024 to 8 February 2025, and half again until 20 February 2025. Since then, it has been between nothing and 10%. On 1 January 2027, it took 5% of the new SOL and 10% of the tips. The vote address ends in qh96iR." },
    ],
    questions: [
      {
        question: "How much do you get from Staking Champions?",
        answer: "It's different every time, and it depends on your share of all the points. On 1 January 2027, the first few people on the list were due to get almost all of it, and most others very little.",
      },
    ],
    links: [
      { lead: "Still comparing? ", links: [{ href: "/how-to-choose-a-validator", text: "How to choose a validator" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/stkesv-gd1t-solana-vkgd1t",
    operatorAddress: "STKEsvUSpD38eDxkAJN6cENMYfjVxieajVpmVVkgd1t",
    name: "Orangefin by SOL Strategies",
    shortName: "Orangefin",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Orangefin: Solana validator commission and rank",
    description: "Orangefin is a Solana validator that changed owners: it belongs to SOL Strategies from Canada. See what has changed since and what it takes.",
    paragraphs: [
      { text: "Orangefin gives more to the people who stake than it did before it changed hands. SOL Strategies, a company from Canada, took it over on 31 December 2024. Less than four months later, on 18 April 2025, it stopped taking a share of the tips that traders pay to go first. Before that, it was 6%." },
      { text: "SOL Strategies shows three more validators on its website: Laine, Cogent and one with the company's own name. They don't all take the same share, so look at the one you pick. On 1 January 2027, Orangefin took nothing from the new SOL and nothing from the tips. The vote address ends in bFymSe." },
    ],
    questions: [
      {
        question: "What happens to my staked SOL when a validator is sold?",
        answer: "Your SOL isn't part of the sale. It stays in your own stake account, and only you can take it out. The new owner can change the commission, though.",
      },
    ],
    links: [
      { lead: "More validators by SOL Strategies: ", links: [{ href: "/v/ssmbeo-oqly-solana-jkoqly", text: "SOL Strategies" }, { href: "/v/la1nez-m3wc-solana-rpm3wc", text: "Laine" }, { href: "/v/cogent-ypda-solana-d4ypda", text: "Cogent" }] },
      { lead: "What can go wrong: ", links: [{ href: "/staking-risks", text: "Can you lose crypto by staking?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/ssmbeo-oqly-solana-jkoqly",
    operatorAddress: "SSmBEooM7RkmyuXxuKgAhTvhQZ36Z3G2WsmLGJKoQLY",
    name: "SOL Strategies",
    shortName: "SOL Strategies",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "SOL Strategies: Solana validator commission and rank",
    description: "SOL Strategies is a listed company from Canada that runs several Solana validators. See what it has to publish and what this validator takes.",
    paragraphs: [
      { text: "Anyone can read the financial reports of SOL Strategies. The company is listed on stock exchanges in Canada and the United States, so it has to publish them. It has been listed in Canada since 2018 and used to be called Cypherpunk Holdings. Today it runs Solana validators and owns Houdini, a service for private swaps between blockchains." },
      { text: "This validator carries the company's own name. It later bought others too. One of them is Laine, which also makes Stakewiz, a free website where you can compare Solana validators. Until 14 October 2024, this one took nothing from the new SOL. On 1 January 2027, it took 5% of the new SOL and 10% of the tips that traders pay to go first. The vote address ends in GNfeyP." },
    ],
    questions: [
      {
        question: "Do I own a part of SOL Strategies when I stake with it?",
        answer: "No. Staking SOL and owning shares are two different things. Your SOL stays yours, and you don't become an owner of the company.",
      },
    ],
    links: [
      { lead: "Its other validators: ", links: [{ href: "/v/la1nez-m3wc-solana-rpm3wc", text: "Laine" }, { href: "/v/cogent-ypda-solana-d4ypda", text: "Cogent" }, { href: "/v/stkesv-gd1t-solana-vkgd1t", text: "Orangefin" }] },
      { lead: "Solana and other chains: ", links: [{ href: "/unstaking-times", text: "Unstaking times on 12 chains, side by side" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/pid2fd-kvuo-solana-3jkvuo",
    operatorAddress: "Pid2fD3fJB1Dns54pHYzttSZAmfBG9xKFh28b3jkVUo",
    name: "Pine Stake",
    shortName: "Pine Stake",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Pine Stake: Solana validator commission and rank",
    description: "Pine Stake is a Solana validator by a team from Brazil that teaches beginners and helps artists. See its tools, its record and what it takes.",
    paragraphs: [
      { text: "Pine Stake is there for people in Brazil who are new to Solana. The team teaches the basics and helps artists bring their first work to the blockchain. Its website is in Portuguese and English and has a calendar that shows when each round on Solana begins and ends. People who build apps can ask it for test SOL." },
      { text: "On 9 December 2026, the validator was offline for more than four hours. Stake earns nothing while a validator is offline. Since 1 July 2026, it was offline 16 times, for more than five hours in all. The commission moves a lot: since January 2025, it has switched between 5% and nothing for the new SOL, and between 10% and nothing for the tips that traders pay to go first. On 1 January 2027, it took 5% of the new SOL and 10% of the tips. The vote address ends in jPAHe3." },
    ],
    questions: [
      {
        question: "What does Pine Stake do with its commission?",
        answer: "By its own account, it pays for the servers and the votes first. A part of the rest goes into teaching new people, and the remainder into the validator, the team and other costs.",
      },
    ],
    links: [
      { lead: "First things first: ", links: [{ href: "/what-is-a-crypto-wallet", text: "What is a crypto wallet?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/3ckkao-uofx-solana-ksuofx",
    operatorAddress: "3CKKAoVi94EnfX8QcVxEmk8CAvZTc6nAYzXp1WkSUofX",
    name: "Solid State Nodes",
    shortName: "Solid State Nodes",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Solid State Nodes: Solana validator commission and rank",
    description: "Solid State Nodes runs validators on Solana and NEAR and builds tools for digital government. See how you stake SOL there and what it takes.",
    paragraphs: [
      { text: "The team of Solid State Nodes also builds tools for digital government, and it takes part in hackathons, where people make something new in a few days. It runs validators on two networks, Solana and NEAR." },
      { text: "Its share has gone down over time. In August 2024, it went from 7% to 5% of the new SOL, and in March 2025 to nothing. In September 2025, it stopped taking 10% of the tips that traders pay to go first, and apart from eleven days at the end of 2025, it has stayed that way. On 1 January 2027, it took nothing from the new SOL and nothing from the tips. The vote address on its website ends in hE8Q2Q." },
    ],
    questions: [
      {
        question: "Why does staking SOL cost a little extra at the start?",
        answer: "It's a deposit and not a fee. Solana asks for it for every stake account, and it goes back to your wallet when you withdraw. Solid State Nodes shows the amount before you confirm.",
      },
    ],
    links: [
      { lead: "Also by this team: ", links: [{ href: "/v/solidstate-near-1near", text: "its validator on NEAR" }] },
      { lead: "Looking for a wallet? ", links: [{ href: "/which-wallet-for-which-chain", text: "Which wallet works with which chain?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/mlownn-nrfw-solana-b8nrfw",
    operatorAddress: "mLoWNNbbErLUcx9QFxZBWCBAPJM57d8F3NxwjB8NRfW",
    name: "mallow",
    shortName: "mallow",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "mallow: Solana validator commission and rank",
    description: "mallow is a marketplace for digital art that runs its own Solana validator to support artists. See how that works and what it takes from rewards.",
    paragraphs: [
      { text: "mallow uses its validator to support art. It's a marketplace on Solana where artists sell their digital work, and it says that a part of what it earns from staking goes into a fund for artists and cultural projects. On its Talkboard, artists show how they work and write guides for each other. You can read it without signing in." },
      { text: "Since 1 July 2026, the validator was offline 28 times, for more than twelve hours in all. Almost six of them were on 21 July, and three more outages lasted an hour or more, from 25 November to 6 December. Stake earns nothing while a validator is offline. Until 17 December 2026, it took 10% of the tips that traders pay to go first. On 1 January 2027, it took 5% of the new SOL and nothing from the tips. The vote address in mallow's guide ends in kpZNd6." },
    ],
    questions: [
      {
        question: "What's the difference between staking with mallow and mallowSOL?",
        answer: "If you stake directly, your SOL is locked until you unstake and the current round on Solana ends. At the start of 2027, that took a little more than a day at most. With mallowSOL, you hold a token that stands for staked SOL, and you can use it to buy art on mallow. A token like that has risks of its own.",
      },
    ],
    links: [
      { lead: "Solana and other chains: ", links: [{ href: "/unstaking-times", text: "Unstaking times on 12 chains, side by side" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/sagagd-fnxj-solana-xyfnxj",
    operatorAddress: "SaGAgdkowooXBrHihpmE8gsjf1dUG7n5SqnyJxYFnXJ",
    name: "Saga DAO",
    shortName: "Saga DAO",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Saga DAO: Solana validator commission and rank",
    description: "Saga DAO is a community of phone owners with its own Solana validator. See how the members decide, what they test and what the validator takes.",
    paragraphs: [
      { text: "Saga DAO began as a chat between a few people who had bought the same phone, the Saga. Today the members hold elections, run a house for creators at big Solana events, and try out new apps before they come out. What the validator earns goes back into the community, by its own account." },
      { text: "On 12 October 2026, the validator was offline for more than an hour and a half. Stake earns nothing while a validator is offline. Since 1 July 2026, it was offline 29 times, for more than three hours in all. Its share of the new SOL has changed five times since March 2026, between nothing and 5%. On 30 December 2026, its share of the tips that traders pay to go first went down from 10%. On 1 January 2027, it took 5% of the new SOL and 2.5% of the tips. The vote address ends in UJ45aw." },
    ],
    questions: [
      {
        question: "Do I need a Saga phone to stake with Saga DAO?",
        answer: "No. You can stake with any Solana wallet that lets you choose the validator. The phone matters if you want to join the DAO: members have to show that they own a real device.",
      },
    ],
    links: [
      { lead: "Before you click: ", links: [{ href: "/what-your-wallet-asks", text: "What is your wallet asking you to agree to?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/eatpcz-sy7f-solana-mcsy7f",
    operatorAddress: "EATpCzQNs8BzZh1mx1hXMAJm3o1MLXakTXr4UEmcsY7f",
    name: "EAT TRIBE",
    shortName: "EAT TRIBE",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "EAT TRIBE: Solana validator commission and rank",
    description: "EAT TRIBE runs a Solana validator and a tool that gets deposits back from empty token accounts. See how it works and what the validator takes.",
    paragraphs: [
      { text: "EAT TRIBE made a tool that cleans up Solana wallets. It's called Phoenix Protocol. It finds token accounts that are empty, closes them, and brings back the small deposit that was locked in each one. EAT stands for Engineering Apes in Tech. There are two people behind it, and an NFT collection of 3,333 apes." },
      { text: "On 15 October 2026, the validator was offline for more than five and a half hours, and on 7 September 2026, for almost two. Stake earns nothing while a validator is offline. Since 1 July 2026, it was offline 24 times, for more than nine hours in all. Its share of the new SOL has changed 17 times since November 2025, between nothing and 5%. On 1 January 2027, it took 5% of the new SOL and nothing from the tips that traders pay to go first. The vote address ends in D9nQiV." },
    ],
    questions: [
      {
        question: "Why is there SOL locked in empty token accounts?",
        answer: "Solana asks for a small deposit for every account, and gives it back when the account is closed. Before you let any tool do that, read in your wallet what you're about to sign. Phoenix takes a fee too, but we didn't find out how much.",
      },
    ],
    links: [
      { lead: "Before you click: ", links: [{ href: "/what-your-wallet-asks", text: "What is your wallet asking you to agree to?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/noditg-ejpu-solana-m4ejpu",
    operatorAddress: "NoditgWLFbgnbPjfHP8QQrjxvuhCayTZWHw9pM4EJpu",
    name: "Nodit",
    shortName: "Nodit",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Nodit: Solana validator commission and rank",
    description: "Nodit from Seoul gives app builders data from many blockchains and runs a Solana validator. See who is behind it and what the validator takes.",
    paragraphs: [
      { text: "Nodit makes it easier to build an app on a blockchain. Developers get the data of more than 70 networks from it and don't have to run a computer for each one. It belongs to Lambda256, a company in Seoul, South Korea." },
      { text: "Its Solana validator is still young: it started at the end of April 2026. Nodit wrote a report about it every month from June to November 2026. The one for July, for example, says that the computers moved from Japan to Chicago. To get a full report, you have to leave your name, your company and your work email. On 1 January 2027, the validator took nothing from the new SOL and nothing from the tips that traders pay to go first, and we found no change before that. The vote address ends in nSsbFB." },
    ],
    questions: [
      {
        question: "Does Nodit hold my SOL when I stake with it?",
        answer: "No. You stake from your own wallet, and Nodit says itself that it never holds or controls staked SOL.",
      },
    ],
    links: [
      { lead: "Still comparing? ", links: [{ href: "/how-to-choose-a-validator", text: "How to choose a validator" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/7ppxqg-ajxd-solana-qvajxd",
    operatorAddress: "7PpXQgDb9eCHN1Uudgi77Wm89cRz4T85YgDw83qvaJXd",
    name: "Nodance 💃 00",
    shortName: "Nodance",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Nodance: Solana validator commission and rank",
    description: "Nodance wrote a free toolkit that helps people check their validator computers. See what it shows about its own Solana validator and what it takes.",
    paragraphs: [
      { text: "Nodance helps other people who run validators. It wrote a free toolkit with open code that checks whether a validator's computer is healthy and whether its backup is ready. It works for Solana and for Monad, another blockchain." },
      { text: "Nodance also shows its own work. Its Validator Observatory lists the results of its Solana validator round by round, and it says where each number comes from and when it was read. In the summer of 2025, it took 5% of the new SOL for less than two weeks, and until 12 September 2025, it took 10% of the tips that traders pay to go first. On 1 January 2027, it took nothing from the new SOL and nothing from the tips. The vote address ends in epDF7F." },
    ],
    questions: [
      {
        question: "What is a completed epoch?",
        answer: "An epoch is one round on Solana. At the start of 2027, a round lasted a little more than a day. Once it's completed, its numbers are final, so they're good for comparing validators.",
      },
    ],
    links: [
      { lead: "New to this? ", links: [{ href: "/what-is-a-validator", text: "What is a validator?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/besovd-nzxm-solana-tenzxm",
    operatorAddress: "BeSovDCzhEAfgwDyXBuhmCFKsu5WQ3PaX61GEfteNzXM",
    name: "Yonta Labs - LST 0e MEV -",
    shortName: "Yonta Labs",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Yonta Labs: Solana validator commission and rank",
    description: "Yonta Labs explains staking SOL with a community garden and runs a Solana validator. See what the picture means and what the validator takes.",
    paragraphs: [
      { text: "Yonta Labs has found a good picture for staking: a community garden. Your SOL are the seeds, and the validators are the gardeners. Seeds that stay in your pocket don't grow, so you choose a gardener who plants them for you. Its website also answers other questions that beginners have, in plain words." },
      { text: "The website says that Yonta Labs takes no commission. For the new SOL, that's what the network shows too. But on 1 January 2027, it took 10% of the tips that traders pay to go first. That share was all of the tips for about a month at the end of 2023, 10% after that, and nothing from 18 June to 27 October 2024. The vote address ends in 9YLkcV." },
    ],
    questions: [
      {
        question: "What is yontaSOL?",
        answer: "A token that stands for SOL that is staked through Yonta Labs. You can hold it, swap it or use it in other apps while the SOL stays staked. That's called liquid staking.",
      },
    ],
    links: [
      { lead: "Solana and other chains: ", links: [{ href: "/unstaking-times", text: "Unstaking times on 12 chains, side by side" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/5xkjwd-ptoq-solana-amptoq",
    operatorAddress: "5XKJwdKB2Hs7pkEXzifAysjSk6q7Rt6k5KfHwmAMPtoQ",
    name: "Moonlet",
    shortName: "Moonlet",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Moonlet: Solana validator commission and rank",
    description: "Moonlet runs a Solana validator and a public access point that wallets and apps can use. See what that is, who the team is and what it takes.",
    paragraphs: [
      { text: "Moonlet keeps a door to Solana open for everyone. Wallets and apps need a computer that they can ask what's on the blockchain, and Moonlet runs a public one, next to private ones for companies. Its engineers have worked with blockchains since 2017." },
      { text: "On Solana, Moonlet's share has gone down over time. In August 2024, it went from 7% to 5% of the new SOL. In August 2025, its share of the tips that traders pay to go first went from 10% to 5%, and in November 2025 to nothing. On 1 January 2027, it took 5% of the new SOL and nothing from the tips. The vote address ends in foJjbh." },
    ],
    questions: [
      {
        question: "What is a Solana RPC node?",
        answer: "It's a computer that answers questions about Solana. When your wallet shows your balance, it has just asked one. An RPC node passes on your transactions too, but it doesn't vote like a validator does.",
      },
    ],
    links: [
      { lead: "Also by Moonlet: ", links: [{ href: "/v/moonlet-cosmos-tqxqnu", text: "its validator on Cosmos Hub" }] },
      { lead: "Start here: ", links: [{ href: "/what-is-staking", text: "What is staking?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
];
