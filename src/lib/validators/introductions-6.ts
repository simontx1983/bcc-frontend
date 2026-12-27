/**
 * The sixth list of validator introductions: seven for Polkadot, four for
 * Jackal, three for Dungeon Chain and two for Juno, approved by the
 * project owner (2026-12-27). The rules, and what each field means, are in
 * `introductions.ts`, which joins the lists. Import them from there.
 */

import type { ValidatorIntroductionEntry } from "@/lib/validators/introductions";

export const VALIDATOR_INTRODUCTIONS_6: readonly ValidatorIntroductionEntry[] = [
  {
    path: "/v/orbital-alchemists-jackal-a4xfx5",
    operatorAddress: "jklvaloper13rjzpqffw5jfqfeazz5vtaawkft9cyufa4xfx5",
    name: "Orbital Alchemists",
    shortName: "Orbital Alchemists",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "Orbital Alchemists: Jackal validator commission and rank",
    description: "Orbital Alchemists runs a Jackal validator and is also upgrading Jackal's software. See what that work means for you if you stake JKL.",
    paragraphs: [
      { text: "The people behind this validator are trying to bring Jackal back to life. Jackal is a network for storing files. Orbital Alchemists says the team that built it has stepped back, so it's upgrading the network's software itself. It started a test network for that in December 2026, and by 12 December seven validators were taking part." },
      { text: "Orbital Alchemists is a small software studio and says it has run a Jackal validator for over a year. The commission here can go up to 20%, by one point a day at most. This address ends in a4xfx5. Its record on the chain gives the studio's website, but we didn't find the address on that site." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 12 February 2026. It also shows two stake cuts, each of 0.01%.",
    questions: [
      {
        question: "Do I have to do anything for the Jackal upgrade?",
        answer: "No, not when we read the plan on 27 December 2026. The validators have to agree first, and there was no date yet. The plan is that balances and staked JKL carry over. An upgrade like this never needs your recovery phrase.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=jackal", text: "All Jackal validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/alxvoy-⚡-anode-team-jackal-ymkegk",
    operatorAddress: "jklvaloper15qdczgg53gxfqjspzsz0rllk08wm76elymkegk",
    name: "AlxVoy ⚡ ANODE.TEAM",
    shortName: "ANODE.TEAM",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "ANODE.TEAM: Jackal validator commission and rank",
    description: "ANODE.TEAM is helping to test the next version of Jackal. See what else this validator does, how its commission can move and what the record shows.",
    paragraphs: [
      { text: "This validator is helping to try out Jackal's next version. It was one of the first four on the test network that started in December 2026. Another Jackal validator, Orbital Alchemists, set that network up." },
      { text: "Much of ANODE.TEAM's website is meant for other operators. It has setup guides and ready-made copies of the chain's data for dozens of networks, and its own explorer, where you can look up validators. On Jackal, the commission can't go above 20%, and a rise can't be more than one point a day. The site links to this validator, ending in ymkegk." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 13 November 2026. It also shows two stake cuts, each of 0.01%.",
    questions: [
      {
        question: "What does a cut of 0.01% cost me?",
        answer: "1 JKL for every 10,000 JKL you have staked here at that moment. It's what Jackal takes when a validator misses too many blocks.",
        needsRecord: true,
      },
    ],
    links: [
      { lead: "Also on the test network: ", links: [{ href: "/v/orbital-alchemists-jackal-a4xfx5", text: "Orbital Alchemists" }] },
      { links: [{ href: "/explore/validators?chain=jackal", text: "All Jackal validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/ottersync-jackal-psjy36",
    operatorAddress: "jklvaloper1cjaty5klvnsms5apktnsyl7zpdwkjfaepsjy36",
    name: "OtterSync",
    shortName: "OtterSync",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "OtterSync: Jackal validator commission and rank",
    description: "OtterSync spreads its signing key over several servers. See what that is meant to do, and what the record of its Jackal validator shows.",
    paragraphs: [
      { text: "OtterSync doesn't keep its signing key in one place. It uses a program called Horcrux, which spreads the job of signing blocks over several servers. The idea is that one broken server or power cut doesn't stop the validator. OtterSync says this costs more to run." },
      { text: "The commission can go up to 30%, by up to two points a day. OtterSync also says it wants to help newcomers find their way in crypto. Its site links to this validator, ending in psjy36." },
    ],
    recordSentence: "The chain's record shows 21 stake cuts for this validator, each of 0.01%. After its latest lockout, it couldn't return before 25 June 2026.",
    questions: [
      {
        question: "How much is 21 cuts of 0.01%?",
        answer: "About 0.2% in total, for somebody who was staked here through all of them. That's roughly 21 JKL out of 10,000. Jackal takes 0.01% each time a validator misses too many blocks. The record doesn't say why it happened.",
        needsRecord: true,
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=jackal", text: "All Jackal validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/nodestake-jackal-vxwf62",
    operatorAddress: "jklvaloper19f0w9svr905fhefusyx4z8sf83j6et0gvxwf62",
    name: "NodeStake",
    shortName: "NodeStake",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "NodeStake: Jackal validator commission and rank",
    description: "NodeStake works for foundations and exchanges, and anyone can stake with it. See what its Jackal commission can do and what the record shows.",
    paragraphs: [
      { text: "NodeStake works for foundations, funds and exchanges, but anyone with JKL can stake here too. The company started in 2019 and says it works on more than 50 networks. For Jackal, it has a page that shows other people how to set up a computer for the network." },
      { text: "The commission can't go up from here. On 27 December 2026 it was 20%, and that's also the ceiling. It can only go down, and after that it could be raised to 20% again in a single day. NodeStake's site links to this address, ending in vxwf62." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 28 June 2024. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "NodeStake's site says it has had no slashing. Does that hold here?",
        answer: "Not on Jackal. Slashing means that part of the stake is taken, and the record shows that it happened here once. It was the small cut for missing too many blocks.",
        needsRecord: true,
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=jackal", text: "All Jackal validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/inter-blockchain-services-dungeon-q5k9vd",
    operatorAddress: "dungeonvaloper1hu5app8auwzg5h5xyj4gwa2cp8q4lk4sq5k9vd",
    name: "Inter Blockchain Services",
    shortName: "IBS",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "IBS: Dungeon Chain validator commission and rank",
    description: "Inter Blockchain Services runs validators in France and carries messages between blockchains. See what that means for you on Dungeon Chain.",
    paragraphs: [
      { text: "Inter Blockchain Services, or IBS, says it keeps its validators in a private data centre in France. It also runs relayers. Those are programs that carry coins and messages from one blockchain to another, and IBS keeps them on its own equipment. Its site says they connect 28 networks." },
      { text: "On Dungeon Chain, its commission can go up to 20%, and it can't rise by more than one point a day. The site lists this validator, ending in q5k9vd, and has a short explanation of what Dungeon Chain is for." },
    ],
    questions: [
      {
        question: "What do relayers have to do with my DGN?",
        answer: "You need one when you send DGN to another network. If no relayer is running on that route, the coins don't arrive, and you get them back after a time limit once a relayer works again. We didn't check whether IBS covers the routes to and from Dungeon Chain.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=dungeon", text: "All Dungeon Chain validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/chaintools-dungeon-cfsty6",
    operatorAddress: "dungeonvaloper1s3dqhfw4pg03zr93m0upje3g78qcxpq6cfsty6",
    name: "ChainTools",
    shortName: "ChainTools",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "ChainTools: Dungeon Chain validator commission and rank",
    description: "ChainTools writes free programs for people who run validators. See how fast its own commission on Dungeon Chain could rise, and how far.",
    paragraphs: [
      { text: "ChainTools writes small programs for people who run validators, and puts the code online. One of them counts how many people stake with a validator, and how much. Another keeps an eye on a wallet's balance and on whether a chain is moving forward." },
      { text: "On Dungeon Chain, the commission can go up to 40%, by up to ten points a day. That's further and faster than most validators on this network allow themselves. ChainTools' site lists this address, ending in cfsty6." },
    ],
    questions: [
      {
        question: "How quickly could the commission reach 40%?",
        answer: "In four steps, counting from the 5% we saw on 27 December 2026. The chain allows one step a day, and nobody has to warn you first.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=dungeon", text: "All Dungeon Chain validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/crypto-lab-tech-dungeon-0yjj5p",
    operatorAddress: "dungeonvaloper1fcwhweq2qtd5aj702v4pj0apfxt8nrgp0yjj5p",
    name: "Crypto Lab Tech",
    shortName: "Crypto Lab Tech",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "Crypto Lab Tech: Dungeon Chain validator commission and rank",
    description: "Crypto Lab Tech says it runs mostly on solar power. See who is behind this Dungeon Chain validator, its commission limits and its record.",
    paragraphs: [
      { text: "The sun does much of the work here. Crypto Lab Tech says most of its power comes from Tesla solar panels and Powerwalls, which are large batteries. It has been in crypto since 2011 and has done mining as well as validating." },
      { text: "Besides Dungeon Chain, its site names Akash, Passage, Sentinel, Decentr and Nolus. The commission on Dungeon Chain can't go above 20%, and it can rise by one point a day at most. The site links to this validator, ending in 0yjj5p." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 27 May 2026.",
    questions: [
      {
        question: "Did anyone lose DGN in that lockout?",
        answer: "No stake was taken. Dungeon Chain's rules take 0% when a validator misses too many blocks. While a validator is locked out, though, the people who stake with it earn nothing.",
        needsRecord: true,
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=dungeon", text: "All Dungeon Chain validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/gata-hub-juno-me37s2",
    operatorAddress: "junovaloper1yeaw3dv6jk3hr290l2tsew7rr2vjykynme37s2",
    name: "GATA HUB",
    shortName: "GATA HUB",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "GATA HUB: Juno validator commission and rank",
    description: "GATA HUB mixes validating with cat NFTs, raffles and rewards. See whether people who stake JUNO are part of that, and what the record shows.",
    paragraphs: [
      { text: "Cats are everywhere at GATA HUB. It has made its own NFT collections and holds raffles for its community, next to running validators since 2022. It also built an explorer, where you can look things up on a chain." },
      { text: "Its rewards page names people who stake on Akash, AtomOne and Cosmos Hub. Juno isn't on that list. The commission on Juno can't go above 10%, and a rise is one point a day at most. GATA HUB's site links to this validator, ending in me37s2." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 23 September 2026. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "Do I get GATA HUB's rewards if I stake JUNO?",
        answer: "We found nothing that says so. Its rewards page names three other networks. Ask GATA HUB first if that's your reason to stake here.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=juno", text: "All Juno validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/stakeflow-juno-k7uvng",
    operatorAddress: "junovaloper1ssmt2aveqpc7e0ncgxt0tpj83ur623dvk7uvng",
    name: "Stakeflow",
    shortName: "Stakeflow",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "Stakeflow: Juno validator commission and rank",
    description: "Stakeflow uses what its validators earn to build software, such as an explorer. See how its commission on Juno can move and who can use the app.",
    paragraphs: [
      { text: "What this validator earns helps to pay for software. Stakeflow is an independent team and says it relies on its validators to pay for building its apps. One of them is an explorer, where you can look up addresses, transactions and validators on many networks." },
      { text: "Stakeflow has been validating since 2018. On Juno, its commission can go up to 20%, by up to five points a day. Its page with validators lists this address, ending in k7uvng." },
    ],
    questions: [
      {
        question: "Can I use the explorer if I stake with somebody else?",
        answer: "Yes. Stakeflow says you can add your address and see your stakes with different validators and networks. You only need your public address for that, never your recovery phrase.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=juno", text: "All Juno validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/127zar-egh6-polkadot-fqegh6",
    operatorAddress: "127zarPDhVzmCXVQ7Kfr1yyaa9wsMuJ74GJW9Q7ezHfQEgh6",
    name: "🌌 Novasama 🌌/Nash",
    shortName: "Novasama/Nash",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "Novasama/Nash: Polkadot validator and who runs it",
    description: "Novasama makes Nova Wallet and runs this Polkadot validator. See why DOT staked through that wallet can end up with Novasama's own validators.",
    paragraphs: [
      { text: "If you stake DOT with Nova Wallet, you may be backing this validator without having picked it yourself. Novasama Technologies makes that wallet and runs this validator as well. When the wallet suggests validators, its public code keeps places in the list for Novasama's own, and this one, called Nash, is among them." },
      { text: "You don't have to take the suggestion. You can also choose validators yourself in the wallet. Novasama had seven validators on Polkadot on 27 December 2026, and three of them were active. This one ends in fQEgh6." },
    ],
    questions: [
      {
        question: "How do I see which validators my DOT is behind?",
        answer: "Your staking app shows the list you picked. If several start with the same name, such as Novasama, one operator usually runs them all, and one problem there can affect them together.",
      },
    ],
    links: [
      { lead: "Also run by Novasama: ", links: [{ href: "/v/🌌-novasama-🌌-turing-polkadot-btxtg1", text: "Turing" }, { href: "/v/🌌-novasama-🌌-✨👍✨-day7-✨👍✨-polkadot-qhhkpu", text: "Day7" }] },
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
  {
    path: "/v/polkadot-cloud-1-polkadot-voihtw",
    operatorAddress: "1fubfvdZ5VQpRqcbL2t2vxfnNd8wvEbxYxu4cioPLvoihTW",
    name: "Polkadot.Cloud/1",
    shortName: "Polkadot.Cloud/1",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "Polkadot.Cloud/1: Polkadot validator and who runs it",
    description: "Polkadot Cloud runs a website where you can stake DOT, and publishes what its validators do with their rewards. See what else you should know.",
    paragraphs: [
      { text: "Polkadot Cloud runs the Polkadot Staking Dashboard. That's a website where you can stake DOT, join a pool and compare validators." },
      { text: "It also opens its books. Every month it publishes what its validators earned, how much of that it kept as DOT and how much it staked again. It has three validators, and it runs pools 15, 19 and 344. Its site lists this validator, ending in voihTW." },
    ],
    questions: [
      {
        question: "Its site says unstaking takes 28 days. Is that still right?",
        answer: "Not for people who stake. Since July 2026, you wait one to two days. The 28 days still count for validators themselves.",
      },
      {
        question: "Do I have to back this validator if I use the dashboard?",
        answer: "No. You can choose other validators there, or join a pool.",
      },
    ],
    links: [
      { lead: "Also run by Polkadot Cloud: ", links: [{ href: "/v/polkadot-cloud-2-polkadot-htyjpm", text: "Polkadot.Cloud/2" }, { href: "/v/polkadot-cloud-3-polkadot-8hyfbm", text: "Polkadot.Cloud/3" }] },
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
  {
    path: "/v/16bevx-u5dk-polkadot-12u5dk",
    operatorAddress: "16BEvxYpyRWPaFbtwCPzSCtHVKr1soViaobKojNWBH12U5dk",
    name: "turboflakes.io/GOKUN",
    shortName: "turboflakes.io/GOKUN",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "turboflakes.io/GOKUN: Polkadot validator and who runs it",
    description: "turboflakes builds free tools for Polkadot, and one of them pays out staking rewards. See who runs this validator and why payouts matter.",
    paragraphs: [
      { text: "On Polkadot, rewards don't always arrive by themselves. Somebody has to send a transaction, and after about 84 days unpaid rewards are lost. turboflakes wrote a free program, called crunch, that does this job. Anyone can use it, for any validator." },
      { text: "Another of its tools, ONE-T, reports how well validators do their work. The team says it pays its own way and has been validating on Polkadot since June 2021. It has three validators there: GOKUN, RAIDEN and GALEN. Its site lists this one, ending in 12U5dk." },
    ],
    questions: [
      {
        question: "Who pays out the rewards from this validator?",
        answer: "turboflakes says it starts the payout for its validators every era. On Polkadot, an era is about a day.",
      },
    ],
    links: [
      { lead: "Also run by turboflakes: ", links: [{ href: "/v/12gpfm-ued2-polkadot-wgued2", text: "RAIDEN" }, { href: "/v/145qiu-skrc-polkadot-ouskrc", text: "GALEN" }] },
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
  {
    path: "/v/16spac-b24p-polkadot-3vb24p",
    operatorAddress: "16SpacegeUTft9v3ts27CEC3tJaxgvE4uZeCctThFH3Vb24p",
    name: "Staker Space",
    shortName: "Staker Space",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "Staker Space: Polkadot validator and who runs it",
    description: "Two people run Staker Space, and they say big operators shouldn't hold too much power. See how their Polkadot validator and their pool are linked.",
    paragraphs: [
      { text: "Staker Space is a team of two, and it makes a point of that. It says a network is stronger with many small operators than with a few big ones. The two have been running validators since 2018, on machines they own." },
      { text: "This one was active on Polkadot on 27 December 2026. Their site also lists a second one as waiting, but that day the chain no longer had it registered as a validator. The two also run pool 33, which you can join with 1 DOT. Of the four accounts that pool backed, only this one was still a validator. It ends in 3Vb24p, as their site shows." },
    ],
    questions: [
      {
        question: "What happens to the pool if this validator drops out?",
        answer: "It earns nothing until this one is active again, or until the pool backs others that are. Your DOT stays yours, and you can leave the pool. The wait after that is one to two days.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
  {
    path: "/v/1y6cpl-ppbl-polkadot-jgppbl",
    operatorAddress: "1y6CPLgccsysCEii3M7jQF834GZsz9A3HMcZz3w7RjGPpBL",
    name: "Amforc/1",
    shortName: "Amforc/1",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "Amforc/1: Polkadot validator and who runs it",
    description: "Amforc is a Swiss company that runs this Polkadot validator on its own equipment. See what else it offers people who stake, and what to check.",
    paragraphs: [
      { text: "Amforc owns its machines. It's a Swiss company that says it doesn't depend on any of the big technology firms, and it even has its own block of internet addresses. It hires out computers to other companies too." },
      { text: "For people who stake DOT it has a tool called Taxtrinsic, which makes a report of your staking rewards. It also gives apps free access to Polkadot's data. Its site lists four validators on Polkadot. On 27 December 2026, only this one was on the network's list of validators. It ends in jGPpBL." },
    ],
    questions: [
      {
        question: "Can I use Taxtrinsic's report for my taxes?",
        answer: "Check it first. Amforc says the report is made automatically, may contain mistakes and isn't tax advice. Compare it with your own records.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
  {
    path: "/v/1dgsgl-dygg-polkadot-ngdygg",
    operatorAddress: "1dGsgLgFez7gt5WjX2FYzNCJtaCjGG6W9dA42d9cHngDYGg",
    name: "DRAGONSTAKE 🐲/01",
    shortName: "DragonStake/01",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "DragonStake/01: Polkadot validator and who runs it",
    description: "DragonStake comes from the crypto community of southern Spain. See who runs this Polkadot validator, and whether you pay the 1% its site mentions.",
    paragraphs: [
      { text: "DragonStake has its roots in the crypto community of southern Spain. It started in 2017 and says it has helped to set up community projects such as Polkastas. Teaching people about crypto is part of its work, and its site is in English and Spanish." },
      { text: "It has two validators on Polkadot, 01 and 02, and both were active on 27 December 2026. It also runs pool 69. Its site lists this address, ending in ngDYGg." },
    ],
    questions: [
      {
        question: "Its site says 1% commission on Polkadot. Do I pay that?",
        answer: "Not to the validator. Since June 2026, no validator on Polkadot can charge commission. A pool still can, up to 10% of your rewards, so look at the rate of pool 69 before you join it.",
      },
    ],
    links: [
      { lead: "Also run by DragonStake: ", links: [{ href: "/v/12dgs1-j32h-polkadot-vej32h", text: "DragonStake/02" }] },
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
  {
    path: "/v/15x643-kvar-polkadot-nxkvar",
    operatorAddress: "15x643ScnbVQM3zGcyRw3qVtaCoddmAfDv5LZVfU8fNxkVaR",
    name: "VF Validierung 🇩🇪",
    shortName: "VF Validierung",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "VF Validierung: Polkadot validator and who runs it",
    description: "VF Validierung is a small German company that names its validators after cities. See who runs this one on Polkadot and where else it is active.",
    paragraphs: [
      { text: "This operator names its validators after German cities. The one on Polkadot is called Munich. Berlin and Augsburg run on Kusama, Polkadot's sister network." },
      { text: "VF Validierung is a registered company in Germany, set up in August 2021. Its founders look after the servers themselves, and they say plainly that the company should make a profit as well as help spread out the network. It's also active on Tezos, Nano and Banano. Its site shows this address, ending in NxkVaR." },
    ],
    questions: [
      {
        question: "It has one validator on Polkadot. Is it enough to pick just that one?",
        answer: "You can, but your DOT earns only while a validator you picked is active. You can pick up to 16, so choosing several from different operators gives you more chances.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=polkadot", text: "All Polkadot validators" }] },
      { links: [{ href: "/staking/polkadot", text: "Staking on Polkadot" }] },
    ],
  },
];
