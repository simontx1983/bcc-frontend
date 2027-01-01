/**
 * The tenth list of validator introductions: thirty-six for Cosmos Hub,
 * approved by the project owner (2026-12-29). The rules, and what each field means, are in
 * `introductions.ts`, which joins the lists. Import them from there.
 */

import type { ValidatorIntroductionEntry } from "@/lib/validators/introductions";

export const VALIDATOR_INTRODUCTIONS_10: readonly ValidatorIntroductionEntry[] = [
  {
    path: "/v/smart-stake-cosmos-90fj3y",
    operatorAddress: "cosmosvaloper18extdhzzl5c8tr6453e5hzaj3exrdlea90fj3y",
    name: "Smart Stake",
    shortName: "Smart Stake",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Smart Stake: Cosmos Hub validator commission and rank",
    description: "Smart Stake makes dashboards that let anyone compare validators. See why its leaving other networks matters if your ATOM is staked with it here.",
    paragraphs: [
      { text: "Smart Stake is known for its dashboards. They let anyone compare validators, look up missed blocks and follow how they vote, whoever you stake with. The commission can't go above 10%. We didn't find this address, ending in 90fj3y, on the home page itself." },
      { text: "It's pulling out of some networks. On Akash, its validator is now called \"Shutting down\", and its site asks people on Osmosis, Neutron, Persistence and Oraichain to move their stake elsewhere. When we checked on 28 December 2026, Cosmos Hub wasn't on that list." },
    ],
    questions: [
      {
        question: "How would I notice if Smart Stake left Cosmos Hub too?",
        answer: "On Akash, it put the news in the validator's name, which wallets and pages like this one show. ATOM staked with a validator that has stopped earns nothing until you move it.",
      },
      {
        question: "Can Smart Stake add my rewards to my stake?",
        answer: "Yes, if you allow it in the REStake app. It runs when somebody's rewards have reached the minimum. We saw it at work on the chain on 28 December 2026.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/smart-stake-injective-93u755", text: "Injective" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/coinonenode-cosmos-zuym9v",
    operatorAddress: "cosmosvaloper1te8nxpc2myjfrhaty0dnzdhs5ahdh5agzuym9v",
    name: "CoinoneNode",
    shortName: "CoinoneNode",
    written: "28 December 2026",
    changed: "2026-12-30",
    title: "CoinoneNode: Cosmos Hub validator commission and rank",
    description: "CoinoneNode set its commission in March 2019, a day after Cosmos Hub's first validators, and hasn't changed it. See what else its record shows.",
    paragraphs: [
      { text: "CoinoneNode has kept the same commission since 14 March 2019. That's one day after the first validators on Cosmos Hub set theirs, so this is one of the oldest rates here. The ceiling it chose then is 100%, which it could only reach one point a day." },
      { text: "The name and the website on its record belong to Coinone, a crypto exchange in South Korea. Trust Wallet's public list of validators has this address too, ending in zuym9v, as Coinone Node. The site named there no longer matches the one on the chain, and we couldn't read Coinone's own pages, so ask Coinone if you want to be sure." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 27 July 2023.",
    questions: [
      {
        question: "Is this the same as staking ATOM in a Coinone account?",
        answer: "No. This page is about staking from your own wallet, where the ATOM stays in your name. What Coinone does with coins in an account is a matter between you and Coinone.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/trust-nodes-cosmos-uqf03k",
    operatorAddress: "cosmosvaloper1k6e7l0lz497l8njqjxpd3g4wlkdfwe93uqf03k",
    name: "Trust Nodes",
    shortName: "Trust Nodes",
    written: "28 December 2026",
    changed: "2026-12-30",
    title: "Trust Nodes: Cosmos Hub validator commission and rank",
    description: "Trust Nodes is Trust Wallet's own validator on Cosmos Hub. See how we could tell, and whether you need Trust Wallet to stake with it.",
    paragraphs: [
      { text: "Trust Nodes belongs to Trust Wallet, the app many people keep their coins in. On the chain, only the website says so, and anyone can type that in. But Trust Wallet also keeps a public list of validators for its app, and this one is on it with the full address, ending in uqf03k." },
      { text: "The validator has no profile text and no contact on its record. Its commission can go up to 20%, by one point a day at most, and was last set in August 2023." },
    ],
    questions: [
      {
        question: "Do I need Trust Wallet to stake with Trust Nodes?",
        answer: "No. Any wallet that can stake ATOM will do. You search for the name and compare the last six characters.",
      },
      {
        question: "If I use Trust Wallet, do I have to pick Trust Nodes?",
        answer: "No. Its list has 69 validators on it, and you can also move your stake to another one later without unstaking.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/binance-staking-cosmos-rsrrzf",
    operatorAddress: "cosmosvaloper156gqf9837u7d4c4678yt3rl4ls9c5vuursrrzf",
    name: "Binance Staking",
    shortName: "Binance Staking",
    written: "28 December 2026",
    changed: "2026-12-30",
    title: "Binance Staking: Cosmos Hub validator commission and rank",
    description: "Trust Wallet's public list calls this validator Binance's staking provider. See how it differs from Binance Node, and what happened in 2022.",
    paragraphs: [
      { text: "Of the two validators here with Binance in the name, this is the one we also found on somebody else's list. Trust Wallet, a wallet app, describes this address as \"Binance exchange staking provider\". It ends in rsrrzf. The other one, Binance Node, isn't on that list." },
      { text: "Its commission can go all the way to 100%, by one point a day. The record gives Binance's website, but no identity code and no contact." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 20 October 2023. It also shows three stake cuts, each of 0.01%.",
    questions: [
      {
        question: "When were the three stake cuts?",
        answer: "All of them in early 2022: in January, February and March. They were for being offline too long.",
        needsRecord: true,
      },
      {
        question: "Does ATOM in my Binance account end up here?",
        answer: "We don't know. Binance decides that, and we found nothing from Binance that names this validator.",
      },
    ],
    links: [
      { links: [{ href: "/v/binance-node-cosmos-rh7w5s", text: "Binance Node on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/coinbase03-cosmos-5dw7sg",
    operatorAddress: "cosmosvaloper1h87hvd873tp6ufk83hcxfyz6xndffzla5dw7sg",
    name: "Coinbase03",
    shortName: "Coinbase03",
    written: "28 December 2026",
    changed: "2027-01-01",
    title: "Coinbase03: Cosmos Hub validator commission and rank",
    description: "Three Cosmos Hub validators carry Coinbase's name. See how much more Coinbase03 took than Coinbase02 in December 2026, and how the three differ.",
    paragraphs: [
      { text: "Coinbase03 is one of three validators here with Coinbase in the name. They carry the same identity code and the same website, but they don't all charge the same. On 28 December 2026, Coinbase03 took 20% of the rewards and Coinbase02 took 8%. Coinbase01 took 20% as well." },
      { text: "Coinbase03's commission was last changed on 10 August 2026. Its limits are the widest the chain allows: up to 100%, in a single step. Coinbase's own guide to staking ATOM gives the address of Coinbase02 and not this one, which ends in 5dw7sg." },
    ],
    questions: [
      {
        question: "Can I move my ATOM from Coinbase03 to Coinbase02?",
        answer: "Yes, if you staked from your own wallet. Choose \"redelegate\" or \"switch validator\". It takes effect at once, but the same ATOM can't move again for 21 days.",
      },
    ],
    links: [
      { lead: "Same identity code: ", links: [{ href: "/v/coinbase02-cosmos-007nrl", text: "Coinbase02" }, { href: "/v/coinbase01-cosmos-wvh5ne", text: "Coinbase01" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/dkcmc-cosmos-dn70nu",
    operatorAddress: "cosmosvaloper144xwxcrlntp4wjadhrylzc6p3vdzscyedn70nu",
    name: "DKCMC",
    shortName: "DKCMC",
    written: "28 December 2026",
    changed: "2026-12-30",
    title: "DKCMC: Cosmos Hub validator commission and rank",
    description: "DKCMC is DokiaCapital's second validator. It charges less today, but its commission could go to 100% overnight. See the two side by side.",
    paragraphs: [
      { text: "DKCMC and DokiaCapital carry the same identity code but make you a different offer. On 28 December 2026, DKCMC took 5% and DokiaCapital took 15%. DokiaCapital can never go above that 15%. DKCMC could go to 100% in a single step." },
      { text: "The commission here was last set in July 2025. The website on its record, dokiacapital.mc, is the one that opens; the older one on DokiaCapital's record didn't when we last tried. This validator ends in dn70nu." },
    ],
    questions: [
      {
        question: "What happens to my rewards if the commission jumps?",
        answer: "Only rewards earned after the change are shared at the new rate. Your ATOM itself isn't touched, and you can switch to another validator right away.",
      },
    ],
    links: [
      { links: [{ href: "/v/dokiacapital-cosmos-ju5zzy", text: "DokiaCapital on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/citadel-one-cosmos-erarrl",
    operatorAddress: "cosmosvaloper1lzhlnpahvznwfv4jmay2tgaha5kmz5qxerarrl",
    name: "Citadel.one",
    shortName: "Citadel.one",
    written: "28 December 2026",
    changed: "2026-12-30",
    title: "Citadel.one: Cosmos Hub validator commission and rank",
    description: "Citadel.one's app has closed, but someone still looks after its Cosmos Hub validator. See how we know, and how to manage your stake without it.",
    paragraphs: [
      { text: "Citadel.one's staking app was due to close in February 2026, yet its Cosmos Hub validator is still being looked after. Its commission was last changed on 14 December 2026, and only the operator can do that. It can go up to 20%, by one point a day at most." },
      { text: "The profile text hasn't changed: it still invites you to stake \"in a few clicks\" in the app. For that, you now need another wallet. The site links to this validator, ending in erarrl." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 3 April 2025.",
    questions: [
      {
        question: "How do I claim my ATOM rewards without the app?",
        answer: "With the same account in another wallet that can stake ATOM, such as Keplr. If you used a Ledger or a similar device, connect it there. If you only have a recovery phrase, type it into a wallet you installed yourself and nowhere else.",
      },
    ],
    links: [
      { lead: "Also run by Citadel.one: ", links: [{ href: "/v/citadel-one-akash-vm2ey8", text: "Akash" }, { href: "/v/citadel-one-injective-n6v849", text: "Injective" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/bitstack-0-cosmos-hgzez7",
    operatorAddress: "cosmosvaloper1zk49r55txl9a7nttjcsqjrg5lus8hckkhgzez7",
    name: "Gate Earn",
    shortName: "Gate Earn",
    written: "28 December 2026",
    changed: "2027-01-01",
    title: "Gate Earn: Cosmos Hub validator commission and rank",
    description: "Gate Earn was called BitStack_0 before. See why the old name still shows, and how this differs from staking ATOM in a Gate account.",
    paragraphs: [
      { text: "This validator hasn't always been called Gate Earn. The web address of this page still says \"bitstack-0\", after the name it had when we first listed it. A validator can change its name whenever it likes. What never changes is the address, which ends in hgzez7." },
      { text: "The record now gives the staking page of Gate, a crypto exchange. That page doesn't let our tools in, so we couldn't check whether it shows this address. The commission can go up to 100%, by up to ten points a day." },
    ],
    questions: [
      {
        question: "Is this the ATOM staking I see in my Gate account?",
        answer: "No. That's a service of Gate, with Gate's own terms. Here, you stake from your own wallet and the chain sets them: unstaking takes 21 days.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/infstones-cosmos-ws8tfs",
    operatorAddress: "cosmosvaloper1sd4tl9aljmmezzudugs7zlaya7pg2895ws8tfs",
    name: "InfStones",
    shortName: "InfStones",
    written: "28 December 2026",
    changed: "2026-12-30",
    title: "InfStones: Cosmos Hub validator commission and rank",
    description: "InfStones answers common questions about staking ATOM on its own site. See what it says there, and how far its commission can go.",
    paragraphs: [
      { text: "InfStones answers the plain questions about staking ATOM on its own site. There's no minimum, it says. Unstaking takes 21 days, rewards don't add themselves to your stake, and you can lose a little when a validator goes wrong. That matches the chain's own rules." },
      { text: "The company works on more than 30 networks. Its commission was last set in April 2022, but nothing holds it there: it could go to 100% in one step. The staking page links to this validator, ending in ws8tfs." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 12 November 2023.",
    questions: [
      {
        question: "Do I have to use the InfStones app?",
        answer: "No. The site sends you to the validator itself, and any wallet that can stake ATOM will work.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/the_cybernetics-cosmos-c9cjq3",
    operatorAddress: "cosmosvaloper18m9wncg0w74vusm4xu0mk6ha2lpdrqq7c9cjq3",
    name: "The_Cybernetics",
    shortName: "The_Cybernetics",
    written: "28 December 2026",
    changed: "2026-12-30",
    title: "The_Cybernetics: Cosmos Hub validator commission and rank",
    description: "The_Cybernetics says almost nothing about itself: two words on the chain and one sentence online. See what we could and couldn't find out.",
    paragraphs: [
      { text: "The_Cybernetics keeps it short. Its profile on the chain is two words, \"We Build\". Its website is a single page with one sentence about \"no-nonsense professionals\" and a link to Twitter. It doesn't mention staking, Cosmos Hub or this validator, which ends in c9cjq3." },
      { text: "What the chain can tell you is firmer. The commission can't go above 10%, and it can rise by up to five points a day. On Juno, a validator with the same name may charge up to 50%." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 2 April 2025.",
    questions: [
      {
        question: "Who runs The_Cybernetics?",
        answer: "We don't know. The site calls itself a group of investors and names nobody. If that matters to you, ask them before you stake.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/the_cybernetics-osmosis-m5jcd7", text: "Osmosis" }, { href: "/v/the_cybernetics-juno-nwfhd8", text: "Juno" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/01node-cosmos-u4qjcq",
    operatorAddress: "cosmosvaloper17mggn4znyeyg25wd7498qxl7r2jhgue8u4qjcq",
    name: "01node",
    shortName: "01node",
    written: "28 December 2026",
    changed: "2026-12-30",
    title: "01node: Cosmos Hub validator commission and rank",
    description: "01node publishes what went wrong as well as what went right. See what its incident report covers, and what's out of date on its Cosmos Hub page.",
    paragraphs: [
      { text: "01node writes about its own mistakes. Its site has a section for incidents that anyone can also find on the chain, with the cause and what it did about it. The one listed there is about Osmosis in 2025, not Cosmos Hub: the chain cut the stake behind its validator there by 5%, and 01node says it paid everyone back." },
      { text: "On Cosmos Hub, it says it has been validating since the network started in 2019. It works from Bucharest, on machines it owns. Its commission can go up to 20%, by one point a day at most. Its Cosmos Hub page gives this address, ending in u4qjcq." },
    ],
    questions: [
      {
        question: "Is everything on 01node's Cosmos Hub page up to date?",
        answer: "Not quite. It says there are 200 active validators, but on 28 December 2026 the chain allowed 180. It also says that two other networks add to your ATOM rewards. Cosmos Hub has since removed the feature behind that.",
      },
    ],
    links: [
      { lead: "Also run by 01node: ", links: [{ href: "/v/01node-osmosis-e7y8xd", text: "Osmosis, with the full story" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/stakelab-zone-cosmos-gx6cnv",
    operatorAddress: "cosmosvaloper1gpx52r9h3zeul45amvcy2pysgvcwddxrgx6cnv",
    name: "StakeLab.zone",
    shortName: "StakeLab.zone",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "StakeLab.zone: Cosmos Hub validator commission and rank",
    description: "StakeLab.zone is behind a podcast about Cosmos in French. See when the last episode came out, and what its eleven stake cuts add up to.",
    paragraphs: [
      { text: "StakeLab.zone is behind Cosmos France, a podcast and community for people who'd rather follow Cosmos in French. The team says it started in 2020 and that its members are native French speakers. The newest episode and video we found on 28 December 2026 were from January 2026." },
      { text: "The commission can go up to 20%, by one point a day at most. Trust Wallet's public list has this address, ending in gx6cnv, as StakeLab. We didn't find it on StakeLab's own site. StakeLab.zone is also on the list of REStake, a service that adds your rewards to your stake. But from the end of September to 31 December 2026, we found no sign of it running on Cosmos Hub." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 25 December 2026. It also shows eleven stake cuts, each of 0.01%.",
    questions: [
      {
        question: "What do eleven stake cuts add up to?",
        answer: "About 0.11%. Someone with 1,000 ATOM staked here through all eleven would have lost a little over 1 ATOM. Each cut was for being offline too long, and the validator also earned nothing while it was out.",
        needsRecord: true,
      },
      {
        question: "Can StakeLab.zone add my rewards to my stake?",
        answer: "It's on REStake's list for that, but we found no sign of it running on Cosmos Hub between the end of September and 28 December 2026.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/blockhunters-🎯-cosmos-fjqdus",
    operatorAddress: "cosmosvaloper1symf474wnypes2d3mecllqk6l26rwz8mfjqdus",
    name: "BlockHunters 🎯",
    shortName: "BlockHunters",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "BlockHunters: Cosmos Hub validator commission and rank",
    description: "BlockHunters interviews the people who build blockchains and puts the talks online. See what else it does, and its limits on Cosmos Hub.",
    paragraphs: [
      { text: "BlockHunters talks to the people behind the networks. Its interview series, BlockHunters Voices, had reached number 51 on its site when we looked on 28 December 2026, with guests from Movement, Aleo, Initia and Linera, among others. That newest one is from August 2025." },
      { text: "The company says it was founded in Bucharest in 2020, by people who had been mining since 2013. Its Cosmos Hub commission can go up to 20%, by one point a day at most. We didn't find this address, ending in fjqdus, on its home page. A service called REStake lists BlockHunters as adding people's rewards to their stake. On the chain, we saw nothing of that between the end of September and 31 December 2026." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 12 September 2025.",
    questions: [
      {
        question: "Where can I watch the interviews?",
        answer: "On the site and on its YouTube channel, BlockHunters Official. They're free, and you don't have to stake with BlockHunters.",
      },
      {
        question: "Does BlockHunters add my rewards to my stake?",
        answer: "It's on REStake's list for that, but we found no sign of it running on Cosmos Hub between the end of September and 28 December 2026.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/🐱biglazycat-com-cosmos-xurm4n",
    operatorAddress: "cosmosvaloper160794m2vw5yu2dvmsw8lcjh33ur26myjxurm4n",
    name: "🐱biglazycat.com",
    shortName: "biglazycat.com",
    written: "28 December 2026",
    changed: "2026-12-30",
    title: "biglazycat.com: Cosmos Hub validator commission and rank",
    description: "biglazycat.com's validator page is stored on IPFS, not on one company's server. See what it shows in Chinese and English, and what it charges.",
    paragraphs: [
      { text: "Big Lazy Cat's validator page doesn't sit on an ordinary web server. It's stored on IPFS, a network where many computers can keep a copy, and it gets its figures straight from Cosmos Hub while you look at it: the commission, how many people stake here, and more. You can read it in Chinese or English." },
      { text: "It's one of the services on REStake that really runs. If you allow it, it adds your rewards to your stake, and we saw it at work every two hours on 28 December 2026. The commission can go up to 20%, by one point a day at most. The page looks up this validator, ending in xurm4n." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 9 September 2026. It also shows two stake cuts, each of 0.01%.",
    questions: [
      {
        question: "Why does the page call itself a mining pool?",
        answer: "That's a common way to say validator in Chinese. No mining is involved: you stake ATOM, as with any other validator here.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/chiter-in-cosmos-⚛-cosmos-95f92k",
    operatorAddress: "cosmosvaloper140kq2fts8ed9m73a6dch7sgdap6hnp2p95f92k",
    name: "Chiter in Cosmos ⚛",
    shortName: "Chiter in Cosmos",
    written: "28 December 2026",
    changed: "2026-12-30",
    title: "Chiter in Cosmos: Cosmos Hub validator commission and rank",
    description: "Chiter in Cosmos explains Cosmos Hub's votes to Russian speakers on Telegram. See the terms of its monthly payout and what else the channel does.",
    paragraphs: [
      { text: "Chiter in Cosmos runs a Russian Telegram channel that puts Cosmos news into plain words, such as what a vote on Cosmos Hub is about and why it came up. About 4,700 people follow it. The channel links to this validator, ending in 95f92k." },
      { text: "It also pays the people who stake with it something extra each month. For December 2026, you needed at least 50 ATOM staked here on two days, the 3rd and the 27th. The commission can go up to 20%, by one point a day at most." },
    ],
    questions: [
      {
        question: "Can I count on the monthly payout?",
        answer: "No. It's a gift from the operator, not something the chain guards, and the terms or the amount can change at any time. Ask what applies now before it plays any part in your choice.",
      },
      {
        question: "What else is on the channel?",
        // cadence-pressure-guard:allow — says what we didn't check, asks nothing of the reader
        answer: "It also gives opinions on what coins may be worth, and it points to a money exchange it works with. We haven't checked either, and neither has anything to do with how well the validator works.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/westaking-cosmos-tfc9y5",
    operatorAddress: "cosmosvaloper1ptyzewnns2kn37ewtmv6ppsvhdnmeapvtfc9y5",
    name: "WeStaking",
    shortName: "WeStaking",
    written: "28 December 2026",
    changed: "2026-12-30",
    title: "WeStaking: Cosmos Hub validator commission and rank",
    description: "Cosmos Hub comes first on WeStaking's list of networks, in the order it joined them. See what its site still promises from 2023.",
    paragraphs: [
      { text: "Cosmos Hub is where WeStaking started: it's first on the site's list of networks, which goes by the order it joined them. That list also shows the networks it has left." },
      { text: "Not everything on the site is current. A public access point for Cosmos Hub is still promised \"after the v12 upgrade\", and that software came out in August 2023. On this network, WeStaking keeps itself on a short leash. The commission stops at 20%, by one point a day at most, while on Akash it could go to 100%. The site links to this validator, ending in tfc9y5." },
    ],
    questions: [
      {
        question: "Does it matter to me that the access point never came?",
        answer: "Not for staking. It's meant for people who write software. It does tell you that the site isn't the place to look for the latest news.",
      },
    ],
    links: [
      { lead: "Also run by WeStaking: ", links: [{ href: "/v/westaking-akash-hd9z3n", text: "Akash" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/inter-blockchain-services-cosmos-a06z55",
    operatorAddress: "cosmosvaloper188l6kl0k9dujfd9y3la6w5ykvxzechd8a06z55",
    name: "Inter Blockchain Services",
    shortName: "IBS",
    written: "28 December 2026",
    changed: "2026-12-30",
    title: "IBS: Cosmos Hub validator commission and rank",
    description: "Inter Blockchain Services tells you what its commission pays for on Cosmos Hub. See what that is, and when it adds your rewards to your stake.",
    paragraphs: [
      { text: "Inter Blockchain Services, or IBS, says what its commission is for. Part of it pays the fees for its relayers, the programs that carry coins from Cosmos Hub to other networks and back. Those programs have to pay a fee for each message they deliver." },
      { text: "Its site has a page for Cosmos Hub, with a short explanation of the network and free tools for people who run their own computers on it. That page links to this validator, ending in a06z55. The commission can go up to 20%, by one point a day at most." },
    ],
    questions: [
      {
        question: "When does IBS add my rewards to my stake?",
        answer: "Once a day, if you allow it in the REStake app. On 28 December 2026 we could see it on the chain at 11:00 UTC, as on the days before.",
      },
    ],
    links: [
      { lead: "Also run by IBS: ", links: [{ href: "/v/inter-blockchain-services-dungeon-q5k9vd", text: "Dungeon Chain" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/expedition-cosmos-9lx0ug",
    operatorAddress: "cosmosvaloper1nkkdef4flw8s3jxnmdyqnr7rwgfpw2kv9lx0ug",
    name: "Expedition",
    shortName: "Expedition",
    written: "28 December 2026",
    changed: "2027-01-01",
    title: "Expedition: Cosmos Hub validator commission and rank",
    description: "Expedition is an NFT community that runs its own validator. See what the group does, where its 1,111 NFTs live, and its commission on Cosmos Hub.",
    paragraphs: [
      { text: "Expedition is a group of people first and a validator second. It came together in spring 2024 around collecting digital art, and it says it has hosted more than 100 live talks since. Its own collection of 1,111 NFTs was made on Stargaze. Today it lives on Cosmos Hub, the network this validator helps to run." },
      { text: "The commission can't go above 10%, and it can rise by one point a day at most. The Restake button on its website leads to this address, ending in 9lx0ug." },
    ],
    questions: [
      {
        question: "Do I need an Expedition NFT to stake here?",
        answer: "No. Anyone with ATOM can stake with this validator. If the same wallet holds one of the NFTs, the group says it gives back part of the commission each month, once that adds up to a minimum amount. It calls this FeeShare, and it can change the terms.",
      },
      {
        question: "Can Expedition add my rewards to my stake?",
        answer: "Yes, if you allow it in the REStake app. It did so every day in the week before 28 December 2026.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/validarios-cosmos-5xmu38",
    operatorAddress: "cosmosvaloper17dwgf5384udeuaypmyvveyvesu5y4yxu5xmu38",
    name: "VALIDARIOS",
    shortName: "VALIDARIOS",
    written: "28 December 2026",
    changed: "2026-12-30",
    title: "VALIDARIOS: Cosmos Hub validator commission and rank",
    description: "VALIDARIOS says it gives 10% of its profit to people in need in Ukraine each month. See where it promises to report on that, and what it charges.",
    paragraphs: [
      { text: "VALIDARIOS says it gives a tenth of its profit each month to people in Ukraine who need help. It promises to report on that in its Telegram channel. The page for news and reports on its own site was empty on 28 December 2026, and we found no link to that channel. So we can't tell you how much has been given." },
      { text: "The gift comes out of what the operator earns, not out of your stake. The commission can go up to 20%, by one point a day at most. The site links to this validator, ending in 5xmu38." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 3 February 2026. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "Does staking here cost me more because of the donations?",
        answer: "No. You pay the commission, {commission} at the moment, and nothing on top. What the operator does with its share is its own choice.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/interstellar-🍸-cosmos-f7v9xh",
    operatorAddress: "cosmosvaloper1nz3c4q40j8jyvg2hcljkwhe69872mnllf7v9xh",
    name: "Interstellar 🍸",
    shortName: "Interstellar",
    written: "28 December 2026",
    changed: "2026-12-30",
    title: "Interstellar: Cosmos Hub validator commission and rank",
    description: "Interstellar is an investor that also runs a validator, and says it only invests its own money. See what that tells you, and what it doesn't.",
    paragraphs: [
      { text: "Interstellar is an investment firm that also runs a validator. It says it puts its own money into young projects and doesn't mention investing for others. That's most of what there is to read: the whole site is three sentences, and the last one asks you to write to it on X." },
      { text: "The commission can't go above 10%, and it can rise by one point a day at most. The site doesn't show the validator's address, which ends in f7v9xh." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 15 December 2025.",
    questions: [
      {
        question: "Does Interstellar invest my ATOM if I stake here?",
        answer: "No. Staked ATOM stays in your wallet's name on the chain, and a validator can't spend it or move it.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/stakeflow-cosmos-2qmyna",
    operatorAddress: "cosmosvaloper1wdrypwex63geqswmcy5qynv4w3z3dyef2qmyna",
    name: "Stakeflow",
    shortName: "Stakeflow",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Stakeflow: Cosmos Hub validator commission and rank",
    description: "Stakeflow has an explorer where you can follow your stake. See why you shouldn't count on it to add your ATOM rewards, and what you can do yourself.",
    paragraphs: [
      { text: "Stakeflow makes an explorer, stakeflow.io, where you can follow your stake on Cosmos Hub and other networks. The commission here can go up to 20%, by one point a day at most, and was last set in June 2026. Its site names this validator, ending in 2qmyna." },
      { text: "Don't count on Stakeflow to add your ATOM rewards to your stake for you. Its site has a REStake link for that on Cosmos Hub, but we found no sign of the service running between the end of September and 28 December 2026. You can still claim your rewards and stake them yourself." },
    ],
    questions: [
      {
        question: "Do I lose rewards if nobody adds them to my stake?",
        answer: "No. They wait for you until you claim them. They just don't earn anything themselves until you stake them too.",
      },
    ],
    links: [
      { lead: "Also run by Stakeflow: ", links: [{ href: "/v/stakeflow-juno-k7uvng", text: "Juno" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/easy-2-stake-cosmos-9fgg8c",
    operatorAddress: "cosmosvaloper1e0plfg475phrsvrlzw8gwppeva0zk5yg9fgg8c",
    name: "Easy 2 Stake",
    shortName: "Easy 2 Stake",
    written: "28 December 2026",
    changed: "2026-12-30",
    title: "Easy 2 Stake: Cosmos Hub validator commission and rank",
    description: "Easy 2 Stake has a step-by-step guide to staking ATOM with Keplr. See what's out of date on that page, and its commission limits on Cosmos Hub.",
    paragraphs: [
      { text: "If you've never staked before, Easy 2 Stake's Cosmos page takes you through it one step at a time, from installing the Keplr wallet to choosing a validator. The page is old, though. The figures at the top no longer fit, such as how much ATOM is staked, and Keplr's screens may look different by now." },
      { text: "The page has a button that copies this validator's address, which ends in 9fgg8c, so you can find it in your wallet. On Cosmos Hub, the commission can go up to 30%, by five points a day at most. It was last set in February 2023." },
    ],
    questions: [
      {
        question: "The guide asks me to create a wallet. What should I watch out for?",
        answer: "Keplr shows you a recovery phrase when you create an account. Write it down on paper and never give it to anyone, including a validator. No one needs it to help you stake.",
      },
    ],
    links: [
      { lead: "Also run by Easy 2 Stake: ", links: [{ href: "/v/easy-2-stake-akash-z5c24a", text: "Akash" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/freshstaking-cosmos-kfg0gh",
    operatorAddress: "cosmosvaloper17h2x3j7u44qkrq0sk8ul0r2qr440rwgjkfg0gh",
    name: "FreshSTAKING",
    shortName: "FreshSTAKING",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "FreshSTAKING: Cosmos Hub validator commission and rank",
    description: "FreshSTAKING used to be called FreshATOMS, and its website is now a single picture. See what we could still find out about this validator.",
    paragraphs: [
      { text: "FreshSTAKING went by the name FreshATOMS before, and Trust Wallet's public list still has it that way, with the same address, ending in kfg0gh. The website has become a single picture of the logo. It even asks search engines to stay away." },
      { text: "So the profile on the chain is all it tells you. That says it has been running since 2019, on its own machines in a data centre, with the signing key kept in a separate device. We can't check any of that from outside. The commission can go up to 20%, by one point a day at most. The list of REStake says that it adds your rewards to your stake once a day, but we didn't find it doing that even once between the end of September and 31 December 2026." },
    ],
    questions: [
      {
        question: "Can FreshSTAKING add my rewards to my stake?",
        answer: "Not as far as we can see. The account it uses for that only sent four votes between the end of September and 31 December 2026. You can claim your rewards and stake them yourself.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/irisnet-cosmos-s4y3em",
    operatorAddress: "cosmosvaloper1ssm0d433seakyak8kcf93yefhknjleeds4y3em",
    name: "IRISNET",
    shortName: "IRISNET",
    written: "28 December 2026",
    changed: "2027-01-01",
    title: "IRISNET: Cosmos Hub validator commission and rank",
    description: "IRISNET's validator carries the name of another blockchain, the IRIS network. See why the link on its record doesn't work, and what it charges.",
    paragraphs: [
      { text: "IRISNET is also the name of a blockchain of its own. The IRIS network was built to connect business systems with networks like Cosmos Hub, and it still runs: it made new blocks on 28 December 2026. The validator here describes itself in much the same way." },
      { text: "The link on its record doesn't help you check that, though. It leads to a page that no longer exists. The IRIS network has its own site, irisnet.org, and the Delegate button for Cosmos Hub there leads to this address. It ends in s4y3em. The commission can go up to 100%, by two points a day at most, and was last set in February 2023." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 9 September 2026. It also shows two stake cuts, each of 0.01%.",
    questions: [
      {
        question: "Can I stake IRIS here?",
        answer: "No, only ATOM. IRIS, the coin of the IRIS network, is staked with validators on that network.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/blockscape-cosmos-kyhe4p",
    operatorAddress: "cosmosvaloper13x77yexvf6qexfjg9czp6jhpv7vpjdwwkyhe4p",
    name: "blockscape",
    shortName: "blockscape",
    written: "28 December 2026",
    changed: "2027-01-01",
    title: "blockscape: Cosmos Hub validator commission and rank",
    description: "blockscape's Cosmos Hub profile is a warning about losses, not an advert. See what it means for you and which company runs the validator.",
    paragraphs: [
      { text: "blockscape's profile doesn't advertise anything. It's a warning: by staking here, you confirm that you know about the risk of stake cuts, and that Blockscape Finance AG isn't liable if you lose something. Few profiles say it this plainly, but the risk is the same with the others." },
      { text: "Behind it is a company in Switzerland and Germany that says it has run validators since 2018. Its home page is mainly about Ethereum, but its terms of service describe its Cosmos validator and the same risk. The code of its staking app names this address, ending in kyhe4p, for Cosmos Hub. The commission can go up to 20%, by one point a day at most, and was last set in February 2022." },
    ],
    questions: [
      {
        question: "How much could I lose through a stake cut?",
        answer: "On Cosmos Hub, 0.01% each time a validator is offline too long, and 5% if it signs two versions of the same block. The cut takes the same share from everyone who stakes with it. This validator's record shows no cuts.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/crowdcontrol-cosmos-4ve0yy",
    operatorAddress: "cosmosvaloper1x3mkgqpshvpq87d33ndsleu7gd7w47dl4ve0yy",
    name: "CrowdControl",
    shortName: "CrowdControl",
    written: "28 December 2026",
    changed: "2026-12-30",
    title: "CrowdControl: Cosmos Hub validator commission and rank",
    description: "CrowdControl is a card game whose players vote on how it develops. See how far along it is, and what its Cosmos Hub validator has to do with it.",
    paragraphs: [
      { text: "CrowdControl is a card game whose players vote on how it develops. It runs on a blockchain of its own. On 28 December 2026 that was still a test network, but it was running, and the team had worked on the code that same month." },
      { text: "The project calls itself a decentralized organization, not a company. Its profile on Cosmos Hub adds that it isn't liable if you lose stake here. The commission can't go above 10%, and it can rise by up to five points a day. We didn't find this address, ending in 4ve0yy, on the game's site." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 2 June 2025.",
    questions: [
      {
        question: "Do I need to stake here to play?",
        answer: "No. The two are separate. The game's test network has coins of its own, and they're not ATOM.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/snow-fall-cosmos-xuw25q",
    operatorAddress: "cosmosvaloper1y3pjm65prcek6gn7n0k488r9f594ednuxuw25q",
    name: "Snow Fall",
    shortName: "Snow Fall",
    written: "28 December 2026",
    changed: "2027-01-01",
    title: "Snow Fall: Cosmos Hub validator commission and rank",
    description: "Snow Fall writes about Cosmos Hub, Akash and other networks in English and French. See what else its two founders do, and what they charge.",
    paragraphs: [
      { text: "Snow Fall keeps a busy blog in English and French. Its Chronicles tell you what's new on networks such as Cosmos Hub, Akash, Flux and Avalanche. Other posts follow how coins do on the market, which says nothing about how well a validator works." },
      { text: "Two founders run it. Besides staking, they look after computers for people who want to take part in a network without doing the technical work themselves. The commission can't go above 10%, but it can rise by up to five points a day. The code of its staking app names this address, ending in xuw25q, for Cosmos Hub. Claim your ATOM rewards yourself: REStake lists Snow Fall as adding them to your stake, but from the end of September to 31 December 2026 we saw no sign of that." },
    ],
    questions: [
      {
        question: "Does Snow Fall add my rewards to my stake?",
        answer: "It's on REStake's list for that, but we found no sign of it running on Cosmos Hub between the end of September and 28 December 2026.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/atomic-power-node-cosmos-2aseys",
    operatorAddress: "cosmosvaloper14l0fp639yudfl46zauvv8rkzjgd4u0zk2aseys",
    name: "DPOSelect",
    shortName: "DPOSelect",
    written: "28 December 2026",
    changed: "2026-12-30",
    title: "DPOSelect: Cosmos Hub validator commission and rank",
    description: "DPOSelect has had at least three names on Cosmos Hub. See which ones, what its fifteen stake cuts add up to, and how its commission can move.",
    paragraphs: [
      { text: "DPOSelect has gone by other names. The web address of this page still says \"atomic-power-node\", and Trust Wallet's public list has the same validator as ATEAM. If you staked with one of those, this is where your ATOM is. The address, ending in 2aseys, is the part that never changes." },
      { text: "Its blog is in Korean and used to cover Cosmos news, but the newest post is from November 2023. The commission can go to 100% in a single step, and it was last changed on 17 November 2026." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 2 December 2026. It also shows fifteen stake cuts, each of 0.01%.",
    questions: [
      {
        question: "What do fifteen stake cuts add up to?",
        answer: "About 0.15%, or 1.5 ATOM for someone who had 1,000 ATOM here through all of them. The bigger loss is often the rewards you miss while a validator is out.",
        needsRecord: true,
      },
      {
        question: "Its profile says it will help my ATOM grow. Is that a promise?",
        answer: "No validator can promise that. Rewards depend on the network, on the commission and on how reliably the validator works.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/bonynode💚-cosmos-zsyh4e",
    operatorAddress: "cosmosvaloper13nwzm5dfd26ue74jr6sc39gyn3qze0rjzsyh4e",
    name: "BonyNode💚",
    shortName: "BonyNode",
    written: "28 December 2026",
    changed: "2026-12-30",
    title: "BonyNode: Cosmos Hub validator commission and rank",
    description: "BonyNode's own site says where its validators are out and earn nothing. See what it says about Cosmos Hub, and how far its commission can go.",
    paragraphs: [
      { text: "BonyNode tells you where its validators aren't working. On 28 December 2026, its page with staking links said that the one on Osmosis was out, with \"no rewards until it returns\", and that the one on Lava was locked out. You rarely see that on an operator's own page." },
      { text: "For Cosmos Hub, the page is less help: its link opens a list of the whole network, not this validator. Look for the address ending in zsyh4e. The team began with mining in 2017 and has run validators since 2022, it says. The commission can go up to 20%, by one point a day at most." },
    ],
    questions: [
      {
        question: "In which languages can I read BonyNode's site?",
        answer: "Eight: English, Ukrainian, Spanish, Chinese, Turkish, German, Arabic and Russian.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/red-lion-cosmos-yjsle0",
    operatorAddress: "cosmosvaloper1red54x4vu6ncz4hq8jw72z2u6he7fkzlyjsle0",
    name: "Red Lion | Daily autocompound via REStake",
    shortName: "Red Lion",
    written: "28 December 2026",
    changed: "2026-12-30",
    title: "Red Lion: Cosmos Hub validator commission and rank",
    description: "Red Lion is new on Cosmos Hub and offers more than staking, such as its own token for staked ATOM. See how that differs from plain staking.",
    paragraphs: [
      { text: "Red Lion is a newcomer that builds on Cosmos Hub as well as validating there. Its commission was first set on 20 November 2026. It has made its own token for staked ATOM, called liATOM, along with programs for lending and swapping, and it has put the code online for anyone to check." },
      { text: "Staking with the validator is a separate thing, and you don't need any of those programs for it. If you allow it in REStake, Red Lion adds your rewards to your stake once a day, and the chain shows that it does. The commission can go up to 20%, by one point a day at most. The address ends in yjsle0." },
    ],
    questions: [
      {
        question: "What's the difference between staking here and liATOM?",
        // cadence-pressure-guard:allow — says what we didn't check, asks nothing of the reader
        answer: "If you stake, your ATOM stays with the chain in your name. With liATOM, you hand it to a program and get a token for it, so you also rely on that program having no mistakes. Red Lion calls it a limited launch. We haven't checked the code.",
      },
      {
        question: "Does Red Lion say how it votes?",
        answer: "It says it votes on every Cosmos Hub proposal and explains why in public. Its site doesn't show those explanations, so ask where to find them.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/vido-info-cosmos-z9v02v",
    operatorAddress: "cosmosvaloper19j2hd230c3hw6ds843yu8akc0xgvdvyuz9v02v",
    name: "vido.info",
    shortName: "vido.info",
    written: "28 December 2026",
    changed: "2026-12-30",
    title: "vido.info: Cosmos Hub validator commission and rank",
    description: "vido.info also delivers outside data to blockchain apps and helps firms run their own computers. See what that means for ATOM staked here.",
    paragraphs: [
      { text: "vido.info does more than validate. It also brings data from the outside world to apps on a blockchain, which can't look anything up by themselves. And it advises firms on running their computers with open software, so they don't depend on a single supplier." },
      { text: "Its page with validators names Cosmos next to a handful of other networks, such as Polygon and Radix. It doesn't give an address, so go by the last six characters: z9v02v. The commission can go up to 20%, by one point a day at most, and was last set in September 2023." },
    ],
    questions: [
      {
        question: "Does the data service affect my stake?",
        answer: "Not directly. It's separate work on other networks. What counts for your ATOM is how well this validator runs and what commission it takes.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/bitszn-valopers-com-cosmos-00x4dq",
    operatorAddress: "cosmosvaloper1qa6x6sl9lsw9neceqccndwnnnm50ldq800x4dq",
    name: "bitszn | valopers.com",
    shortName: "bitszn",
    written: "28 December 2026",
    changed: "2027-01-01",
    title: "bitszn: Cosmos Hub validator commission and rank",
    description: "bitszn builds Valopers, a site for looking up validators on dozens of networks. See why its Cosmos Hub commission can't rise any further.",
    paragraphs: [
      { text: "bitszn's commission can't rise. When we checked on 28 December 2026 it took 10%, and 10% is the ceiling it set for itself in 2022. The chain doesn't let anyone raise that later." },
      { text: "The second name on its record, valopers.com, is its own explorer: a site where you can look up validators and networks. bitszn also made a dashboard for people who stake on Starknet. Its site mentions a \"slash fund\" for losses, but gives no rules and no amount. The code of Valopers names this address, ending in 00x4dq, as bitszn's own validator." },
    ],
    questions: [
      {
        question: "Would the slash fund pay me back after a stake cut?",
        answer: "We can't tell. The site only has one line about it. If it matters to you, ask bitszn what it covers, and get the answer before you stake.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/stakeup-cosmos-4hm06u",
    operatorAddress: "cosmosvaloper1ljunhq7dvwctqn40wv55t52562endx3p4hm06u",
    name: "StakeUp",
    shortName: "StakeUp",
    written: "28 December 2026",
    changed: "2026-12-30",
    title: "StakeUp: Cosmos Hub validator commission and rank",
    description: "StakeUp also offers to run validators for others, under their name. See when it came to Cosmos Hub and how far its commission can go.",
    paragraphs: [
      { text: "StakeUp also works behind the scenes. It offers to run validators for foundations and funds under their name, on computers set aside for them. The one on this page carries StakeUp's own name." },
      { text: "It's a recent arrival on Cosmos Hub, with a commission that dates from 12 September 2026. The team says it has done this work since 2021, and ECO Stake's public list still has it under another name, landeros. The commission can go a long way: up to 50%, by five points a day. StakeUp's site links to this validator, ending in 4hm06u." },
    ],
    questions: [
      {
        question: "How can I tell who really runs a validator?",
        answer: "Often you can't, if it's run under somebody else's name. Look for the address on the site of the company it claims to be from. The one here is on StakeUp's own site.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/perfect-nodes-cosmos-hhfjsl",
    operatorAddress: "cosmosvaloper1adeutltcyma2zxdlls87e5cvnk0ze6rvhhfjsl",
    name: "Perfect-nodes",
    shortName: "Perfect-nodes",
    written: "28 December 2026",
    changed: "2026-12-30",
    title: "Perfect-nodes: Cosmos Hub validator commission and rank",
    description: "Perfect-nodes offers \"individual terms\" by email, but Cosmos Hub charges everyone the same commission. See what that offer can mean.",
    paragraphs: [
      { text: "Next to each network on its site, Perfect-nodes has a button for \"individual terms\" by email. On Cosmos Hub, a validator can't give one person a lower commission: the chain takes the same rate from everyone. Any special deal would have to be a payment outside the chain, and you'd have to trust that it comes." },
      { text: "The rest of the site is easy to read and explains briefly what each of its 14 networks is for. Its Cosmos link leads to this validator, ending in hhfjsl. The commission can go up to 50%, by five points a day at most." },
    ],
    questions: [
      {
        question: "Should I send my wallet's details to get such terms?",
        answer: "Your public address is enough for anyone to see what you stake. Never send a recovery phrase or a private key, whoever asks.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/nodiums-cosmos-3xa8a3",
    operatorAddress: "cosmosvaloper15p76pjzkgk8hd5klsns5d6fm6ajc0jh93xa8a3",
    name: "Nodiums",
    shortName: "Nodiums",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Nodiums: Cosmos Hub validator commission and rank",
    description: "Nodiums names Solana, Axelar and Ethereum on its site. See why we couldn't confirm its Cosmos Hub validator, and how far its commission can go.",
    paragraphs: [
      { text: "Nodiums names three networks on its website, Solana, Axelar and Ethereum, and says more may follow. The commission here was last set on 28 July 2026. It can go up to 50%, and it can rise by ten points a day, which is faster than most." },
      { text: "The site doesn't mention this validator. So the only link between the site and this address, ending in 3xa8a3, is the record on the chain, and an operator fills that in itself. The profile promises \"slash protection\". On the site that means careful work, and nothing is said about paying people back." },
    ],
    questions: [
      {
        question: "What could \"slash protection\" mean?",
        answer: "On Nodiums' site it means careful work, such as how it guards its keys and makes changes. It says nothing about paying people back after a stake cut.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/endorphine-stake-cosmos-xsxfey",
    operatorAddress: "cosmosvaloper17jjpph2utt7eq3wjw9097hjgelmn9j4wxsxfey",
    name: "Endorphine Stake",
    shortName: "Endorphine Stake",
    written: "28 December 2026",
    changed: "2026-12-30",
    title: "Endorphine Stake: Cosmos Hub validator commission and rank",
    description: "Endorphine Stake started in 2024 and dreams of its own data centre. See what its site leaves out about Cosmos Hub, and what its record shows.",
    paragraphs: [
      { text: "Endorphine Stake started in 2024 and says openly that a data centre of its own is still a dream. The name comes from endorphins, the body's own painkillers. The site jokes that you get them from staking." },
      { text: "It lists 19 networks, but Cosmos Hub isn't one of them, so we couldn't confirm this address, ending in xsxfey, there. It also names an \"insurance fund\" without saying what it covers. The commission can go up to 20%, by up to five points a day." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 9 September 2026. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "Why were so many validators locked out on 9 September 2026?",
        answer: "Several of the validators we've written about were cut that day, all for being offline too long. We don't know what went wrong at each of them. This one was active again on 28 December 2026.",
        needsRecord: true,
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
];
