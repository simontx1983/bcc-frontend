/**
 * The eighth list of validator introductions: forty for Cosmos Hub, approved
 * by the project owner (2026-12-28). The rules, and what each field means,
 * are in `introductions.ts`, which joins the lists. Import them from there.
 */

import type { ValidatorIntroductionEntry } from "@/lib/validators/introductions";

export const VALIDATOR_INTRODUCTIONS_8: readonly ValidatorIntroductionEntry[] = [
  {
    path: "/v/iqlusion-cosmos-fytvz7",
    operatorAddress: "cosmosvaloper1grgelyng2v6v3t8z87wu3sxgt9m5s03xfytvz7",
    name: "iqlusion",
    shortName: "iqlusion",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "iqlusion: Cosmos Hub validator commission and rank",
    description: "iqlusion makes a free program that helps validators avoid signing twice. See what the chain's record shows, and how far its commission can go.",
    paragraphs: [
      { text: "iqlusion doesn't only run a validator, it also writes software for them. Its free program Tendermint KMS can keep the key that signs blocks on a separate machine, and it helps stop a validator from signing twice. On Cosmos Hub, that mistake costs 5% of everyone's stake with that validator." },
      { text: "Most of its tools are open source and written in the programming language Rust. The company also helps maintain RustCrypto, a set of free encryption libraries. Its commission can go up to 100%, by one point a day at most. iqlusion's validator page gives the address, ending in fytvz7." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 9 October 2026. It also shows six stake cuts, each of 0.01%.",
    questions: [
      {
        question: "Were those six stake cuts for signing twice?",
        answer: "No. Cosmos Hub takes 5% for that and shuts the validator out for good. 0.01% is what it takes when a validator has been offline too long: one ATOM in every 10,000.",
        needsRecord: true,
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/eco-stake-🌱-restake-app-cosmos-pyd0gq",
    operatorAddress: "cosmosvaloper1a37ze3yrr2y9nn98l6frhjskmufvd40cpyd0gq",
    name: "ECO Stake 🌱 | REStake.app",
    shortName: "ECO Stake",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "ECO Stake: Cosmos Hub validator commission and rank",
    description: "ECO Stake says it gives 10% of its commission to climate projects. See what you allow when you turn on REStake, and how far the commission can go.",
    paragraphs: [
      { text: "Part of what ECO Stake earns goes to climate projects: 10% of its commission, it says. It also says it has made up for its whole carbon footprint, and it supports Regen Network, a blockchain for projects that restore nature." },
      { text: "ECO Stake is also the team behind REStake, a tool that lets a validator add your rewards to your stake for you. For Cosmos Hub, ECO Stake does that twice a day, once your rewards are above a set minimum. Its commission can't go above 10%, and the most it can add in a day is one point. ECO Stake's public address file lists this validator, ending in pyd0gq." },
    ],
    questions: [
      {
        question: "What do I allow when I turn on REStake?",
        answer: "One thing: the validator may stake ATOM from your wallet with itself. It can't send your ATOM to anyone. You can take the permission back whenever you like.",
      },
    ],
    links: [
      { lead: "Also run by ECO Stake: ", links: [{ href: "/v/eco-stake-🌱-restake-app-juno-dmwtrt", text: "Juno" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/stake-systems-autocompound-cosmos-6qzwrv",
    operatorAddress: "cosmosvaloper1ualhu3fjgg77g485gmyswkq3w0dp7gys6qzwrv",
    name: "stake.systems | autocompound",
    shortName: "stake.systems",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "stake.systems: Cosmos Hub validator commission and rank",
    description: "stake.systems voted against the plan for a new Terra in 2022 and says why. See how it treats your vote and how its commission can move.",
    paragraphs: [
      { text: "stake.systems calls itself \"a validator that can say no\", and points to May 2022 to back that up. After Terra collapsed, it voted \"no with veto\" on the founder's plan to start a new chain. The plan passed anyway. stake.systems still runs a validator on the old chain, now called Terra Classic." },
      { text: "That matters here too, because a validator on Cosmos Hub also votes for everyone who stakes with it and doesn't vote themselves. stake.systems says no gift, grant or stake decides its vote. It can raise its commission to 20% at most, one point a day. Its website gives the address, ending in 6qzwrv." },
    ],
    questions: [
      {
        question: "What does \"autocompound\" in the name mean?",
        answer: "Your rewards can be added to your stake once a day, through a tool called REStake. It stays off until you turn it on.",
      },
      {
        question: "Can I check that it really voted that way on Terra?",
        answer: "Fortune, the business magazine, reported the vote on 25 May 2022. stake.systems links to the article, and to the chain's own record of the result.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/taxistake-cosmos-9nmuxf",
    operatorAddress: "cosmosvaloper199mlc7fr6ll5t54w7tts7f4s0cvnqgc59nmuxf",
    name: "TaxiStake",
    shortName: "TaxiStake",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "TaxiStake: Cosmos Hub validator commission and rank",
    description: "TaxiStake lost its place on Osmosis after a vote and says so on its website. See if that could happen on Cosmos Hub, and how its commission can move.",
    paragraphs: [
      { text: "TaxiStake tells you about a place it lost. In proposal 1051, Osmosis decided to keep only its 30 biggest validators, and TaxiStake wasn't one of them. Its homepage says so, right next to the networks where it still runs." },
      { text: "The team comes from IT and security. In 2021 it set up a Cosmos Hub validator for ShapeShift DAO, a group that makes its decisions by voting, and it writes a blog with short guides to staking. Its commission can go up to 50%, by one point a day at most. The website gives the address of this validator, ending in 9nmuxf." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 3 May 2025.",
    questions: [
      {
        question: "Could a validator lose its place on Cosmos Hub the same way?",
        answer: "Yes. Only the 180 validators with the most stake take part. If yours drops out, your ATOM is still yours, but it earns nothing. You can switch to another validator without unstaking first.",
      },
    ],
    links: [
      { lead: "Also run by TaxiStake: ", links: [{ href: "/v/taxistake-near-1near", text: "NEAR" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/pro-delegators-cosmos-qfylwn",
    operatorAddress: "cosmosvaloper18sqvyf4ss84qree7gndph5chmm82fglsqfylwn",
    name: "PRO Delegators",
    shortName: "PRO Delegators",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "PRO Delegators: Cosmos Hub validator commission and rank",
    description: "PRO Delegators runs the machines, and its other half, Govmos, debates the rules of Cosmos Hub. See where you can read along and how to check its address.",
    paragraphs: [
      { text: "PRO Delegators works under two names. One is this validator. The other is Govmos, its research group for the rules of Cosmos Hub. The idea is that running machines and working on the rules are different jobs, so it keeps them apart." },
      { text: "You can read what Govmos thinks on the Cosmos forum, where it comments on proposals under its own name. PRO Delegators also stays on a small number of networks on purpose, picked because it expects them to last. This validator's address ends in qfylwn, and its commission can go up to 20%, by at most one point a day." },
    ],
    questions: [
      {
        question: "How do I know I have the right validator?",
        answer: "Compare the address. The website, now at pro-indicators.com, doesn't show one, but the Govmos profile on the Cosmos forum links to exactly this validator.",
      },
      {
        question: "If Govmos has an opinion on a proposal, does my ATOM follow it?",
        answer: "Only if you don't vote. Then your validator's vote counts for your ATOM as well. If you vote yourself, yours counts instead.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/dure-nodes-cosmos-8f3wdm",
    operatorAddress: "cosmosvaloper18g6vu6qn3qdm2wttwpcyr8638usjw5s38f3wdm",
    name: "DURE Nodes",
    shortName: "DURE Nodes",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "DURE Nodes: Cosmos Hub validator commission and rank",
    description: "DURE Nodes, from South Korea, made a page to check if your Keplr address was exposed. See what its name means and how its commission can move.",
    paragraphs: [
      { text: "DURE Nodes writes a guide when people are about to lose money, and doesn't repeat what others already explain well. In November 2026, the keys of some Keplr wallets made with a Google or Apple login were exposed. DURE put up a page where you can check your address." },
      { text: "The name is Korean. A dure was a village group that did the farm work together, wrote down how many days each family worked and split the harvest by that. The validator runs on DURE's own servers in South Korea, and its site is in Korean and English. That site also gives the address, ending in 8f3wdm. The commission has a ceiling of 20%, and a day can add one point at most." },
    ],
    questions: [
      {
        question: "My address isn't on DURE's list. Does that mean nobody has my key?",
        answer: "No, and DURE says so itself. The list comes from another network, Celestia, and isn't a full list of everyone affected. If you made your wallet with a Google or Apple login, DURE's advice is to make a new wallet and move your coins there.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/the-cosmonauts-corner-cosmos-2lrhq4",
    operatorAddress: "cosmosvaloper1xtn07s5xge4kewzgf5avvlag9474dez72lrhq4",
    name: "The Cosmonauts' Corner",
    shortName: "The Cosmonauts' Corner",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "The Cosmonauts' Corner: Cosmos Hub validator commission and rank",
    description: "The Cosmonauts' Corner has a small arcade and useful ATOM tools on its website. See what they do and how far its commission can go.",
    paragraphs: [
      { text: "The Cosmonauts' Corner comes with an arcade. Its website has nine small games with a space theme, such as Snake and Asteroids. You can play each of them once a day without paying." },
      { text: "The more useful part is its tools. One sends ATOM to as many as 15 wallets in one go, and another makes a list of your staking rewards for your taxes. The site comes in eight languages, and the address on it ends in 2lrhq4. The commission can't go above 20%, and it can rise by one point a day." },
    ],
    questions: [
      {
        question: "What happens to the ATOM people pay to play more?",
        // cadence-pressure-guard:allow — "we haven't checked that" is about our own reading, not about the reader
        answer: "The Cosmonauts' Corner says it destroys 80% of it and uses the rest for other things, such as small amounts it gives away. We haven't checked that. You don't have to play to stake here.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/citizen-web3-cosmos-3k8g2u",
    operatorAddress: "cosmosvaloper1e859xaue4k2jzqw20cv6l7p3tmc378pc3k8g2u",
    name: "Citizen Web3",
    shortName: "Citizen Web3",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Citizen Web3: Cosmos Hub validator commission and rank",
    description: "Citizen Web3 runs its own machines in the middle of the Atlantic and makes a podcast. See what else it built and how far its commission can go.",
    paragraphs: [
      { text: "Citizen Web3 says its machines stand in the middle of the Atlantic Ocean, and that they can keep running without the power grid. It looks after them itself and doesn't use a cloud service." },
      { text: "You may know its podcast. In talks of about an hour, people who build blockchains explain what they do and why, among them founders of Cosmos. The team also made ValidatorInfo, a website where you can look up validators on many networks. For the commission, 20% is the limit, and getting there takes steps of one point a day. Its Cosmos page links to this validator, ending in 3k8g2u." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 24 July 2021. It also shows two stake cuts, each of 0.01%.",
    questions: [
      {
        question: "Is this the same team as Citizen Cosmos?",
        answer: "Yes. Citizen Cosmos was its name when it started in 2020.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/atom-renaissance-cosmos-4a9m7d",
    operatorAddress: "cosmosvaloper1pu55h3u7d2azvvgn3azvc0qvly8sudl44a9m7d",
    name: "ATOM Renaissance",
    shortName: "ATOM Renaissance",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "ATOM Renaissance: Cosmos Hub validator commission and rank",
    description: "ATOM Renaissance says it won't spend its commission on itself. See what it wants to do with it, what vATOM is and what to know before you try it.",
    paragraphs: [
      { text: "ATOM Renaissance says it won't spend its commission on itself. It keeps it in ATOM and wants to share it later with the people who staked here early. Its website doesn't say how much, when, or who counts as early." },
      { text: "The team wants to build things that make ATOM more useful. The first is vATOM, a token you get when you stake ATOM through its program, so you can still move it around. On 31 December 2026, its website said that no independent expert had checked the program yet, and told people to start small. That's separate from staking with this validator. The commission can go up to 20%, by one point a day at most. The address on its website ends in 4a9m7d." },
    ],
    questions: [
      {
        question: "What should I know before I try vATOM?",
        answer: "No outside experts had checked the program by 28 December 2026. ATOM Renaissance says so itself and tells people to start small. It also has a test version that doesn't use real ATOM.",
      },
      {
        question: "Is there an ATOM Renaissance token?",
        answer: "No. The team says there isn't one and that it isn't raising money. If someone offers you one, be careful.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/voidstake-cosmos-48ry75",
    operatorAddress: "cosmosvaloper1ww9dg7fgy6d3l89exlx9wsl86ycrnjp448ry75",
    name: "VoidStake",
    shortName: "VoidStake",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "VoidStake: Cosmos Hub validator commission and rank",
    description: "VoidStake says its Cosmos Hub servers run on its own solar panels. See how it can email you when something goes wrong, and how far its commission can go.",
    paragraphs: [
      { text: "VoidStake says its servers get their power from solar panels at the same site. It writes for people who stake for the first time, and its guide takes you through it one step at a time." },
      { text: "You can also ask it to send you an email when the validator is locked out, misses many blocks or changes its commission. That commission can go up to 10%, by one point a day at most. The address on VoidStake's website ends in 48ry75." },
    ],
    questions: [
      {
        question: "What happens when the sun doesn't shine?",
        answer: "VoidStake doesn't go into that. It promises renewable energy \"wherever possible\", so it doesn't claim to use nothing else.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/node101-cosmos-pzvumd",
    operatorAddress: "cosmosvaloper1lrzxwu4dmy8030waevcpft7rpxjjz26cpzvumd",
    name: "node101",
    shortName: "node101",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "node101: Cosmos Hub validator commission and rank",
    description: "node101 brings people in Istanbul together to learn about blockchains. See what else the team makes and how far its commission can go.",
    paragraphs: [
      { text: "node101 brings people together in person, not only online. The team comes from Istanbul and counts more than 210 events so far, from workshops to hackathons. For Builders Week Istanbul, it spread 27 events across the city in seven days." },
      { text: "node101 started in 2022, and you can read its website in English or Turkish. It can raise its commission to 20%, but only by one point a day. Its page for Cosmos Hub links to this validator, ending in pzvumd." },
    ],
    questions: [
      {
        question: "What is Validatier?",
        answer: "A dashboard that node101 made together with Cosmos Labs. It's meant to show which validators care about the network for the long run, and which are there for quick rewards. node101 is a validator too, so keep that in mind when you read it.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/stakin-by-the-tie-cosmos-ulclj2",
    operatorAddress: "cosmosvaloper1fhr7e04ct0zslmkzqt9smakg3sxrdve6ulclj2",
    name: "Stakin by The Tie",
    shortName: "Stakin by The Tie",
    written: "28 December 2026",
    changed: "2027-01-01",
    title: "Stakin by The Tie: Cosmos Hub validator commission and rank",
    description: "Stakin has the same owner as Staking Rewards, a website about validators. See what that means for you, and who Stakin's insurance is for.",
    paragraphs: [
      { text: "Stakin has the same owner as Staking Rewards, a website where people look up and compare validators. That owner is The Tie, a company that sells crypto data to professional investors. It bought Stakin in January 2026 and Staking Rewards in July." },
      { text: "Stakin works mostly for companies, but it also has a free dashboard for following your stake. The most it can charge is 20%, and it takes steps of one point a day to get there. Stakin's page about Cosmos Hub shows this validator's address, which ends in ulclj2." },
    ],
    questions: [
      {
        question: "Does Stakin rank higher on Staking Rewards now?",
        answer: "The Tie says no. It says the sale doesn't change how validators are rated, ranked or shown there.",
      },
      {
        question: "Does Stakin's insurance cover my ATOM?",
        answer: "Don't count on it. Its website describes insurance for institutions, agreed in a contract. We found nothing like that for people who stake from their own wallet.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/solva-cryptocrew-cosmos-dglqrc",
    operatorAddress: "cosmosvaloper14qazscc80zgzx3m0m0aa30ths0p9hg8vdglqrc",
    name: "Solva (CryptoCrew)",
    shortName: "Solva (CryptoCrew)",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Solva (CryptoCrew): Cosmos Hub validator commission and rank",
    description: "Solva, the new name of CryptoCrew, also builds blockchains for other companies. See who holds your ATOM here and how fast its commission can rise.",
    paragraphs: [
      { text: "Solva also builds new blockchains for other companies. It can do that with the Cosmos SDK, the same toolkit Cosmos Hub is made with, and it can keep running the new chain once it's live." },
      { text: "You may still know Solva as CryptoCrew Validators, its name from 2021 until 2026. Its commission can go up to 20%. It could get there quickly, because it may add five points a day, while many validators here allow themselves only one. The staking page on Solva's website uses this validator, ending in dglqrc." },
    ],
    questions: [
      {
        question: "Does Solva hold my ATOM when I stake?",
        answer: "No. It stays under your control, and Solva can't send it anywhere. You do share the risk: if this validator gets a stake cut, part of your ATOM is taken too.",
      },
    ],
    links: [
      { lead: "Also run by Solva: ", links: [{ href: "/v/solva-cryptocrew-injective-2r7zm6", text: "Injective" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/hashkey-cloud-cosmos-zp06e6",
    operatorAddress: "cosmosvaloper1cgh5ksjwy2sd407lyre4l3uj2fdrqhpkzp06e6",
    name: "HashKey Cloud",
    shortName: "HashKey Cloud",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "HashKey Cloud: Cosmos Hub validator commission and rank",
    description: "HashKey Cloud belongs to a company listed in Hong Kong. See who it says its services are for, and what that means if you stake from your own wallet.",
    paragraphs: [
      { text: "HashKey Cloud belongs to HashKey Group, a company listed on the Hong Kong stock exchange. Until 2023 it was called HashQuark. Its commission can go up to 20%, with one point as the most it can add in a day." },
      { text: "It isn't really talking to ordinary stakers. Its page for Cosmos Hub, which also gives this validator's address, ending in zp06e6, says its services are only for institutions and professional investors. The network doesn't check that, so anyone can still stake here." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 28 June 2025.",
    questions: [
      {
        question: "I'm not a professional investor. What should I know?",
        answer: "Don't count on help from the company. It says its services need an official agreement, and staking from your own wallet doesn't give you one.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/sygnum-validators-cosmos-emytpa",
    operatorAddress: "cosmosvaloper1jx7uhnrg8pylqydtxwykc288mzh24866emytpa",
    name: "Sygnum Validators",
    shortName: "Sygnum Validators",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Sygnum Validators: Cosmos Hub validator commission and rank",
    description: "Behind Sygnum Validators is a Swiss bank, and its terms say who may not use the service. See who carries a loss and how its commission can move.",
    paragraphs: [
      { text: "Sygnum Validators belongs to a bank. Sygnum Bank is regulated in Switzerland and works with digital assets. Its branch in Abu Dhabi offers this service." },
      { text: "Sygnum says that you accept its terms by using the service. According to those terms, it isn't meant for US persons, among others. Your wallet may not show you any of this, so look the terms up before you stake. The commission can rise to 20%, by a point a day at most. The chain's record for this validator, ending in emytpa, points to Sygnum's terms, but we didn't find the address on Sygnum's website." },
    ],
    questions: [
      {
        question: "It's a bank. Does it pay me back if something goes wrong?",
        answer: "No, not according to its terms. They say you carry the losses yourself, and they name stake cuts and missed rewards as risks.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/🌐-kysenpool-sky-☁️-cosmos-87hwnm",
    operatorAddress: "cosmosvaloper146kwpzhmleafmhtaxulfptyhnvwxzlvm87hwnm",
    name: "🌐 KysenPool Sky ☁️",
    shortName: "KysenPool Sky",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "KysenPool Sky: Cosmos Hub validator commission and rank",
    description: "KysenPool writes staking guides with every step spelled out. See why you should check this validator's address and how far its commission can go.",
    paragraphs: [
      { text: "KysenPool writes guides that show you how to stake, step by step. The one for ATOM uses the Keplr wallet, and there are others for networks such as Cardano and Story. It also explains how to run a validator yourself." },
      { text: "Don't copy this validator's address from KysenPool's website. Two letters in the middle were wrong when we looked on 28 December 2026. The right address starts with cosmosvaloper146kwpzh and ends in 87hwnm. Its commission is limited to 20%, and a rise can't be more than one point a day." },
    ],
    questions: [
      {
        question: "What happens if I use the wrong address?",
        answer: "Nothing is lost. The network refuses it, because it isn't a valid address. Most wallets let you pick a validator from a list, so you don't have to type an address at all.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/vitwit-previously-witval-cosmos-nghmjk",
    operatorAddress: "cosmosvaloper1ddle9tczl87gsvmeva3c48nenyng4n56nghmjk",
    name: "Vitwit (Previously Witval)",
    shortName: "Vitwit (Witval)",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Vitwit (Witval): Cosmos Hub validator commission and rank",
    description: "Vitwit helped write the software that Cosmos Hub runs on. See what it built, why there are two validators called Vitwit, and which one this is.",
    paragraphs: [
      { text: "Vitwit helped write the software that Cosmos Hub runs on, the Cosmos SDK. It says more than 750 of its changes were accepted. One part it worked on is Authz, which lets you allow a tool to do one thing for you, such as staking your rewards, and nothing else." },
      { text: "The company has run validators and other blockchain machines since 2018 and works from Hyderabad and Singapore. Its own documentation lists this validator, ending in nghmjk. Here the commission can't go above 15%, though it could add five points in a single day." },
    ],
    questions: [
      {
        question: "Why are there two validators called Vitwit?",
        answer: "We don't know. This is the older one. The second, called just Vitwit, was set up on 3 December 2026, and Vitwit's documentation didn't mention it when we looked on 28 December.",
      },
    ],
    links: [
      { lead: "The other one: ", links: [{ href: "/v/vitwit-cosmos-wukthu", text: "Vitwit" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/vitwit-cosmos-wukthu",
    operatorAddress: "cosmosvaloper1wwuyzxrys3g96atc4qr538ucnug2l7lmwukthu",
    name: "Vitwit",
    shortName: "Vitwit",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Vitwit: Cosmos Hub validator commission and rank",
    description: "This validator called Vitwit is new, and there's an older one with almost the same name. See how the two differ and what we couldn't confirm.",
    paragraphs: [
      { text: "This validator has only been here since 3 December 2026. It uses the name of Vitwit, a company that already had a validator on Cosmos Hub: \"Vitwit (Previously Witval)\"." },
      { text: "We can't say for sure that both belong to the company. On 28 December, Vitwit's documentation listed only the older one. This one points to Vitwit's website, but on the chain anyone can fill in any name and website. The limits differ too: this one, ending in wukthu, can charge up to 20% instead of 15%, and add ten points a day instead of five." },
    ],
    questions: [
      {
        question: "How can I find out if it's really Vitwit's?",
        answer: "Ask the company through its own website, and give it the last six characters: wukthu. Don't rely on the name or the logo.",
      },
    ],
    links: [
      { lead: "The older one: ", links: [{ href: "/v/vitwit-previously-witval-cosmos-nghmjk", text: "Vitwit (Previously Witval)" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/🐹-quokka-stake-cosmos-w4328e",
    operatorAddress: "cosmosvaloper1xqz9pemz5e5zycaa89kys5aw6m8rhgsvw4328e",
    name: "🐹 Quokka Stake",
    shortName: "Quokka Stake",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Quokka Stake: Cosmos Hub validator commission and rank",
    description: "Quokka Stake builds its own servers and wants to keep them at home. See what tools it shares, and what we found out about its slashing refund.",
    paragraphs: [
      { text: "Quokka Stake builds its own servers and wants to keep them at home, so that it has full control over them. For its public services, it usually rents machines elsewhere." },
      { text: "The programs it writes for this work are free for other validators. One gives a warning when there's a proposal it hasn't voted on yet. That matters to you too, because your validator's vote counts for your ATOM if you don't vote yourself. The commission can reach 20%, one point a day at the fastest. Quokka Stake's website uses this validator, ending in w4328e." },
    ],
    questions: [
      {
        question: "What does \"100% slashing refund\" mean?",
        answer: "Quokka Stake writes that about itself on the chain. It means that you'd get your ATOM back if a stake cut took some. We found no rules for it on its website, so ask how it works before you count on it.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/ubik-capital-cosmos-klue8s",
    operatorAddress: "cosmosvaloper1q6d3d089hg59x6gcx92uumx70s5y5wadklue8s",
    name: "Ubik Capital",
    shortName: "Ubik Capital",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Ubik Capital: Cosmos Hub validator commission and rank",
    description: "Ubik Capital saw the ICON network through from its first tests to its last rewards, and wrote about it. See what its terms say about stake cuts.",
    paragraphs: [
      { text: "Ubik Capital has seen a network from beginning to end. It joined ICON in 2019, during the first tests, and was still there when that network stopped paying rewards on 26 March 2026. It wrote a long look back at those years." },
      { text: "For Cosmos Hub, it has a guide to staking with the Keplr wallet, on the web and on your phone. Ubik Capital can take 20% here at most, and add one point a day. That's stricter than on Cronos POS, where its limit is 90%. Its website links to this validator, ending in klue8s." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 9 September 2023.",
    questions: [
      {
        question: "Would Ubik Capital pay me back after a stake cut?",
        answer: "Not according to its terms. They say Ubik isn't responsible for those losses. On Cosmos Hub, a cut is 0.01% for being offline too long and 5% for signing twice.",
      },
    ],
    links: [
      { lead: "Also run by Ubik Capital: ", links: [{ href: "/v/ubik-capital-cryptoorgchain-03ffcj", text: "Cronos POS" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/umbrella-☔-cosmos-3q3t8m",
    operatorAddress: "cosmosvaloper1lktjhnzkpkz3ehrg8psvmwhafg56kfss3q3t8m",
    name: "Umbrella ☔",
    shortName: "Umbrella",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Umbrella: Cosmos Hub validator commission and rank",
    description: "Umbrella runs a validator on Cosmos Hub and on AtomOne, the network that split off from it. See why that split came and what its commission can do.",
    paragraphs: [
      { text: "Umbrella works on both sides of a split. It runs a validator on Cosmos Hub and one on AtomOne, a network that started as a copy of Cosmos Hub after a dispute about its rules." },
      { text: "The site is one short page. It explains what both networks are for, tells you that unstaking ATOM takes 21 days, and lists a few essays the team likes. It also gives this validator's address, ending in 3q3t8m. The commission can go up to 100%, by as much as ten points a day." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 3 September 2026. It also shows three stake cuts, each of 0.01%.",
    questions: [
      {
        question: "What was the split about?",
        answer: "How many new ATOM the network makes each year. In November 2023, a vote lowered the maximum to 10%. It was close, and some of those who disagreed went on to build AtomOne.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/s16-research-ventures-cosmos-rv6t6c",
    operatorAddress: "cosmosvaloper1uhnsxv6m83jj3328mhrql7yax3nge5svrv6t6c",
    name: "S16 Research Ventures",
    shortName: "S16 Research Ventures",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "S16 Research Ventures: Cosmos Hub validator commission and rank",
    description: "S16 Research Ventures asks people how they use Cosmos and publishes the answers. See how long it has been here and what the chain's record shows.",
    paragraphs: [
      { text: "S16 Research Ventures wants to know how people really use Cosmos, so it asked them. It put the results of that survey online in 2024, along with a second one about why people start projects in this field." },
      { text: "It has been on Cosmos Hub from the very first block in 2019, after taking part in Game of Stakes, the contest that came before the launch. Besides validating, it invests in projects and builds a tool for teams that manage money together. Its commission can go up to 20%, by a point a day at most. The website links to this validator, ending in rv6t6c." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 13 May 2022. It also shows four stake cuts, each of 0.01%.",
    questions: [
      {
        question: "What was Game of Stakes?",
        answer: "A contest on a test network, before Cosmos Hub started. For a few months, validators competed with each other to collect the most stake.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/ztake-org-cosmos-54at8c",
    operatorAddress: "cosmosvaloper102ruvpv2srmunfffxavttxnhezln6fnc54at8c",
    name: "Ztake.org",
    shortName: "Ztake.org",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Ztake.org: Cosmos Hub validator commission and rank",
    description: "Ztake.org wrote down how it voted on the first ten proposals of Cosmos Hub, and why. See which parts of its website are out of date.",
    paragraphs: [
      { text: "Ztake.org shows its homework. For the first ten proposals on Cosmos Hub, its website lists how it voted and usually gives a reason. It even admits that it changed one vote and missed another." },
      { text: "The list stops there, and the rest of the site is old too. Its instructions for staking are written for an earlier version of the network, so don't follow them. Ztake.org is a team in Seattle. It can raise its commission to 25%, by up to ten points a day. The website gives the address, ending in 54at8c." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 13 July 2021. It also shows two stake cuts, each of 0.01%.",
    questions: [
      {
        question: "Do I have to send my ATOM to Ztake.org?",
        answer: "No. Its website talks about a \"delegation address\", but staking isn't a payment. You choose the validator in your wallet, and your ATOM stays yours. Never send ATOM to someone who says they'll stake it for you.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/onbloc-node-cosmos-9jkk7m",
    operatorAddress: "cosmosvaloper10jzj3jjd3frna0ay08sh4zu4fpy957s49jkk7m",
    name: "Onbloc Node",
    shortName: "Onbloc Node",
    written: "28 December 2026",
    changed: "2027-01-01",
    title: "Onbloc Node: Cosmos Hub validator commission and rank",
    description: "Onbloc makes a wallet and other tools for Gno.land, a project of one of the founders of Cosmos. See who pays for that and what this validator does.",
    paragraphs: [
      { text: "Onbloc spends most of its time on another network: Gno.land, a project led by one of the founders of Cosmos. For Gno.land it makes a wallet called Adena, an explorer called GnoScan and a place to swap coins called GnoSwap." },
      { text: "The company is from South Korea. That same founder invested in it in 2022, and later NewTendermint, a company in the US, did too. On Cosmos Hub, Onbloc can charge 30% at most, and it can only add one point a day. Its homepage links to this validator, ending in 9jkk7m." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 31 December 2026. It also shows three stake cuts, each of 0.01%.",
    questions: [
      {
        question: "Can I use the Adena wallet to stake ATOM?",
        answer: "Adena is made for Gno.land. For ATOM you need a wallet that supports Cosmos Hub, such as Keplr.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/w3coins-cosmos-r8vtg5",
    operatorAddress: "cosmosvaloper15w6ra6m68c63t0sv2hzmkngwr9t88e23r8vtg5",
    name: "w3coins",
    shortName: "w3coins",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "w3coins: Cosmos Hub validator commission and rank",
    description: "w3coins says when it would stop running a validator on a network. See what that would mean for your ATOM and what it promises after a stake cut.",
    paragraphs: [
      { text: "w3coins tells you up front when it would leave. If a network stands still for a long time or does much worse than expected, it switches its machines off there. It says it also looks closely at a network before it joins." },
      { text: "Its machines are in data centers in Europe, and it invests in projects too. The commission can't go above 10%. It could get there in one day, though, because a rise of ten points at once is allowed. The website links to this validator, ending in r8vtg5." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 15 September 2025. It also shows one stake cut of 0.01%.",
    questions: [
      {
        question: "What happens to my ATOM if w3coins stops here?",
        answer: "It's still yours, but it earns nothing. You can move it to another validator without unstaking first.",
      },
      {
        question: "Does w3coins pay back a stake cut?",
        answer: "It promises to, in full, for what it calls a \"soft slash\". On Cosmos Hub that's the 0.01% for being offline too long. We don't know whether it did so for the one on its record.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/coinage-x-daic-cosmos-dnp684",
    operatorAddress: "cosmosvaloper140e7u946a2nqqkvcnjpjm83d0ynsqem8dnp684",
    name: "Coinage x DAIC",
    shortName: "Coinage x DAIC",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Coinage x DAIC: Cosmos Hub validator commission and rank",
    description: "The members of Coinage, a crypto news outlet, vote on what it covers. See who runs its Cosmos Hub validator and what its insurance leaves out.",
    paragraphs: [
      { text: "Coinage makes news about crypto, and its members have a say in it. They vote on what it covers, and some of them own a part of it. Coinage doesn't run this validator itself. A company called DAIC does that." },
      { text: "DAIC has an insurance fund for people who stake with it. It covers a cut for being offline too long, but not everything: if more than a quarter of the network is hit at once, it pays nothing. The commission stays at 10% or less, and one point is the most it can go up in a day. DAIC's page for ATOM uses this validator, ending in dnp684." },
    ],
    questions: [
      {
        question: "Does the fund also pay if the validator signs twice?",
        answer: "Don't rely on that. The fund is meant for cuts after being offline, and DAIC's rules say other kinds aren't covered automatically. On Cosmos Hub, signing twice costs 5% of your stake.",
      },
      {
        question: "Do I need to be a member of Coinage?",
        answer: "No. Everyone with ATOM can stake here.",
      },
    ],
    links: [
      { lead: "Also run by Coinage and DAIC: ", links: [{ href: "/v/coinage-x-daic-akash-vvxpuf", text: "Akash" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/nodestake-cosmos-9l5yhl",
    operatorAddress: "cosmosvaloper19f0w9svr905fhefusyx4z8sf83j6et0g9l5yhl",
    name: "NodeStake",
    shortName: "NodeStake",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "NodeStake: Cosmos Hub validator commission and rank",
    description: "NodeStake says it votes on every proposal and writes down why. See what we found when we looked for those reasons, and its commission limit.",
    paragraphs: [
      { text: "NodeStake promises to explain itself. It says it votes on every proposal on each of its networks and publishes a written reason every time. We looked for those reasons on 28 December 2026 and didn't find them on its website." },
      { text: "It does give other things away. It has its own explorer for Cosmos Hub, and it offers copies of the chain's data, so that others can start a machine sooner. The commission can never go above 10%, and the steps are one point a day at most. Its list of networks links to this validator, ending in 9l5yhl." },
    ],
    questions: [
      {
        question: "Can I see how NodeStake voted?",
        answer: "Yes, votes are public. Look up a proposal in a Cosmos Hub explorer and search for the validator's name. That works for every validator, not just this one.",
      },
    ],
    links: [
      { lead: "Also run by NodeStake: ", links: [{ href: "/v/nodestake-jackal-vxwf62", text: "Jackal" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/huginn-cosmos-ypp0ew",
    operatorAddress: "cosmosvaloper1am8wmhwta4swx8f4quvffu7hqw48aujwypp0ew",
    name: "Huginn",
    shortName: "Huginn",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Huginn: Cosmos Hub validator commission and rank",
    description: "Huginn holds meetups and workshops in Istanbul, some of them about Cosmos Hub. See what else it makes and how far its commission can go.",
    paragraphs: [
      { text: "If you're ever in Istanbul, you can meet Huginn in person. It holds meetups and workshops at its own office and at other places in the city. In July and August 2025, two of them were about Cosmos Hub." },
      { text: "The rest of its work is mostly for people who run validators themselves. It gives away programs that send a warning when a machine on Monad, Espresso or Celestia has a problem. On Cosmos Hub, its commission can go up to 20%, by one point a day at most. The website links to this validator, ending in ypp0ew." },
    ],
    questions: [
      {
        question: "What are those meetups like?",
        answer: "Relaxed, going by the invitations for those two: homemade burgers, snacks and an evening of talk about Cosmos and ATOM. They were written in Turkish.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/stakely-io-cosmos-hh54f2",
    operatorAddress: "cosmosvaloper16yupepagywvlk7uhpfchtwa0stu5f8cyhh54f2",
    name: "Stakely.io",
    shortName: "Stakely.io",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Stakely.io: Cosmos Hub validator commission and rank",
    description: "Stakely shows how to stake ATOM with two different wallets and answers common questions. See how its insurance works and what it can charge.",
    paragraphs: [
      { text: "Stakely explains staking before you start. For ATOM it has one guide for the Keplr wallet and one for Trust Wallet, plus a list of questions and answers. One tip from that list: keep a little ATOM unstaked, because you need it to pay network fees." },
      { text: "Did you stake everything already? Stakely also has a faucet, a page that gives you a tiny amount of ATOM for such a fee. Its commission can go up to 20%, one point a day at most. Its page for Cosmos Hub shows this validator, ending in hh54f2." },
    ],
    questions: [
      {
        question: "Does Stakely pay me back after a stake cut?",
        answer: "It says it has an insurance program for losses that it causes itself. Its page for Cosmos Hub doesn't list the conditions, so ask for them before you count on it.",
      },
    ],
    links: [
      { lead: "Also run by Stakely: ", links: [{ href: "/v/stakely-io-osmosis-cwpt7y", text: "Osmosis" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/kleomedes-cosmos-k54tp7",
    operatorAddress: "cosmosvaloper1sgcfa5z7dmhekhf79m040natu37unyuek54tp7",
    name: "Kleomedes",
    shortName: "Kleomedes",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Kleomedes: Cosmos Hub validator commission and rank",
    description: "Kleomedes, from Naples, would rather have its validator go offline than sign twice. See why that matters for your ATOM and what it can charge.",
    paragraphs: [
      { text: "Kleomedes would rather have its validator stop than make the worst mistake, which is signing twice. On Cosmos Hub that makes sense. Signing twice costs 5% of everyone's stake with a validator, and being offline too long costs 0.01%." },
      { text: "It's a small company in Naples, Italy. It doesn't rent servers for its validators: the machines are its own and stand in its own building. One point a day is the most its commission can go up, and it stops at 20%. Its website lists this validator, ending in k54tp7." },
    ],
    questions: [
      {
        question: "What do I lose if a validator is offline for a while?",
        answer: "You get no rewards while it's locked out. If it was offline too long, the chain also takes 0.01% of your stake: one ATOM in every 10,000.",
      },
    ],
    links: [
      { lead: "Also run by Kleomedes: ", links: [{ href: "/v/kleomedes-akash-5xzeqt", text: "Akash" }, { href: "/v/kleomedes-juno-k0qmh8", text: "Juno" }, { href: "/v/kleomedes-dungeon-awg4ss", text: "Dungeon Chain" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/no-fee-to-2025-💸-melea-xyz-cosmos-6la9wc",
    operatorAddress: "cosmosvaloper1zqgheeawp7cmqk27dgyctd80rd8ryhqs6la9wc",
    name: "NO! Fee to 2025 💸 | melea.xyz",
    shortName: "melea.xyz",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "melea.xyz: Cosmos Hub validator commission and rank",
    description: "melea says it has run validators since 2017. See why it charges a commission on Cosmos Hub although its name promises no fee, and how far it can go.",
    paragraphs: [
      { text: "melea says it has been running validators since 2017. The website in its name, melea.xyz, gives the address, ending in 6la9wc. The commission can go up to 50%, by one point a day at most." },
      { text: "The name says \"NO! Fee to 2025\", but on 28 December 2026 it took 5% of your rewards. That isn't a trick: Cosmos Hub itself set a minimum of 5% in March 2024, so no validator here can work for free anymore." },
      { text: "The validator's record on the chain still names an older website, meleatrust.com. That web address was registered again in August 2026, and we can't tell who has it now. So don't use it." },
    ],
    questions: [
      {
        question: "Who decided on the minimum of 5%?",
        answer: "The people who stake ATOM. They voted for it in October 2023, in proposal 826, and it started with an update of the network in March 2024.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/ethicalnode-new-cosmos-jd69tl",
    operatorAddress: "cosmosvaloper1vyg0fjqxkgwz70vnkzz9y6z3t64grxr3jd69tl",
    name: "EthicalNode (new)",
    shortName: "EthicalNode (new)",
    written: "28 December 2026",
    changed: "2027-01-01",
    title: "EthicalNode (new): Cosmos Hub validator commission and rank",
    description: "EthicalNode is made for Muslims who want to stake. See who checks the networks it offers and why there are two validators with this name.",
    paragraphs: [
      { text: "EthicalNode is made for Muslims who want to stake in line with their faith. It says Islamic scholars look at every network before it offers staking there. Its website also lets you look up coins, and it comes in several languages, among them English, Turkish and Indonesian." },
      { text: "This is the newer of its two validators on Cosmos Hub, and the one it wants you to use. Its website offers this one for Cosmos Hub, and the old validator points here in its own name. This one ends in jd69tl and can charge 20% at most, with one point as the biggest step in a day." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 2 April 2026. It also shows one stake cut of 0.01%.",
    questions: [],
    links: [
      { lead: "The old one: ", links: [{ href: "/v/old-ethicalnode-please-redelegate-to-ethicalnode-new-cosmos-fr8e42", text: "Old EthicalNode" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/old-ethicalnode-please-redelegate-to-ethicalnode-new-cosmos-fr8e42",
    operatorAddress: "cosmosvaloper15uarq305pfjftjv532jakjx0p52zflzxfr8e42",
    name: "Old EthicalNode - please redelegate to EthicalNode (new)",
    shortName: "Old EthicalNode",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Old EthicalNode: Cosmos Hub validator commission and rank",
    description: "EthicalNode asks people to leave this validator and move to its new one. See how you do that without unstaking your ATOM first.",
    paragraphs: [
      { text: "EthicalNode asks you to leave this validator. It put the request in the name itself: \"Old EthicalNode - please redelegate to EthicalNode (new)\". Only the operator can change that name, so the request really comes from there." },
      { text: "The old validator still works, so nothing happens to your ATOM right away. We don't know why EthicalNode moved, or how long it will keep this one going. Check the last six characters when you switch: the old one ends in fr8e42 and the new one in jd69tl. The commission limits are the same for both." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 2 April 2026. It also shows three stake cuts, each of 0.01%.",
    questions: [
      {
        question: "How do I move my ATOM to the new one?",
        answer: "Open this validator in your wallet and choose \"redelegate\" or \"switch validator\". You don't have to unstake, and there's no wait. After that, you can't move the same ATOM to a third validator for 21 days.",
      },
    ],
    links: [
      { lead: "The new one: ", links: [{ href: "/v/ethicalnode-new-cosmos-jd69tl", text: "EthicalNode (new)" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/🐔-the-chicken-coop-🦝-homestead-cosmos-qpx9sh",
    operatorAddress: "cosmosvaloper1hg4wpfzr70d9vjzlwfeel555f6plwj2jqpx9sh",
    name: "🐔 The Chicken Coop 🦝 Homestead",
    shortName: "The Chicken Coop",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "The Chicken Coop: Cosmos Hub validator commission and rank",
    description: "The Chicken Coop runs its validator on a family homestead in rural Pennsylvania. See what's good and bad about that, and what the record shows.",
    paragraphs: [
      { text: "This validator stands on a homestead in rural Western Pennsylvania. A family runs it there on its own machines, with 27 years of experience in IT, it says. It asks people who want to support the family to stake with it." },
      { text: "The Chicken Coop also runs a relayer, a program that carries coins and messages between blockchains. It can add up to five points a day to its commission, until it reaches 20%. The address ends in qpx9sh. We only found it on the chain, because the operator's own page mentions the name but not the address." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 29 October 2026. It also shows eight stake cuts, each of 0.01%.",
    questions: [
      {
        question: "Is it good or bad that it isn't in a data center?",
        answer: "Both. If many validators share the same few data centers, one failure can hit them all, so a different place helps the network. But a power or internet failure is harder to deal with at home. We don't know what caused the cuts on its record.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/ttt-vn-cosmos-nmvtnc",
    operatorAddress: "cosmosvaloper13ql36flc4cdjhx08hke5vpr4dyv03aafnmvtnc",
    name: "TTT VN",
    shortName: "TTT VN",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "TTT VN: Cosmos Hub validator commission and rank",
    description: "TTT VN brings news and videos about staking to people in Vietnam. See what language you need, and why its commission has no real limit here.",
    paragraphs: [
      { text: "TTT VN is there for people in Vietnam who want to follow crypto in their own language. It has channels with news and videos, and some of them teach you about staking. It also says it explains its votes in English and Vietnamese." },
      { text: "Its commission has no real limit here: it can go up to 100%, and it could get there in a single day. TTT's page for ATOM tells you to search for its address, but we didn't see the address on that page. It ends in nmvtnc." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 12 December 2025.",
    questions: [
      {
        question: "Do I need to know Vietnamese to stake here?",
        answer: "No. The website is in English, and staking works the same for everyone. Some of the news channels are in Vietnamese.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/cumulo-cosmos-gemyqc",
    operatorAddress: "cosmosvaloper1dm0zlcyseugtgwlphgdul29mcvxpay5xgemyqc",
    name: "Cumulo",
    shortName: "Cumulo",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Cumulo: Cosmos Hub validator commission and rank",
    description: "Cumulo writes guides to staking ATOM and has its website in English and Spanish. See what else it puts online and how far its commission can go.",
    paragraphs: [
      { text: "Cumulo likes to explain things. For ATOM it links to guides on staking with Keplr and on using a Ledger device with your wallet. It also translates the documentation of projects it works with. You can read its website in English or Spanish." },
      { text: "On another network, Celestia, Cumulo keeps a public list of every update, vote and incident, with dates. The company is registered in Florida. The commission here can go up to 20%, by one point a day at most, and its page for Cosmos Hub links to this validator, ending in gemyqc." },
    ],
    questions: [
      {
        question: "What does a Ledger device do?",
        answer: "It keeps the key to your wallet on a small device instead of on your computer. You press a button on it to approve a payment or to stake.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/🛡️bunkerstake-io-cosmos-t8czur",
    operatorAddress: "cosmosvaloper1fs0vl7jem78pmhladkludtkun3cgkrwkt8czur",
    name: "🛡️Bunkerstake.io",
    shortName: "Bunkerstake.io",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Bunkerstake.io: Cosmos Hub validator commission and rank",
    description: "Bunkerstake gives talks and writes about Cosmos for people who speak Spanish. See how long it has been around and what its commission can do.",
    paragraphs: [
      { text: "Bunkerstake has helped people who speak Spanish find their way in Cosmos, with talks and written explanations. It says it was already there for the first test networks of Cosmos Hub, and that it has worked with networks like this since 2015." },
      { text: "It's a Spanish company, and its website comes in Spanish and English. Its limits leave a lot of room: the commission can go up to 100%, by up to ten points a day. The website links to this validator, ending in t8czur." },
    ],
    questions: [
      {
        question: "Can Bunkerstake get at my ATOM?",
        answer: "No. When you stake, your ATOM stays under the control of your own wallet. Bunkerstake's website says the same: it has no access to your keys and can't move your coins.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/gata-hub-cosmos-h8etw6",
    operatorAddress: "cosmosvaloper10unx6s0cdqntvrumd5hs07rgd5ytcztqh8etw6",
    name: "GATA HUB",
    shortName: "GATA HUB",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "GATA HUB: Cosmos Hub validator commission and rank",
    description: "GATA HUB lists its real channels on one page, so you can spot a fake one. See what its rewards page does with ATOM and what the record shows.",
    paragraphs: [
      { text: "GATA HUB makes it easy to spot a fake. It lists all of its official channels in one place and adds: \"Everything else is not us.\" So if someone writes to you in its name, that page is where you can check." },
      { text: "It also has cat NFTs, raffles and a rewards page, and it made a search engine for a network called Gno.land. Its commission here can go up to 20%, by one point a day at most. The website uses this validator, ending in h8etw6." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 7 May 2025. It also shows two stake cuts, each of 0.01%.",
    questions: [
      {
        question: "Do I get something extra if I stake ATOM here?",
        answer: "Maybe. GATA HUB's rewards page looks at ATOM staked on Cosmos Hub, but only after you connect your wallet. We didn't find the rules, so ask for them before you count on anything.",
      },
    ],
    links: [
      { lead: "Also run by GATA HUB: ", links: [{ href: "/v/gata-hub-juno-me37s2", text: "Juno" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/positiva-ultra-cosmos-klyvgu",
    operatorAddress: "cosmosvaloper1jftg6dzhsu7kvn9vyztsnegqfrrzlcgeklyvgu",
    name: "POSITIVA Ultra",
    shortName: "POSITIVA Ultra",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "POSITIVA Ultra: Cosmos Hub validator commission and rank",
    description: "POSITIVA builds a tool when it sees that something is missing, and lets others use it. See what it made for Cosmos and what it can charge.",
    paragraphs: [
      { text: "When the people behind POSITIVA miss a tool, they build it and share it. One of them, Interscope, watches the connections between blockchains and shows who keeps them running. Another warns validators when something goes wrong." },
      { text: "They call themselves \"nerds with 20 years of experience\", and they also hand out test coins on networks that are still being tried out. Commission can go up to 50% here, one point a day at the most. The website links to this validator, ending in klyvgu." },
    ],
    questions: [
      {
        question: "Why do blockchains need connections?",
        answer: "Without them, ATOM couldn't leave Cosmos Hub. In Cosmos the connections are called IBC. They let you send ATOM to another network, such as Osmosis, and back.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/dsrv-cosmos-rmvmsu",
    operatorAddress: "cosmosvaloper1wlagucxdxvsmvj6330864x8q3vxz4x02rmvmsu",
    name: "DSRV",
    shortName: "DSRV",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "DSRV: Cosmos Hub validator commission and rank",
    description: "DSRV from South Korea works on bringing blockchains and everyday finance together. See what role it has there and how far its commission can go.",
    paragraphs: [
      { text: "DSRV works on bringing blockchains and everyday finance together in South Korea. It chairs a group called the Stablecoin Council, is vice chair of the Korea Fintech Industry Association, and says it uses that position to influence new rules." },
      { text: "Most of its website is written for companies, not for people who stake a few ATOM. The commission has a lot of room: it can go up to 90%, by up to ten points a day. We didn't find this validator's address on DSRV's website. It ends in rmvmsu." },
    ],
    questions: [
      {
        question: "What is a stablecoin?",
        answer: "A coin that's meant to stay worth the same as ordinary money, for example one US dollar. ATOM isn't one.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
];
