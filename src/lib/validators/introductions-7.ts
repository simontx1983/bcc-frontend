/**
 * The seventh list of validator introductions: seven for Akash, four each
 * for Cronos POS and Osmosis and three for Injective, approved by the
 * project owner (2026-12-28). The rules, and what each field means, are in
 * `introductions.ts`, which joins the lists. Import them from there.
 */

import type { ValidatorIntroductionEntry } from "@/lib/validators/introductions";

export const VALIDATOR_INTRODUCTIONS_7: readonly ValidatorIntroductionEntry[] = [
  {
    path: "/v/❄-icy-road-🏂-cryptoorgchain-kg4507",
    operatorAddress: "crocncl1kw6sagm3cnycse85y0dzp3zvwg4p8z5fkg4507",
    name: "❄ Icy Road 🏂",
    shortName: "Icy Road",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Icy Road: Cronos POS validator commission and rank",
    description: "Icy Road, run from Romania, also makes NFT collections and apps for other projects. See how far its commission can go on Cronos POS.",
    paragraphs: [
      { text: "Validating is one of several things Icy Road does. It also makes NFT collections, builds blockchain apps and hosts servers for other projects. Its headquarters are in Romania, and it says its servers are spread over the world." },
      { text: "The commission can go up to 20%, by as much as ten points a day. From 5%, two increases would be enough to get there. Icy Road's website uses this validator's address, which ends in kg4507." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 16 October 2025.",
    questions: [
      {
        question: "Icy Road advertises the \"lowest fee\". Is it lower than elsewhere?",
        answer: "No, but it isn't higher either. Cronos POS doesn't let any validator charge less than 5%. On 28 December 2026, 77 of the 100 active validators took exactly that, and Icy Road was one of them.",
      },
      {
        question: "Did anyone lose CRO when it was locked out?",
        answer: "No stake was taken. Cronos POS doesn't cut the stake of a validator that was offline too long. But until it's back, the people staking with it earn nothing.",
        needsRecord: true,
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { links: [{ href: "/staking/cronos-pos", text: "Staking on Cronos POS" }] },
    ],
  },
  {
    path: "/v/onward-🇸🇬-🔥-💎-💪-cryptoorgchain-qfult3",
    operatorAddress: "crocncl165veeem0d255wsdxmqgp7qck44kxua52qfult3",
    name: "Onward 🇸🇬 🔥 💎 💪",
    shortName: "Onward",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Onward: Cronos POS validator commission and rank",
    description: "Onward, a Cronos POS validator from Singapore, says no to raffles and extra tools on purpose. See why, and how slowly its commission can rise.",
    paragraphs: [
      { text: "Onward doesn't hold raffles or build extra tools for the people who stake with it, and it explains why. It would rather keep its commission low, and keep things simple and fair. The validator comes from Singapore and says it has been there since the network's first day." },
      { text: "It can't go far with its commission: 8% at most, by half a point a day. Getting there from 5% would take six separate steps. The machines are looked after by Allnodes, a hosting company that also runs validators under its own name. Onward's site gives the address, ending in qfult3." },
    ],
    questions: [
      {
        question: "Is this an official Crypto.com validator?",
        answer: "No. Onward says so itself.",
      },
      {
        question: "Why does Onward send people to other validators?",
        answer: "It names two more from Singapore and suggests splitting your CRO between them. If one goes offline, only a part of your stake stops earning. You can do the same with any validators you like, so look at each one first.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { links: [{ href: "/staking/cronos-pos", text: "Staking on Cronos POS" }] },
    ],
  },
  {
    path: "/v/forbole-cryptoorgchain-cekzqa",
    operatorAddress: "crocncl15xphw2m025acwnjd2ucq9t5ku4ggaqyecekzqa",
    name: "Forbole",
    shortName: "Forbole",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Forbole: Cronos POS validator commission and rank",
    description: "Forbole's team works from Asia, Europe and Africa. See why its commission on Cronos POS could jump to 100% in one step, and how that compares.",
    paragraphs: [
      { text: "Forbole is a team of 20 people in Asia, Europe and Africa, and says it works on more than 30 networks. You can read its site in English and in Chinese. Its staking page links to this validator, ending in cekzqa." },
      { text: "It left itself a lot of room here. Its commission can go up to 100%, and it could do that in a single step. On 28 December 2026, 60 of the 100 active validators on Cronos POS had limited themselves to five points a day or less." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 21 May 2026.",
    questions: [
      {
        question: "Would anyone tell me if the commission went up?",
        answer: "Cronos POS doesn't warn you. The commission on this page shows what Forbole takes. If it's more than you want to pay, you can switch to another validator without unstaking first.",
      },
    ],
    links: [
      { lead: "Also run by Forbole: ", links: [{ href: "/v/forbole-cosmos-70ymmj", text: "Cosmos Hub" }, { href: "/v/forbole-akash-uzn073", text: "Akash" }] },
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { links: [{ href: "/staking/cronos-pos", text: "Staking on Cronos POS" }] },
    ],
  },
  {
    path: "/v/stakefi-cryptoorgchain-k9q4np",
    operatorAddress: "crocncl1kj6fmcmnrmzkn63nsu4e207tjf2dvtflk9q4np",
    name: "Anseta",
    shortName: "Anseta",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Anseta: Cronos POS validator commission and rank",
    description: "Anseta used to be StakeFi and works mostly for banks and companies. See what else it does, and how far its commission can go on Cronos POS.",
    paragraphs: [
      { text: "If you're looking for StakeFi, this is it. StakeFi's old website now sends you to Anseta, and the address of this page still has the old name in it." },
      { text: "Anseta came out of BCW Group and works for banks, companies and wallet makers. It works from Hong Kong, Singapore, Seoul and Phuket. You don't have to be a company to stake with this validator. The commission can go up to 100%, and it could do that in one step. Anseta's Cronos page links to this validator, ending in k9q4np." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 20 August 2025.",
    questions: [
      {
        question: "Anseta's site talks about payments by AI agents. What are those?",
        answer: "Programs that pay for something by themselves, such as data they need, without a person clicking. Anseta runs a service that checks such a payment and sends it to a blockchain. It has nothing to do with the CRO you stake.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { links: [{ href: "/staking/cronos-pos", text: "Staking on Cronos POS" }] },
    ],
  },
  {
    path: "/v/lavender-five-nodes-🐝-osmosis-r5e57n",
    operatorAddress: "osmovaloper1glmy88g0uf6vmw29pyxu3yq0pxpjqtzqr5e57n",
    name: "Lavender.Five Nodes 🐝",
    shortName: "Lavender.Five Nodes",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Lavender.Five Nodes: Osmosis validator commission and rank",
    description: "Lavender.Five picked a commission ceiling on Osmosis that it can't raise later. See what that means for you, and which tools it shares for free.",
    paragraphs: [
      { text: "This validator's commission has no room to move. Osmosis doesn't let anyone charge less than 10%, and Lavender.Five Nodes can't charge more than that. A validator picks its ceiling once and can't raise it later." },
      { text: "The team also puts tools online for free. One is a script for paying people back after a stake cut, others help operators watch their servers. It says its own machines stand on four continents, and that it splits the key that signs blocks into parts whenever it can. Its website lists this validator, ending in r5e57n." },
    ],
    questions: [
      {
        question: "Its site mentions 100% slashing insurance. Does that cover my OSMO?",
        answer: "We couldn't find out. The line stands in a passage for companies and people with a large stake, without any terms. Osmosis takes nothing for being offline today, but 5% for signing twice. Ask the team what happens in that case.",
      },
    ],
    links: [
      { lead: "Also run by Lavender.Five Nodes: ", links: [{ href: "/v/lavender-five-nodes-🐝-akash-tqs903", text: "Akash" }, { href: "/v/lavender-five-nodes-🐝-injective-g3jckk", text: "Injective" }] },
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/stakecito-osmosis-g35lkn",
    operatorAddress: "osmovaloper12rzd5qr2wmpseypvkjl0spusts0eruw2g35lkn",
    name: "Stakecito Labs",
    shortName: "Stakecito",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Stakecito: Osmosis validator commission and rank",
    description: "\"What we know, you know\" is one of Stakecito's rules. See how it teaches staking, what became of Stride and how far its commission can go.",
    paragraphs: [
      { text: "\"What we know, you know\" is one of the rules Stakecito sets itself. It explains staking in videos on YouTube and in a blog, and says it wants to take the mystery out of the subject. You can use both, whoever you stake with." },
      { text: "Its Osmosis page gives this validator's address, ending in g35lkn. Part of that page is out of date: it still offers staking through Stride, a network that stopped in November 2026. The commission can go up to 20%, by two points a day at most." },
    ],
    questions: [
      {
        question: "I still have coins from Stride. Are they lost?",
        answer: "Not because Stride stopped. Before it did, it set up pools on Osmosis where you can swap its coins, such as stATOM, for the coin behind them. Osmosis voted to take over the running of those pools.",
      },
      {
        question: "Do I need Stride to stake OSMO here?",
        answer: "No. You pick this validator in your own Osmosis wallet. Unstaking takes 14 days on Osmosis.",
      },
    ],
    links: [
      { lead: "Also run by Stakecito: ", links: [{ href: "/v/stakecito-cosmos-faqjfq", text: "Cosmos Hub" }, { href: "/v/stakecito-akash-8v8c3u", text: "Akash" }] },
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/provalidator-osmosis-hc079s",
    operatorAddress: "osmovaloper1gy0nyn2hscxxayj2pdyu8axmfvv75nnvhc079s",
    name: "Provalidator",
    shortName: "Provalidator",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Provalidator: Osmosis validator commission and rank",
    description: "Provalidator wrote down why it supports Osmosis. See what the article is good for, how far its commission can go and what its lockout meant.",
    paragraphs: [
      { text: "Provalidator wrote an article about why it supports Osmosis. It explains how trading works on this network and what sets it apart from other exchanges, which is useful background wherever you stake." },
      { text: "The operator began in 2018 with one of the early validators on Cosmos Hub. It also rents out servers and access points for apps. The commission can go up to 20%, by as much as ten points a day. Its Osmosis page gives the address, ending in hc079s." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 11 July 2024.",
    questions: [
      {
        question: "Did the lockout cost anyone OSMO?",
        answer: "No stake was taken. Osmosis doesn't cut it when a validator is offline too long. The people staking here did miss rewards until it was back.",
        needsRecord: true,
      },
      {
        question: "Its page says unstaking takes 14 days. Is that Provalidator's choice?",
        answer: "No, Osmosis sets that, and it's the same for every validator. On Cosmos Hub, where Provalidator also runs one, it takes 21 days.",
      },
    ],
    links: [
      { lead: "Also run by Provalidator: ", links: [{ href: "/v/provalidator-cosmos-k0q50k", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/nosnode🔮-osmosis-gzgh4c",
    operatorAddress: "osmovaloper10jm8fvdyqlj78w0j5nawc76wsn4pqmdxgzgh4c",
    name: "NosNode🔮",
    shortName: "NosNode",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "NosNode: Osmosis validator commission and rank",
    description: "One person builds NosNode's free websites about Osmosis. See what they show, and what this validator's lockout meant for people staking OSMO.",
    paragraphs: [
      { text: "NosNode builds free websites about Osmosis. One of them, OSMO Burn, shows how much OSMO is taken out of circulation each day and where you can check that yourself. Another is for ION DAO, a group that makes decisions with its own coin, ION." },
      { text: "You can look at them without staking here. It's the work of one person, who has been validating since 2021 and hosts the sites too. The commission can go up to 20%, by five points a day at most. NosNode's homepage links to this validator, ending in gzgh4c." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 29 January 2025.",
    questions: [
      {
        question: "What does it mean when OSMO is burned?",
        answer: "It goes to a place nobody can take it out of, so fewer coins are left. The OSMO you've staked isn't touched.",
      },
      {
        question: "Was any stake taken in that lockout?",
        answer: "No. The record shows a lockout and no stake cut. A validator that's locked out doesn't earn rewards for the people staking with it.",
        needsRecord: true,
      },
    ],
    links: [
      { lead: "Also run by NosNode: ", links: [{ href: "/v/nosnode🔮-akash-ahs9aa", text: "Akash" }] },
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/blocc-dynamics-akash-cknhum",
    operatorAddress: "akashvaloper1h0lfv7axpx6h6xz0k54q3vkvmlw2yp93cknhum",
    name: "Blocc Dynamics",
    shortName: "Blocc Dynamics",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Blocc Dynamics: Akash validator commission and rank",
    description: "Blocc Dynamics puts in writing what it would owe you if a stake cut were its fault. See the limit, and its plans for Akash's move to Solana.",
    paragraphs: [
      { text: "Blocc Dynamics says in plain words what it owes you if a stake cut is its fault: at most the commission it earned from your stake in the 12 months before. It doesn't insure you beyond that. If it ever takes rights away from you, that starts 30 days after it's announced, which leaves time to unstake." },
      { text: "The company is Australian and has validated Akash since June 2021. Its site also lists three networks where it stopped, with the reasons for two of them, and explains what Akash's planned move to Solana means for people staking with it. The commission can't go above 5%, the lowest Akash allows. The site links to this validator, ending in cknhum." },
    ],
    questions: [
      {
        question: "Will Blocc Dynamics stay until Akash has moved?",
        answer: "It says it plans to, but doesn't promise it. If it wants to stop earlier, it'll try to say so first on its website and on X.",
      },
      {
        question: "The site says it was never slashed. Does the record agree?",
        answer: "For Akash it does. On 28 December 2026 the chain's record showed no lockout and no stake cut for this validator. We didn't check the other networks.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=akash", text: "All Akash validators" }] },
      { links: [{ href: "/staking/akash", text: "Staking on Akash" }] },
    ],
  },
  {
    path: "/v/atlas-staking-akash-mapfdl",
    operatorAddress: "akashvaloper1upg7lykc7sxkp045p5f4xmqclxczh5yfmapfdl",
    name: "Atlas Staking",
    shortName: "Atlas Staking",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Atlas Staking: Akash validator commission and rank",
    description: "Atlas Staking also runs validators under other companies' names. See why that matters if you want to spread your AKT, and what it charges.",
    paragraphs: [
      { text: "Atlas Staking also runs validators that carry someone else's name. On 28 December 2026 it counted nine of them on its site, and it keeps the customers private. So two validators with different names can still be in the same hands. That's good to know if you want to spread your stake." },
      { text: "The company is Dutch and has run validators since 2019. It says it owns its machines, which stand in Amsterdam. The commission can go up to 20%, by one point a day at most. Its site links to this validator, ending in mapfdl." },
    ],
    questions: [
      {
        question: "Can I find out who really runs a validator?",
        answer: "Not always. The chain shows a name and an address, and an operator can pick any name. That's why this page says where we found the address: on Atlas Staking's own site.",
      },
      {
        question: "Do people with a large stake get a better deal here?",
        answer: "Atlas Staking says no. Everyone gets the same validators and the same commission. The difference is that large customers can talk it through with someone first.",
      },
    ],
    links: [
      { lead: "Also run by Atlas Staking: ", links: [{ href: "/v/atlas-staking-auto-compound-rewards-with-restake-cosmos-vn46j3", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=akash", text: "All Akash validators" }] },
      { links: [{ href: "/staking/akash", text: "Staking on Akash" }] },
    ],
  },
  {
    path: "/v/anonstake-akash-nduw9a",
    operatorAddress: "akashvaloper1htn7qxhassswa4lu4d0r4vwszgt53djmnduw9a",
    name: "Anonstake",
    shortName: "Anonstake",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Anonstake: Akash validator commission and rank",
    description: "Anonstake has free downloads for people who run their own Akash server. See what its agreement says about losses, and how far its commission can go.",
    paragraphs: [
      { text: "Anonstake has free downloads and access points for people who run their own Akash server. The operator is based in Europe and says it has been running servers since 2016. The commission can go up to 50%, by five points a day at most. Its Akash page gives the address, ending in nduw9a." },
      { text: "It also has a written agreement for people who stake with it, and most of it is there to protect Anonstake. Any loss is yours. If your staking leads to a claim against it, you'd pay its costs, lawyers included. And it can change the text whenever it likes, by putting a new one on its site." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 30 October 2025. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "Did I agree to that text by staking here?",
        answer: "The agreement says it's between Anonstake and anyone who uses its services. Your wallet doesn't show it to you when you stake, so read it first. It's short. What it's worth in your country is a question for a lawyer.",
      },
      {
        question: "What does \"not a custodian\" mean?",
        answer: "That Anonstake doesn't hold your AKT. You keep control of it in your own wallet, and only you can unstake it. That takes 21 days on Akash.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=akash", text: "All Akash validators" }] },
      { links: [{ href: "/staking/akash", text: "Staking on Akash" }] },
    ],
  },
  {
    path: "/v/easy-2-stake-akash-z5c24a",
    operatorAddress: "akashvaloper10he324nv3ujvgt23af4g9x6cs6lwz9nez5c24a",
    name: "Easy 2 Stake",
    shortName: "Easy 2 Stake",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Easy 2 Stake: Akash validator commission and rank",
    description: "Easy 2 Stake promises to announce changes to its commission ahead of time. See how far it can go on Akash, and how the company started.",
    paragraphs: [
      { text: "Easy 2 Stake promises to tell you ahead of time when its rates change, and to plan the change in advance. Akash itself doesn't ask that of anyone. A validator there can raise its commission without warning." },
      { text: "It began as one person's own project and grew into a company. Its site introduces a team of seven, from system administrators to a community builder. It also has staking guides for several networks. The commission can go up to 50%, by five points a day at most. Its Akash page gives the address, ending in z5c24a." },
    ],
    questions: [
      {
        question: "Where would I hear about a new rate?",
        answer: "The site doesn't name one place for that. It says you can reach the team by email, Telegram and Twitter. The commission on this page shows what it takes.",
      },
    ],
    links: [
      { lead: "Also run by Easy 2 Stake: ", links: [{ href: "/v/easy-2-stake-cosmos-9fgg8c", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=akash", text: "All Akash validators" }] },
      { links: [{ href: "/staking/akash", text: "Staking on Akash" }] },
    ],
  },
  {
    path: "/v/westaking-akash-hd9z3n",
    operatorAddress: "akashvaloper1f6eqjk9zjc7tkzmvdjnz589w0c4sjfx5hd9z3n",
    name: "WeStaking",
    shortName: "WeStaking",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "WeStaking: Akash validator commission and rank",
    description: "WeStaking lists the networks it has left as well as those it's on. See why that's useful to know, and how far its commission can go on Akash.",
    paragraphs: [
      { text: "WeStaking shows where it has stopped, not only where it's active. On 28 December 2026 its site listed eight networks it no longer validates, such as Juno and Regen, next to seven active ones. That list isn't fully up to date: Stride is still among the active ones, though that network stopped in November 2026." },
      { text: "It says its validators run on its own machines in a data centre in Asia, with a separate device that guards the signing key. The commission can go up to 100%, by ten points a day at most. The site links to this validator, ending in hd9z3n." },
    ],
    questions: [
      {
        question: "What happens to my AKT if a validator stops?",
        answer: "It stays yours, but it earns nothing there any more. You can switch to another validator or unstake, which takes 21 days on Akash.",
      },
    ],
    links: [
      { lead: "Also run by WeStaking: ", links: [{ href: "/v/westaking-cosmos-tfc9y5", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=akash", text: "All Akash validators" }] },
      { links: [{ href: "/staking/akash", text: "Staking on Akash" }] },
    ],
  },
  {
    path: "/v/ez-staking-akash-ua3kt9",
    operatorAddress: "akashvaloper1gjtvly9lel6zskvwtvlg5vhwpu9c9wawua3kt9",
    name: "EZ Staking",
    shortName: "EZ Staking",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "EZ Staking: Akash validator commission and rank",
    description: "EZ Staking promises to pay back stake cuts for being offline. See how small that cut is on Akash, and what its record shows.",
    paragraphs: [
      { text: "EZ Staking says it pays back all of what you lose if its validator is offline too long. On Akash that's a small cut: 0.01% of your stake. The promise doesn't mention the big one, 5% for signing twice." },
      { text: "Its site is in English, French and Spanish, with one guide about staking and one about airdrops. The commission can go up to 20%, by one point a day at most. The site links to this validator, ending in ua3kt9." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 5 March 2026. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "Was the cut in its record paid back?",
        answer: "We don't know. We found the promise on the site, but no list of payments. The team can tell you.",
        needsRecord: true,
      },
      {
        question: "Do I need the EZ Staking app to stake here?",
        answer: "No, any wallet that works with Akash will do. The app is a website, ezstaking.app, where you can look at your wallet, stake and vote on several networks. If you use it, check the address before you connect your wallet.",
      },
    ],
    links: [
      { lead: "Also run by EZ Staking: ", links: [{ href: "/v/ez-staking-cosmos-7sxzwx", text: "Cosmos Hub" }, { href: "/v/ez-staking-juno-jt8r7s", text: "Juno" }] },
      { links: [{ href: "/explore/validators?chain=akash", text: "All Akash validators" }] },
      { links: [{ href: "/staking/akash", text: "Staking on Akash" }] },
    ],
  },
  {
    path: "/v/citadel-one-akash-vm2ey8",
    operatorAddress: "akashvaloper1a4zxtnu9k0zpl6p5hmduc5zz7xrm2dz8vm2ey8",
    name: "Citadel.one",
    shortName: "Citadel.one",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Citadel.one: Akash validator commission and rank",
    description: "Citadel.one announced the end of its staking app for February 2026. See what that means for AKT staked here, and why your stake isn't in the app.",
    paragraphs: [
      { text: "Citadel.one made an app for staking on many networks at once. A notice in its website says the app would shut down for good on 27 February 2026. The validator is a separate thing: on Akash it was still active on 28 December 2026." },
      { text: "The rest of the site hasn't caught up and still presents the app. The commission can go up to 20%, by one point a day at most. The site links to this validator, ending in vm2ey8." },
    ],
    questions: [
      {
        question: "I staked AKT through the Citadel.one app. Is it lost?",
        answer: "No. Your stake is recorded on Akash, not in the app. If you still have your recovery phrase or hardware wallet, open the same account in another wallet that works with Akash, and you'll see your stake there.",
      },
      {
        question: "Someone offers to restore my Citadel.one wallet. Is that wise?",
        answer: "Be careful. Anyone who has your recovery phrase can take everything in that wallet. Only enter it in a wallet app you chose and installed yourself, not on a website or in a chat.",
      },
    ],
    links: [
      { lead: "Also run by Citadel.one: ", links: [{ href: "/v/citadel-one-injective-n6v849", text: "Injective" }, { href: "/v/citadel-one-cosmos-erarrl", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=akash", text: "All Akash validators" }] },
      { links: [{ href: "/staking/akash", text: "Staking on Akash" }] },
    ],
  },
  {
    path: "/v/citadel-one-injective-n6v849",
    operatorAddress: "injvaloper1hsxaln75wjs033t3spd8a0gawl4jvxawn6v849",
    name: "Citadel.one",
    shortName: "Citadel.one",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Citadel.one: Injective validator commission and rank",
    description: "Citadel.one sets different commission limits on each network. See how far it can go on Injective, and what its lockout in December 2026 means.",
    paragraphs: [
      { text: "You don't need an app from Citadel.one to stake here, to vote or to unstake. You may know the name from its staking app. The company announced that the app would close in February 2026, and its validators went on. Citadel.one's site links to this one, ending in n6v849." },
      { text: "It gives itself more room on Injective than elsewhere. The commission here can go up to 40%, by three points a day. On its Akash and Cosmos Hub validators the limit is 20%, by one point a day." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 22 December 2026.",
    questions: [
      {
        question: "What did that lockout mean for people staking here?",
        answer: "They missed rewards while the validator was out, but no stake was taken. On 28 December 2026 it was active again.",
        needsRecord: true,
      },
      {
        question: "How do I get my INJ back?",
        answer: "Unstake it in any wallet that works with Injective. It takes 21 days, whichever validator you use, and you don't earn rewards in that time.",
      },
    ],
    links: [
      { lead: "Also run by Citadel.one: ", links: [{ href: "/v/citadel-one-akash-vm2ey8", text: "Akash" }, { href: "/v/citadel-one-cosmos-erarrl", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/bitwise-onchain-solutions-injective-46hezv",
    operatorAddress: "injvaloper14yeq3lkajldaggj28hmq8xng9xux7x5g46hezv",
    name: "Bitwise Onchain Solutions",
    shortName: "Bitwise Onchain",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "Bitwise Onchain: Injective validator commission and rank",
    description: "Bitwise says it shows customers in plain language what they're signing. See why that matters to anyone staking INJ, and what this validator charges.",
    paragraphs: [
      { text: "Bitwise says customers can read exactly what they approve when they stake with it. That matters, because many scams work by getting you to sign something you can't read. The service is made for funds, exchanges and banks. The validator itself is open to anyone with an Injective wallet." },
      { text: "Bitwise is an investment firm. It bought the staking company Chorus One in February 2026. The commission can go up to 100%, by five points a day at most. It also runs Ledger by Bitwise on Injective, which stops at 20%. Its staking page links to this validator, ending in 46hezv." },
    ],
    recordSentence: "The chain's record shows three stake cuts for this validator, each of 0.1%.",
    questions: [
      {
        question: "What should I check before I sign a staking transaction?",
        answer: "Three things: that it says stake or delegate, that the validator's address ends as shown on this page, and that the amount is right. If your wallet can't show you that, don't sign.",
      },
    ],
    links: [
      { lead: "Also run by Bitwise: ", links: [{ href: "/v/bitwise-onchain-solutions-cosmos-e02707", text: "Cosmos Hub" }, { href: "/v/bitwise_1-near-1near", text: "NEAR" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/highstakes-ch-daily-airdrops-injective-lhddfz",
    operatorAddress: "injvaloper1f2kdg34689x93cvw2y59z7y46dvz2fk8lhddfz",
    name: "HighStakes.ch | Daily Airdrops",
    shortName: "HighStakes.ch",
    written: "28 December 2026",
    changed: "2026-12-28",
    title: "HighStakes.ch: Injective validator commission and rank",
    description: "HighStakes.ch shows the wallets behind its payback promise. See what the promise covers on Injective, what it leaves out and what IBEX points are.",
    paragraphs: [
      { text: "HighStakes.ch promises to pay people back if its validator is offline too long, and it shows the wallets it keeps for that. The one for Injective held almost nothing on 28 December 2026. That fits its own sum: the wallet should hold what the network would take, and today Injective takes nothing for being offline." },
      { text: "The promise doesn't cover other mistakes. Injective can still take 0.01% when a validator gets something wrong about the bridge to Ethereum. The commission can go up to 20%, by as much as ten points a day. HighStakes.ch's Injective page gives the address, ending in lhddfz." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 18 February 2023. It also shows nine stake cuts, the largest 0.1%.",
    questions: [
      {
        question: "Were those nine cuts paid back?",
        answer: "The page about the reserve doesn't say. It doesn't list payments, or tell you when the promise started. HighStakes.ch would have to answer that.",
        needsRecord: true,
      },
      {
        question: "What are the daily airdrops in the name?",
        answer: "Points called IBEX, which you can exchange for ATOM. You only get them if you register with your wallet and stake at least a set minimum. HighStakes.ch hands them out itself, on top of the rewards from Injective, and it can change the rules.",
      },
    ],
    links: [
      { lead: "Also run by HighStakes.ch: ", links: [{ href: "/v/highstakes-ch-daily-airdrops-cosmos-keggdn", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
];
