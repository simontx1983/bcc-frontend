/**
 * The fourteenth list of validator introductions: thirty-eight more for Solana,
 * approved by the project owner (2026-12-31). The rules, and what each field means, are in
 * `introductions.ts`, which joins the lists. Import them from there.
 */

import type { ValidatorIntroductionEntry } from "@/lib/validators/introductions";

export const VALIDATOR_INTRODUCTIONS_14: readonly ValidatorIntroductionEntry[] = [
  {
    path: "/v/ctwsru-213y-solana-sg213y",
    operatorAddress: "CTwsruptUccEtZGNxBDbuusHYxkBX3P6ndrxVjSG213y",
    name: "CryptoVik",
    shortName: "CryptoVik",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "CryptoVik: Solana validator commission and rank",
    description: "CryptoVik built StakeMap, where you can see which validators a wallet stakes with and what they earned for it. See how it works and what it takes.",
    paragraphs: [
      { text: "Type a wallet's address into StakeMap, and it shows you which validators that wallet stakes with, what they really earned for it and what lies idle. CryptoVik built it. The address you type stays in your browser, and the data is free for anyone to use." },
      { text: "One person runs CryptoVik and has had a validator on Solana since September 2021. They're part of the Ukrainian validator community, and write articles that explain changes on Solana in plain words. On 31 December 2026, the validator took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in 9V6bub." },
    ],
    questions: [
      {
        question: "Do I have to connect my wallet to StakeMap?",
        answer: "No. You only type or paste the address. It covers SOL that a wallet stakes directly with any validator. Pool tokens such as JitoSOL aren't included.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/av8eny-nbfe-solana-ylnbfe",
    operatorAddress: "Av8EnYrPBnSJHK5e2wmTdnCpSy7nzmBgyFaUKSyLnBfe",
    name: "AndrewInUA",
    shortName: "AndrewInUA",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "AndrewInUA: Solana validator commission and rank",
    description: "A former journalist from Ukraine runs AndrewInUA and explains Solana in plain words. See the free check for your stake and what it takes.",
    paragraphs: [
      { text: "AndrewInUA was a journalist before running a validator, and still writes for people who aren't programmers. Open Solana Hub, made by the same person, explains Solana in plain English and Ukrainian. It also has a free check for people who already stake: you paste your address and see what you earned last time." },
      { text: "The operator started with a test validator in March 2022, weeks after Russia's full-scale invasion of Ukraine began, and joined the main network in August 2023. On 31 December 2026, the validator took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address its site gives ends in P2ho8K." },
    ],
    questions: [
      {
        question: "Can it tell me when my validator raises its commission?",
        answer: "Yes. The check can also send you messages on Telegram for up to five wallets. If a validator's cut went up since the last look, you get a note.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/2p9zya-6jrl-solana-gk6jrl",
    operatorAddress: "2P9ZYA4vBoBBr56hrEFTmrd5ctuz3r7wtvRYmbgk6jRL",
    name: "Sunshine",
    shortName: "Sunshine",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "Sunshine: Solana validator commission and rank",
    description: "Sunshine is run by one person from Ukraine's Solana community who also makes a tool for stakers. See what else they do and what it takes.",
    paragraphs: [
      { text: "\"A validator with a face, not just an address\" is how Sunshine describes itself. The person behind it goes to community events in Ukraine, takes part in hackathons, and builds Sunshine Staking, a tool that helps people keep an eye on their stake and spread it out." },
      { text: "That project was made for a worldwide Solana contest in spring 2026. The validator began on a test network in 2021 and joined the main one in 2022. On 31 December 2026, it took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in RmUiVH." },
    ],
    questions: [
      {
        question: "Why would I spread my stake over several validators?",
        answer: "If one of them stops, only that part stops earning. It also helps Solana, because the voting power isn't in so few hands.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/8augxy-nzyw-solana-wpnzyw",
    operatorAddress: "8augxYLUge2iWmitQMwbcBL5VQEpsM6aJdRofhwpnzyw",
    name: "Stake.Cake",
    shortName: "Stake.Cake",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "Stake.Cake: Solana validator commission and rank",
    description: "Stake.Cake writes guides about staking SOL in five languages and tells you where its own interest lies. See what it offers and what it takes.",
    paragraphs: [
      { text: "Stake.Cake says openly that it has an interest in where you stake: its own validator is in its rankings of Solana validators. It says the same rules apply to every validator there, and that the site takes no ads and no paid places." },
      { text: "Around those rankings, it has written guides for staking, unstaking and choosing a validator, in English, Japanese, Korean, German and Turkish. Its validator joined Solana in March 2022. On 31 December 2026, it took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in 5KMU5h." },
    ],
    questions: [
      {
        question: "How does it earn anything if it takes no commission?",
        answer: "From the blocks its validator makes. More stake means more blocks, and Stake.Cake names that as the reason for its interest.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/2nhgaj-dqot-solana-grdqot",
    operatorAddress: "2nhGaJvR17TeytzJVajPfABHQcAwinKoCG8F69gRdQot",
    name: "WinStake Labs",
    shortName: "WinStake Labs",
    written: "31 December 2026",
    changed: "2027-01-01",
    title: "WinStake Labs: Solana validator commission and rank",
    description: "WinStake Labs sets aside part of its profit for a wild cat rescue center in Ukraine. See how far the plan is and what the validator takes.",
    paragraphs: [
      { text: "Lynxes, servals and other wild cats that people bought as pets and then gave up: WinStake Labs wants to give them a home. It says that 10% of its profit goes into a fund for a rescue center in the Zaporizhzhia region of Ukraine. The operator lives with a serval called Vatra." },
      { text: "The center doesn't exist yet. The website says buying the land is the step it's working on. The operator also keeps a list of more than 100 tools for Solana, most of them made by the community. On 31 December 2026, the validator took nothing from the new SOL and nothing from the tips that traders pay to go first. On 20 August 2026, it was offline twice, for more than an hour and a half in all. The vote address on its site ends in irZaUr." },
    ],
    questions: [
      {
        question: "Does part of my rewards go to the wild cats?",
        answer: "No. The website speaks of a share of the operator's own profit. Your rewards don't get smaller because of it.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/deepm3-z51p-solana-78z51p",
    operatorAddress: "DeepM3FDWaAb7o53rvyZk5YvHLG3FvDiVXJLRY78z51p",
    name: "DeepStake",
    shortName: "DeepStake",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "DeepStake: Solana validator commission and rank",
    description: "DeepStake made a free building block that lets validators offer staking on their own website. See what it does for you and what the validator takes.",
    paragraphs: [
      { text: "DeepStake built a small staking window that other validators can put on their own websites, for free. It covers ordinary staking and three stake pools: BlazeStake, The Vault and JPool. The code is open, and what the validator earns pays for the work on it." },
      { text: "It also helped to test Solana's new way of voting before the switch in October 2026. On 31 December 2026, the validator took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in 3HTpL5." },
    ],
    questions: [
      {
        question: "If I stake through that window, does DeepStake hold my SOL?",
        answer: "No. Your wallet signs, and with ordinary staking, the SOL stays in a stake account that belongs to you. With a pool, you hold the pool's token instead.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/gvalrr-n4bh-solana-snn4bh",
    operatorAddress: "gVALrRd3xq4D62KJNGDCpMMGz976w2x1Vo79mSNn4bh",
    name: "Cirro",
    shortName: "Cirro",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "Cirro: Solana validator commission and rank",
    description: "Cirro made LST Radar, which shows what holding a staking token on Solana really brought. See what else it built and what its validator takes.",
    paragraphs: [
      { text: "What did a token that stands for staked SOL really bring the people who held it? Cirro's site LST Radar looks back and works it out for each one, with the costs of getting in and out counted. It's free to use, and it explains how it does the math." },
      { text: "Cirro used to be called Guardian, and some wallets may still show the old name. Its team also gives free warnings to other validators through a project called Sudo Frens. On 31 December 2026, it took 5% of the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in fSEnx8." },
    ],
    questions: [
      {
        question: "Where does the name Cirro come from?",
        answer: "From cirrus clouds. Their ice crystals bend light into a ring around the sun, and the site names that as its inspiration.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/puffin-jsyy-solana-r1jsyy",
    operatorAddress: "puffinQSvKFriPbyE5atyx1ptfnyytovbzxybr1jsyy",
    name: "Puffin",
    shortName: "Puffin",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "Puffin: Solana validator commission and rank",
    description: "Part of Puffin's own work now ships with Firedancer, one of the programs Solana runs on. See what it changed and what this validator takes.",
    paragraphs: [
      { text: "Puffin wrote a program that decides which payments go into a block first, and called it Pebble. The first version is now part of Firedancer, one of the programs that Solana validators run. So other validators can use what Puffin built." },
      { text: "Its aim is that a sender gets ahead through the fee they offer, and not by being quicker than everyone else. Puffin has run its validator since May 2025. On 31 December 2026, it took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in 5WQqwp." },
    ],
    questions: [
      {
        question: "Does Pebble change anything for me when I stake?",
        answer: "Not directly. It's meant to raise what the validator itself earns from blocks. Your rewards come from its votes and its commission.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/icex1c-xrxe-solana-7xxrxe",
    operatorAddress: "icex1C6pnZxznQWiHZZANjGU8nZ8kNquFnjyY7XXrXE",
    name: "BrewlabsHQ",
    shortName: "Brewlabs",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "Brewlabs: Solana validator commission and rank",
    description: "Brewlabs writes tools for people who run Solana validators and puts the code online. See what they're for and what its own validator takes.",
    paragraphs: [
      { text: "\"The tools we wish existed\" is what Brewlabs says it builds, and it puts the code online. There are helpers for looking after a validator, for managing a stake pool and for working out when a moment on Solana will come." },
      { text: "Brewlabs also owns iceSOL and is a co-owner of dynoSOL, two tokens that stand for staked SOL. On 31 December 2026, the validator took 5% of the new SOL and 10% of the tips that traders pay to go first. The vote address on its site ends in B3JAaj." },
    ],
    questions: [
      {
        question: "Is iceSOL the same as staking with this validator?",
        answer: "No. With iceSOL, you hold a token of a pool, and the pool has its own rules and costs. If you stake here from your wallet, you hold a stake account and no token.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/bnthbl-ubrg-solana-jtubrg",
    operatorAddress: "BNtHBLo1L2vAG7PBQ6mJvWz7GqVPxBnioXsY2Gjtubrg",
    name: "CatalystX - Innovation OnChain",
    shortName: "CatalystX",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "CatalystX: Solana validator commission and rank",
    description: "CatalystX explains on its own site why two trackers disagree about its time online. See how it's set up and what it takes from your rewards.",
    paragraphs: [
      { text: "One website said CatalystX had been online for all of the last 30 days, another had noted about a minute offline. CatalystX put both on its own page in September 2026 and explained why they differ." },
      { text: "A company called S3RDV LLC runs the validator in Rotterdam, with stand-ins ready in Frankfurt and Madrid. It also sells fast connections to companies that build on Solana. On 31 December 2026, it took 5% of the new SOL and 10% of the tips that traders pay to go first. The vote address on its site ends in G7ocnx." },
    ],
    questions: [
      {
        question: "Why do trackers show different times online?",
        answer: "They measure differently. One of them only takes samples, and CatalystX says a hit there doesn't prove by itself that a machine was down.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/cpnngg-gavx-solana-7ygavx",
    operatorAddress: "CpNnGGhgVATJAbzHUXdrcGfpPiGuZyPka4QUmH7YgavX",
    name: "DICS - Degen Infrastructure Core Services",
    shortName: "DICS",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "DICS: Solana validator commission and rank",
    description: "DICS is the Solana validator of the Degenerate Ape Academy, an NFT community. See where its commission goes and what else belongs to it.",
    paragraphs: [
      { text: "\"We eat crayons. We don't skip slots.\" DICS is the validator of the Degenerate Ape Academy, an NFT community on Solana, and it keeps the community's sense of humor. Its commission goes to the Academy." },
      { text: "You don't need one of the apes to stake here. On 31 December 2026, the validator took 5% of the new SOL and nothing from the tips that traders pay to go first. The vote address its site links to ends in JUhyvu." },
    ],
    questions: [
      {
        question: "What is the Draw?",
        answer: "A lottery for people who hold dicSOL, the token for SOL staked with DICS. On 31 December 2026, the site said it was paused and would come back, without giving a date.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/2akkni-wpbc-solana-tpwpbc",
    operatorAddress: "2AKKnirWVZMhnzuwqpizw9SwfZjGpRFLx2zCCNtPWpbc",
    name: "The Chimpions",
    shortName: "The Chimpions",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "The Chimpions: Solana validator commission and rank",
    description: "The Chimpions are 222 NFTs whose holders run a Solana validator together. See who decides, what they give away and what the validator takes.",
    paragraphs: [
      { text: "Behind this validator are the holders of 222 animated NFTs, who decide together what happens. Every six months, they elect a council of eight, and at least five of them must sign before money moves. What the validator earns helps to pay for their projects." },
      { text: "They also give away the tools they run it with. One of them, Arise, turns an empty server into a validator, and anyone may read and use the code. On 31 December 2026, the validator took 5% of the new SOL and nothing from the tips that traders pay to go first. Its vote address ends in YTeLAo. Their site shows another address of the same validator, its identity." },
    ],
    questions: [
      {
        question: "Do I need one of the NFTs to stake here?",
        answer: "No. Anyone with SOL can stake with this validator. The votes about the community's money belong to the NFT holders.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/sa1lfx-mrcr-solana-4smrcr",
    operatorAddress: "SA1LFXr4os2P4VKGUyRv84uFfuUYgcQkFh2uA4SmRcr",
    name: "Salmon Wallet",
    shortName: "Salmon Wallet",
    written: "31 December 2026",
    changed: "2027-01-01",
    title: "Salmon Wallet: Solana validator commission and rank",
    description: "Salmon is a Solana wallet with open code, and since June 2026 it also runs a validator. See how the two belong together and what it takes.",
    paragraphs: [
      { text: "Salmon makes a wallet for Solana that starts small. It holds only the basics, and you add more functions if you want them. The code is open, and your keys stay with you." },
      { text: "In June 2026, the team also started this validator. You couldn't stake with it from inside the Salmon app yet: on 31 December 2026, the website still said \"coming soon\". Other wallets for Solana can do it. That day, the validator took 5% of the new SOL and 10% of the tips that traders pay to go first. From July to December 2026, it was offline for more than three hours in all, mostly for a few minutes at a time. The longest time was almost two and a half hours, on 2 December. The site links to this validator, and its vote address ends in hWJsCz." },
    ],
    questions: [
      {
        question: "Do I need the Salmon wallet to stake here?",
        answer: "No. You can use any Solana wallet that lets you choose a validator yourself.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/natekh-kxdc-solana-fnkxdc",
    operatorAddress: "nateKhsYkrVc992UuTfAhEEFQqr2zQfpGg9RafNkxdC",
    name: "Epoch.Day",
    shortName: "Epoch.Day",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "Epoch.Day: Solana validator commission and rank",
    description: "Epoch.Day answers one question: when does the current epoch on Solana end where you live? See why that matters and what its validator takes.",
    paragraphs: [
      { text: "When you stake or unstake SOL, it only takes effect when the epoch ends. Epoch.Day is a website that does one thing: it shows when the current epoch started and when it will end, in your own time zone." },
      { text: "The people behind it call their validator Anderson & Anderson as well. On 31 December 2026, it took 5% of the new SOL and nothing from the tips that traders pay to go first. The staking link on its site leads to the vote address that ends in PMKjn1." },
    ],
    questions: [
      {
        question: "How long is an epoch?",
        answer: "At the end of 2026, about 26 hours. The end is an estimate, because it depends on how fast Solana makes its blocks.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/facb6b-mv2o-solana-yamv2o",
    operatorAddress: "FACb6bbTDRBHCK999V8ox8jga5JBnt1r3vvzmAYAMv2o",
    name: "Lantern",
    shortName: "Lantern",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "Lantern: Solana validator commission and rank",
    description: "Lantern has a free tool to split, merge and move your stake, whichever validator you use. See what else it made and what its validator takes.",
    paragraphs: [
      { text: "Lantern made a tool that puts all your stake accounts on one page. You can split them, merge them, send them to another wallet or move them to a different validator, and it doesn't have to be Lantern." },
      { text: "Another of its tools, Wick, turns the rewards from staked SOL into a different token. That one works through Lantern's own token, lanternSOL. On 31 December 2026, the validator took 4% of the new SOL and 5% of the tips that traders pay to go first. The site links to this validator, and its vote address ends in XGv8QJ." },
    ],
    questions: [
      {
        question: "Why would I split a stake account?",
        answer: "So you can move or unstake one part and leave the rest earning. Solana treats each stake account as a whole.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/d3htsc-ctqz-solana-anctqz",
    operatorAddress: "D3htsc6iRQJLqCNWcC2xcZgUuvcd1JT8zoYNqraNcTQz",
    name: "pico🙄.sol",
    shortName: "pico🙄.sol",
    written: "31 December 2026",
    changed: "2027-01-01",
    title: "pico🙄.sol: Solana validator commission and rank",
    description: "pico🙄.sol is a validator from Tokyo that works on Solana only. See how it explains Solana's votes to stakers and what it takes from rewards.",
    paragraphs: [
      { text: "In August 2026, stakers could vote on Solana's future themselves for the first time, and pico🙄.sol explained how. Its articles, in Japanese and English, say what was on the ballot and how you overrule your validator for your own stake." },
      { text: "The company behind it, pico LLC, is from Tokyo and says it won't spread its attention to other networks. Its validator has been on Solana's main network since February 2024. On 31 December 2026, it took 5% of the new SOL and nothing from the tips that traders pay to go first. From July to December 2026, it was offline four times for an hour and a half or more. The longest time was five and a half hours, on 14 November. Stake earns nothing while a validator is offline. Its site shows live figures for the vote address that ends in xGf9xE." },
    ],
    questions: [
      {
        question: "What is picoSOL?",
        answer: "A token that stands for SOL staked with this validator. You can pass it on at any time, but it depends on the program behind it. Ordinary staking has no token.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/7nu9ck-m9nb-solana-kmm9nb",
    operatorAddress: "7Nu9ckgtjobZ3MkbadGFKEvRymYuah9HmcxiUJKMM9NB",
    name: "SoLyrae",
    shortName: "SoLyrae",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "SoLyrae: Solana validator commission and rank",
    description: "SoLyrae warns other operators about security holes in the software behind Solana. See how that works, and why its site names another commission.",
    paragraphs: [
      { text: "When a security hole turns up in the software that validators run, somebody has to notice. SoLyrae's Beacon collects such warnings from public sources, sorts them by urgency and sends them out for free." },
      { text: "Check the commission before you stake here. On 31 December 2026, SoLyrae's own site said 0%, but on the network it took 5% of the new SOL and 10% of the tips that traders pay to go first. The network's figure is what counts for your rewards. The vote address on its site ends in VC4TPh." },
    ],
    questions: [
      {
        question: "Is Beacon useful if I only stake?",
        answer: "It's made for people who run servers. For stakers, SoLyrae has a list of all Solana validators with their commissions, and guides for beginners.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/kestr4-7ksh-solana-qj7ksh",
    operatorAddress: "KESTR4VhkALtPjwn4QLEErMB6vEmi8nyDo8JRqJ7KsH",
    name: "KESTREL.so",
    shortName: "KESTREL.so",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "KESTREL.so: Solana validator commission and rank",
    description: "KESTREL.so never asks you to connect a wallet, and warns you not to send SOL to its address. See how to find it and what it takes from rewards.",
    paragraphs: [
      { text: "KESTREL.so never asks you to connect a wallet. Its page tells you how to find it in the wallet you already use, and warns you about a mistake: the vote address is there to recognize the validator, so don't send SOL to it." },
      { text: "A kestrel is a small falcon that hovers over one spot, even in the wind, and that's the picture the validator chose for its work. It runs in Tokyo. On 31 December 2026, it took nothing from the new SOL. Jito's public list gave no figure for the tips that traders pay to go first. The vote address on its site ends in 5aNje9." },
    ],
    questions: [
      {
        question: "Why shouldn't I send SOL to the vote address?",
        answer: "It isn't a payment address. When you stake, your wallet makes a stake account that belongs to you and points it to the validator.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/4b1onm-ukck-solana-ezukck",
    operatorAddress: "4b1onMDEasBh4BuPekQWijx3BYR64hAE1z2jJyeZUkck",
    name: "4BLOCK 0% Fee + Jito All MEV",
    shortName: "4BLOCK",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "4BLOCK: Solana validator commission and rank",
    description: "4BLOCK says it kept its commission on new SOL at zero even when its validator lost money. See who runs it and what it takes today.",
    paragraphs: [
      { text: "4BLOCK says it paid out of its own pocket when its validator ran at a loss, rather than charge its stakers. By its own count, it has taken nothing from the new SOL since epoch 78, more than 1,050 epochs ago." },
      { text: "It's a small team of engineers who have run servers for blockchains since 2020. They also help The Graph, a network that makes blockchain data searchable. On 31 December 2026, the validator took nothing from the new SOL and nothing from the tips that traders pay to go first. With the tips, that wasn't always so: for a time in 2024, it kept up to 8% of them. The vote address on its site ends in kKH9LZ." },
    ],
    questions: [
      {
        question: "Can the commission still change?",
        answer: "Yes. Its description promises 0% for good, but Solana lets every validator change its commission. With the tips, it did: Jito's record shows that 4BLOCK kept up to 8% of them for a time in 2024, before it went to 0%.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/jc7bh7-g5er-solana-qfg5er",
    operatorAddress: "JC7bH7HSZoDhwggBXtRF31cVt71WiizY2J6YDDQfG5er",
    name: "Valid Blocks",
    shortName: "Valid Blocks",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "Valid Blocks: Solana validator commission and rank",
    description: "Valid Blocks learned the trade in Cosmos's Game of Stakes in 2018. See what it shows the public today and what its Solana validator takes.",
    paragraphs: [
      { text: "Valid Blocks has been at this since 2018, when it took part in Game of Stakes, a contest that tested how well the Cosmos network holds up. In 2020, it joined Solana's test runs and was there when MultiversX, another network, started." },
      { text: "One of its people, the site says, turned down the European Space Agency to work with blockchains. Valid Blocks also has public dashboards about Solana's validators. On 31 December 2026, its own validator took 5% of the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in 7Tkrf1." },
    ],
    questions: [
      {
        question: "Can I use the dashboards without staking here?",
        answer: "Yes. They're open to everyone and cover other validators too.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/7vzm7y-y2xn-solana-a7y2xn",
    operatorAddress: "7VZM7YHcX73TpGoXDeBu61g4QKC86GwAEnew8dA7Y2xn",
    name: "BLOCKSIZE",
    shortName: "BLOCKSIZE",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "BLOCKSIZE: Solana validator commission and rank",
    description: "BLOCKSIZE from Frankfurt supplies market data to seven networks that feed blockchain apps. See how that works and what its validator takes.",
    paragraphs: [
      { text: "Apps on a blockchain can't see the outside world. Networks called oracles bring the facts in, and BLOCKSIZE supplies seven of them with market data. It's a company from Frankfurt, Germany, and has done this kind of work since 2018." },
      { text: "For staking, it runs validators on Solana and Polygon. On 31 December 2026, the one on Solana took 5% of the new SOL and 5% of the tips that traders pay to go first. The vote address on its site ends in QBF9ib." },
    ],
    questions: [
      {
        question: "Does the market data affect my stake?",
        answer: "No. That's a separate service for apps. Your rewards depend on the validator's votes and its commission.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/parafi-46ds-solana-tq46ds",
    operatorAddress: "parafiUS6h6oLhCFwhjvEmQJKw8pF1iXsxMJdTq46dS",
    name: "ParaFi Technologies",
    shortName: "ParaFi Technologies",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "ParaFi Technologies: Solana validator commission and rank",
    description: "ParaFi Technologies shows how Solana is doing on a page anyone can open. See what's on it, who runs the validator and what it takes.",
    paragraphs: [
      { text: "How many validators are active, how fast are the blocks, and when does the epoch end? ParaFi Technologies answers that on a public page about Solana that updates by itself. There's also a page that explains how the supply of SOL grows." },
      { text: "The company, ParaFi Technologies LLC, also offers staking on Ethereum and Avalanche. On 31 December 2026, its Solana validator took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in o8inft." },
    ],
    questions: [
      {
        question: "Can I stake here if a custodian holds my SOL?",
        answer: "Maybe. ParaFi says some custodians let you pick a certain validator, and tells you to ask yours.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/8ebfza-yhhs-solana-3syhhs",
    operatorAddress: "8ebFZA8NPLBZD91CwsG1HWQsa2B5Ludgdyf5Hi3sYhhs",
    name: "stake.systems",
    shortName: "stake.systems",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "stake.systems: Solana validator commission and rank",
    description: "After a crash, stake.systems keeps its validator off until a person has looked. See why that can be wise and what it takes on Solana.",
    paragraphs: [
      { text: "When something breaks, stake.systems doesn't let a machine turn everything back on. The part that signs stays off until a person has looked at it. It explains why: a validator must never run in two places at once under the same name." },
      { text: "It also says that no one can buy its vote. On Solana, you can overrule your validator's vote for your own stake, so you aren't bound by it. On 31 December 2026, the validator took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in FouXLL." },
    ],
    questions: [
      {
        question: "Where else does stake.systems run validators?",
        answer: "On Cosmos Hub, Terra Classic and Shentu. It also helps Chainlink, a network that brings outside facts to blockchains.",
      },
    ],
    links: [
      { lead: "Also listed under this name: stake.systems on ", links: [{ href: "/v/stake-systems-autocompound-cosmos-6qzwrv", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/9kiuwr-rfye-solana-2grfye",
    operatorAddress: "9KiUwrsjWVN9CuNexoGZvjgGfGjCRu9SUzPeKZ2GRFye",
    name: "Low Fee Validation TOP API 🔥",
    shortName: "Low Fee Validation",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "Low Fee Validation: Solana validator commission and rank",
    description: "Low Fee Validation says it has been with Solana since the first test networks. See how it works today, and why its site names another commission.",
    paragraphs: [
      { text: "Low Fee Validation says it was there from Solana's earliest test networks and has run a validator since the first day. It keeps a second machine ready, and new software goes there first, before the one that votes gets it." },
      { text: "Look at the commission before you decide. On 31 December 2026, its website still said 0%, but on the network it took 5% of the new SOL and 10% of the tips that traders pay to go first. Only the network's figure counts. The site links to the vote address that ends in dWHRNT." },
    ],
    questions: [
      {
        question: "What does \"Low Fee\" mean here?",
        answer: "Its website connects the name with 0%. By the network's figures of 31 December 2026, it took as much of the new SOL as the middle one of all Solana validators, and more of the tips. Stake.Cake, another validator, counted 5% and 0% for the middle.",
      },
    ],
    links: [
      { lead: "The validator that published this comparison: ", links: [{ href: "/v/8augxy-nzyw-solana-wpnzyw", text: "Stake.Cake on Solana" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/alp2gd-ds8r-solana-gjds8r",
    operatorAddress: "ALp2GdA1eJV8vZHMHazCtTxNXe3BLUSco9LDASgjDs8R",
    name: "🌸 SOLGirl MEV ⚡👩💻",
    shortName: "SOLGirl MEV",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "SOLGirl MEV: Solana validator commission and rank",
    description: "One woman has run SOLGirl MEV on her own since early 2021, from the servers to the updates. See why she does it and what she takes from rewards.",
    paragraphs: [
      { text: "One woman does everything at SOLGirl MEV: she picks the servers, deals with the data centers, watches over the validator and updates it. She started in early 2021 because she believes a network needs independent people, and not only big institutions." },
      { text: "The validator runs in Amsterdam, with a second machine ready in Hong Kong. On 31 December 2026, it took nothing from the new SOL and nothing from the tips that traders pay to go first. The site links to the vote address that ends in UPJHNM." },
    ],
    questions: [
      {
        question: "What does MEV in the name mean?",
        answer: "It's the extra money traders pay to get their trades into a block first. Part of it can go to the people who stake.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/3behar-ysnw-solana-dxysnw",
    operatorAddress: "3BeharBd3j4sKQp7Qze27JLQLd9AEEwGTX9TC7dXYSNw",
    name: "Dragon Trust Stake",
    shortName: "Dragon Trust",
    written: "31 December 2026",
    changed: "2027-01-01",
    title: "Dragon Trust: Solana validator commission and rank",
    description: "Dragon Trust explains staking and its scams in five languages, from Querétaro in Mexico. See what its guides cover and what it takes.",
    paragraphs: [
      { text: "Most people who lose staked SOL lose it to a scam that only looks like staking. Dragon Trust says so in one of about 30 guides, and shows how to tell the difference. Others explain what a validator's numbers mean, in English, Spanish, Portuguese, Russian and Turkish." },
      { text: "The validator is in Querétaro, Mexico, far from the European cities where many others are. On 31 December 2026, it took 5% of the new SOL and nothing from the tips that traders pay to go first. From July to December 2026, it was offline for about four hours in all, more than three of them on 3 December. The vote address on its site ends in DMkHH7." },
    ],
    questions: [
      {
        question: "What does Dragon Trust say to check first?",
        answer: "Whether a validator has changed its commission before. Some show a low one and raise it later, and its guide calls that the most important check.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/hczvwz-l4qv-solana-tml4qv",
    operatorAddress: "HcZvwZ83PfjrQDiq3GLHxisTs17aGURs6bJ2LwtmL4qv",
    name: "SolGuardian",
    shortName: "SolGuardian",
    written: "31 December 2026",
    changed: "2027-01-01",
    title: "SolGuardian: Solana validator commission and rank",
    description: "SolGuardian belongs to Retsina Software, which builds fast connections to Solana for other companies. See what that is and what it takes.",
    paragraphs: [
      { text: "SolGuardian comes from Retsina Software Ltd., a company that builds fast routes into Solana for programmers and traders. One brings their transactions to the network quickly, another sends them the newest data as it appears." },
      { text: "The company names Vancouver, Salt Lake City and Frankfurt as the places of its validators. On 31 December 2026, this one took 5% of the new SOL and 10% of the tips that traders pay to go first. It was offline for about two hours on 26 July 2026, and for more than five hours in all on 18 and 19 August. Stake earns nothing while a validator is offline. The vote address on its site ends in 6hDmuM." },
    ],
    questions: [
      {
        question: "Do I need any of these services to stake?",
        answer: "No. They're paid services for people who write programs. To stake, you only need a Solana wallet.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/spcti6-4m5f-solana-mk4m5f",
    operatorAddress: "spcti6GQVvinbtHU9UAkbXhjTcBJaba1NVx4tmK4M5F",
    name: "Staker Space",
    shortName: "Staker Space",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "Staker Space: Solana validator commission and rank",
    description: "Staker Space explained in public why its commission on Solana had to go up. See what changed in late 2026 and what its free tool shows.",
    paragraphs: [
      { text: "Paste a Solana address into Staktics, and you see what its stake really earned, next to the average of the whole network. Staker Space offers it for free, and you don't need to connect a wallet. The first thing it compares is its own validator." },
      { text: "For two and a half years, Staker Space took nothing from the new SOL here, only a share of the tips that traders pay to go first. On 30 November 2026, it announced 5% of the new SOL and gave the reason: its other income no longer covered the costs. On 31 December 2026, it took 5% of the new SOL and nothing from the tips. The vote address on its site ends in 1XdHru." },
    ],
    questions: [
      {
        question: "Do I have to do anything because of the new commission?",
        answer: "No. Your stake keeps earning, only 5% of the new SOL now stays with the validator. If you'd rather move, you can unstake at any time.",
      },
    ],
    links: [
      { lead: "Also listed under this name: Staker Space on ", links: [{ href: "/v/16spac-b24p-polkadot-3vb24p", text: "Polkadot" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/huinbr-z553-solana-kqz553",
    operatorAddress: "huinBRP3muBuqZLMW8ARjdn4mBnEmFFcxiBzrkQz553",
    name: "Huisky Staking",
    shortName: "Huisky Staking",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "Huisky Staking: Solana validator commission and rank",
    description: "Huisky turns a famous Chinese scroll into a 3D world and also runs a Solana validator. See what else is in this lab, and check the commission.",
    paragraphs: [
      { text: "You can walk through one of China's most famous paintings at Huisky's lab: the whole scroll \"Along the River During the Qingming Festival\", rebuilt in 3D with 1,059 moving figures. One person makes such things with the help of AI, in Chinese and English." },
      { text: "The same person has published a tool that moves a Solana validator to another machine. For staking, check the commission first: on 31 December 2026, the website said 0% and 6%, but the network showed 4% of the new SOL and 4% of the tips that traders pay to go first. The vote address on its site ends in 9faf4V." },
    ],
    questions: [
      {
        question: "Why do the website and the network differ?",
        answer: "We don't know. A website has to be updated by hand, while the network's figure is the one that decides your rewards.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/gqiwnd-ipee-solana-mbipee",
    operatorAddress: "GQiWnDYrzHMALWG9avt5FCu1wisAQHjGY5ve7GMBiPEe",
    name: "Nam-dok-mai 🤑 stake-earn-repeat",
    shortName: "Nam-dok-mai",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "Nam-dok-mai: Solana validator commission and rank",
    description: "Nam-dok-mai is named after a Thai mango, to remind you of life beyond the screen. See who runs it, on which networks, and what it takes.",
    paragraphs: [
      { text: "Nam dok mai is a mango from Thailand, and the name is meant as a reminder: \"there is a life beyond the screen. Enjoy it.\" Behind it is a small independent team with its own servers." },
      { text: "It runs validators on Solana, NEAR and X1, and each has its own commission. On 31 December 2026, the one on Solana took 5% of the new SOL and 10% of the tips that traders pay to go first. The vote address on its site ends in XG9q8u." },
    ],
    questions: [
      {
        question: "What is X1?",
        answer: "Another blockchain. It has its own coin, so staking there is separate from staking SOL.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/a23lfq-gix2-solana-yqgix2",
    operatorAddress: "A23LfQn6khffj2hGhGfXr6P52W2pxrVcCaHVQLYQgiX2",
    name: "vladika",
    shortName: "Vladika",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "Vladika: Solana validator commission and rank",
    description: "Vladika showed that six websites gave six pictures of the same validator's yield. See why such numbers differ and what this one takes.",
    paragraphs: [
      { text: "For the same validator and the same epoch, Vladika found yields from about 6.1% to 7.8% a year, depending on the website. The validator was its own. It wrote an article on why such numbers differ, and why it uses the lowest of them itself." },
      { text: "Three people run it: one for the servers, one for the legal side and one for the software. They started on a test network in February 2021 and moved to the main one that June. On 31 December 2026, the validator took nothing from the new SOL and nothing from the tips that traders pay to go first. The site loads its figures for the vote address that ends in GHnfvR." },
    ],
    questions: [
      {
        question: "Which yield should I believe?",
        answer: "None of them is a promise. They're estimates from the past. The commission is a clearer thing to compare, because it's set by the validator and visible on the network.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/juigbt-kqy6-solana-fkkqy6",
    operatorAddress: "juigBT2qetpYpf1iwgjaiWTjryKkY3uUTVAnRFKkqY6",
    name: "ProStaking",
    shortName: "ProStaking",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "ProStaking: Solana validator commission and rank",
    description: "ProStaking explains staking on video and runs its own machines in Baton Rouge, Louisiana. See what it found out and what it takes.",
    paragraphs: [
      { text: "ProStaking makes videos that explain how staking works, and writes down what goes wrong in its own server room too. In November 2026, its validator missed blocks after an upgrade. It explained why it suspected the faster network link, and why it went back to a slower one." },
      { text: "It says it owns all of its machines, and that the next validator is 425 miles away. The one here is in Baton Rouge, Louisiana, and a second one can step in. On 31 December 2026, it took 5% of the new SOL and 5% of the tips that traders pay to go first. The site links to the vote address that ends in vMe6Nx." },
    ],
    questions: [
      {
        question: "Why does the distance matter?",
        answer: "If many validators share one place, a power cut or a storm there can stop them all. One that stands alone keeps going.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/cu9ls6-rq86-solana-5frq86",
    operatorAddress: "Cu9Ls6dsTL6cxFHZdStHwVSh1uy2ynXz8qPJMS5FRq86",
    name: "Stardust Staking - 0% fee forever + MEV 0% fee",
    shortName: "Stardust Staking",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "Stardust Staking: Solana validator commission and rank",
    description: "Stardust Staking lets you watch any staking account without connecting a wallet. See what else the team made and what its validator takes.",
    paragraphs: [
      { text: "On stardust.pub, you can follow a staking account on five networks without connecting a wallet or signing anything. Stardust Staking made it, along with a page that gives out free test coins to developers." },
      { text: "The team, a company from Estonia, has also made something without any crypto: Waulk, an app that tells you the story of the places you walk past. Its site lists 14 networks. On 31 December 2026, the Solana validator took nothing from the new SOL and nothing from the tips that traders pay to go first. Its name promises 0% forever, but from August to December 2024 it kept 10% of the tips. The vote address on its site ends in gVEP9z." },
    ],
    questions: [
      {
        question: "Is \"0% fee forever\" a promise I can rely on?",
        answer: "It's in the name, but Solana doesn't enforce it. The record shows a change before: from August to December 2024, Stardust Staking kept 10% of the tips. Since then, it has been 0% again.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/nordeh-6cv3-solana-2b6cv3",
    operatorAddress: "NordEHiwa6wT5TCjdeWJzpsA7DSmWQPqfSS7m2b6cv3",
    name: "nordstar ⭐ reliable staking +MEV",
    shortName: "nordstar",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "nordstar: Solana validator commission and rank",
    description: "nordstar promises not to raise its commission right before an epoch ends. See why that promise matters, how it began and what it takes.",
    paragraphs: [
      { text: "nordstar has put its promises in writing. One is never to raise the commission just before an epoch ends, when stakers have no time to react. It calls that shady. Another is to stake its own money on its own validator." },
      { text: "It began in the lockdowns of 2021, out of boredom and a lecture about blockchain at work. The people behind it work in computer security, and wrote guides for other beginners. On 31 December 2026, it took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in 8TtY4m." },
    ],
    questions: [
      {
        question: "Can I see whether it keeps the promise?",
        answer: "Yes. SONDA, a free map of Solana's validators, lists changes of a commission with their dates, going back to May 2024. On 31 December 2026, it listed one for nordstar, and that was a cut: from 5% of the tips to 0%, in July 2024.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/meshrr-3o6y-solana-sw3o6y",
    operatorAddress: "meshRrDTME9cL2FSQ9E56EncfkZ7vL8apwcCFsw3o6Y",
    name: "Mesh Validator",
    shortName: "Mesh Validator",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "Mesh Validator: Solana validator commission and rank",
    description: "Mesh Validator shares tools that keep a Solana validator voting while its server is repaired. See how that helps and what it takes.",
    paragraphs: [
      { text: "A validator that's being repaired can't vote, so its stakers miss rewards. Mesh Validator wrote a tool for that and shares it openly: it rents a second server for an hour, moves the validator over and gives the server back afterwards." },
      { text: "A second tool does the same after a crash, without anyone at the keyboard. Mesh says it tested the first one on its own validator. On 31 December 2026, it took 5% of the new SOL and nothing from the tips that traders pay to go first. Its site shows live figures for the vote address that ends in DwPqPY." },
    ],
    questions: [
      {
        question: "How long does the validator stop voting during the move?",
        answer: "Mesh measured about one second with one validator program and about three seconds with another.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/9wmaz9-5wkf-solana-ac5wkf",
    operatorAddress: "9Wmaz9VPpEnH67ZqrvYd9bcH66DtsGaEKcSQE1ac5wkf",
    name: "LumLabs",
    shortName: "LumLabs",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "LumLabs: Solana validator commission and rank",
    description: "LumLabs makes tools for people who run or follow Solana validators. See what they do, and how long its own validator was offline in late 2026.",
    paragraphs: [
      { text: "LumLabs makes tools for people who run or follow Solana validators. One boils down thousands of messages from Solana's tech chat to a short digest, another compares what validators earn for their stakers." },
      { text: "Its own validator was offline for more than 23 days, from 27 November to 20 December 2026, according to Stakewiz, and for about a day in mid-November. Stake earns nothing while a validator is offline. On 31 December 2026, it was back and took 5% of the new SOL and nothing from the tips that traders pay to go first, although its website still said 0%. The staking links on its site lead to the vote address that ends in WJf8cj." },
    ],
    questions: [
      {
        question: "Did stakers lose SOL in those weeks?",
        answer: "No. Solana doesn't take stake as a penalty. They missed the rewards for that time.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/rausno-hk1d-solana-cphk1d",
    operatorAddress: "RAuSNo4DRjo83uGhdgg4fPqYBVszi1KsrQGpqcPHK1D",
    name: "Hubra",
    shortName: "Hubra",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "Hubra: Solana validator commission and rank",
    description: "Hubra has worked on Solana for six years and says why it moves its validator around. See the reason, and when it was offline in late 2026.",
    paragraphs: [
      { text: "Hubra has moved its validator between regions on purpose. If too many validators stand in the same place, one failure there can hit the whole network, so Hubra looks for places with fewer of them. By its own count, it has worked on Solana for six years." },
      { text: "The validator was offline for about two days, from 31 October to 2 November 2026, according to Stakewiz, and earned nothing for its stakers in that time. On 31 December 2026, it was active and took 5% of the new SOL and nothing from the tips that traders pay to go first. Its site gives the vote address that ends in vFpECh." },
    ],
    questions: [
      {
        question: "What is raSOL?",
        answer: "Hubra's token for staked SOL. You can use it elsewhere while the SOL behind it is staked, but it depends on more programs than ordinary staking does.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/margus-8tfj-solana-go8tfj",
    operatorAddress: "MargusJeV9bkePFLWbbzRNsMVo3Re6h9wKB5Ago8Tfj",
    name: "MARGUS.ONE - REDELEGATE",
    shortName: "MARGUS.ONE",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "MARGUS.ONE: Solana validator commission and rank",
    description: "MARGUS.ONE is closing and asks its stakers to move their SOL. See what happens to SOL that stays here and how to move it to another one.",
    paragraphs: [
      { text: "After 777 epochs, by its own count, MARGUS.ONE is closing, and it tells its stakers openly. Its website, and even its name on Solana, ask you to move your SOL to another validator." },
      { text: "If you still have SOL here, it earns you nothing: on 31 December 2026, the validator kept all of the new SOL. It had announced the higher commission as part of closing. Jito's list shows the same for the tips that traders pay to go first: all of them, in the last finished epoch. That day, Stakewiz, a site that compares Solana validators, also warned that it had been identified as taking part in harmful trading such as sandwiching. The site links to the vote address that ends in o1SPAc." },
    ],
    questions: [
      {
        question: "How do I move my SOL?",
        answer: "Unstake it in your wallet, wait until the epoch ends, usually up to about 26 hours, and stake it with a validator you choose. Your SOL is yours the whole time.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
    onlyAtFullCommission: true,
  },
];
