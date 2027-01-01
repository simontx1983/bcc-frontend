/**
 * The fifteenth list of validator introductions: seventeen more for Polkadot,
 * approved by the project owner (2026-12-31). The rules, and what each field means, are in
 * `introductions.ts`, which joins the lists. Import them from there.
 */

import type { ValidatorIntroductionEntry } from "@/lib/validators/introductions";

export const VALIDATOR_INTRODUCTIONS_15: readonly ValidatorIntroductionEntry[] = [
  {
    path: "/v/11vr4p-6hqj-polkadot-2q6hqj",
    operatorAddress: "11VR4pF6c7kfBhfmuwwjWY3FodeYBKWx7ix2rsRCU2q6hqJ",
    name: "🐑 HODL.FARM 🐑/C",
    shortName: "HODL.FARM/C",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "HODL.FARM/C: Polkadot validator and who runs it",
    description: "HODL.FARM has run validators on Polkadot since 2020. See which of its three is at work, and what to look at twice when you copy its address.",
    paragraphs: [
      { text: "HODL.FARM keeps it simple. On its site you choose one of three coins, read a short explanation and copy an address. It has run validators on Polkadot since 2020, and it also works on Kusama and Tezos." },
      { text: "Look twice when you copy the address for C. On 31 December 2026, the site showed B's address in that line, though the copy button gave the right one. C's address ends in 2q6hqJ. Of HODL.FARM's three validators, only C was active, and it had been active on each of the last 84 days." },
    ],
    questions: [
      {
        question: "Why does it matter on how many days a validator was active?",
        answer: "Your DOT earns only while a validator you picked is active. Polkadot chooses its active validators again about once a day.",
      },
      {
        question: "The site speaks of a fee of up to 3%. Do I pay that?",
        answer: "No. Since June 2026, no validator on Polkadot can charge one.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
  {
    path: "/v/12cjw9-8jfm-polkadot-cp8jfm",
    operatorAddress: "12CJw9KNkC7FzVVg3dvny4PWHjjkvdyM17mmNfXyfucp8JfM",
    name: "Dionysus🍇",
    shortName: "Dionysus",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "Dionysus: Polkadot validator and who runs it",
    description: "One of the people behind Dionysus helps to design Polkadot's cryptography. See who runs this validator, and what its pool really backs.",
    paragraphs: [
      { text: "Somebody on this team helps to build Polkadot itself. Dionysus says that one of its members works on the network's cryptography. Another has looked after the computers of projects for a free internet. It runs validators only on Polkadot and on Kusama, its sister network." },
      { text: "It also has a pool, number 32, for people with less DOT. The site says the pool backs Dionysus and 15 others. On 31 December 2026, it backed only two, both run by Dionysus. The other one, II, hadn't been active on any of the last 84 days. This one had been active on all of them. The site shows its address, ending in cp8JfM." },
    ],
    questions: [
      {
        question: "How much DOT do I need to pick this validator myself?",
        answer: "At least 250 DOT. The site says 200, but that's no longer right. In a pool, you can start with 1 DOT.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
  {
    path: "/v/13sulq-zgqn-polkadot-rtzgqn",
    operatorAddress: "13sULqZ2NidBvrocYwJYxT6WJkcSY77SiQXtFiJHsurTZgqN",
    name: "ProStakers.com 💎/02",
    shortName: "ProStakers/02",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "ProStakers/02: Polkadot validator and who runs it",
    description: "ProStakers runs an alarm that emails other operators when their computer goes offline. See how often its own validator was active on Polkadot.",
    paragraphs: [
      { text: "ProStakers keeps watch over other people's validators as well as its own. Its tool checks computers on Polkadot and Kusama day and night, and sends the owner an email when one goes offline. It's meant for members of the Thousand Validators Programme; others have to ask first. Behind it is a small team: one person looks after the machines, another after the contact with people." },
      { text: "This is one of three Polkadot addresses on its site, ending in rTZgqN. On 31 December 2026, it had been active on 63 of the last 84 days. On the other 21, DOT that backed only this validator earned nothing." },
    ],
    questions: [
      {
        question: "The site says I can start with 10 DOT. Is that right?",
        answer: "Not any more. To pick validators yourself, you need at least 250 DOT. With less, you can join a pool, from 1 DOT.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
  {
    path: "/v/14pkbx-5yc2-polkadot-k35yc2",
    operatorAddress: "14PkBX3BUF71wDh44BLeNby2u7X9ZBu36V28LMcBrdK35yC2",
    name: "WDMASTER",
    shortName: "WDMASTER",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "WDMASTER: Polkadot validator and who runs it",
    description: "WDMASTER shows its own results on its front page, good or bad. See what you can check there before you back this Polkadot validator.",
    paragraphs: [
      { text: "You can check this validator on its own front page. WDMASTER shows there how often it was active, how many blocks it made compared with others, and how much of its own DOT is at stake. The page takes the figures from the chain and renews them every hour." },
      { text: "On 31 December 2026, WDMASTER had been active on 57 of the last 84 days. On the others, nobody earned anything with it. The team says it has run validators for more than seven years, on servers in five countries. It answers questions in English and Russian. The site shows this address, ending in K35yC2." },
    ],
    questions: [
      {
        question: "The site says unstaking takes 28 days. Is that still right?",
        answer: "Not for people who stake. Since July 2026, you wait one to two days. The 28 days still count for validators themselves.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
  {
    path: "/v/12dgs1-j32h-polkadot-vej32h",
    operatorAddress: "12dGS1zjyiUqj7GuxDDwv9i72RMye1mT7tSWNaSx7QVeJ32H",
    name: "DRAGONSTAKE 🐲/02",
    shortName: "DragonStake/02",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "DragonStake/02: Polkadot validator and who runs it",
    description: "DragonStake works on Polkadot, Cosmos, Ethereum and more. See what it says about its work and how often its second Polkadot validator was active.",
    paragraphs: [
      { text: "DragonStake says it was there when several networks made their very first block. It has run validators since 2017, by its own account, on Cosmos, Avalanche and Ethereum as well as Polkadot. It likes to join while a network is still being tested, and it takes part in votes later on." },
      { text: "This is the second of its two validators on Polkadot. On 31 December 2026, 02 had been active on 60 of the last 84 days, and 01 on 70. DOT that backs a validator earns only on the days when it's active. Its site shows this address, ending in VeJ32H." },
    ],
    questions: [
      {
        question: "Can I back both of DragonStake's validators?",
        answer: "Yes. You can pick up to 16, and it's enough if one of them is active. One operator runs both, though, so a problem at DragonStake could stop both at once.",
      },
    ],
    links: [
      { lead: "Also run by DragonStake: ", links: [{ href: "/v/1dgsgl-dygg-polkadot-ngdygg", text: "DragonStake/01" }] },
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
  {
    path: "/v/12gpfm-ued2-polkadot-wgued2",
    operatorAddress: "12gPFmRqnsDhc9C5DuXyXBFA23io5fSGtKTSAimQtAWgueD2",
    name: "turboflakes.io/RAIDEN",
    shortName: "turboflakes.io/RAIDEN",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "turboflakes.io/RAIDEN: Polkadot validator and who runs it",
    description: "RAIDEN is the oldest of turboflakes' three Polkadot validators. See a free tool from the same team that helps you compare validators.",
    paragraphs: [
      { text: "Not sure how to compare validators? The team behind RAIDEN made a free tool for that, called NOMI. You say what matters to you, and it sorts the validators by it. turboflakes pays for its work itself and puts its programs online for everyone." },
      { text: "RAIDEN has been on Polkadot since 2021, longer than the team's other two, GOKUN and GALEN. On 31 December 2026, it had also been active the least: on 65 of the last 84 days, against 83 for GOKUN and 71 for GALEN. The site lists this address, ending in WgueD2." },
    ],
    questions: [
      {
        question: "Does NOMI put turboflakes' own validators first?",
        answer: "We didn't test that. The same team runs validators and makes the tool, and that's good to know when you use it.",
      },
    ],
    links: [
      { lead: "Also run by turboflakes: ", links: [{ href: "/v/16bevx-u5dk-polkadot-12u5dk", text: "GOKUN" }, { href: "/v/145qiu-skrc-polkadot-ouskrc", text: "GALEN" }] },
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
  {
    path: "/v/145qiu-skrc-polkadot-ouskrc",
    operatorAddress: "145QiuMq8w1vBVXfwDVFxUSchdRZ6W1tTGb1uZ45TcoUskRC",
    name: "turboflakes.io/GALEN",
    shortName: "turboflakes.io/GALEN",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "turboflakes.io/GALEN: Polkadot validator and who runs it",
    description: "The Web3 Foundation picked GALEN three times for a program that has since ended. See what that means and how often GALEN was active lately.",
    paragraphs: [
      { text: "GALEN was picked three times for the Decentralized Nodes program of the Web3 Foundation, which supports Polkadot. In that program, the foundation put its own DOT behind chosen validators to help them become active. GALEN's last round ended on 10 January 2026." },
      { text: "On 31 December 2026, it had been active on 71 of the last 84 days. GALEN is one of three Polkadot validators of turboflakes, a team that pays for its work itself and builds free tools. Its site lists this address, ending in oUskRC." },
    ],
    questions: [
      {
        question: "Does being picked by the foundation say that a validator is good?",
        answer: "It says that it met the program's rules at that time. It doesn't tell you how it's doing now.",
      },
    ],
    links: [
      { lead: "Also run by turboflakes: ", links: [{ href: "/v/16bevx-u5dk-polkadot-12u5dk", text: "GOKUN" }, { href: "/v/12gpfm-ued2-polkadot-wgued2", text: "RAIDEN" }] },
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
  {
    path: "/v/polkadot-cloud-2-polkadot-htyjpm",
    operatorAddress: "12rdgpE54qjqyaBsmu753HKJ8A7Wm6UsgoLzP1FVUvHTyjPM",
    name: "Polkadot.Cloud/2",
    shortName: "Polkadot.Cloud/2",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "Polkadot.Cloud/2: Polkadot validator and who runs it",
    description: "Polkadot Cloud writes a public report on this validator every month. See what it keeps, what it stakes again and how often it was active.",
    paragraphs: [
      { text: "Every month, Polkadot Cloud publishes what this validator earned and what became of it. In October 2026, it kept all of its rewards as DOT and staked them again. In November, its three validators together kept about 84% of theirs, and this one staked about 43% of its rewards again." },
      { text: "This one got its first DOT in August 2026 and became active in September. On 31 December 2026, it had been active on 82 of the last 84 days. Polkadot Cloud also runs the Polkadot Staking Dashboard, where many people pick their validators. Its site lists this address, ending in HTyjPM." },
    ],
    questions: [
      {
        question: "Why does it matter whether a validator keeps its rewards?",
        answer: "Those are the validator's own rewards, not yours. An operator who keeps them as DOT has more of its own at stake. Selling them isn't wrong: servers have to be paid for.",
      },
    ],
    links: [
      { lead: "Also run by Polkadot Cloud: ", links: [{ href: "/v/polkadot-cloud-1-polkadot-voihtw", text: "Polkadot.Cloud/1" }, { href: "/v/polkadot-cloud-3-polkadot-8hyfbm", text: "Polkadot.Cloud/3" }] },
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
  {
    path: "/v/polkadot-cloud-3-polkadot-8hyfbm",
    operatorAddress: "11ZVzvyEAZDskdW2AMDKfCtm2BT1nauBJepRJoi4X8hYfbm",
    name: "Polkadot.Cloud/3",
    shortName: "Polkadot.Cloud/3",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "Polkadot.Cloud/3: Polkadot validator and who runs it",
    description: "This is the youngest of Polkadot Cloud's three validators. See how its first months went, from reports the operator publishes itself.",
    paragraphs: [
      { text: "This is Polkadot Cloud's youngest validator, and you can follow its start from the first day. The operator put 10,000 DOT of its own behind it in September 2026, and it became active in October. It publishes a report every month, also when a month wasn't good." },
      { text: "The reports show the gaps. The validator was active on 19 of 31 days in October and on 22 of 30 in November. On 31 December 2026, it had been active on 58 of the last 84 days. For the other two, it was 83 and 82. The site lists this address, ending in 8hYfbm." },
    ],
    questions: [
      {
        question: "Why isn't a validator active all the time?",
        answer: "Polkadot has 320 active places, and they go to the validators with the most DOT behind them. One that's close to the line can be in on one day and out on the next.",
      },
    ],
    links: [
      { lead: "Also run by Polkadot Cloud: ", links: [{ href: "/v/polkadot-cloud-1-polkadot-voihtw", text: "Polkadot.Cloud/1" }, { href: "/v/polkadot-cloud-2-polkadot-htyjpm", text: "Polkadot.Cloud/2" }] },
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
  {
    path: "/v/1hmqvk-fgpa-polkadot-m8fgpa",
    operatorAddress: "1HMQVknF2rGz2vBegqA9jU4NhZKQtW7nZTDQykgeSm8FgPa",
    name: "helixstreet.foundation/2",
    shortName: "helixstreet.foundation/2",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "helixstreet.foundation/2: Polkadot validator and who runs it",
    description: "helixstreet wants patients to keep control of their own genetic data. See how a Polkadot validator is meant to help pay for that work.",
    paragraphs: [
      { text: "helixstreet wants patients to decide who may use their medical and genetic data, and it works on open standards for that. It calls itself an independent, non-profit foundation, and it says its validators help to pay for the work." },
      { text: "On 31 December 2026, this validator had been active on each of the last 84 days. The site also names a second one, /1, but that one wasn't registered on the chain that day, so nobody could pick it. The site shows this address, ending in m8FgPa." },
    ],
    questions: [
      {
        question: "Is there a helixstreet coin?",
        answer: "No. The foundation says there's no token, no presale and no airdrop, and none is planned. If somebody offers you one, it isn't from them.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
  {
    path: "/v/🌌-novasama-🌌-turing-polkadot-btxtg1",
    operatorAddress: "151oCCvw1aZS8TZHzvAj6J3zJec7ZLEKRj6FVWhzVGbTXTG1",
    name: "🌌 Novasama 🌌/Turing",
    shortName: "Novasama/Turing",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "Novasama/Turing: Polkadot validator and who runs it",
    description: "Novasama looks after an app that turns a spare phone into an offline wallet. See who runs this Polkadot validator and how often it was active.",
    paragraphs: [
      { text: "Do you have an old phone in a drawer? Novasama looks after Polkadot Vault, a free app that turns such a phone into a wallet that never goes online. You approve a payment on the offline phone, and the other device sends it." },
      { text: "Novasama also makes Nova Wallet, and this validator is on the list from which that wallet makes suggestions. The Web3 Foundation supported Turing three times between November 2024 and September 2025. On 31 December 2026, it had been active on 75 of the last 84 days. Its address ends in bTXTG1." },
    ],
    questions: [
      {
        question: "Does the wallet suggest Turing because it's better than others?",
        answer: "No. Novasama keeps places for its own validators in the suggestions. You can change the list before you agree.",
      },
    ],
    links: [
      { lead: "Also run by Novasama: ", links: [{ href: "/v/127zar-egh6-polkadot-fqegh6", text: "Nash" }, { href: "/v/🌌-novasama-🌌-✨👍✨-day7-✨👍✨-polkadot-qhhkpu", text: "Day7" }] },
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
  {
    path: "/v/🌌-novasama-🌌-✨👍✨-day7-✨👍✨-polkadot-qhhkpu",
    operatorAddress: "15cfSaBcTxNr8rV59cbhdMNCRagFr3GE6B3zZRsCp4QHHKPu",
    name: "🌌 Novasama 🌌/✨👍✨ Day7 ✨👍✨",
    shortName: "Novasama/Day7",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "Novasama/Day7: Polkadot validator and who runs it",
    description: "Novasama makes a free wallet that several people can control together. See who runs this Polkadot validator, called Day7, and what to know.",
    paragraphs: [
      { text: "Novasama, which runs this validator, makes a wallet for people who look after DOT together, such as a club or a company. It's called Nova Spektr and runs on a computer. Several people can share one account, and a payment goes out only when enough of them agree." },
      { text: "The validator is called Day7. On 31 December 2026, it had been active on each of the last 84 days. It's on the public list from which Novasama's phone wallet, Nova Wallet, makes suggestions. Its address ends in QHHKPu." },
    ],
    questions: [
      {
        question: "Who pays for Nova Spektr?",
        answer: "Polkadot's own treasury, its site says. DOT holders vote on what that money is spent on. The program's code is open, so anyone can read it.",
      },
    ],
    links: [
      { lead: "Also run by Novasama: ", links: [{ href: "/v/127zar-egh6-polkadot-fqegh6", text: "Nash" }, { href: "/v/🌌-novasama-🌌-turing-polkadot-btxtg1", text: "Turing" }] },
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
  {
    path: "/v/14ices-lf2f-polkadot-3clf2f",
    operatorAddress: "14ices1G5qTmqhMfDVBECh4jotNDGTLu8fhE9YktWT3cLF2F",
    name: "🧊 Iceberg Nodes 🧊/V1",
    shortName: "Iceberg Nodes/V1",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "Iceberg Nodes/V1: Polkadot validator and who runs it",
    description: "Iceberg Nodes helped to start the Italian community around Polkadot. See who runs this Polkadot validator and what else its address is used for.",
    paragraphs: [
      { text: "Iceberg Nodes helped to start Polkadot's Italian community. The team is active in many of its Telegram groups, from Polkadot itself to smaller networks around it. It grew out of ChainX, one of those networks, and has worked on Polkadot since 2021." },
      { text: "This validator, V1, uses the same address for a second job: it also makes blocks on Bifrost, a network for staking. On 31 December 2026, it had been active on each of the last 84 days. The operator gives this address in its own posts, ending in 3cLF2F. Its website was still being built." },
    ],
    questions: [
      {
        question: "Somebody in a group offers to fix my wallet. What should I do?",
        answer: "Don't tell anyone your recovery phrase, whatever the group and whoever asks. Nobody needs it to help you. Somebody who asks for it wants to steal from you.",
      },
    ],
    links: [
      { lead: "Also run by Iceberg Nodes: ", links: [{ href: "/v/15xy7o-craf-polkadot-uxcraf", text: "V3" }, { href: "/v/14ad1t-7t6d-polkadot-1b7t6d", text: "DN3" }] },
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
  {
    path: "/v/15xy7o-craf-polkadot-uxcraf",
    operatorAddress: "15XY7oJ99hVscy5jS3zUh5M3H6sxfccovyTVCPt15DuXCRAF",
    name: "🧊 Iceberg Nodes 🧊/V3",
    shortName: "Iceberg Nodes/V3",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "Iceberg Nodes/V3: Polkadot validator and who runs it",
    description: "Iceberg Nodes says it keeps a second machine ready for each validator. See what that is good for, and how often this one was active.",
    paragraphs: [
      { text: "If a machine breaks down here, another one is meant to take over. Iceberg Nodes says it keeps a main and a backup server for each of its validators, in different countries and with different companies. It rents whole machines, mostly in Europe and the US." },
      { text: "That was in its own description of 2022, and we can't look inside its servers. What the chain shows is this: on 31 December 2026, V3 had been active on each of the last 84 days. The operator gives this address in its own posts, ending in uXCRAF." },
    ],
    questions: [
      {
        question: "Can a backup machine go wrong?",
        answer: "Yes. If both machines sign at the same time, the network can punish the validator. So the switch has to work cleanly, and that's the operator's job.",
      },
    ],
    links: [
      { lead: "Also run by Iceberg Nodes: ", links: [{ href: "/v/14ices-lf2f-polkadot-3clf2f", text: "V1" }, { href: "/v/14ad1t-7t6d-polkadot-1b7t6d", text: "DN3" }] },
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
  {
    path: "/v/14ad1t-7t6d-polkadot-1b7t6d",
    operatorAddress: "14aD1tQavhRi9eB6SZ2JNoTFiW1RpGtavFANwrfQnT1B7t6D",
    name: "🧊 Iceberg Nodes 🧊/DN3",
    shortName: "Iceberg Nodes/DN3",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "Iceberg Nodes/DN3: Polkadot validator and who runs it",
    description: "The letters DN stand for a program that backed chosen Polkadot validators. See how this one has done since that support came to an end.",
    paragraphs: [
      { text: "This validator is still here without the help it started with. DN stands for Decentralized Nodes, a program in which the Web3 Foundation put its own DOT behind chosen validators. Iceberg Nodes had several in it. The round with DN3 ended on 10 January 2026." },
      { text: "On 31 December 2026, DN3 had been active on 83 of the last 84 days. In that time, Polkadot cut its active places from 600 to 320. The foundation's list names this address, ending in 1B7t6D." },
    ],
    questions: [
      {
        question: "Will the program come back?",
        answer: "It doesn't look like it. The foundation has ended Decentralized Nodes and says so on the program's site.",
      },
    ],
    links: [
      { lead: "Also run by Iceberg Nodes: ", links: [{ href: "/v/14ices-lf2f-polkadot-3clf2f", text: "V1" }, { href: "/v/15xy7o-craf-polkadot-uxcraf", text: "V3" }] },
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
  {
    path: "/v/15kkg1-ferx-polkadot-29ferx",
    operatorAddress: "15kkg1mK1tCGgqqo3c1CghtKCQsBEAPPjYNNmmRT3r29FeRX",
    name: "ANAMIX",
    shortName: "ANAMIX",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "ANAMIX: Polkadot validator and who runs it",
    description: "ANAMIX has been running nodes since the early days of staking in 2016. See who is behind this Polkadot validator and whether it's at work.",
    paragraphs: [
      { text: "ANAMIX was at this before Polkadot existed. The team began by mining Ethereum at the end of 2015. Since 2016, it has run nodes on networks where holders vote for the operators, such as Lisk. Today it also works on Kusama and Acurast. The Web3 Foundation picked it for a program that backed chosen validators. Within the first round, ANAMIX had enough DOT behind it to do without that help." },
      { text: "On 31 December 2026, this validator wasn't active, so DOT behind it earned nothing. The last time was about ten days earlier. It had been active on 57 of the last 84 days. Its site lists this address, ending in 29FeRX." },
    ],
    questions: [
      {
        question: "What decides whether ANAMIX is active?",
        answer: "Polkadot chooses its active validators again about once a day. To be one of them, ANAMIX needs enough DOT behind it.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
    closedParagraphs: [
      "ANAMIX was at this before Polkadot existed. The team began by mining Ethereum at the end of 2015. Since 2016, it has run nodes on networks where holders vote for the operators, such as Lisk. Today it also works on Kusama and Acurast. The Web3 Foundation picked it for a program that backed chosen validators. Within the first round, ANAMIX had enough DOT behind it to do without that help.",
      "On 31 December 2026, this validator wasn't active, so DOT behind it earned nothing. The last time was about ten days earlier. It had been active on 57 of the last 84 days. Its site lists this address, ending in 29FeRX.",
      "It was still registered that day, so it could become active again. Polkadot chooses its active validators again about once a day. To be one of them, it needs enough DOT behind it.",
    ],
  },
  {
    path: "/v/16kjnb-fj8y-polkadot-ntfj8y",
    operatorAddress: "16KjnbCmBXqT3R956sHak7THsgQZ9Ek8ibnG1sFyCNtfJ8y",
    name: "COSMOTRON",
    shortName: "COSMOTRON/01",
    written: "31 December 2026",
    changed: "2026-12-31",
    title: "COSMOTRON/01: Polkadot validator and who runs it",
    description: "COSMOTRON calls itself a group of engineers, gamers and artists. See who runs this Polkadot validator and whether it's active.",
    paragraphs: [
      { text: "Engineers, gamers and artists run this one together. COSMOTRON started in 2021 and works only on Polkadot and Kusama. It says that helps it to keep up with what changes there." },
      { text: "On 31 December 2026, the validator wasn't active, so DOT behind it earned nothing. It had last been active in late November, right before Polkadot went down to 320 active places. At the start of that month there were 600. Its site lists this address, ending in NtfJ8y." },
    ],
    questions: [
      {
        question: "Is my DOT lost while a validator isn't active?",
        answer: "No. It's still yours, but it earns nothing while none of the validators you picked is active. You can change your picks without unstaking.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
    closedParagraphs: [
      "Engineers, gamers and artists run this one together. COSMOTRON started in 2021 and works only on Polkadot and Kusama. It says that helps it to keep up with what changes there.",
      "On 31 December 2026, the validator wasn't active, so DOT behind it earned nothing. It had last been active in late November, right before Polkadot went down to 320 active places. At the start of that month there were 600. Its site lists this address, ending in NtfJ8y.",
      "If your DOT is behind this validator, it isn't lost. It's still yours, but it earns nothing while none of the validators you picked is active. You can change your picks without unstaking.",
    ],
  },
];
