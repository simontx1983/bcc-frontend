/**
 * List 23 of the validator introductions: twenty for Solana and three for Cosmos Hub and Osmosis,
 * words approved by the project owner. The rules, and what each field means, are in
 * `introductions.ts`, which joins the lists. Import them from there.
 */

import type { ValidatorIntroductionEntry } from "@/lib/validators/introductions";

export const VALIDATOR_INTRODUCTIONS_23: readonly ValidatorIntroductionEntry[] = [
  {
    path: "/v/jd549h-hybb-solana-urhybb",
    operatorAddress: "JD549HsbJHeEKKUrKgg4Fj2iyv2RGjsV7NTZjZUrHybB",
    name: "Forward Industries",
    shortName: "Forward Industries",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Forward Industries: Solana validator commission and rank",
    description: "Forward Industries is a listed design company that runs its own Solana validator. See how that came about, what fwdSOL is and what it takes.",
    paragraphs: [
      { text: "Forward Industries has designed products for medical and technology companies for more than 60 years. In September 2025, it also began to collect SOL. In October, it presented its own Solana validator, and it isn't only there for the company: anyone can stake with it." },
      { text: "The company is listed on Nasdaq, so it has to publish its reports. It made the validator together with Galaxy, a crypto company. We found no change in what it takes since the first weeks in September 2025. On 1 January 2027, it took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address in the company's press release ends in YeFrXf." },
    ],
    questions: [
      {
        question: "What is fwdSOL?",
        answer: "It's a token that stands for staked SOL. Forward Industries started it with Sanctum in December 2025, at first for SOL of its own. Holding a token like that isn't the same as staking with this validator: the token can be used in other apps, and that adds risks.",
      },
    ],
    links: [
      { lead: "Start here: ", links: [{ href: "/what-is-staking", text: "What is staking?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/pawsme-yaz6-solana-r9yaz6",
    operatorAddress: "PAWsME7oYbjt5TRNc11mBa33JhKnQr9AYherdr9YAZ6",
    name: "Paws🐾 0% Fee/MEV",
    shortName: "Paws",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Paws: Solana validator commission and rank",
    description: "Paws is a Solana validator that explains Solana in Japanese, with a free book for beginners. See what else it shares and what it takes.",
    paragraphs: [
      { text: "Paws explains Solana in Japanese. Its operator has written a free beginner's book on how to run a validator, translates news about Solana's technology, and made videos about wallets and staking. Its website also introduces the rest of the household: three dogs and two cats." },
      { text: "On its security page, Paws says that it will never ask for your recovery phrase, and that you should always check the address of the website you're on. That's good advice for every validator. What it takes hasn't changed since January 2025, when it got its first stake. On 1 January 2027, it took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address ends in N88JkQ." },
    ],
    questions: [
      {
        question: "Is the website of Paws in English too?",
        answer: "Yes, you can switch the language. The book, the articles and the videos are in Japanese. Most browsers can translate the book and the articles for you.",
      },
    ],
    links: [
      { lead: "Protect your SOL: ", links: [{ href: "/keep-your-wallet-safe", text: "How to keep your crypto wallet safe" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/fudp7u-pbzs-solana-i3pbzs",
    operatorAddress: "Fudp7uPDYNYQRxoq1Q4JiwJnzyxhVz37bGqRki3PBzS",
    name: "huglester",
    shortName: "huglester",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "huglester: Solana validator commission and rank",
    description: "huglester runs a Solana validator and an indexer for The Graph. See what an indexer does, who is behind the name and what the validator takes.",
    paragraphs: [
      { text: "huglester does more than check transactions. Next to its Solana validator, it runs an indexer for The Graph, a network that sorts the data on blockchains so that apps can find it quickly. Its website also has an address on Celo and one on Oasis, and it names the company behind it all: UAB JPT Group." },
      { text: "It has had stake on Solana since 2021. From February to 24 August 2024, it kept all of the tips that traders pay to go first. On that day, it went down to 10%, and its share of the new SOL went from 7% to 5%. Neither has changed since. On 1 January 2027, it took 5% of the new SOL and 10% of the tips. The vote address on its website ends in UV8Zg2." },
    ],
    questions: [
      {
        question: "Can I use huglester's indexer on The Graph?",
        answer: "Only after talking to huglester. Its website says that the indexer is private and keeps all of the fees, and it asks you to get in touch for an offer.",
      },
    ],
    links: [
      { lead: "New to this? ", links: [{ href: "/what-is-a-validator", text: "What is a validator?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/popsco-opku-solana-mqopku",
    operatorAddress: "popscoyTKVksa4TyTXw488b3vvFxM7qQEyTBeMQopKu",
    name: "P-OPS Team",
    shortName: "P-OPS Team",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "P-OPS Team: Solana validator commission and rank",
    description: "P-OPS Team runs validators on Solana and many other networks. See how it helped Celestia get started, which tool it shares and what it takes.",
    paragraphs: [
      { text: "P-OPS Team helps new networks get started. It has worked with the team of Celestia since early 2022, and it helped to plan the test network where people could try Celestia out first. It also shares tools on GitHub. One of them tells you when a vote begins on a network of the Cosmos family." },
      { text: "On 29 October 2026, its Solana validator was offline for more than an hour. Stake earns nothing while a validator is offline. In 2024, it kept all of the tips that traders pay to go first from 31 July to 26 August. Then it was 10%, until 13 January 2026. On 1 January 2027, it took nothing from the new SOL and nothing from the tips. The vote address ends in J7E2CU." },
    ],
    questions: [
      {
        question: "Does P-OPS Team take the same commission on every network?",
        answer: "No, each network has its own. On 1 January 2027, its website showed nothing for Solana, 15% for Axelar and 60% for Walrus, for example. So look at the network you want to use.",
      },
    ],
    links: [
      { lead: "Still comparing? ", links: [{ href: "/how-to-choose-a-validator", text: "How to choose a validator" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/91opxt-twmt-solana-sctwmt",
    operatorAddress: "91oPXTs2oq8VvJpQ5TnvXakFGnnJSpEB6HFWDtSctwMt",
    name: "Stronghold",
    shortName: "Stronghold",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Stronghold: Solana validator commission and rank",
    description: "Stronghold runs a Solana validator and writes about how the network works. See what its articles cover, what strongSOL is and what it takes.",
    paragraphs: [
      { text: "Stronghold writes about the parts of Solana that are usually hard to find out about, for example how validators collect credits for their votes and how much new SOL is made. Its Learn page explains the two ways to stake, and it names the risks too, such as the wait when you unstake." },
      { text: "What it takes has changed a few times. For the new SOL, it went from 3% to nothing in April 2025 and then to 5% on 1 July 2025. For the tips that traders pay to go first, it was 10% until 20 December 2025 and nothing since, apart from two days in February 2026. On 1 January 2027, it took 5% of the new SOL and nothing from the tips. The vote address ends in Qfvyfc." },
    ],
    questions: [
      {
        question: "Can I use my SOL while it's staked with Stronghold?",
        answer: "Not if you stake directly. Then it's locked until you unstake and the current round on Solana ends. Stronghold also has strongSOL, a token that stands for staked SOL and that you can use in other apps. It brings risks that direct staking doesn't have.",
      },
    ],
    links: [
      { lead: "What can go wrong: ", links: [{ href: "/staking-risks", text: "Can you lose crypto by staking?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/9xhmwx-7ct7-solana-zb7ct7",
    operatorAddress: "9XhmwxwWtoR6oD4xpSHutoTXku8hXyq76XoTKFZb7ct7",
    name: "Fly to the Moon Validator",
    shortName: "Fly to the Moon",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Fly to the Moon: Solana validator commission and rank",
    description: "Fly to the Moon is a young Solana validator in Stockholm that asks you to check its numbers yourself. See how you do that and what it takes.",
    paragraphs: [
      { text: "Fly to the Moon wants you to check it before you stake. Its website links to Validators.app and Solana Explorer, two sites that don't belong to it, and asks you to compare. It shows its commission, its software and where its server stands, in Stockholm in Sweden, together with the time when those numbers were read." },
      { text: "It's still young: it got its first stake in August 2026, so there isn't much of a record to look at yet. What it takes hasn't changed in that time. On 1 January 2027, it took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address on its website ends in TQn5f2." },
    ],
    questions: [
      {
        question: "How do I check a Solana validator before I stake?",
        answer: "Copy the vote address from the validator's own website and look it up on a site that doesn't belong to the validator. Check the name, the commission and whether it's voting right now. Look at the past too: how often the commission has changed, and how often the validator was offline.",
      },
    ],
    links: [
      { lead: "Looking for a wallet? ", links: [{ href: "/which-wallet-for-which-chain", text: "Which wallet works with which chain?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/5ysftz-ds5d-solana-ykds5d",
    operatorAddress: "5ysfTZ42VT1TjnjzQShZSrix7wdVtjXwssocSeYKDs5d",
    name: "LEVMA - 0% fee",
    shortName: "LEVMA",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "LEVMA: Solana validator commission and rank",
    description: "LEVMA runs a Solana validator and shares a free tool that helps apps work better with wallets. See what it tests and what the validator takes.",
    paragraphs: [
      { text: "What does an app do when you press \"reject\" in your wallet? LEVMA has made a free tool to test that. People who build Solana apps can use it to see what happens when someone says no, switches to another account or disconnects the wallet. The code is open for everyone to read and use." },
      { text: "By its own account, LEVMA has worked with blockchains since 2016, and it also helps other projects set up their computers. Its validator got its first stake in April 2025. In the summer of 2025, it took up to 5% of the new SOL for not quite three weeks, until 13 August. On 12 September 2025, it also gave up its 10% of the tips that traders pay to go first. On 1 January 2027, it took nothing from the new SOL and nothing from the tips. The vote address on its website ends in o91wtj." },
    ],
    questions: [
      {
        question: "What happens if I reject a transaction in my wallet?",
        answer: "Nothing leaves your wallet, and nothing is written to the blockchain. The app only finds out that you said no. If you don't understand what you're asked to sign, rejecting is the right choice.",
      },
    ],
    links: [
      { lead: "Before you click: ", links: [{ href: "/what-your-wallet-asks", text: "What is your wallet asking you to agree to?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/lake8n-nrsl-solana-sfnrsl",
    operatorAddress: "Lake8NXDThihebhxS3Js7mFnj9fthmus93zEdsFNrsL",
    name: "LakeStake",
    shortName: "LakeStake",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "LakeStake: Solana validator commission and rank",
    description: "LakeStake is a Solana validator with videos that explain staking to beginners. See what you can learn on its channel and what it takes.",
    paragraphs: [
      { text: "LakeStake calls itself the most relaxing place on Earth to stake your crypto. It's also a place to learn. On its YouTube channel, short videos explain how staking on Solana works, what liquid staking is and how validators talk to each other." },
      { text: "LakeStake also has a token that stands for staked SOL, called lakeSOL, and its website shows that it takes part in the test network of Walrus, where people store files. At first, it took nothing from the people who stake. Since 11 January 2025, it has been 5% of the new SOL, and since the end of February 2025, 10% of the tips that traders pay to go first, apart from one round in March 2025. That was still so on 1 January 2027. The vote address ends in f6VxPV." },
    ],
    questions: [
      {
        question: "What does \"gossip\" mean on Solana?",
        answer: "It's how validators pass on news, for example who is online and where. Each one tells a few others, and so it spreads quickly through the whole network. LakeStake has a video about it that takes less than seven minutes.",
      },
    ],
    links: [
      { lead: "New to this? ", links: [{ href: "/what-is-a-validator", text: "What is a validator?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/vahmvc-7l42-solana-1p7l42",
    operatorAddress: "vahMVcSS3v6uwyFormV7FDAUbQSHwmy6vUedp1P7L42",
    name: "StakeITeasy🚀High APY + low fee✅ + MEV🔥",
    shortName: "StakeITeasy",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "StakeITeasy: Solana validator commission and rank",
    description: "StakeITeasy runs a Solana validator and keeps spare servers for updates. See what it says about security, what has changed and what it takes.",
    paragraphs: [
      { text: "StakeITeasy keeps spare servers, so that one can go on working while another gets an update. By its own account, it also asks people from outside to test its security. Its website names two more networks where it runs validators, Velas and Everscale." },
      { text: "In the night from 3 to 4 September 2026, the Solana validator was offline for more than four and a half hours. Stake earns nothing while a validator is offline. In November 2026, it raised what it takes: from nothing to 5% of the new SOL, and a day later from nothing to 5% of the tips that traders pay to go first. Before that, its share of the tips was mostly between 7% and 10%, and for one short round in the spring of 2024, it kept them all. On 1 January 2027, it still took 5% of both. The vote address ends in qVjtGt." },
    ],
    questions: [
      {
        question: "Why doesn't the stake button of StakeITeasy work?",
        answer: "On 1 January 2027, it led to an old address of Staking Kiwi, a tool for staking, and that address didn't open. You don't need the button. Look for StakeITeasy in the list of validators in your own wallet, and compare the end of the vote address.",
      },
    ],
    links: [
      { lead: "The tool behind its stake button: ", links: [{ href: "/v/3x9nib-27kj-solana-kw27kj", text: "Staking Kiwi, a validator too" }] },
      { lead: "Solana and other chains: ", links: [{ href: "/unstaking-times", text: "Unstaking times on 12 chains, side by side" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/3x9nib-27kj-solana-kw27kj",
    operatorAddress: "3x9nibnhgBHWKMRiGnsXJELRBjviQpKyigfrXtKW27KJ",
    name: "Staking Kiwi",
    shortName: "Staking Kiwi",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Staking Kiwi: Solana validator commission and rank",
    description: "Staking Kiwi made a free tool that lets you stake SOL with any validator, not just its own. See how it works and what its validator takes.",
    paragraphs: [
      { text: "Staking Kiwi made a website where you can stake SOL with the validator you like, and it doesn't have to be this one. You can search the list, hide validators that take a commission or don't give a name, and see what you've staked. Other validators can put the tool on their own websites." },
      { text: "On 1 January 2027, Staking Kiwi's own validator stood at the top of that list. What it takes has changed often. It kept all of the tips that traders pay to go first from March to 12 May 2024, and again for four days in August 2026. Its share of the new SOL went from 7% to nothing in June 2024 and has gone up again in three steps since December 2025. On 1 January 2027, it took 5% of the new SOL and 10% of the tips. The vote address ends in qNf574." },
    ],
    questions: [
      {
        question: "What does it cost to stake with Staking Kiwi's tool?",
        answer: "You pay Solana's small fee for the transaction, and you can add a priority fee so that it goes through faster. The validator you choose also keeps its commission from your rewards. Every validator has its own, so look at it first.",
      },
      {
        question: "Why does staking.kiwi not open?",
        answer: "The tool has moved to solanastaking.kiwi. On 1 January 2027, some validators still linked to the old address, and that one didn't open.",
      },
    ],
    links: [
      { lead: "Still comparing? ", links: [{ href: "/how-to-choose-a-validator", text: "How to choose a validator" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/9bkyxg-2uvr-solana-dh2uvr",
    operatorAddress: "9bkyxgYxRrysC1ijd6iByp9idn112CnYTw243fdH2Uvr",
    name: "Legends",
    shortName: "Legends",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Legends: Solana validator commission and rank",
    description: "Legends runs validators on Solana and NEAR, and a public page shows if its servers are up. See how it tests updates and what it takes.",
    paragraphs: [
      { text: "Legends lets everyone see whether its servers are working. Its status page shows the last few days for Solana, NEAR and Aleo. By its own account, it also has test servers on each network, where it tries out every change before the real validator gets it." },
      { text: "Legends takes less on Solana than it used to. Until December 2024, it took 10% of the new SOL and 10% of the tips that traders pay to go first, and then it gave up both within two days. On 1 January 2027, it took nothing from the new SOL and nothing from the tips. Its website shows 10% for NEAR. The vote address on its website ends in rZ3d4v." },
    ],
    questions: [
      {
        question: "Are Jito tips staked automatically?",
        answer: "No. They arrive in your stake account, but they don't earn rewards there on their own. Legends explains this on its website and links to a tool from Jito that collects them. If you close the stake account, you get the tips along with the rest.",
      },
    ],
    links: [
      { lead: "Also by Legends: ", links: [{ href: "/v/legends-near-1near", text: "its validator on NEAR" }] },
      { lead: "First things first: ", links: [{ href: "/what-is-a-crypto-wallet", text: "What is a crypto wallet?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/cjmxsa-cwyd-solana-rscwyd",
    operatorAddress: "CjmXSapt1ouz3CZzgkRJckBEwMSo5fVdVrizLeRscwYD",
    name: "Mad Lads",
    shortName: "Mad Lads",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Mad Lads: Solana validator commission and rank",
    description: "Mad Lads is an NFT collection on Solana with its own validator, run by Backpack. See who can stake with it, what has changed and what it takes.",
    paragraphs: [
      { text: "Mad Lads is an NFT collection with a validator of its own. Backpack runs it, the team that also made the collection and the Backpack wallet. In its guide to staking SOL, Backpack suggests this validator." },
      { text: "From 14 February 2025, it took nothing from the new SOL. On 4 December 2026, it went back to 5%. On 1 January 2027, one of Backpack's guides still said that staking from its wallet is free of commission, so look at the number in your wallet before you confirm. That day, the validator took 5% of the new SOL and nothing from the tips that traders pay to go first. The vote address ends in iM2bXv." },
    ],
    questions: [
      {
        question: "Do I need a Mad Lads NFT to stake with this validator?",
        answer: "No. On Solana, everyone can stake with every validator. You don't need the Backpack wallet for it either.",
      },
    ],
    links: [
      { lead: "Looking for a wallet? ", links: [{ href: "/which-wallet-for-which-chain", text: "Which wallet works with which chain?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/9fa5wc-gjfz-solana-7jgjfz",
    operatorAddress: "9fa5wcqnAQqHyn58U1vHHLuZW5GXLcoho7hKT17jGJfZ",
    name: "Cryptology",
    shortName: "Cryptology",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Cryptology: Solana validator commission and rank",
    description: "Cryptology is the old name of Tothemoon, a crypto exchange with its own Solana validator. See what has changed and what the validator takes.",
    paragraphs: [
      { text: "Cryptology got a new name in November 2024. The crypto exchange started in 2017 and is called Tothemoon today, and the old website takes you to the new one. On Solana, its validator still goes by the old name. It's the one that Tothemoon's own website uses for staking SOL." },
      { text: "From 21 to 23 October 2026, the validator was offline for more than 51 hours. In August 2026, it was offline for more than an hour and a half on the 19th and more than two and a half hours on the 21st. Stake earns nothing while a validator is offline. Until 9 July 2024, it kept all of the new SOL. Since then, it hasn't changed. On 1 January 2027, it took 6% of the new SOL. It isn't on Jito's list of validators that share the tips that traders pay to go first. The vote address ends in o4rd8C." },
    ],
    questions: [
      {
        question: "What's the difference between staking at an exchange and staking from my own wallet?",
        answer: "At an exchange, the exchange holds your SOL for you, and you need an account there. If you stake from your own wallet, the SOL stays in a stake account that only you control, and you can choose any validator.",
      },
    ],
    links: [
      { lead: "First things first: ", links: [{ href: "/what-is-a-crypto-wallet", text: "What is a crypto wallet?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/hy1oma-xnwu-solana-zyxnwu",
    operatorAddress: "hy1oMaD3ViyJ8i6w1xjP79zAWBBaRd1zWdTW8zYXnwu",
    name: "Hylo",
    shortName: "Hylo",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Hylo: Solana validator commission and rank",
    description: "Hylo runs a Solana validator for hyloSOL, its token for staked SOL. See who helps to run it, how the token works and what the validator takes.",
    paragraphs: [
      { text: "Hylo tells you who stands behind its validator: it runs it together with two partners, Sentinel and Phase Labs. When people swap SOL for hyloSOL, a token that stands for staked SOL, their SOL is staked here. You can also stake here directly from your own wallet, without the token." },
      { text: "Hylo itself is an app on Solana. It has its own digital dollar and tokens that make gains and losses bigger. Those carry a high risk, and you don't need any of them to stake. Until 28 June 2026, the validator took 5% of the new SOL. On 1 January 2027, it took nothing from the new SOL and 10% of the tips that traders pay to go first. The vote address ends in mFEufW." },
    ],
    questions: [
      {
        question: "What's the difference between hyloSOL and hyloSOL+?",
        answer: "hyloSOL collects the rewards from staking. hyloSOL+ doesn't: by Hylo's own guide, you get more of its points instead, and the rewards go to the holders of hyloSOL. So look for the plus sign before you swap.",
      },
    ],
    links: [
      { lead: "Start here: ", links: [{ href: "/what-is-staking", text: "What is staking?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/dcntru-h7vu-solana-q8h7vu",
    operatorAddress: "dcntruDNP5SEcGV4RxnsqXFURdDZGT3DTQv68Q8H7Vu",
    name: "Decentra",
    shortName: "Decentra",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Decentra: Solana validator commission and rank",
    description: "Decentra builds servers, runs a Solana validator and has a free page with figures on every validator. See what you find there and what it takes.",
    paragraphs: [
      { text: "Decentra made a free website where you can look up the validators on Solana: what they take, which software they run and where their servers stand. The company behind it builds servers and looks after them. Its customers can buy the machine instead of renting it." },
      { text: "The same website also lists the wallet addresses that stake with a validator, and how much. That's public on Solana anyway, but many people don't know it. Decentra's share of the tips that traders pay to go first changes a lot: since November 2025, it has gone up and down between nothing and 10%, the last time on 24 December 2026. On 1 January 2027, it took 5% of the new SOL and nothing from the tips. The vote address ends in 82w6Cb." },
    ],
    questions: [
      {
        question: "Can other people see how much SOL I have staked?",
        answer: "Yes. Everyone can look up a stake account on Solana, with the amount and the validator. Your name isn't there, only an address. So think twice before you post your address where people know who you are.",
      },
    ],
    links: [
      { lead: "Protect your SOL: ", links: [{ href: "/keep-your-wallet-safe", text: "How to keep your crypto wallet safe" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/cmpssd-6gbd-solana-5z6gbd",
    operatorAddress: "CMPSSdrTnRQBiBGTyFpdCc3VMNuLWYWaSkE8Zh5z6gbd",
    name: "Solana Compass 🧭 Solana For The People",
    shortName: "Solana Compass",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Solana Compass: Solana validator commission and rank",
    description: "Solana Compass is a free website about Solana, paid for by its own validator. See what you can look up there and what the validator takes.",
    paragraphs: [
      { text: "Solana Compass is a free website where you can learn about Solana: guides, news, figures about the network and small tools. What its own validator earns pays for all of it. The site says so openly, and it also says that it doesn't publish paid articles as news." },
      { text: "The validator has been running since autumn 2021. On 23 January 2025, it stopped taking a share of the new SOL; until then, it was 5%. Its share of the tips that traders pay to go first has been the same since February 2023. On 1 January 2027, it took nothing from the new SOL and 10% of the tips. The vote address on its website ends in 8kBS72." },
    ],
    questions: [
      {
        question: "How does Solana Compass earn money if it takes nothing from the new SOL?",
        answer: "It keeps 10% of the tips. Its own guide also explains that people pay extra fees to have a transaction handled sooner, and that most validators keep those fees.",
      },
    ],
    links: [
      { lead: "Start here: ", links: [{ href: "/what-is-staking", text: "What is staking?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/adjyen-xjop-solana-qcxjop",
    operatorAddress: "ADjyeNzWd8yhEjCVyAqT87eqoyGRbimERQsNhFQcXjop",
    name: "InfiniteSOL",
    shortName: "InfiniteSOL",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "InfiniteSOL: Solana validator commission and rank",
    description: "InfiniteSOL is a Solana validator whose team gives away free tools for Ruby developers. See what has changed and what the validator takes now.",
    paragraphs: [
      { text: "InfiniteSOL helps people who build with the programming language Ruby. idhra, the company behind it, rebuilds Solana's official tools for that language and gives them away. One of its examples shows how a program can stake SOL with a validator." },
      { text: "Its website still says 0% commission. That was so from 5 April 2025 until 23 December 2026, when it went up to 4% of the new SOL. On 17 September 2026, the validator was offline for almost three hours. Stake earns nothing while a validator is offline. In its description on Solana, it says that what it earns helps to pay for ioniqx, a project for real estate on Solana. On 1 January 2027, it took 4% of the new SOL and nothing from the tips that traders pay to go first. The vote address that its website links to ends in CHnaxR." },
    ],
    questions: [
      {
        question: "Is staking with InfiniteSOL free of commission?",
        answer: "Not any more. Since 23 December 2026, it has taken 4% of the new SOL, although its website said 0% on 1 January 2027. The number on the network counts, so look at it in your wallet before you confirm.",
      },
    ],
    links: [
      { lead: "Still comparing? ", links: [{ href: "/how-to-choose-a-validator", text: "How to choose a validator" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/5zunci-24ak-solana-at24ak",
    operatorAddress: "5zuNci3TV79w6zLoJZzbZujMvkVZb2FcSPhgv9aT24AK",
    name: "Solana Japan Validator🇯🇵",
    shortName: "Solana Japan Validator",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Solana Japan Validator: Solana validator commission and rank",
    description: "A community lead of Superteam Japan runs Solana Japan Validator. See what else you find on its link page, what has changed and what it takes.",
    paragraphs: [
      { text: "Solana Japan Validator is run by a community lead of Superteam Japan, a group that helps people in Japan learn about Solana and build on it. The validator's description says so, and the group's own reports name the same person in that role, most recently in February 2025. We didn't find the vote address on the group's website. The validator's link page is in Japanese and leads to a Discord group where people who run nodes swap notes about test networks." },
      { text: "It has had stake since 2022, and what it takes has changed often. Between January and October 2025, its share of the new SOL went from 5% to nothing and back again, four times. From March to 26 August 2024, it kept all of the tips that traders pay to go first. On 14 December 2026, its share of the tips went from 10% to nothing. On 1 January 2027, it took 5% of the new SOL and nothing from the tips. The vote address that its link page leads to ends in 3n5ir1." },
    ],
    questions: [
      {
        question: "What is camaoSOL?",
        answer: "The validator names it as its own token for staked SOL. You can use a token like that in other apps, and that adds risks that direct staking doesn't have. You don't need it to stake with this validator.",
      },
    ],
    links: [
      { lead: "What can go wrong: ", links: [{ href: "/staking-risks", text: "Can you lose crypto by staking?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/3czshg-5pga-solana-nr5pga",
    operatorAddress: "3cZSHGfNdaULpFAvGbWbxpVwzXB4gHdk8NFucPNR5pgA",
    name: "Ghost",
    shortName: "Ghost",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Ghost: Solana validator commission and rank",
    description: "Ghost runs a Solana validator and Sandwiched.me, a free website about sandwich attacks. See what those are and what the validator takes.",
    paragraphs: [
      { text: "Ghost shows something that most people on Solana never notice: sandwich attacks. Someone sees your swap coming, buys just before you and sells right after, and you get a worse rate. Ghost's free website, Sandwiched.me, counts these attacks. It shows which apps they come through and which validators' blocks they end up in." },
      { text: "The company behind Ghost is called SnowGenesis and works with blockchain data. The validator got its first stake in July 2025. At first, it took nothing from the new SOL. That became 3% on 7 April 2026 and 5% two days later. It also took 10% of the tips that traders pay to go first, until 8 October 2025. On 1 January 2027, it took 5% of the new SOL and nothing from the tips. The vote address on Sandwiched.me ends in ETuRMU." },
    ],
    questions: [
      {
        question: "How can I see which validators have sandwich attacks in their blocks?",
        answer: "For each validator, Sandwiched.me shows the share of its blocks that contain them. An attack in a validator's block doesn't prove that the validator took part in it.",
      },
    ],
    links: [
      { lead: "Before you click: ", links: [{ href: "/what-your-wallet-asks", text: "What is your wallet asking you to agree to?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/3kngmi-cba6-solana-vccba6",
    operatorAddress: "3KNGMiXwhy2CAWVNpLoUt25sNngFnX1mZpaiEeVccBA6",
    name: "01node",
    shortName: "01node",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "01node: Solana validator commission and rank",
    description: "01node runs its Solana validator on its own machines in Romania. See how it explains staking, when it was offline and what it takes now.",
    paragraphs: [
      { text: "01node explains on one page how to stake SOL, in four steps. The same page says what can go wrong: when a validator misses votes, the people who stake with it lose rewards, for example. 01node is a team from Bucharest, and its Solana validator runs on machines that it owns, in two data centers." },
      { text: "It has been on Solana since 2020, the network's first year. Since 1 July 2026, the validator was offline 11 times, for more than five hours in all, most of that on 29 July and 12 September. Stake earns nothing while a validator is offline. Its website still says that it takes 5%. In fact, it stopped taking a share of the new SOL on 11 September 2026, and two days later also of the tips that traders pay to go first. On 1 January 2027, it took nothing from either. The vote address on its website ends in gWwDhg." },
    ],
    questions: [
      {
        question: "How long does it take to unstake SOL from 01node?",
        answer: "Until the current epoch ends. An epoch is one round on Solana. 01node's website says two to three days, but on 1 January 2027, an epoch took about 26 hours.",
      },
    ],
    links: [
      { lead: "Also run by 01node: ", links: [{ href: "/v/01node-cosmos-u4qjcq", text: "Cosmos Hub" }, { href: "/v/01node-near-1near", text: "NEAR" }, { href: "/v/01node-osmosis-e7y8xd", text: "Osmosis" }] },
      { lead: "Solana and other chains: ", links: [{ href: "/unstaking-times", text: "Unstaking times on 12 chains, side by side" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/stir-cosmos-fzh6gk",
    operatorAddress: "cosmosvaloper1d0aup392g3enru7eash83sedqclaxvp7fzh6gk",
    name: "Stir",
    shortName: "Stir",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Stir: Cosmos Hub validator commission and rank",
    description: "Stir is a Cosmos Hub validator from Japan that explains ATOM and staking in Japanese. See what it publishes, who is behind it and what it takes.",
    paragraphs: [
      { text: "If you read Japanese, Stir can help you understand Cosmos. Its magazine StirLab explains the basics, and an article from 2022 shows step by step how to stake ATOM. On 1 January 2027, the newest article was from June 2024. By its own account, Stir has been a validator on Cosmos Hub since March 2019." },
      { text: "A company in Singapore runs it, Ethersecurity Pacific Holdings. Its website shows the team, some of them by nickname, and says that Stir was picked twice in 2023 for a programme of the Interchain Foundation, which supports Cosmos and stakes some of its ATOM with validators. On 1 January 2027, Stir took 5%. It can go up to 20%, by one point a day at most. Its website links to this validator, ending in fzh6gk." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 31 August 2025. It also shows two stake cuts, each of 0.01%.",
    questions: [
      {
        question: "Does Stir pay me back if my stake is cut?",
        answer: "Its website says yes, in full. That's Stir's own promise. Cosmos Hub doesn't make a validator pay anything back.",
      },
    ],
    links: [
      { lead: "Start here: ", links: [{ href: "/what-is-staking", text: "What is staking?" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/stake-shark-cosmos-udhq74",
    operatorAddress: "cosmosvaloper1hjadhj9nqzpye2vkmkz4thahhd0z8dh3udhq74",
    name: "Stake Shark",
    shortName: "Stake Shark",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Stake Shark: Cosmos Hub validator commission and rank",
    description: "Stake Shark is a Cosmos Hub validator with short guides for many wallets. See who says they're behind it, what its record shows and what it takes.",
    paragraphs: [
      { text: "Stake Shark has short guides that show how to stake ATOM in several wallets, such as Trust Wallet and Gem Wallet. Its page for ATOM also gives a piece of advice that fits every validator: only stake what you won't need soon, because unstaking takes 21 days." },
      { text: "By its own account, its team is behind Atomic Wallet, an app for storing crypto. In June 2023, thieves took crypto from people who used that app. Elliptic, a company that follows stolen crypto, was tracking more than 5,000 wallets believed to be affected. Atomic Wallet's statement, last updated in September 2023, says that less than 0.1% of its users were affected and that no cause was confirmed. On Stake Shark's homepage, you can stake \"risk-free\", but its own page for ATOM speaks of \"very little risk\". There is a risk: Cosmos Hub can take a part of your stake, and it has done so here. On 1 January 2027, Stake Shark took 10%. The ceiling is 20%, and one point a day is the most it can rise. Its page for ATOM shows this address, ending in udhq74." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 3 October 2024. It also shows six stake cuts, each of 0.01%.",
    questions: [
      {
        question: "Did the theft in 2023 affect ATOM staked with Stake Shark?",
        answer: "We found no report that the validator itself was broken into. The thieves got into people's wallets. Whoever controls a wallet can also unstake the ATOM in it, whichever validator it's with.",
      },
    ],
    links: [
      { lead: "What can go wrong: ", links: [{ href: "/staking-risks", text: "Can you lose crypto by staking?" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/tessellated-osmosis-62hkep",
    operatorAddress: "osmovaloper1n56swda49evz92zhcw2xc8esx6kzt8qm62hkep",
    name: "Tessellated",
    shortName: "Tessellated",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Tessellated: Osmosis validator commission and rank",
    description: "Tessellated wrote an open program that watches over an Osmosis validator. See what it does, when Tessellated came back to Osmosis and what it takes.",
    paragraphs: [
      { text: "Tessellated wrote a small program that keeps an eye on an Osmosis validator and sends an alarm when something looks wrong. The code is open for anyone to read. The team says it has worked on networks like this one since 2018." },
      { text: "On Osmosis, it's only just back. It was locked out and couldn't return before 13 December 2026, and it has been at work again since 30 December. It isn't running smoothly yet: on 1 January 2027, it had missed more than one in ten of the last 80,000 blocks. At one in five, it's locked out again. It also had the last of the 30 active places that day. No stake has been cut, but staked OSMO earns nothing while a validator is out. REStake lists Tessellated as adding rewards to people's stake every four hours, from 0.01 OSMO. We saw one run on 31 December. On 1 January 2027, it took 10%, the lowest rate Osmosis allows, and it can go up to 20%, one point a day at most. Its website links to this validator, ending in 62hkep." },
    ],
    questions: [
      {
        question: "Where can I see whether a validator on Osmosis is working?",
        answer: "On its page here. It shows whether the validator is active. If yours is out, your OSMO is still yours, and you can switch to another validator without unstaking first.",
      },
    ],
    links: [
      { lead: "Also run by Tessellated: ", links: [{ href: "/v/tessellated-cosmos-rtvzvw", text: "Cosmos Hub" }, { href: "/v/tessellated-juno-04rg0k", text: "Juno" }] },
      { lead: "New to this? ", links: [{ href: "/what-is-a-validator", text: "What is a validator?" }] },
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
];
