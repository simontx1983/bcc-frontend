/**
 * The eighteenth list of validator introductions: eighteen more for NEAR,
 * approved by the project owner (2027-01-01). The rules, and what each field
 * means, are in `introductions.ts`, which joins the lists. Import them from
 * there.
 *
 * On NEAR, `operatorAddress` is the validator's staking contract. Page
 * addresses end in "-1near" for a contract under poolv1.near and in "-lnear"
 * for one under pool.near.
 *
 * Periods without rewards are named by one rule for every NEAR validator: when
 * the people who staked got none, or hardly any, for at least one whole epoch
 * between July and December 2026. They come from the reward lines that each
 * staking contract writes on NEAR.
 */

import type { ValidatorIntroductionEntry } from "@/lib/validators/introductions";

export const VALIDATOR_INTRODUCTIONS_18: readonly ValidatorIntroductionEntry[] = [
  {
    path: "/v/astro-stakers-near-1near",
    operatorAddress: "astro-stakers.poolv1.near",
    name: "astro-stakers",
    shortName: "Astro-Stakers",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Astro-Stakers: NEAR validator commission and rank",
    description: "Astro-Stakers has been a NEAR validator since the main network began, and many thousands stake NEAR with it. See what it takes and when it dropped out.",
    paragraphs: [
      { text: "Astro-Stakers has been a NEAR validator from the day the main network started. On 1 January 2027 it was the largest, and more than 32,000 accounts had staked NEAR with it. The engineers behind it say they worked at companies such as Google, Microsoft and Coinbase, and that they stake their own money on the same machines." },
      { text: "On that day it took 1% of the rewards, and its profile on NEAR promises 1% for good. From July to December 2026, NEAR's record shows two gaps. On 20 July, nobody who staked here got rewards for almost a day, and on 19 and 20 December it was about 15 hours in all. In December, the validator had made none of its chunks, the pieces that NEAR's blocks are put together from, so NEAR left it out of the active group for a while. Two other large validators dropped out at the same time. The address is astro-stakers.poolv1.near." },
    ],
    questions: [
      {
        question: "Do I lose my NEAR when a validator drops out?",
        answer: "No. NEAR doesn't take stake away for that. You miss the rewards until the validator is back, and your NEAR stays where it is.",
      },
      {
        question: "Does a larger validator pay more?",
        answer: "Not because of its size. What you get depends mostly on the commission and on how well it does its work. When people spread their stake, NEAR depends less on a few big names.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/chorusone-near-1near",
    operatorAddress: "chorusone.poolv1.near",
    name: "chorusone",
    shortName: "Chorus One",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Chorus One: NEAR validator commission and rank",
    description: "Chorus One says people who stake NEAR with it can reach it at any hour. See what changed when Bitwise bought it and what it takes from rewards.",
    paragraphs: [
      { text: "Got a question about your stake? Chorus One says people who stake NEAR with it can reach its team at any hour, by Telegram, email or chat. It also makes a podcast and publishes research about the networks it works on, free for anyone to read." },
      { text: "Bitwise, an investment firm, bought Chorus One in February 2026. Your NEAR didn't move: Bitwise has a validator of its own, and this one goes on under its old name. They don't charge the same. On 1 January 2027, Chorus One took 8% of the rewards and bitwise_1.poolv1.near took 5%. The first step on its NEAR page leads to a website that's now just a list of wallets, so choose one there. The address on that page is chorusone.poolv1.near." },
    ],
    questions: [
      {
        question: "Which wallet can I use to stake with Chorus One?",
        answer: "Any NEAR wallet that lets you choose a validator, for example Meteor. Search for the address and compare every letter before you confirm.",
      },
    ],
    links: [
      { lead: "Run by the company that owns Chorus One: ", links: [{ href: "/v/bitwise_1-near-1near", text: "Bitwise 1 on NEAR" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/stakin-near-1near",
    operatorAddress: "stakin.poolv1.near",
    name: "stakin",
    shortName: "Stakin",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Stakin: NEAR validator commission and rank",
    description: "Stakin joined NEAR's tests in 2019, before the main network opened. See how to stake NEAR with it, who owns it now and what it takes from rewards.",
    paragraphs: [
      { text: "Stakin was practicing on NEAR before there was a main network. It joined the tests in November 2019 and took part in Stake Wars, where future validators tried out their machines. More than 3,000 accounts stake NEAR here today. If you're new to it, Stakin has a guide that takes you through the steps in the Meteor wallet." },
      { text: "In January 2026, Stakin became part of The Tie, a company that sells data and services to investment firms. On 1 January 2027, this NEAR validator took 2% of the rewards, the figure on its website. The times given there are out of date: getting your NEAR back takes about a day now, not a day and a half. By NEAR's record, no rewards came in for about 14 hours in all on 10 December 2026. The address is stakin.poolv1.near." },
    ],
    questions: [
      {
        question: "How often do I get rewards?",
        answer: "About every seven hours, at the end of each epoch. Stakin's page still says 15 hours. There's nothing to claim, because NEAR adds them to what you have staked.",
      },
    ],
    links: [
      { lead: "Also listed under this name: Stakin on ", links: [{ href: "/v/stakin-by-the-tie-cosmos-ulclj2", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/01node-near-1near",
    operatorAddress: "01node.poolv1.near",
    name: "01node",
    shortName: "01node",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "01node: NEAR validator commission and rank",
    description: "01node runs its NEAR validator on machines it owns, in two data centers in Bucharest. See what it learned on other networks and what it takes here.",
    paragraphs: [
      { text: "01node doesn't rent from a big cloud company. Its NEAR validator runs on the team's own machines in two data centers in Bucharest. They use separate power, so that one can step in for the other. 01node has been on NEAR since October 2020, and its blog explains how its setup has changed over the years." },
      { text: "On 1 January 2027, it took 3% of the rewards, as its website says. That page also warns of stake cuts and gives a wait of about 36 hours. Today, NEAR doesn't cut stake, and the wait is about a day. 01node does know cuts from another network: on Osmosis, people who staked with it lost 5% in March 2025, and it says it paid all of them back. On NEAR itself, the record shows about 15 hours without rewards on 27 and 28 July 2026. The address is 01node.poolv1.near." },
    ],
    questions: [
      {
        question: "Could what happened on Osmosis happen on NEAR?",
        answer: "Not in the same way today. Osmosis takes part of the stake when a validator signs twice. NEAR's own documents say that it takes no stake. There, a validator that does too little loses rewards, and its place for a while.",
      },
    ],
    links: [
      { lead: "Also listed under this name: 01node on ", links: [{ href: "/v/01node-cosmos-u4qjcq", text: "Cosmos Hub" }, { href: "/v/01node-osmosis-e7y8xd", text: "Osmosis" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/stakely_io-near-1near",
    operatorAddress: "stakely_io.poolv1.near",
    name: "stakely_io",
    shortName: "Stakely",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Stakely: NEAR validator commission and rank",
    description: "Stakely gives a tiny amount of NEAR to people who can't pay a network fee and explains staking in three languages. See what its validator takes.",
    paragraphs: [
      { text: "No NEAR left to pay a network fee? Stakely has a faucet, a page that sends you a tiny amount if you write a post on X. Its NEAR page comes in English, Spanish and French, and it explains how to stake NEAR with MyNearWallet, step by step." },
      { text: "Behind it is a company in Madrid that counts more than 40 networks in its experience. On 1 January 2027, this NEAR validator took 1% of the rewards. Stakely also offers insurance for losses that it causes, and its page names cuts to your stake. NEAR doesn't make any today. You can also have your NEAR back sooner than that page says: in about a day, not two. The address is stakely_io.poolv1.near." },
    ],
    questions: [
      {
        question: "Why is there _io in the address?",
        answer: "That's the name Stakely gave its staking contract. The name alone isn't enough to find it, because anyone can open a contract that sounds similar. So check the whole address.",
      },
    ],
    links: [
      { lead: "Also listed under this name: Stakely on ", links: [{ href: "/v/stakely-io-osmosis-cwpt7y", text: "Osmosis" }, { href: "/v/stakely-io-cosmos-hh54f2", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/lavenderfive-near-1near",
    operatorAddress: "lavenderfive.poolv1.near",
    name: "lavenderfive",
    shortName: "Lavender.Five",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Lavender.Five: NEAR validator commission and rank",
    description: "Lavender.Five runs validators on 54 networks, and NEAR is one of the few it introduces on its website. See what it promises and what it takes here.",
    paragraphs: [
      { text: "Lavender.Five looked after computer systems long before it ran validators: it counts 15 years of experience with them. Today it works on 54 main networks. NEAR is one of the few that it introduces in its own words on its website, and you can stake NEAR with it from your own wallet." },
      { text: "On 1 January 2027, it took 5% of the rewards. Its profile on NEAR promises \"100% slash protection\", so that you'd be paid back if the network cut your stake. NEAR doesn't do that today, so there's nothing for the promise to cover here. What you can lose are rewards, when a validator isn't working. NEAR's record shows that this happened in the summer: from 12 to 18 July 2026, people who staked here got hardly any rewards for more than five days, and on 4 and 5 August none for about 15 hours in all. The address is lavenderfive.poolv1.near." },
    ],
    questions: [
      {
        question: "Does the protection cover missed rewards?",
        answer: "We found no sign of that. The profile only speaks of slashing, which is when a network takes part of your stake.",
      },
    ],
    links: [
      { lead: "Also listed under this name: Lavender.Five on ", links: [{ href: "/v/lavender-five-nodes-🐝-akash-tqs903", text: "Akash" }, { href: "/v/lavender-five-nodes-🐝-osmosis-r5e57n", text: "Osmosis" }, { href: "/v/lavender-five-nodes-🐝-cosmos-fd832j", text: "Cosmos Hub" }, { href: "/v/lavender-five-nodes-🐝-injective-g3jckk", text: "Injective" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/nansen-near-1near",
    operatorAddress: "nansen.poolv1.near",
    name: "nansen",
    shortName: "Nansen",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Nansen: NEAR validator commission and rank",
    description: "Nansen is known for showing what happens on blockchains, and you can stake NEAR with it, too. See what its points are and what its validator takes.",
    paragraphs: [
      { text: "Most people know Nansen for its data: its app shows what's happening on blockchains. It also runs validators on 15 networks, and you can stake NEAR with it inside that app. The team for this work came from StakeWithUs, which Nansen bought in 2024. Nansen counts this work from 2019." },
      { text: "Nansen says you earn Nansen Points on top of your rewards. They come from the company, not from NEAR, so your ordinary rewards don't depend on them. On 1 January 2027, its NEAR validator took 7% of the rewards, the figure on its staking page. The address there is nansen.poolv1.near." },
    ],
    questions: [
      {
        question: "Do I have to use Nansen's app?",
        answer: "No. You can stake with this validator from any NEAR wallet that lets you choose one. We didn't see on its page whether you'd still get the points that way.",
      },
    ],
    links: [
      { lead: "Also listed under this name: Nansen on ", links: [{ href: "/v/nansen-stake-to-stack-points-injective-prtklt", text: "Injective" }, { href: "/v/nansen-stake-to-stack-points-cosmos-num5xr", text: "Cosmos Hub" }, { href: "/v/cog8d9-rgmj-solana-svrgmj", text: "Solana" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/posthuman-near-1near",
    operatorAddress: "posthuman.poolv1.near",
    name: "posthuman",
    shortName: "POSTHUMAN",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "POSTHUMAN: NEAR validator commission and rank",
    description: "POSTHUMAN lets people who hold its token vote on how its validators are run. See whether staking NEAR earns you that token and what it takes.",
    paragraphs: [
      { text: "POSTHUMAN shares the decisions about its work. Anyone who locks its token, PHMN, can vote on how the validators are run and how the money is used. It works on 39 networks, and you can stake NEAR with it as well." },
      { text: "On many of those networks, people who stake with POSTHUMAN can get PHMN twice a quarter. NEAR wasn't marked for that on 1 January 2027, so don't count on it here. What you get are the ordinary NEAR rewards, and the validator took 7% of them that day. Only 12 accounts had staked here. The address is posthuman.poolv1.near." },
    ],
    questions: [
      {
        question: "Do I need PHMN to stake NEAR here?",
        answer: "No, only NEAR. PHMN is a separate token, and you can ignore it if you just want to stake.",
      },
    ],
    links: [
      { lead: "Also listed under this name: POSTHUMAN on ", links: [{ href: "/v/posthuman-🧬-stakedrop-juno-jzn7qt", text: "Juno" }, { href: "/v/posthuman-🧬-stakedrop-dungeon-xcque3", text: "Dungeon Chain" }, { href: "/v/posthuman-🧬-stakedrop-cosmos-rv8puv", text: "Cosmos Hub" }, { href: "/v/posthuman-🧬-stakedrop-osmosis-fpaeam", text: "Osmosis" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/stakecraft-near-1near",
    operatorAddress: "stakecraft.poolv1.near",
    name: "stakecraft",
    shortName: "StakeCraft",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "StakeCraft: NEAR validator commission and rank",
    description: "StakeCraft wrote a guide to choosing a NEAR validator and puts its own numbers next to everyone else's. See what it shows and what it takes.",
    paragraphs: [
      { text: "How do you choose a NEAR validator? StakeCraft wrote a guide, and it holds itself to it: next to each rule, you see its own figure. The guide also gives a good reason to look beyond the big names. On 31 December 2026, nine validators held a third of all staked NEAR, and StakeCraft was number 201 of 325." },
      { text: "It has had this validator since February 2024 and works on Solana, Monad and Polygon as well. On 1 January 2027, it took 9% of the rewards. That's in the upper part of the 5% to 10% that its guide calls usual. NEAR's record also shows that people who staked with it went without rewards for about 16 hours in all on 20 July 2026. The address is stakecraft.poolv1.near." },
    ],
    questions: [
      {
        question: "Where can I check a validator's figures myself?",
        answer: "StakeCraft's guide names Nearscope and NearBlocks. Both are websites where you can look up any NEAR validator, its commission and how much of its work it has done.",
      },
    ],
    links: [
      { lead: "Also listed under this name: StakeCraft on ", links: [{ href: "/v/wunob9-jvwp-solana-ywjvwp", text: "Solana" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/lux-near-1near",
    operatorAddress: "lux.poolv1.near",
    name: "lux",
    shortName: "LUX8",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "LUX8: NEAR validator commission and rank",
    description: "LUX8 made a free website where you can compare every active NEAR validator. See where it puts itself in the table and what it takes from rewards.",
    paragraphs: [
      { text: "Before you stake NEAR, it helps to compare. LUX8 built a free website for that, Stake Manager, where you can look up every active NEAR validator and its commission. It also has a guide with a table of the ten largest that are open to everyone, and itself. It says openly that LUX8 made the page, and that nobody picks the names by hand." },
      { text: "The company is called Lux8 Labs and is based in Ras Al Khaimah, in the United Arab Emirates. It runs validators on Solana and Monad, too. On 1 January 2027, this one took 5% of the rewards on NEAR. Between 28 July and 8 August 2026, its stakers missed about 40 hours of rewards in several pieces, according to NEAR's record. The address is lux.poolv1.near, without the 8." },
    ],
    questions: [
      {
        question: "Why do some validators in the list take 100%?",
        answer: "They keep all the rewards, often because they're private and only meant for their owner. LUX8's guide says to avoid those when you choose where to stake.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/encapsulate-near-lnear",
    operatorAddress: "encapsulate.pool.near",
    name: "encapsulate",
    shortName: "Encapsulate",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Encapsulate: NEAR validator commission and rank",
    description: "Want to stake NEAR? Encapsulate gives the right waiting time and says what happens if its validator goes offline. See what else it promises.",
    paragraphs: [
      { text: "Encapsulate keeps its NEAR page up to date. It tells you that getting your NEAR back takes 22 to 30 hours, that rewards come about every seven hours, and what happens if its validator goes offline. It also promises to announce a higher commission before it starts. NEAR itself doesn't ask for that." },
      { text: "The team has run validators since 2020 and this one since September 2025. A second machine stands by in case the first one fails. On 1 January 2027, it took 5% of the rewards, and only seven accounts had staked here so far. Take care with the ending, which differs from most NEAR validators: encapsulate.pool.near." },
    ],
    questions: [
      {
        question: "Why does the address end in pool.near?",
        answer: "NEAR has two kinds of staking contract. The newer one, which ends in pool.near, can also hand out extra tokens. On 1 January 2027, Encapsulate had no such extra running.",
      },
    ],
    links: [
      { lead: "Also listed under this name: Encapsulate on ", links: [{ href: "/v/encapsulate-cosmos-0m3udk", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/getblockio-near-1near",
    operatorAddress: "getblockio.poolv1.near",
    name: "getblockio",
    shortName: "GetBlock",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "GetBlock: NEAR validator commission and rank",
    description: "GetBlock has connected apps to NEAR since 2022 and has had a validator there since 2026. See who backed it, how to stake and what it takes.",
    paragraphs: [
      { text: "GetBlock knew NEAR before it became a validator. Since 2022, it has run connections that apps use to read the network. In June 2026, it announced its own validator, and Meta Pool, a NEAR staking service, staked with it from the first day. Its website also has a list where you can compare NEAR validators." },
      { text: "On that website, GetBlock shows in four steps how to stake NEAR and names wallets that work, such as Meteor and a Ledger. On 1 January 2027, it took 7% of the rewards, as the page says. The circle was still small: seven accounts had staked here. The address is getblockio.poolv1.near." },
    ],
    questions: [
      {
        question: "What is Meta Pool?",
        answer: "It's a service that spreads people's NEAR over many validators and gives them a token for it. You don't need it to stake with GetBlock.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/stardust-near-1near",
    operatorAddress: "stardust.poolv1.near",
    name: "stardust",
    shortName: "Stardust Staking",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Stardust Staking: NEAR validator commission and rank",
    description: "Stardust Staking, from Estonia, has its own page where you can stake NEAR with any validator. See why two validators carry its name and what it takes.",
    paragraphs: [
      { text: "Stardust Staking made a page for staking, stardust.pub, and it isn't only for its own customers: on NEAR, you choose the validator yourself. You can also look up what an account has staked without connecting a wallet. The company is from Estonia and runs validators on 14 networks." },
      { text: "Check the ending before you stake, because two NEAR validators carry this name. This one is stardust.poolv1.near. The other, stardust.pool.near, calls itself the next generation. It's Stardust's own, too: the company's staking page, near.stardust.pub, names both addresses in its code. On 1 January 2027, both took 5% of the rewards. According to NEAR's record, this one brought no rewards for about 14 hours in all on 16 and 17 December 2026." },
    ],
    questions: [
      {
        question: "My NEAR is with the other Stardust. Do I need to move it?",
        answer: "No. It took the same commission on 1 January 2027. If you'd like to move anyway, NEAR has no direct way: you unstake, wait about a day, withdraw and stake again.",
      },
    ],
    links: [
      { lead: "Also listed under this name: Stardust Staking on ", links: [{ href: "/v/cu9ls6-rq86-solana-5frq86", text: "Solana" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/fialka-near-1near",
    operatorAddress: "fialka.poolv1.near",
    name: "fialka",
    shortName: "Fialka",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Fialka: NEAR validator commission and rank",
    description: "Fialka, a NEAR validator from Sumy in Ukraine, says it gives part of what it earns to people there. See which donations it lists and what it takes.",
    paragraphs: [
      { text: "Fialka means violet. This NEAR validator comes from Sumy, in eastern Ukraine, and says it supports people in Ukraine, medics among them. Its profile on NEAR says it donates half, and its website lists four payments from November 2022 to November 2024." },
      { text: "You keep almost all of your rewards. The website says Fialka takes 0%, and on 1 January 2027 the network showed 0.1%. More than 5,000 accounts had staked NEAR here. The donations on the list were paid in ADA, the coin of Cardano, where Fialka is a validator as well. We found none after 2024. There were long gaps, though. NEAR's record shows no rewards for almost five days in July 2026 and for more than 12 days in November. The address is fialka.poolv1.near." },
    ],
    questions: [
      {
        question: "What happened in July and November 2026?",
        answer: "We don't know. NEAR's record shows that no rewards came in, not why, and we found nothing about it on Fialka's website. The NEAR that people had staked wasn't touched.",
      },
      {
        question: "Do I pay for the donations?",
        answer: "Not on top of the commission. You pay the same whether Fialka donates or not.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/caribnode-near-lnear",
    operatorAddress: "caribnode.pool.near",
    name: "caribnode",
    shortName: "CaribNode",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "CaribNode: NEAR validator commission and rank",
    description: "CaribNode, a NEAR validator from Antigua, has put out figures for every month since July 2025. See what they show and where its commission goes.",
    paragraphs: [
      { text: "CaribNode brings NEAR staking to the Caribbean. It works from Antigua and Barbuda and has published figures for every month since July 2025: what it earned, what it kept and how many accounts had staked. A third of its commission is meant for the community, such as courses for developers and local events." },
      { text: "On 1 January 2027, it took 3% of the rewards. Its website explains that figure, but the top of the same page still said 2%. We didn't find a list of what the community money has paid for so far. For August 2026, its report says that the validator worked 100% of the time. NEAR's record shows something else: on 28 and 29 August, there were no rewards for about 15 hours in all. The address is caribnode.pool.near." },
    ],
    questions: [
      {
        question: "What happens to the other two thirds?",
        answer: "One part pays for running the validator, and the other is for CaribNode itself.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/ni-near-1near",
    operatorAddress: "ni.poolv1.near",
    name: "ni",
    shortName: "Nobodyinc",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Nobodyinc: NEAR validator commission and rank",
    description: "Nobodyinc shows how its NEAR validator is doing right now, missed work included. See how to read its status page and what it takes from rewards.",
    paragraphs: [
      { text: "On its status page, Nobodyinc shows you its work. You can see how much its NEAR validator should have done since the current epoch began, how much it did and how much it missed. The figures come straight from the network." },
      { text: "On 1 January 2027, it took 4% of the rewards, and 129 accounts had staked NEAR here. It doesn't say who is behind it, but it gives an email address for questions. The same page also shows two validators called Legends and silentnodes as \"other network nodes\", without explaining the connection. On 17 November 2026, its stakers got no rewards for about 14 hours in all, as NEAR's record shows. The address is ni.poolv1.near." },
    ],
    questions: [
      {
        question: "What are the chunks on the status page?",
        answer: "They're the pieces that NEAR's blocks are put together from. Larger validators make them, and the others check them. A validator that misses too many is left out for a while.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/namdokmai-near-1near",
    operatorAddress: "namdokmai.poolv1.near",
    name: "namdokmai",
    shortName: "Nam Dok Mai",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Nam Dok Mai: NEAR validator commission and rank",
    description: "Nam Dok Mai is a small team that named its NEAR validator after a Thai mango. See how it works, what it takes and what differs on Solana.",
    paragraphs: [
      { text: "Nam dok mai is a sweet mango from Thailand. A small, independent team gave its NEAR validator that name as a reminder that there's a life beyond the screen. It runs its own machines and says that a person answers when you write." },
      { text: "If you stake NEAR here, you keep all of your rewards for now: on 1 January 2027, the commission was 0%. The team charges 5% on Solana and 10% on X1, and on NEAR, too, a validator can change what it takes at any time. Its website says unstaking NEAR takes about two days. It's about one. The address is namdokmai.poolv1.near." },
    ],
    questions: [
      {
        question: "How does a validator live on 0%?",
        answer: "We don't know how this one does. It earns something on its other networks, and some validators start low to attract people. The commission can change, so check it before you stake.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/web3edu-near-lnear",
    operatorAddress: "web3edu.pool.near",
    name: "web3edu",
    shortName: "Web3edu",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Web3edu: NEAR validator commission and rank",
    description: "Web3edu is the NEAR validator of Cripteros, which teaches Spanish speakers about this technology. See how to stake with it and what it takes.",
    paragraphs: [
      { text: "Cripteros says it has spent four years building NEAR's Spanish-speaking community. Web3edu is its validator, and it's meant to support that work: teaching people in Latin America about blockchains. Its guide shows how to stake NEAR with the Meteor wallet, in Spanish and in English." },
      { text: "It started with help from Meta Pool, a service that spreads people's NEAR over many validators. On 1 January 2027, Web3edu took 7% of the rewards. We didn't find how much of that goes into teaching. The address is web3edu.pool.near." },
    ],
    questions: [
      {
        question: "Do I need 1 NEAR to start?",
        answer: "That's what Cripteros suggests, not a rule of the network. Keep a little aside as well, because you pay a small fee for each step.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
];
