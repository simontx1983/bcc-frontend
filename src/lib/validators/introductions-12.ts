/**
 * The twelfth list of validator introductions: fourteen for Juno, fifteen for
 * Jackal, eight for Dungeon Chain and two for Cosmos Hub, approved by the
 * project owner (2026-12-30). The rules, and what each field means, are in
 * `introductions.ts`, which joins the lists. Import them from there.
 */

import type { ValidatorIntroductionEntry } from "@/lib/validators/introductions";

export const VALIDATOR_INTRODUCTIONS_12: readonly ValidatorIntroductionEntry[] = [
  {
    path: "/v/polkachu-com-juno-vzc6k3",
    operatorAddress: "junovaloper1gp957czryfgyvxwn3tfnyy2f0t9g2p4pvzc6k3",
    name: "polkachu.com",
    shortName: "polkachu.com",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "polkachu.com: Juno validator commission and rank",
    description: "polkachu.com adds your JUNO rewards to your stake twice a day, even when they're small. See how that works and how far the commission can go.",
    paragraphs: [
      { text: "Even small rewards get put to work here. If you allow it in REStake, polkachu.com adds your rewards to your stake twice a day, as soon as you have 0.05 JUNO waiting. Several other validators on Juno wait until it's a whole JUNO. We saw it at work on 29 December 2026." },
      { text: "It also has an open access point to Juno, which wallets and apps can use to read the network, whoever you stake with. The commission can't go above 10%, and it can rise by one point a day at most. The operator's public address file lists this validator, ending in vzc6k3." },
    ],
    questions: [
      {
        question: "What does REStake cost me?",
        answer: "Nothing extra. The validator pays the transaction fees. It takes its normal commission from your rewards, whether you use REStake or not.",
      },
    ],
    links: [
      { lead: "Also run by polkachu.com: ", links: [{ href: "/v/polkachu-com-cosmos-qeemx8", text: "Cosmos Hub" }, { href: "/v/polkachu-com-osmosis-hpkatp", text: "Osmosis" }] },
      { links: [{ href: "/explore/validators?chain=juno", text: "All Juno validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/allnodes-juno-256xjp",
    operatorAddress: "junovaloper1v3lnt5cjjk9658yyrv2673pcqx3nzvkg256xjp",
    name: "Allnodes",
    shortName: "Allnodes",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "Allnodes: Juno validator commission and rank",
    description: "Allnodes runs an open access point that wallets and apps use to reach Juno. See what it can charge, and why you may have to restake your rewards yourself.",
    paragraphs: [
      { text: "Allnodes has a free access point for Juno, which wallets and apps use to read the network. Its public address file lists this validator, ending in 256xjp. The commission can go up to 100%, by one point a day at most. At 100%, the people staking here would get no rewards." },
      { text: "Don't count on Allnodes to add your JUNO rewards to your stake for you. REStake, the service for that, still has it on its list for Juno. But the last time we could find it doing so was 20 October 2026. We looked on 29 December 2026." },
    ],
    questions: [
      {
        question: "How do I do it myself?",
        answer: "Claim your rewards in your wallet, then stake what you've claimed. Both steps cost a small fee, so with little JUNO staked it makes sense to wait until there's more to claim.",
      },
      {
        question: "I once gave Allnodes permission in REStake. Is that a problem?",
        answer: "No. The permission only covers staking, and it ends on a date you agreed to. You can take it back in the REStake app.",
      },
    ],
    links: [
      { lead: "Also run by Allnodes: ", links: [{ href: "/v/allnodes-cosmos-3vp77d", text: "Cosmos Hub" }, { href: "/v/allnodes-osmosis-dulz7n", text: "Osmosis" }] },
      { links: [{ href: "/explore/validators?chain=juno", text: "All Juno validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/posthuman-🧬-stakedrop-juno-jzn7qt",
    operatorAddress: "junovaloper1e8238v24qccht9mqc2w0r4luq462yxttjzn7qt",
    name: "POSTHUMAN 🧬 StakeDrop",
    shortName: "POSTHUMAN",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "POSTHUMAN: Juno validator commission and rank",
    description: "POSTHUMAN hasn't changed its commission on Juno for years. See how far it could go, and why the StakeDrop in its name doesn't count for JUNO.",
    paragraphs: [
      { text: "POSTHUMAN hasn't changed its commission on Juno since at least December 2021. It's 5%, which is now also the lowest rate Juno allows. It could go up to 20%, by one point a day at most. The operator's staking page lists this validator, ending in jzn7qt." },
      { text: "It has StakeDrop in its name, but staking JUNO here doesn't count for it. StakeDrop is how POSTHUMAN gives its own token, PHMN, to people who stake with it. Its staking page marks the networks that are part of it. On 29 December 2026 Cosmos Hub, Osmosis and Dungeon Chain had that mark, and Juno didn't. Your normal JUNO rewards don't change because of this." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 12 December 2023. It also shows two stake cuts, each of 0.01%.",
    questions: [
      {
        question: "Its profile promises 125% back after a stake cut. Did that happen here?",
        answer: "We don't know. POSTHUMAN's terms decide which losses it pays for, and we found no word about these two. Each cut took 1 JUNO out of every 10,000 staked here at that moment.",
        needsRecord: true,
      },
    ],
    links: [
      { lead: "Also run by POSTHUMAN: ", links: [{ href: "/v/posthuman-🧬-stakedrop-cosmos-rv8puv", text: "Cosmos Hub" }, { href: "/v/posthuman-🧬-stakedrop-osmosis-fpaeam", text: "Osmosis" }, { href: "/v/posthuman-🧬-stakedrop-dungeon-xcque3", text: "Dungeon Chain" }] },
      { links: [{ href: "/explore/validators?chain=juno", text: "All Juno validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/kleomedes-juno-k0qmh8",
    operatorAddress: "junovaloper1x8u2ypdr35802tjyjqyxan8x85fzxe6sk0qmh8",
    name: "Kleomedes",
    shortName: "Kleomedes",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "Kleomedes: Juno validator commission and rank",
    description: "Kleomedes helps others get onto Juno with a free access point and ready-made copies of the chain. See who it is and what its commission can do.",
    paragraphs: [
      { text: "Kleomedes makes it easier for others to work with Juno. It has a free access point for the network and one for Juno's test network, where developers try things out. It also shares recent copies of the chain, so that somebody who sets up a server doesn't have to start from the beginning." },
      { text: "Kleomedes is a company in Naples, Italy, that runs its validators on machines of its own. The commission can go up to 20%, by one point a day at most. Its public address file lists this validator, ending in k0qmh8." },
    ],
    questions: [
      {
        question: "Its profile says \"Never slashed\". Is that right for Juno?",
        answer: "Yes. When we read the chain's record on 29 December 2026, it showed no stake cut for this validator.",
      },
      {
        question: "The site I land on is called kleomedes.cloud. Is that the same company?",
        answer: "Yes. The address in its profile, kleomed.es, now leads there.",
      },
    ],
    links: [
      { lead: "Also run by Kleomedes: ", links: [{ href: "/v/kleomedes-cosmos-k54tp7", text: "Cosmos Hub" }, { href: "/v/kleomedes-dungeon-awg4ss", text: "Dungeon Chain" }] },
      { links: [{ href: "/explore/validators?chain=juno", text: "All Juno validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/bluestake-🚀-100-insurance-juno-6l58qc",
    operatorAddress: "junovaloper1z3svprqzmquw6mckh6rgyt0dmd4yhv7c6l58qc",
    name: "BlueStake 🚀 | 100% insurance",
    shortName: "BlueStake",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "BlueStake: Juno validator commission and rank",
    description: "BlueStake has been on Juno almost since the start. See what the \"100% insurance\" in its name covers, what it leaves out, and how far its commission can go.",
    paragraphs: [
      { text: "BlueStake has been here almost since Juno began, and the record shows no stake cut. If Juno ever takes part of your stake because its validator was offline, BlueStake says it pays you back. ECO Stake's public list has this address, ending in 6l58qc." },
      { text: "That promise is behind the \"100% insurance\" in its name, but it doesn't cover everything. Its website calls it \"soft slash insurance\". We found no terms there, and it isn't a policy from an insurance company. The commission can go up to 100%, by up to five points a day. At 100%, the people staking would get no rewards." },
    ],
    questions: [
      {
        question: "Which loss doesn't it name?",
        answer: "The big one. If a validator signs two conflicting blocks, Juno takes 5% of everything staked with it. Being offline too long costs 0.01%, and that's the only loss BlueStake's promise mentions.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=juno", text: "All Juno validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/crosnest-juno-ak38wz",
    operatorAddress: "junovaloper1p0r4znp29547d8ra5k8t6ls0ztm3tj74ak38wz",
    name: "Crosnest",
    shortName: "Crosnest",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "Crosnest: Juno validator commission and rank",
    description: "Crosnest still charges the commission it set when Juno started, on 1 October 2021. See how far it could go and whether it restakes your rewards.",
    paragraphs: [
      { text: "Crosnest hasn't touched its commission on Juno since the day the network started, 1 October 2021. It has been 5% all that time, which is now also the lowest rate Juno allows. The ceiling is 15%, and it could rise by one point a day at most." },
      { text: "If you allow it in REStake, Crosnest adds your rewards to your stake once you have at least 1 JUNO waiting. The list says it does that every day, but in late December 2026 we only found it on the 21st and the 25th. Crosnest's public address file lists this validator, ending in ak38wz." },
    ],
    questions: [
      {
        question: "Does five years without a change mean it stays that way?",
        answer: "No, it's a record and not a promise. Crosnest could change it tomorrow. You'd see the new rate on this page.",
      },
    ],
    links: [
      { lead: "Also run by Crosnest: ", links: [{ href: "/v/crosnest-cosmos-ujp9wv", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=juno", text: "All Juno validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/stakerelax-🦥-juno-qasn35",
    operatorAddress: "junovaloper1yg0h9xeseq3qfu2vkwj3m29yf42lnyfmqasn35",
    name: "Stake&Relax 🦥",
    shortName: "Stake&Relax",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "Stake&Relax: Juno validator commission and rank",
    description: "Stake&Relax can add your JUNO rewards to your stake. See how that works, what was in its account for paying back losses, and what it can charge.",
    paragraphs: [
      { text: "Stake&Relax adds rewards to your stake if you allow that in REStake, from 0.1 JUNO. We saw it do so about once a day. The commission can go up to 20%, by up to five points a day. Its own page links to this validator, ending in qasn35." },
      { text: "It has also set aside an account to pay people back after a stake cut. The same page links to it, so anyone can look inside. We did, on 29 December 2026: it held no JUNO, only two other kinds of coins. So see for yourself what's in it before you count on it." },
    ],
    questions: [
      {
        question: "Has it ever needed that account on Juno?",
        answer: "Not according to the chain. The record showed no stake cut for this validator when we looked.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/stakerelax-🦥-jackal-f3nvu3", text: "Stake&Relax on Jackal" }] },
      { links: [{ href: "/explore/validators?chain=juno", text: "All Juno validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/silk-nodes-juno-uyatcw",
    operatorAddress: "junovaloper1v676erkdwd3hq2n2a7xte5qpymdfa8c8uyatcw",
    name: "Silk Nodes",
    shortName: "Silk Nodes",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "Silk Nodes: Juno validator commission and rank",
    description: "Silk Nodes made a Discord bot that tells a community when a new vote starts. See what else it does for people who stake JUNO, and what it costs.",
    paragraphs: [
      { text: "Silk Nodes made a bot for Discord, the chat app. A community can add it and get a message when a new vote starts, or when a validator runs into trouble. That helps, because a vote on Juno is only open for five days and easy to miss." },
      { text: "Every evening around 20:00 UTC, it also adds rewards to the stake of people who allowed that in REStake and have at least 1 JUNO waiting. We saw it on 28 and 29 December 2026. The commission can't go above 10%, and one point a day is the most it can rise. ECO Stake's public list has this address, ending in uyatcw." },
    ],
    questions: [
      {
        question: "Does Silk Nodes vote for me?",
        answer: "Yes, if you don't vote yourself. On Juno, your stake follows your validator's vote. If you vote, your own vote counts for your stake.",
      },
    ],
    links: [
      { lead: "Also run by Silk Nodes: ", links: [{ href: "/v/silk-nodes-cosmos-tfvfgm", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=juno", text: "All Juno validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/cosmos-spaces-☮️-💜-⚛️-juno-ke7t8q",
    operatorAddress: "junovaloper1836fhsg6yqpu98vezfc7caakchqe8pvske7t8q",
    name: "Cosmos Spaces ☮️ 💜 ⚛️",
    shortName: "Cosmos Spaces",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "Cosmos Spaces: Juno validator commission and rank",
    description: "Cosmos Spaces can't charge more than 10% on Juno. See which of its web addresses still works, and why you need to claim your JUNO rewards yourself.",
    paragraphs: [
      { text: "Cosmos Spaces can't take more than 10% on Juno, and the commission can rise by one point a day at most. It has a website of its own, and the page with its validators links to this one, ending in ke7t8q." },
      { text: "Use that site and not the one on the validator's record. That was a Linktree page, and on 29 December 2026 it only showed an error. REStake, the service that adds rewards to your stake, lists Cosmos Spaces for Juno. But the account that should pay the fees was empty that day, and we found no recent transactions from it. So claim your rewards yourself." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 11 August 2024. It also shows three stake cuts, each of 0.01%.",
    questions: [
      {
        question: "What did the three cuts add up to?",
        answer: "0.03%, for somebody who was staked here through all of them. That's 3 JUNO out of 10,000. Juno takes 0.01% when a validator misses too many blocks.",
        needsRecord: true,
      },
    ],
    links: [
      { lead: "Also run by Cosmos Spaces: ", links: [{ href: "/v/cosmos-spaces-cosmos-qheh26", text: "Cosmos Hub" }, { href: "/v/cosmos-spaces-☮️💜⚛️-osmosis-2gvyaa", text: "Osmosis" }] },
      { links: [{ href: "/explore/validators?chain=juno", text: "All Juno validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/🔥stavr🔥-restake-on✅-juno-06fukv",
    operatorAddress: "junovaloper177svs8gyz28pupaj6amgls6rahcmwmwq06fukv",
    name: "🔥STAVR🔥 REStake ON✅",
    shortName: "STAVR",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "STAVR: Juno validator commission and rank",
    description: "STAVR wrote a guide that helps other operators set up on Juno. See what \"REStake ON\" in its name means, and why you should check whether it works.",
    paragraphs: [
      { text: "STAVR writes setup guides for other operators, with one for Juno, and says it has worked on blockchains since 2020. The commission can't go up from here: the record shows 10%, and that's also the ceiling. The Juno guide gives this validator's address, ending in 06fukv." },
      { text: "\"REStake ON\" is part of its name. REStake lets a validator add your rewards to your stake, and the validator pays the fees for it. On 29 December 2026, the account STAVR uses for that on Juno had 0.01 JUNO left, and we found no recent transactions from it. So check whether your rewards really get added." },
    ],
    questions: [
      {
        question: "How can I see whether my rewards get added?",
        answer: "Look at your stake in your wallet on two different days. If it doesn't grow and the unclaimed rewards do, nobody is adding them. You can always claim and stake them yourself.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=juno", text: "All Juno validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/nodeshub-juno-nclwet",
    operatorAddress: "junovaloper1zvuyw9utsdp3w0mnrructw87p8sy8a3snclwet",
    name: "NodesHub",
    shortName: "NodesHub",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "NodesHub: Juno validator commission and rank",
    description: "NodesHub has a free page where you can look into Juno: its votes, updates and access points. See who is behind it and what its record shows.",
    paragraphs: [
      { text: "NodesHub made a page about Juno that's worth a look, whoever you stake with. You can see past and open votes there, which updates are planned, and how evenly the stake is spread over the validators. It's free." },
      { text: "NodesHub is three people, spread over India, Singapore and Dubai, who started in 2023. Its commission on Juno can go up to 20%, by up to five points a day. ECO Stake's public list has this address, ending in nclwet." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 12 March 2024. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "Why would I care how the stake is spread?",
        answer: "If validators with more than a third of all stake stop at the same time, Juno stops. The more evenly people spread their stake, the more validators it takes for that to happen.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=juno", text: "All Juno validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/yurbason-juno-xfvj0e",
    operatorAddress: "junovaloper15ntrq4rmmd2vtrj5hvczfhqus3v4pqpuxfvj0e",
    name: "Yurbason",
    shortName: "Yurbason",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "Yurbason: Juno validator commission and rank",
    description: "Yurbason shares the settings it uses to keep watch over validators. See what else can be found about this Juno operator, and what can't.",
    paragraphs: [
      { text: "Yurbason shares part of its toolbox: ready-made settings for Zabbix, a program that keeps watch over servers and raises the alarm. They're free on GitHub, for seven networks, and were last changed in November 2026. Juno isn't one of the seven." },
      { text: "There isn't much else to find. The website in its record is that GitHub page, and it says nothing about who is behind the name. The commission can't go above 10%, and it can rise by one point a day at most. Its public address file lists this validator, ending in xfvj0e." },
    ],
    questions: [
      {
        question: "Is it bad that I can't see who runs it?",
        answer: "Not by itself. Many operators don't give a name. It does mean you have less to go on, so the chain's own record counts for more. It showed no stake cut when we looked on 29 December 2026.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=juno", text: "All Juno validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/tessellated-juno-04rg0k",
    operatorAddress: "junovaloper12udz3pg72mr3yupsguf29nj3gfqlluwq04rg0k",
    name: "Tessellated",
    shortName: "Tessellated",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "Tessellated: Juno validator commission and rank",
    description: "Tessellated came back to Juno's active validators in November 2026. See what being inactive means for JUNO staked there, and what it can charge.",
    paragraphs: [
      { text: "Tessellated is back. Its commission on Juno dates from November 2022, but the chain has only counted its current run of signatures since 13 November 2026. Before that, it wasn't among the active validators for a while. We don't know for how long, or why." },
      { text: "It calls itself an independent validator, working since 2018. The commission can go up to 25%, by one point a day at most. Its website is a single page, and links to this validator, ending in 04rg0k." },
    ],
    questions: [
      {
        question: "What happens to my JUNO if a validator drops out?",
        answer: "It stays yours, but it earns nothing until the validator is active again. You can switch to another one without unstaking first. This page shows whether this one is active.",
      },
    ],
    links: [
      { lead: "Also run by Tessellated: ", links: [{ href: "/v/tessellated-cosmos-rtvzvw", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=juno", text: "All Juno validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/0base-vc-juno-kjctkq",
    operatorAddress: "junovaloper1n3mhyp9fvcmuu8l0q8qvjy07x0rql8q4kjctkq",
    name: "0base.vc",
    shortName: "0base.vc",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "0base.vc: Juno validator commission and rank",
    description: "0base.vc says it doesn't trust any blockchain. See what it means by that, how often it restakes JUNO rewards and how far its commission can go.",
    paragraphs: [
      { text: "0base.vc describes itself as \"a validator who doesn't trust any blockchain; we validate it ourselves\". That's less grumpy than it sounds. It's what a validator is for: checking every block itself, and not taking somebody else's word for it." },
      { text: "It has been on Juno since the very first block. If you allow it in REStake, it adds your rewards to your stake every evening, once you have 1 JUNO waiting. We saw it on 29 December 2026. The commission can go up to 50%, by up to five points a day. Its public address file lists this validator, ending in kjctkq." },
    ],
    questions: [
      {
        question: "What would 50% mean for me?",
        answer: "Half of the rewards your stake earns would go to the validator. The JUNO you staked isn't touched by commission.",
      },
    ],
    links: [
      { lead: "Also run by 0base.vc: ", links: [{ href: "/v/0base-vc-akash-cyw7r4", text: "Akash" }] },
      { links: [{ href: "/explore/validators?chain=juno", text: "All Juno validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/eco-stake-🌱-restake-app-jackal-ar8q2s",
    operatorAddress: "jklvaloper1rdyunvvqg2l3723hlyjvvsnkd4vg338uar8q2s",
    name: "ECO Stake 🌱 | REStake.app",
    shortName: "ECO Stake",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "ECO Stake: Jackal validator commission and rank",
    description: "ECO Stake can add your JKL rewards to your stake four times an hour. See whether that makes a difference, and what this validator can charge.",
    paragraphs: [
      { text: "Every 15 minutes, ECO Stake checks whether there are rewards to add to people's stake on Jackal. It does that for everyone who allowed it in REStake and has at least 0.1 JKL waiting. On Cosmos Hub, it does the same only twice a day. We saw it at work on 29 December 2026." },
      { text: "ECO Stake made REStake itself, and other validators use it too. It says it gives 10% of its commission to climate projects. The commission can't go above 10%, and it can rise by one point a day at most. Its public address file lists this validator, ending in ar8q2s." },
    ],
    questions: [
      {
        question: "Do I earn much more with four times an hour?",
        answer: "No. Compared with once a day, the difference is tiny. The commission, and whether a validator keeps working, matter much more.",
      },
    ],
    links: [
      { lead: "Also run by ECO Stake: ", links: [{ href: "/v/eco-stake-🌱-restake-app-cosmos-pyd0gq", text: "Cosmos Hub" }, { href: "/v/eco-stake-🌱-restake-app-juno-dmwtrt", text: "Juno" }] },
      { links: [{ href: "/explore/validators?chain=jackal", text: "All Jackal validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/🐔-the-chicken-coop-🦝-homestead-jackal-2ql9a6",
    operatorAddress: "jklvaloper1dhapp9yglujucwgeq8uzvt5uv9nukxf22ql9a6",
    name: "🐔 The Chicken Coop 🦝 Homestead",
    shortName: "The Chicken Coop",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "The Chicken Coop: Jackal validator commission and rank",
    description: "The Chicken Coop had the lowest commission on Jackal, but also many stake cuts. See what both mean for you before you stake JKL here.",
    paragraphs: [
      { text: "A family on a homestead in rural Western Pennsylvania runs The Chicken Coop, on its own machines. On 29 December 2026 it charged less commission than any other active validator on Jackal: 1.44%. ECO Stake's public list has this address, ending in 2ql9a6." },
      { text: "The commission may be low, but it can go up to 30%, by up to five points a day. And that day, only one other active validator on Jackal had more stake cuts. Look at both before you decide. Don't count on it to add your rewards to your stake, either. REStake lists it for that, but on 31 December 2026 we found no such transactions on Jackal." },
    ],
    recordSentence: "The chain's record shows 17 stake cuts for this validator, each of 0.01%. After its latest lockout, it couldn't return before 10 August 2026.",
    questions: [
      {
        question: "What did 17 cuts cost?",
        answer: "About 0.17% in total, for somebody who was staked here through all of them. That's roughly 17 JKL out of 10,000. Jackal takes 0.01% each time a validator misses too many blocks.",
        needsRecord: true,
      },
      {
        question: "Does it add my rewards to my stake?",
        answer: "REStake lists it for Jackal, but we found no transactions of that kind on 29 December 2026. Better claim them yourself, or ask first.",
      },
    ],
    links: [
      { lead: "Also run by The Chicken Coop: ", links: [{ href: "/v/🐔-the-chicken-coop-🦝-homestead-cosmos-qpx9sh", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=jackal", text: "All Jackal validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/astrovault-jackal-5s0hd7",
    operatorAddress: "jklvaloper1t7vcdaqxkyucnj0tpqc0u0q3l3sn2h2x5s0hd7",
    name: "Astrovault",
    shortName: "Astrovault",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "Astrovault: Jackal validator commission and rank",
    description: "The Astrovault validator was still active on Jackal in December 2026, though Astrovault says it closed in August. See what that means for JKL staked here.",
    paragraphs: [
      { text: "This validator has been on Jackal since October 2022, when the network had just started. On 29 December 2026 it was still active and earned rewards and commission. Astrovault itself has closed, though. Its website is down to one line: \"Astrovault closed 31 Aug '26\". We found no word about what's going to happen with the validator." },
      { text: "Its record on the chain has no website, only the motto \"DeFi, Sustainably\". Two inactive validators, on Cosmos Hub and Dungeon Chain, have the same name, motto and identity code, and those do give Astrovault's website. That's a hint that this one belongs to Astrovault too, but not proof. The commission can go up to 20%, by up to ten points a day. The address ends in 5s0hd7." },
    ],
    recordSentence: "The chain's record shows 14 stake cuts for this validator, each of 0.01%. After its latest lockout, it couldn't return before 16 February 2025.",
    questions: [
      {
        question: "What happens to my JKL if this validator stops?",
        answer: "You don't lose it, apart from a small cut of 0.01% if it stops without warning. But it earns nothing from then on. You can switch to another active validator at any time, without unstaking first.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=jackal", text: "All Jackal validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/stakerelax-🦥-jackal-f3nvu3",
    operatorAddress: "jklvaloper14gj6d8rlq0zt2pqnxt4wemy720m9hjhpf3nvu3",
    name: "Stake&Relax 🦥",
    shortName: "Stake&Relax",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "Stake&Relax: Jackal validator commission and rank",
    description: "Stake&Relax on Jackal looks like the one on Juno, but its own page doesn't list it. See what we could confirm, and how you can find out for sure.",
    paragraphs: [
      { text: "The record shows no stake cut and no lockout for this validator on Jackal. It has the same name, website and identity code as Stake&Relax on Juno. The commission can go up to 20%, by one point a day at most." },
      { text: "Still, we couldn't confirm that it belongs to Stake&Relax. An operator fills in the name, website and code itself, so they're a hint and not proof. Stake&Relax's own page links to its validators on four networks, Juno among them, but not to this one, ending in f3nvu3. It isn't in ECO Stake's public list of validators either." },
    ],
    questions: [
      {
        question: "How can I find out for sure?",
        answer: "Ask Stake&Relax through the channels on its page, and have it confirm the address. Never share your recovery phrase with anyone who answers. Nobody needs it to help you stake.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/stakerelax-🦥-juno-qasn35", text: "Stake&Relax on Juno" }] },
      { links: [{ href: "/explore/validators?chain=jackal", text: "All Jackal validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/goat-v-🐐🚀-jackal-6uje4d",
    operatorAddress: "jklvaloper13trlt0dp6ttwqgaaru3fn265n8vjf7826uje4d",
    name: "GOAT V 🐐🚀",
    shortName: "GOAT V",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "GOAT V: Jackal validator commission and rank",
    description: "GOAT V had one of the lowest commissions on Jackal in December 2026. See what it can charge, and why you have to claim your rewards yourself.",
    paragraphs: [
      { text: "GOAT V charged 3% on 29 December 2026, and only two active validators on Jackal took less. The commission can go up to 20%, by one point a day at most. Its website is short: it names six networks, Jackal among them, and says nothing about who runs it. GOAT V's public address file lists this validator, ending in 6uje4d." },
      { text: "It's also on the list of validators that add rewards to your stake through REStake. On Jackal, that isn't working right now as far as we can see. The account that should pay the fees was empty on 29 December 2026, and we found no transactions from it. So claim your rewards yourself." },
    ],
    recordSentence: "The chain's record shows seven stake cuts for this validator, each of 0.01%. After its latest lockout, it couldn't return before 6 February 2026.",
    questions: [
      {
        question: "What were the seven cuts for?",
        answer: "The size tells us that the validator was offline too long each time. The record doesn't say why. Together they took about 7 JKL out of every 10,000 staked here through all of them.",
        needsRecord: true,
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=jackal", text: "All Jackal validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/apollo-jackal-4m8m0a",
    operatorAddress: "jklvaloper1hk72jhn285r7pt2kl0xeddr6p3fr4dt34m8m0a",
    name: "Apollo",
    shortName: "Apollo",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "Apollo: Jackal validator commission and rank",
    description: "Apollo is an independent validator that has worked with Cosmos networks since 2021. See what it offers and whether it still restakes your JKL.",
    paragraphs: [
      { text: "Apollo is an independent validator that has worked with networks from the Cosmos family since 2021. Most of its effort goes to a network called AtomOne: it has a guide, fresh copies of the chain and a bot that warns people about missed blocks and new votes. For Jackal, its site has a link to stake, but no tools." },
      { text: "The commission on Jackal can go up to 20%, by one point a day at most. It was last changed in April 2026. Apollo's website links to this validator, ending in 4m8m0a. Apollo used to add people's rewards to their stake through a service called REStake, but the last time we could find was 19 September 2026." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 27 July 2026. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "Does Apollo add my rewards to my stake?",
        answer: "It used to. The last time we could find was 19 September 2026, although REStake still lists it. If you want this, ask Apollo first.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=jackal", text: "All Jackal validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/kalia-network-jackal-q5c8jq",
    operatorAddress: "jklvaloper1a2vuwmhvs8ee92mcs7yssd4hx2qnqjhrq5c8jq",
    name: "Kalia Network",
    shortName: "Kalia Network",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "Kalia Network: Jackal validator commission and rank",
    description: "Kalia Network says it keeps a second server ready in case the first one fails. See how that works, and why its commission on Jackal could jump to 100%.",
    paragraphs: [
      { text: "Kalia Network explains on its site how it works: one server does the job, and a second one stands ready for when the first has a problem. The two never work at the same time, because signing twice is the worst mistake a validator can make. It says it started in 2020. The site links to this validator, ending in q5c8jq." },
      { text: "The website also promises low commission, but nothing on the chain holds it to that. Kalia Network could raise it from 10% to 100% in one step, on any day. At 100%, people staking here would get no rewards. We have no sign that it plans to." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 8 November 2025. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "Could it change those limits?",
        answer: "Not on Jackal. An operator sets the ceiling and the daily limit once, when it creates the validator. After that, only the commission itself can change.",
      },
      {
        question: "What would I notice if the commission jumped?",
        answer: "Your new rewards would shrink, and this page would show the new rate. Nobody has to warn you. Your JKL itself isn't touched, and you can switch without unstaking first.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=jackal", text: "All Jackal validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/ericet-jackal-kznd9m",
    operatorAddress: "jklvaloper1cp07k4ueagl98nk5q0n2vz2yrvwgnw5ckznd9m",
    name: "ericet",
    shortName: "ericet",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "ericet: Jackal validator commission and rank",
    description: "ericet has kept a blog since 2018 and has been on Jackal since its first days. See what's known about this validator and how its commission can move.",
    paragraphs: [
      { text: "ericet has written more than 1,700 blog posts since 2018, mostly in Chinese. They're about daily life, and about Steem, a blockchain for writers. Running validators is one of several things this developer does." },
      { text: "On Jackal, ericet has been there almost from the first block, and the record shows no stake cut and no lockout. The commission can go up to 20%, by up to ten points a day. Its public address file lists this validator, ending in kznd9m. Claim your rewards yourself: ericet is on the list of REStake, a service that adds them to your stake, but on 31 December 2026 we found no sign of it running on Jackal." },
    ],
    questions: [
      {
        question: "Does ericet add my rewards to my stake?",
        answer: "REStake lists it for Jackal. But on 29 December 2026 the account for it had almost nothing left to pay the fees with, and we found no transactions. Claim your rewards yourself, or ask first.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=jackal", text: "All Jackal validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/oldcat-jackal-wm03ua",
    operatorAddress: "jklvaloper1695jk0znj3823xfn3cgy29wkrwpnn2lxwm03ua",
    name: "Oldcat",
    shortName: "Oldcat",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "Oldcat: Jackal validator commission and rank",
    description: "Oldcat can add your JKL rewards to your stake every hour. See why its commission could go up to 100% here, unlike on Cosmos Hub, and how fast.",
    paragraphs: [
      { text: "If you allow it in REStake, Oldcat adds your rewards to your stake once you have 1 JKL waiting. We saw it do so every hour on 29 December 2026. The operator lives in Hong Kong, according to its website, and says it's devoted to the Cosmos family of networks. The site links to this validator, ending in wm03ua." },
      { text: "Oldcat gave itself much more room on Jackal than on Cosmos Hub. Here the commission can go up to 100%, by up to ten points a day. There it stops at 20%. At 100%, people staking here would get no rewards." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 24 December 2026. It also shows two stake cuts, each of 0.01%.",
    questions: [
      {
        question: "How long would it take to get to 100%?",
        answer: "About nine days, counting from the 5% it charged on 29 December 2026. That's ten steps, and the first could come at once. You could switch to another validator in that time, without unstaking first.",
      },
    ],
    links: [
      { lead: "Also run by Oldcat: ", links: [{ href: "/v/oldcat-cosmos-fzjz53", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=jackal", text: "All Jackal validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/breskulpeak-com-jackal-ztxv8w",
    operatorAddress: "jklvaloper1j0t0vsvw2c24d4l5u6afxnvz9k30m70uztxv8w",
    name: "breskulpeak.com",
    shortName: "BreskulPeak",
    written: "29 December 2026",
    changed: "2027-01-01",
    title: "BreskulPeak: Jackal validator commission and rank",
    description: "BreskulPeak looks after chat groups for blockchain projects, next to running validators. See what it does and how its commission can change.",
    paragraphs: [
      { text: "BreskulPeak also looks after people, not only servers. It moderates chat groups for blockchain projects, and says it passes on what a community wants to the team behind the project. It names Sui and Stride as examples." },
      { text: "Jackal is on its list of networks. The commission here can go up to 20%, by up to ten points a day, so it could reach that in one step from the 10% it charged on 29 December 2026. Its page about Jackal shows this address, ending in ztxv8w." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 8 March 2025. It also shows two stake cuts, each of 0.01%.",
    questions: [
      {
        question: "What does \"we take and do\" in its profile mean?",
        answer: "It's the only thing its profile on Jackal says, and there's no explanation. For facts about this validator, look at the numbers on this page instead.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=jackal", text: "All Jackal validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/stakeup-jackal-l5zmrq",
    operatorAddress: "jklvaloper1pqwtmugy6erymtyml2ax4fvdfl248lcdl5zmrq",
    name: "StakeUp",
    shortName: "StakeUp",
    written: "29 December 2026",
    changed: "2027-01-01",
    title: "StakeUp: Jackal validator commission and rank",
    description: "StakeUp explains step by step how to run a server for Jackal. See who that's for, what it charges here and what the chain's record shows.",
    paragraphs: [
      { text: "Want to run your own server for Jackal? StakeUp has free help for that: instructions, recent copies of the chain and public access points. You don't have to stake with StakeUp to use any of it." },
      { text: "StakeUp says it has worked as a validator since 2021, on machines it owns itself and not in a shared cloud. On Jackal its commission can go up to 20%, by up to five points a day. The record shows no stake cut and no lockout. The stake button for Jackal on its website leads to this address, ending in l5zmrq." },
    ],
    questions: [
      {
        question: "Do I need my own server to stake JKL?",
        answer: "No. For staking, a wallet is enough. A server of your own is for people who want to run a validator, build an app or check the network themselves.",
      },
    ],
    links: [
      { lead: "Also run by StakeUp: ", links: [{ href: "/v/stakeup-cosmos-4hm06u", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=jackal", text: "All Jackal validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/croutondigital-jackal-kald0p",
    operatorAddress: "jklvaloper1qg9pjld3c26svc06u8r3k4cmjlaqg88jkald0p",
    name: "CroutonDigital",
    shortName: "CroutonDigital",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "CroutonDigital: Jackal validator commission and rank",
    description: "CroutonDigital used to go by another name on Jackal. See which one, how to tell it's the same validator, and what it can charge you.",
    paragraphs: [
      { text: "If you once staked JKL with Testnet Pride, this is where it is now. ECO Stake's public list still has that name for this address, ending in kald0p. The validator now calls itself CroutonDigital, and your stake stayed where it was." },
      { text: "Crouton Digital mostly works for banks and other companies, and has Jackal on its list of networks. The commission can't go up from here: the record shows 10%, and that's also the ceiling. There's no stake cut and no lockout on the record. REStake's list also says that it adds rewards to people's stake. On Jackal, we found no trace of that on 31 December 2026, so it's better to claim yours yourself." },
    ],
    questions: [
      {
        question: "Does it add my rewards to my stake?",
        answer: "The list says so, under the old name. But we found no transactions of that kind on 29 December 2026. Claim your rewards yourself, or ask first.",
      },
    ],
    links: [
      { lead: "Also run by Crouton Digital: ", links: [{ href: "/v/croutondigital-cosmos-tzfe8s", text: "Cosmos Hub" }, { href: "/v/croutondigital-dungeon-a8frx7", text: "Dungeon Chain" }] },
      { links: [{ href: "/explore/validators?chain=jackal", text: "All Jackal validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/chill-validation-jackal-d4lgc8",
    operatorAddress: "jklvaloper10s6gjx05knxq563cd039tfdnkefc07yxd4lgc8",
    name: "Chill Validation",
    shortName: "Chill Validation",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "Chill Validation: Jackal validator commission and rank",
    description: "Chill Validation has been on Jackal almost from the start, with a low commission that could rise quickly. See its limits and what we couldn't find.",
    paragraphs: [
      { text: "Chill Validation has charged 2% since October 2022, when Jackal had just started. On 29 December 2026 only one active validator there charged less. That can change, though: the ceiling is 20%, and a single step can add up to ten points." },
      { text: "The website in its record opens a wallet app, without a word about who runs it. In ECO Stake's public list of validators, Chill Validation says its team has experience as developers and system administrators. That list has its addresses on Juno and Cosmos Hub, but not this one, ending in d4lgc8. The record shows no stake cut and no lockout." },
    ],
    questions: [
      {
        question: "Should I use the wallet on its website?",
        answer: "You don't need it to stake here. You can use the wallet you already have. Whatever a site asks, never type in your recovery phrase.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=jackal", text: "All Jackal validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/nodesferatu-jackal-7xvmzp",
    operatorAddress: "jklvaloper1chqvmgna7trkrm0g4ty8pg5c8mefjfp07xvmzp",
    name: "Nodesferatu",
    shortName: "Nodesferatu",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "Nodesferatu: Jackal validator commission and rank",
    description: "Two validators on Jackal are called Nodesferatu, and only one is active. See which one this is, how their commissions differ and what we couldn't find.",
    paragraphs: [
      { text: "Two validators on Jackal go by the name of Nodesferatu, and only this one, ending in 7xvmzp, is active. It has charged 5% since November 2025. The other one ends in xnzdyt. It charged 10%, and it had stopped by July 2025." },
      { text: "There's no website and no text in its record, and we found nothing else that tells who runs it. The commission here can go up to 20%, by up to ten points a day." },
    ],
    questions: [
      {
        question: "Are both run by the same people?",
        answer: "It looks that way, because they also share an identity code. But an operator fills in the name and the code itself, so that's a hint and not proof.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=jackal", text: "All Jackal validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/cryptodungeon-jackal-u5g6n9",
    operatorAddress: "jklvaloper13x4pynlp86prhcmtns742kgsgu7pjtzju5g6n9",
    name: "CryptoDungeon",
    shortName: "CryptoDungeon",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "CryptoDungeon: Jackal validator commission and rank",
    description: "This validator carries the name of CryptoDungeon, the project behind Dungeon Chain. See why someone else may hold its key, and what that means for your JKL.",
    paragraphs: [
      { text: "This validator carries the name of CryptoDungeon, the project behind Dungeon Chain, a blockchain made for games. One thing you should know: someone else may hold a copy of its key. The project's notes of 9 November 2026 call the key of an old wallet on Dungeon Chain stolen, and this validator uses that same key. The money still seems to reach the project. Since 7 December 2026, the commission goes to a new wallet, and the income of CryptoDungeon's own validator on Dungeon Chain goes to a wallet with the same key as that one." },
      { text: "Whoever has the old key can change the commission, up to 20% and by one point a day at most, and choose which wallet gets it. They can't take JKL that other people staked. We found no word from CryptoDungeon about its Jackal validator, whose address ends in u5g6n9." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 19 July 2024. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "How do you know it's the same key?",
        answer: "An address is made from a key. Leave out the first letters, which name the network, and the check letters at the end. What's left is identical for this validator and the old wallet on Dungeon Chain. That only happens when the key is the same.",
      },
      {
        question: "My JKL is staked here. What are my options?",
        answer: "You can leave it, switch to another active validator without unstaking first, or unstake it, which takes 14 days. Only your own wallet can do any of that.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=jackal", text: "All Jackal validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/the-hive-dungeon-vfjwpz",
    operatorAddress: "dungeonvaloper1pkr96cu09pzug2m2w2h97u5snpq3spscvfjwpz",
    name: "The Hive",
    shortName: "The Hive",
    written: "29 December 2026",
    changed: "2027-01-01",
    title: "The Hive: Dungeon Chain validator commission and rank",
    description: "The Hive adds DGN rewards to people's stake every evening. See why Dungeon Chain froze its key, and what that means for you if you stake here.",
    paragraphs: [
      { text: "Every evening, The Hive adds rewards to the stake of people who allowed it in REStake and have 0.1 DGN waiting. It does that together with House of the Holy and Dungeon Games, which was called CryptoDungeon until 31 December 2026. It takes 5%, the lowest commission Dungeon Chain allows. The Hive's public address file lists this validator, ending in vfjwpz." },
      { text: "The commission can't change at the moment. The team behind Dungeon Chain says the key that controls this validator was stolen on 25 October 2026, and the chain froze it a day later. The owner now has another wallet, which can only vote and collect what the validator earns. The validator itself keeps running, because it signs blocks with a different key. If the chain ever lifts the freeze, the commission could go up to 10%." },
    ],
    questions: [
      {
        question: "Could the thief take my DGN?",
        answer: "Not with this key. It belongs to the validator's own account. DGN you staked stays in your name, and only your own wallet can move it.",
      },
      {
        question: "Can the owner still do something about the validator?",
        answer: "Vote, and collect commission and rewards. Changing the name, the website or the commission isn't possible with the new wallet.",
      },
    ],
    links: [
      { links: [{ href: "/v/house-of-the-holy-dungeon-pppugd", text: "House of the Holy, in the same situation" }] },
      { links: [{ href: "/explore/validators?chain=dungeon", text: "All Dungeon Chain validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/house-of-the-holy-dungeon-pppugd",
    operatorAddress: "dungeonvaloper19qp6fk7lj4y36djnwkvpv4j7pv8x3epcpppugd",
    name: "House of the Holy",
    shortName: "House of the Holy",
    written: "29 December 2026",
    changed: "2027-01-01",
    title: "House of the Holy: Dungeon Chain validator commission and rank",
    description: "House of the Holy restakes DGN rewards every evening, together with two other validators. See what connects the three and what happened to their keys.",
    paragraphs: [
      { text: "House of the Holy, The Hive and Dungeon Games, called CryptoDungeon until 31 December 2026, use one and the same account to add rewards to people's stake. It does that every evening, just after 21:00 UTC, for everyone who allowed it in REStake and has 0.1 DGN waiting. We saw it at work on 27 and 28 December 2026." },
      { text: "The three have more in common: the team behind Dungeon Chain says all their keys were stolen on 25 October 2026. The chain froze them. Since then, the owner of House of the Holy votes and collects from another wallet, but can't change anything about the validator. So the commission stays at 5% for now. Without the freeze, it could go up to 20%. The address ends in pppugd." },
    ],
    questions: [
      {
        question: "Are the three run by the same people?",
        answer: "We don't know. For the new wallets, the release notes name a different owner for each. The shared account only shows that they work together on adding rewards.",
      },
      {
        question: "Is that account one of the stolen keys?",
        answer: "The release notes don't list it. They name the three validators and some other wallets, and this address isn't among them.",
      },
    ],
    links: [
      { links: [{ href: "/v/the-hive-dungeon-vfjwpz", text: "The Hive, in the same situation" }] },
      { links: [{ href: "/explore/validators?chain=dungeon", text: "All Dungeon Chain validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/leonoors-cryptoman-dungeon-l90a9h",
    operatorAddress: "dungeonvaloper1mu60lk8v9wggvwzvj9m8h5hr6wjnjps6l90a9h",
    name: "Leonoor's Cryptoman",
    shortName: "Leonoor's Cryptoman",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "Leonoor's Cryptoman: Dungeon Chain validator commission and rank",
    description: "Leonoor's Cryptoman says votes are the fun part of running a validator. See what that means for your DGN and how often it restakes your rewards.",
    paragraphs: [
      { text: "For many validators, voting is a duty. Leonoor's Cryptoman calls it the fun part. According to its profile, it also tests proposals and helps prepare them before anyone votes. We couldn't check which ones, because its website gave an error all evening on 29 December 2026." },
      { text: "Its REStake service does work. Every hour, it adds rewards to the stake of people who allowed it and have at least 1 DGN waiting. We saw it that same day. The commission can go up to 20%, by up to two points a day. ECO Stake's public list has this address, ending in l90a9h." },
    ],
    questions: [
      {
        question: "Why does it matter how my validator votes?",
        answer: "If you don't vote yourself, your validator's vote counts for your DGN too. You can always vote yourself, and then your own vote counts.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=dungeon", text: "All Dungeon Chain validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/posthuman-🧬-stakedrop-dungeon-xcque3",
    operatorAddress: "dungeonvaloper1umkse9yx2w9aw5qam0gffatfht3yerllxcque3",
    name: "POSTHUMAN 🧬 StakeDrop",
    shortName: "POSTHUMAN",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "POSTHUMAN: Dungeon Chain validator commission and rank",
    description: "POSTHUMAN promises 125% back after a stake cut, but Dungeon Chain takes nothing. See what else staking DGN here gives you, and on what terms.",
    paragraphs: [
      { text: "POSTHUMAN says it pays back 125% of what you lose if a mistake of its own leads to a stake cut. On Dungeon Chain, there's nothing to pay back. Under today's rules, the chain doesn't cut stake at all. The people staking on the chain can vote to change that." },
      { text: "What does count here is StakeDrop. POSTHUMAN's staking page marks Dungeon Chain as one of the networks where people can qualify for its own token, PHMN, given out twice a quarter. PHMN comes from POSTHUMAN, not from Dungeon Chain. The commission can go up to 20%, by one point a day at most. The same page lists this validator, ending in xcque3." },
    ],
    questions: [
      {
        question: "Does it add my rewards to my stake?",
        answer: "Yes, once a day, if you allow it in REStake. But you need at least 100 DGN in rewards waiting. That's a high minimum: most others on REStake's list for Dungeon Chain start at 1 DGN or less. We saw it work on 28 December 2026.",
      },
    ],
    links: [
      { lead: "Also run by POSTHUMAN: ", links: [{ href: "/v/posthuman-🧬-stakedrop-cosmos-rv8puv", text: "Cosmos Hub" }, { href: "/v/posthuman-🧬-stakedrop-juno-jzn7qt", text: "Juno" }, { href: "/v/posthuman-🧬-stakedrop-osmosis-fpaeam", text: "Osmosis" }] },
      { links: [{ href: "/explore/validators?chain=dungeon", text: "All Dungeon Chain validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/bze-community-dungeon-q20g63",
    operatorAddress: "dungeonvaloper1xaekdpl34y9tzp0754gvur38d2dp84xrq20g63",
    name: "BZE Community",
    shortName: "BZE Community",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "BZE Community: Dungeon Chain validator commission and rank",
    description: "BZE Community belongs to another blockchain, BeeZee, and helps run Dungeon Chain. See what BeeZee is and whether you need its coin to stake here.",
    paragraphs: [
      { text: "This validator comes from another blockchain. BZE Community calls itself the community validator of BeeZee, a network where people make a coin of their own without writing code. The two networks have a direct connection, so coins can travel between them." },
      { text: "It's fairly new here: its commission dates from 15 June 2026. The ceiling is 20%, and it can rise by one point a day at most. BeeZee's website doesn't mention this validator, so we couldn't confirm the address, ending in q20g63." },
    ],
    questions: [
      {
        question: "Do I need BZE, BeeZee's coin, to stake here?",
        answer: "No. You stake DGN, and you get your rewards in DGN too.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=dungeon", text: "All Dungeon Chain validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/vinjan-inc-dungeon-jwh5h6",
    operatorAddress: "dungeonvaloper1ul0ktvcnmp3q7mmvt0m8safx5q27vqq9jwh5h6",
    name: "Vinjan.Inc",
    shortName: "Vinjan.Inc",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "Vinjan.Inc: Dungeon Chain validator commission and rank",
    description: "Vinjan.Inc says it connects Dungeon Chain with other blockchains. See why its first validator is shut out for good, and how this one's commission can jump.",
    paragraphs: [
      { text: "Vinjan.Inc carries coins and messages between blockchains, and its website names Dungeon Chain as one of the networks it connects. On 29 December 2026 it charged 5% here, the lowest rate Dungeon Chain allows. But the commission can go up to 50%, and a single step can take it there." },
      { text: "This is its second validator on the chain, ending in jwh5h6, and it's active. The first, ending in wxs0qe, is shut out for good. The chain does that when a validator signs two conflicting blocks. DGN that's still staked with the first earns nothing." },
    ],
    questions: [
      {
        question: "Its website says \"0 slashing\". Is that right?",
        answer: "For Dungeon Chain, only on paper. Slashing means that stake is taken, and Dungeon Chain takes 0%, even for signing two conflicting blocks. On Cosmos Hub or Juno, the same mistake costs 5% of everyone's stake.",
      },
      {
        question: "My DGN is with the old one. What can I do?",
        answer: "It's still yours. You can switch it to any active validator, or unstake it, which takes 20 days.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=dungeon", text: "All Dungeon Chain validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/🔥-bierforge-⚒-🔥-restake-dungeon-kn07zj",
    operatorAddress: "dungeonvaloper1knzey824lt7st320l6jcuce09u9mm5f5kn07zj",
    name: "🔥 BIERFORGE ⚒ 🔥 REStake",
    shortName: "BIERFORGE",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "BIERFORGE: Dungeon Chain validator commission and rank",
    description: "BIERFORGE adds DGN rewards to your stake every ten minutes if you let it. See how much you need for that, and what happens in a lockout.",
    paragraphs: [
      { text: "BIERFORGE put REStake in its name, and it means it: every ten minutes, it adds rewards to the stake of people who allowed it. You need 0.1 DGN in rewards waiting. We saw it at work on 29 December 2026." },
      { text: "Its website says it runs on servers of its own, with spare ones ready, and tells little about the people behind it. The commission can go up to 20%, by up to five points a day. BIERFORGE's public address file lists this validator, ending in kn07zj." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 21 December 2026.",
    questions: [
      {
        question: "Did people lose DGN in that lockout?",
        answer: "No stake was taken, because Dungeon Chain takes 0% when a validator misses too many blocks. While it's locked out, people staking there earn nothing.",
        needsRecord: true,
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=dungeon", text: "All Dungeon Chain validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/croutondigital-dungeon-a8frx7",
    operatorAddress: "dungeonvaloper1wneelzg22n7mjuuwyscphe4sl3dughh6a8frx7",
    name: "CroutonDigital",
    shortName: "CroutonDigital",
    written: "29 December 2026",
    changed: "2027-01-01",
    title: "CroutonDigital: Dungeon Chain validator commission and rank",
    description: "CroutonDigital works for banks and also helps run a blockchain made for games. See who it is, what it charges on Dungeon Chain and how high that can go.",
    paragraphs: [
      { text: "Banks and dungeons don't often go together, but they do here. Crouton Digital earns its living by connecting banks, financial technology firms and company accounts to blockchains. It also helps to run Dungeon Chain, which was made for games." },
      { text: "The company is in Singapore and works with data centres in the EU. Its commission on Dungeon Chain can go up to 20%, by one point a day at most. That's more room than on Jackal, where it's stuck at 10%. Dungeon Chain is on its list of networks, and the code of its staking app names this address, ending in a8frx7." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 27 October 2026.",
    questions: [
      {
        question: "Is staking DGN here something for companies only?",
        answer: "No. Anyone with DGN in their own wallet can choose this validator.",
      },
    ],
    links: [
      { lead: "Also run by Crouton Digital: ", links: [{ href: "/v/croutondigital-cosmos-tzfe8s", text: "Cosmos Hub" }, { href: "/v/croutondigital-jackal-kald0p", text: "Jackal" }] },
      { links: [{ href: "/explore/validators?chain=dungeon", text: "All Dungeon Chain validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/simply-staking-cosmos-n3vww8",
    operatorAddress: "cosmosvaloper124maqmcqv8tquy764ktz7cu0gxnzfw54n3vww8",
    name: "Simply Staking",
    shortName: "Simply Staking",
    written: "29 December 2026",
    changed: "2026-12-31",
    title: "Simply Staking: Cosmos Hub validator commission and rank",
    description: "Simply Staking runs its servers in a data centre of its own in Malta. See what else it does, what it charges on Cosmos Hub and which website to use.",
    paragraphs: [
      { text: "Simply Staking has a data centre of its own in Malta, with spare locations elsewhere, and doesn't rent room from a big cloud company. It also builds software for blockchains, and says foundations such as the Interchain Foundation have paid for part of that work." },
      { text: "Use simplystaking.com if you look it up. The older website in its record on the chain, simply-vc.com.mt, gave no answer on 28 and 29 December 2026. The commission has been the same since May 2023. It can go up to 30%, by one point a day at most. The new site's page about Cosmos Hub gives this address, ending in n3vww8." },
    ],
    questions: [
      {
        question: "Does it add my rewards to my stake?",
        answer: "No. Its own page says you claim your rewards yourself and stake them again if you want to.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/cryptodungeon-cosmos-4djh7s",
    operatorAddress: "cosmosvaloper13x4pynlp86prhcmtns742kgsgu7pjtzj4djh7s",
    name: "CryptoDungeon",
    shortName: "CryptoDungeon",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "CryptoDungeon: Cosmos Hub validator commission and rank",
    description: "CryptoDungeon, the name on this validator, is also the project behind Dungeon Chain. See why someone else may hold its key and what you can do with your ATOM.",
    paragraphs: [
      { text: "CryptoDungeon, the name on this validator, is also the project behind Dungeon Chain. There's a problem with the key, though: someone else may hold a copy. The project's notes of 9 November 2026 call the key of an old wallet on Dungeon Chain stolen. This validator uses that same key, and we found no way for its owner to swap it on Cosmos Hub. The income still seems to reach the project: on 30 December 2026 the commission went to a wallet with the same key as the one that gets the income of its own validator on Dungeon Chain." },
      { text: "Whoever has the old key can change the name, the website and the commission, up to 20% and by one point a day at most, and choose which wallet gets it. They can't take ATOM that other people staked. The website in its record showed only adverts on 29 December 2026. ECO Stake's public list has this address, ending in 4djh7s." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 11 June 2026. It also shows three stake cuts, each of 0.01%.",
    questions: [
      {
        question: "My ATOM is staked here. What are my options?",
        answer: "You can leave it, switch to another active validator without unstaking first, or unstake it, which takes 21 days. Only your own wallet can do any of that.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
];
