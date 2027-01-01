/**
 * The seventeenth list of validator introductions: twenty more for Solana,
 * approved by the project owner (2027-01-01). The rules, and what each field means, are in
 * `introductions.ts`, which joins the lists. Import them from there.
 */

import type { ValidatorIntroductionEntry } from "@/lib/validators/introductions";

export const VALIDATOR_INTRODUCTIONS_17: readonly ValidatorIntroductionEntry[] = [
  {
    path: "/v/blue2k-xr98-solana-cixr98",
    operatorAddress: "BLUE2Kp8gexWu6MPSBYuZepSx43gLMkAG5XCFdCiXR98",
    name: "Bluestone 💙",
    shortName: "Bluestone",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Bluestone: Solana validator commission and rank",
    description: "Bluestone is a Solana validator that warns people about NFT scams. Its website promises no fee, but the network shows a high one. See both.",
    paragraphs: [
      { text: "Bluestone has a good warning for everyone who holds SOL: if somebody sends you an NFT with an offer, it's always a scam, so never connect your wallet to it. The Solana validator runs in Europe and keeps its keys away from the internet, by its own account." },
      { text: "On 1 January 2027, its website still offered \"A No Fee staking service\". The network shows something else. Since 8 June 2026, Bluestone has taken 90% of the new SOL, so of every 10 SOL in rewards, 9 go to the validator. Since 2 November 2026, it has also kept all of the tips that traders pay to go first. It had taken 90% of the tips once before, from December 2023 to October 2024. The vote address on its site ends in MaDghV." },
    ],
    questions: [
      {
        question: "Was staking with Bluestone ever free?",
        answer: "Yes. From October 2024 until June 2026, it took nothing from the new SOL and nothing from the tips.",
      },
      {
        question: "How long does unstaking SOL take?",
        answer: "It ends with the epoch, and an epoch on Solana lasts a bit more than a day. Your SOL stays yours the whole time: a validator can't spend it or hold on to it.",
      },
    ],
    links: [
      { lead: "Solana and other chains: ", links: [{ href: "/unstaking-times", text: "Unstaking times on 12 chains, side by side" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/5essvp-4drn-solana-lr4drn",
    operatorAddress: "5essVpBYvocZkQnkrWsMDfRPwtp4BeihJRaweKLR4dRn",
    name: "Certora Validator",
    shortName: "Certora",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Certora: Solana validator commission and rank",
    description: "Certora checks the code of crypto apps such as Jito and Aave, and it also runs a Solana validator. See how it watches over it and what it takes.",
    paragraphs: [
      { text: "The company behind this Solana validator finds mistakes in other people's code for a living. Since 2018, Certora has checked crypto projects such as Jito, Aave and Lido. Its engineers also wrote openly about running the validator: they built their own tools to watch over it, with fewer than 1,000 lines of code, to keep things simple." },
      { text: "The validator joined Solana at the end of 2025. From July to December 2026, it was offline for more than three and a half hours in all, in many short pieces. On 1 January 2027, it took 5% of the new SOL and 8% of the tips that traders pay to go first. Certora's article about the start links to the identity address, ending in LR4dRn. The vote address ends in z5SdDw." },
    ],
    questions: [
      {
        question: "Does Certora check Solana apps too?",
        answer: "Yes. By its own account, it has worked for Jito, Squads, Jupiter Lend and Manifest, which all run on Solana. A check like that can find mistakes, but it can't prove that an app has none left.",
      },
    ],
    links: [
      { lead: "What can go wrong: ", links: [{ href: "/staking-risks", text: "Can you lose crypto by staking?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/g2tbeh-6kfh-solana-8b6kfh",
    operatorAddress: "G2TBEh2ahNGS9tGnuBNyDduNjyfUtGhMcssgRb8b6KfH",
    name: "AG 0% fee + ALL MEV profit share",
    shortName: "AG",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "AG: Solana validator commission and rank",
    description: "AG runs a Solana validator and promises a month's notice before its fee changes. See what else it runs, and why another website warns about it.",
    paragraphs: [
      { text: "AG gives people who stake SOL a clear promise: if its fee ever changes, it will say so at least a month ahead. You can also see how its website has changed since 2020, because every version is public on GitHub. The same operator also has a validator on Kusama, another network." },
      // cadence-pressure-guard:allow — says what we didn't check, asks nothing of the reader
      { text: "There's a warning to know about. On 1 January 2027, Stakewiz, a site that compares Solana validators, said that AG has been identified as taking part in harmful trading such as sandwiching. We haven't checked that ourselves. That day, AG took nothing from the new SOL and nothing from the tips that traders pay to go first. It has taken a share of the tips before, though: 8% from February to August 2023, and 10% for two days in November 2024. We found no notice of either on its website. The vote address on its site ends in bwSEXK." },
    ],
    questions: [
      {
        question: "What does sandwiching mean on Solana?",
        answer: "Somebody sees your trade coming, buys just before you and sells right after you. You pay a bit more, and they keep the difference. It hurts people who trade. It doesn't take anything from your stake.",
      },
    ],
    links: [
      { lead: "Before you click: ", links: [{ href: "/what-your-wallet-asks", text: "What is your wallet asking you to agree to?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/43am3p-xew2-solana-qzxew2",
    operatorAddress: "43Am3PKFeo9cACpqYL5Sk95rpVdxLw3Mc22PqRqZXEW2",
    name: "Titan Analytics",
    shortName: "Titan Analytics",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Titan Analytics: Solana validator commission and rank",
    description: "The programmer behind Titan Analytics runs a Solana validator and plans tools for players of Star Atlas. See what's ready and what it takes.",
    paragraphs: [
      { text: "Titan Analytics is a Solana validator with a soft spot for games. Its founder was the lead programmer of another validator, Crypto Cogent. Now there are plans for tools around Star Atlas, a space game on Solana: compare ships and put a crew together." },
      { text: "On 1 January 2027, the website still marked these tools as coming soon. For a few weeks in the spring of 2024, the validator kept all of the tips that traders pay to go first. On 1 January 2027, it took 5% of the new SOL and 10% of the tips. Its website links to the vote address ending in jsPh81." },
    ],
    questions: [
      {
        question: "Has Titan Analytics changed its Solana commission?",
        answer: "Yes. It took nothing from the new SOL until 27 November 2025, and 5% since then. It also left all of the tips to its stakers from August 2025 until September 2026.",
      },
    ],
    links: [
      { lead: "New to this? ", links: [{ href: "/what-is-a-validator", text: "What is a validator?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/3s97yj-qpw5-solana-vrqpw5",
    operatorAddress: "3s97yjq2MhoPVPC3U9VeE3Z5S643Pweovg88ysvrQPw5",
    name: "Starke Finance",
    shortName: "Starke Finance",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Starke Finance: Solana validator commission and rank",
    description: "Starke Finance runs a Solana validator and publishes free reports on how evenly stake is spread. See what one of them found and what it takes.",
    paragraphs: [
      { text: "How many validators would it take to stop Solana? Starke Finance worked it out in its report for September 2026: 18, if they all acted together. The report is free to read and looks at 23 figures, from the biggest validators to the cities and countries where the stake sits." },
      { text: "Starke is a team of five in five countries, based in California. It started in 2022 in a program for new Solana validators. The validator helps to pay for its main business, a platform for managed funds. You don't need that platform to stake SOL here. On 1 January 2027, the validator took nothing from the new SOL and nothing from the tips that traders pay to go first. Its website shows the identity address, ending in vrQPw5. The vote address ends in zURxuj." },
    ],
    questions: [
      {
        question: "Do I need rkSOL to stake with Starke Finance?",
        answer: "No. rkSOL is Starke's own token for staked SOL, and it's one of two ways. You can also stake your SOL directly. Then there's no extra token or program in between, and only you can take the SOL out.",
      },
    ],
    links: [
      { lead: "Start here: ", links: [{ href: "/what-is-staking", text: "What is staking?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/novaeu-arzn-solana-ctarzn",
    operatorAddress: "novaeuhY2JH2WHhc9KVTHDx2cyJZdXJC6faf4CtARZn",
    name: "Nova Consortium",
    shortName: "Nova Consortium",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Nova Consortium: Solana validator commission and rank",
    description: "Nova Consortium builds open tools that help people run Solana validators and look them up. See what they do and what its own validator takes.",
    paragraphs: [
      { text: "Nova Consortium runs a Solana validator and builds tools that help others run theirs. On one website, you can look up any Solana validator and see its income, its stake and the turns it missed. Small helper programs on Discord and Telegram send an operator a message when something goes wrong." },
      { text: "It also collects data about Monad, another blockchain, and gives it away on GitHub. Its Solana validator has been on the main network since June 2025. Its share of the tips that traders pay to go first has changed eight times since November 2025, between 0% and 10%. On 1 January 2027, it took 5% of the new SOL and nothing from the tips. Its own lookup tool shows the vote address, ending in EbwQxz." },
    ],
    questions: [
      {
        question: "What has Nova Consortium written about crypto?",
        answer: "A paper on how crypto communities make decisions. It takes the ideas of three thinkers, Locke, Rousseau and Hayek, and holds them up against several tokens. The authors say themselves that they only looked at a few.",
      },
    ],
    links: [
      { lead: "Still comparing? ", links: [{ href: "/how-to-choose-a-validator", text: "How to choose a validator" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/forb5u-6p7q-solana-ql6p7q",
    operatorAddress: "forb5u56XgvzxiKfRt4FVNFQKJrd2LWAfNCsCqL6P7q",
    name: "Forbole",
    shortName: "Forbole",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Forbole: Solana validator commission and rank",
    description: "Forbole runs a Solana validator and helps apps connect to blockchains. See what it does for Wormhole, when it was offline and what it takes.",
    paragraphs: [
      { text: "Forbole runs a Solana validator, and it also helps apps talk to blockchains. Developers use its service to look up data or send transactions without a computer of their own on each network. It supports Wormhole too, which connects blockchains with each other. The foundation behind Wormhole thanks the team for that on Forbole's website." },
      { text: "The validator had a long outage in 2026: from 30 November to 2 December, it was offline for more than 51 hours. With many short ones, that makes more than 57 hours from July to December. Stake earns nothing while a validator is offline. On 1 January 2027, it took 5% of the new SOL and 10% of the tips that traders pay to go first. Its staking page links to the vote address ending in ZhQ857." },
    ],
    questions: [
      {
        question: "Has Forbole raised its Solana commission?",
        answer: "Its share of the tips went up, from 8% to 10%, on 23 October 2026. Its share of the new SOL went the other way: down from 7% to 5% at the end of August 2024.",
      },
    ],
    links: [
      { lead: "Also listed under this name: Forbole on ", links: [{ href: "/v/forbole-akash-uzn073", text: "Akash" }, { href: "/v/forbole-cryptoorgchain-cekzqa", text: "Cronos POS" }, { href: "/v/forbole-cosmos-70ymmj", text: "Cosmos Hub" }] },
      { lead: "What can go wrong: ", links: [{ href: "/staking-risks", text: "Can you lose crypto by staking?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/foxyhj-9eak-solana-ps9eak",
    operatorAddress: "FoXyHJXdQGK2eHoTjSAzHq4hzxWdJvpGgyzrtPS9eAk",
    name: "Famous Foxes",
    shortName: "Famous Foxes",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Famous Foxes: Solana validator commission and rank",
    description: "Famous Foxes began as a collection of fox NFTs on Solana and now has a validator too. See which of its apps anyone can use and what it takes.",
    paragraphs: [
      { text: "What can grow out of a collection of fox pictures? In the case of Famous Foxes, a community with its own Solana validator and a whole set of apps. You don't need a fox to use them. You can swap NFTs with somebody, send several at once, or take back the permission you once gave an app to use your tokens." },
      { text: "The team has a good rule on its website: it never sends you a message first with a link to connect your wallet. Some of its other apps are games of chance. They have nothing to do with staking. On 1 January 2027, the validator took 5% of the new SOL and 10% of the tips that traders pay to go first. The vote address on its site ends in Ex5dmB." },
    ],
    questions: [
      {
        question: "Do I need a fox NFT to stake SOL with Famous Foxes?",
        answer: "No. Anyone with SOL can stake with any Solana validator. Staking a fox is something else: that earns FOXY, the project's own token, and not SOL.",
      },
    ],
    links: [
      { lead: "Before you click: ", links: [{ href: "/what-your-wallet-asks", text: "What is your wallet asking you to agree to?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/toshb4-exn2-solana-wiexn2",
    operatorAddress: "toshB4tPQTFfyd3VFz2tC3nmEFHVmiBMUpcxwWiexn2",
    name: "Toshi CSS",
    shortName: "Toshi CSS",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Toshi CSS: Solana validator commission and rank",
    description: "Toshi CSS helps beginners stake SOL, with one-minute videos and a phone number for questions. See how often its Solana validator was offline.",
    paragraphs: [
      { text: "New to crypto? Toshi CSS made Toshi Solana Staking for you, a website where you can stake SOL. Eighteen short videos, about a minute each, explain things like where your SOL goes when you stake it, and what can go wrong. If you get stuck, there's a phone number for help." },
      { text: "From July to December 2026, its validator was offline for more than 33 hours in all, spread over many days. The longest times were about 11 hours on 30 November, eight and a half hours on 14 September, almost three hours on 11 August and a bit more than an hour on 29 October. Stake earns nothing while a validator is offline. On 1 January 2027, it took nothing from the new SOL. There was no current figure for the tips that traders pay to go first. The last one, from November 2026, was 5%. Its website shows the identity address, ending in Wiexn2. The vote address ends in gNKdwJ." },
    ],
    questions: [
      {
        question: "Who has the key to my wallet at Toshi CSS?",
        answer: "If you bring your own wallet, only you. If Toshi makes one for you, it stores the key in scrambled form, and it takes your passphrase to open it. Toshi says it can't see either of them, so it can't help if you lose both the passphrase and your recovery phrase.",
      },
    ],
    links: [
      { lead: "First things first: ", links: [{ href: "/what-is-a-crypto-wallet", text: "What is a crypto wallet?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/3pfubj-bxuc-solana-9mbxuc",
    operatorAddress: "3Pfubj3ytkRxFAGwFb5vtacuZJUxko5Du39xie9MBXuC",
    name: "[NODERS]",
    shortName: "NODERS",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "NODERS: Solana validator commission and rank",
    description: "NODERS helps other people run validators, with guides and fresh copies of blockchain data. See what its own Solana validator takes from rewards.",
    paragraphs: [
      { text: "Setting up a validator takes patience, and NODERS makes it easier for others. For Celestia, for example, its free website has guides for the setup and for updates, and a new copy of the network's data every day, so a fresh computer doesn't have to collect it all from the start." },
      { text: "NODERS is a company with 14 employees and a Solana validator of its own. Its share of the new SOL has changed three times since August 2026, between 0% and 5%. On 1 January 2027, it took 5% of the new SOL and nothing from the tips that traders pay to go first. Its website links to the vote address ending in 8mR35z." },
    ],
    questions: [
      {
        question: "On which networks does NODERS run validators?",
        answer: "On more than 30, by its own account. Besides Solana, its homepage names NEAR, Sui, Monad, Polygon, Sei, Starknet and Berachain, among others.",
      },
    ],
    links: [
      { lead: "Also by NODERS: ", links: [{ href: "/v/noders-near-1near", text: "its validator on NEAR" }] },
      { lead: "New to this? ", links: [{ href: "/what-is-a-validator", text: "What is a validator?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/4qneka-x9su-solana-unx9su",
    operatorAddress: "4QNekaDqrLmUENqkVhGCJrgHziPxkX9kridbKwunx9su",
    name: "Stakeconomy 🚀 Jito MEV + Triton.One",
    shortName: "Stakeconomy",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Stakeconomy: Solana validator commission and rank",
    description: "Stakeconomy made a free dashboard that other Solana validators can use. See what it shows and what Stakeconomy's own validator takes from rewards.",
    paragraphs: [
      { text: "Stakeconomy built a dashboard for its own Solana validator and then opened it to everyone. It shows how a validator votes, what it earns and whether its server is coping. You can look without an account, and other operators can use the same code, which is public on GitHub." },
      { text: "The operator says it has more than 18 years of experience with computer systems that have to keep running. On 10 August 2026, its own validator was offline for about an hour. On 1 January 2027, it took 2% of the new SOL and 2% of the tips that traders pay to go first. The dashboard shows the vote address, ending in YVkkVt." },
    ],
    questions: [
      {
        question: "What does a 2% commission mean when I stake SOL?",
        answer: "Of every 100 SOL in rewards, 2 go to Stakeconomy and 98 to the people who stake with it. The SOL you staked isn't touched. Until the end of October 2025, Stakeconomy took nothing from the new SOL.",
      },
    ],
    links: [
      { lead: "Still comparing? ", links: [{ href: "/how-to-choose-a-validator", text: "How to choose a validator" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/9q16bb-m4k7-solana-jum4k7",
    operatorAddress: "9q16BB7WGmBxf1nJTdxH5zPnBUhtHqdqXqRFjSjuM4k7",
    name: "JDO Mainnet Validator",
    shortName: "JDO",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "JDO: Solana validator commission and rank",
    description: "JDO has been a Solana validator since the days of Tour de SOL, the tests before the start. See what else the company does and what it takes.",
    paragraphs: [
      { text: "JDO was there before Solana opened to everyone. The company behind it, JD-Ops, took part in the tests called Tour de SOL and says that its Solana validator began right after them. It still runs a second one on the test network, where new versions of the software are tried out." },
      { text: "By its own account, JD-Ops also has validators on Avalanche and Harmony, and it helps other companies run their computer systems. From 31 July to 24 August 2024, it kept all of the tips that traders pay to go first. On 1 January 2027, it took nothing from the tips and nothing from the new SOL. Its website shows the identity address, ending in juM4k7. The vote address ends in Y2pfxC." },
    ],
    questions: [
      {
        question: "Since when has JDO had no commission on Solana?",
        answer: "For the new SOL, since 30 October 2025. Before that, it took 5%, and 7% until August 2024. For the tips, since 22 January 2026.",
      },
    ],
    links: [
      { lead: "New to this? ", links: [{ href: "/what-is-a-validator", text: "What is a validator?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/ee8dx3-23w9-solana-iw23w9",
    operatorAddress: "Ee8dX3qtwrDRnxYK6NGQfmMeKT3Qpp2QZHpxiAiw23W9",
    name: "StakeNode777",
    shortName: "StakeNode777",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "StakeNode777: Solana validator commission and rank",
    description: "StakeNode777 has tried out more than a dozen new blockchains on their test networks and runs a Solana validator. See who it is and what it takes.",
    paragraphs: [
      { text: "Somebody has to try out a new blockchain before people trust it with real coins. StakeNode777 likes doing that. Its website lists more than a dozen test networks it has joined, among them those of Aptos, Sui and Aleo. It calls itself a small group of crypto enthusiasts." },
      { text: "For most of the time from April to August 2024, its Solana validator kept all of the tips that traders pay to go first. After that, its share moved up and down between 5% and 10%, until it reached zero in August 2025. On 1 January 2027, it took nothing from the new SOL and nothing from the tips. Its website links to the vote address ending in WD7yNh." },
    ],
    questions: [
      {
        question: "Can StakeNode777 help me stake other coins?",
        answer: "Maybe. If your coin isn't on its website, you can ask. The group says it can set up a server for a network you choose, so you can stake there. Its website doesn't name a cost.",
      },
    ],
    links: [
      { lead: "Start here: ", links: [{ href: "/what-is-staking", text: "What is staking?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/gridqz-1cad-solana-ld1cad",
    operatorAddress: "gridqZmeBcsUKT2Mv4M9YFHFN3tVLFb2TCtTcLD1cAd",
    name: "Grid Systems",
    shortName: "Grid Systems",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Grid Systems: Solana validator commission and rank",
    description: "Grid Systems runs a Solana validator in Singapore. See where its leaders worked before, why the place matters and what it takes from rewards.",
    paragraphs: [
      { text: "Grid Systems started in Singapore in 2024, with people who already knew Solana well. Its website says they have worked at Marinade, a service for staking SOL, and at Jupiter, where people swap tokens. It doesn't give their names." },
      { text: "Besides the validator, Grid Systems works on other projects around Solana and offers its help to new ones. From 27 May to 28 August 2024, it kept all of the tips that traders pay to go first. On 1 January 2027, it took 5% of the new SOL and nothing from the tips. Its website shows the identity address, ending in LD1cAd. The vote address ends in zmo7BM." },
    ],
    questions: [
      {
        question: "Why does it matter that the validator is in Singapore?",
        answer: "More than half of the SOL that's staked sits in just two cities, Frankfurt and Amsterdam, by the count of SONDA, a map of Solana's validators. Every validator elsewhere helps to spread the network out.",
      },
    ],
    links: [
      { lead: "Still comparing? ", links: [{ href: "/how-to-choose-a-validator", text: "How to choose a validator" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/ebk678-9rsv-solana-c89rsv",
    operatorAddress: "EBk678aQvc3cUkfGyoehfw21JQfJXjmWuBeopYc89RSV",
    name: "佛金疯 Solana Chinese Community",
    shortName: "Solana Chinese Community",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Solana Chinese Community: Solana validator commission and rank",
    description: "佛金疯, the validator of the Solana Chinese Community, explains who can reach its server. See how long it was offline and what it really takes.",
    paragraphs: [
      { text: "佛金疯 is the Solana validator of the Solana Chinese Community, and it says in plain words how it looks after its server. Only one person can log in, and all of its keys but one are kept offline. You can unstake at any time, it adds, and it never has access to your SOL." },
      { text: "The same page says that the commission is 0%. The network shows something else: 5% of the new SOL since 7 August 2025, and 10% of the tips that traders pay to go first. Both were still the same on 1 January 2027. From July to December 2026, the validator was offline for more than 27 hours in all: more than five and a half hours on 28 July, more than 13 and a half on 11 September, about an hour on 18 October and more than five and a half on 13 November. The rest was in short pieces. Stake earns nothing while a validator is offline. Its website links to the identity address ending in c89RSV. The vote address ends in jwKvSV." },
    ],
    questions: [
      {
        question: "Do I need to know Chinese to stake SOL with 佛金疯?",
        answer: "No. Its website is in English, and you stake from your own wallet, the same way as with any other Solana validator.",
      },
    ],
    links: [
      { lead: "What can go wrong: ", links: [{ href: "/staking-risks", text: "Can you lose crypto by staking?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/alpha6-1t7r-solana-tz1t7r",
    operatorAddress: "ALPHA6rdHZkx1om79xp47vX1iZXcbM3qfEwLyttZ1T7R",
    name: "Lifetime 0% fee + full MEV payout | Alphasearch",
    shortName: "Alphasearch",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Alphasearch: Solana validator commission and rank",
    description: "Alphasearch promises people who stake SOL no commission for life. See who is behind this Solana validator and whether it has kept its word so far.",
    paragraphs: [
      { text: "Alphasearch makes a rare promise to people who stake SOL: no commission for life, and that includes the tips that traders pay to go first. So far, it has kept it. The record shows no change since the validator started in early 2025, and on 1 January 2027, it still took nothing from the new SOL and nothing from the tips." },
      { text: "Alphasearch Capital is a company that trades crypto with its own money. It says that it doesn't take part in unfair trading such as sandwiching, where somebody trades just before and just after you at your cost. If its server fails, a second one in another data center is meant to take over within minutes. The vote address on its site ends in ShtFVT." },
    ],
    questions: [
      {
        question: "How can a Solana validator work without a commission?",
        answer: "It has other income. A validator also gets fees for the blocks it makes, and those don't come out of your rewards. Alphasearch also says that validators are an important part of its own systems.",
      },
    ],
    links: [
      { lead: "Still comparing? ", links: [{ href: "/how-to-choose-a-validator", text: "How to choose a validator" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/br1att-wub8-solana-eswub8",
    operatorAddress: "BR1aTt4ZZUCwWJDkSYf1hqkYJjo7Mb7Ar8iVTkeSwUB8",
    name: "Abacus",
    shortName: "Abacus",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Abacus: Solana validator commission and rank",
    description: "Abacus explains staking SOL to beginners, with a dictionary that runs from A to Z. See what it covers and what its Solana validator takes.",
    paragraphs: [
      { text: "Abacus wrote a small dictionary for people who are new to staking SOL. From A to Z, it explains words like epoch and stake account in a sentence or two, without jargon. There's a step-by-step guide as well. The team says it knows how confusing the first step can be, because it started there too." },
      { text: "Until August 2024, Abacus kept all of the tips that traders pay to go first. It took nothing from the new SOL from January 2025 until June 2026, and 10% of the tips from 31 October to 24 December 2026. On 1 January 2027, it took 5% of the new SOL and nothing from the tips. Its website links to the vote address ending in z8FnDF." },
    ],
    questions: [
      {
        question: "Do I have to connect my wallet to the Abacus website to stake?",
        answer: "No. That's one way, and its guide names another: open the staking part of your own wallet, look for Abacus in the list of validators and choose how much to stake.",
      },
    ],
    links: [
      { lead: "Protect your SOL: ", links: [{ href: "/keep-your-wallet-safe", text: "How to keep your crypto wallet safe" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/eydlxz-ukj4-solana-crukj4",
    operatorAddress: "EydLxzdWfD434DDxZYXkTcajvK5VKH7p6CofEDCRUkJ4",
    name: "Bernardo Beacon",
    shortName: "Bernardo Beacon",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Bernardo Beacon: Solana validator commission and rank",
    description: "Bernardo Beacon has a free tool that checks your staked SOL without a signature. See how it works and what its Solana validator takes.",
    paragraphs: [
      { text: "Is all of your staked SOL really earning? Bernardo Beacon has a free tool that tells you: the Stake Account Doctor. Type in a wallet address, and it shows which stake accounts earn, which sit idle and which need a look. There's nothing to sign, and it says it doesn't store the address." },
      { text: "By its own account, it's one of only a handful of validators in Latin America. You can read its website in English, Spanish and Portuguese. For about five months in 2023, it kept all of the tips that traders pay to go first. Since August 2025, its share has changed five times, between 0% and 10%. On 1 January 2027, it took 5% of the new SOL and nothing from the tips. The vote address on its site ends in FoqxCy." },
    ],
    questions: [
      {
        question: "What does it mean when a stake account is idle?",
        answer: "The SOL in it isn't staked with any validator, so it earns nothing. That happens, for example, when you unstake and forget to move the SOL back to your wallet. It's still yours.",
      },
    ],
    links: [
      { lead: "Before you click: ", links: [{ href: "/what-your-wallet-asks", text: "What is your wallet asking you to agree to?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/2vku11-vymd-solana-6yvymd",
    operatorAddress: "2VKu11f8zc3huqDQUN6WJTFpX32PgHpXXjf72P6YvYMd",
    name: "Marco Polo 0% Fee +MEV",
    shortName: "Marco Polo",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Marco Polo: Solana validator commission and rank",
    description: "Marco Polo runs its Solana validator on a computer it owns. Its name promises no fee, so see what the network shows and who looks after it.",
    paragraphs: [
      { text: "Marco Polo owns the computer its Solana validator runs on, by its own account, instead of renting one. A professional system administrator looks after it, and a second machine in another data center is ready to take over if the first one fails. You can read the website in English and Russian." },
      { text: "The name still says \"0% Fee\", but the network shows something else. Marco Polo has taken 5% of the new SOL since 28 November 2025. On 1 January 2027, that was still the same, and it took nothing from the tips that traders pay to go first. The vote address on its site ends in yactzd." },
    ],
    questions: [
      {
        question: "Does Marco Polo offer special terms for a large stake?",
        answer: "Its website offers them and speaks of an extra percentage, but it doesn't say how much. The commission itself is the same for everyone who stakes with a validator on Solana.",
      },
    ],
    links: [
      { lead: "Still comparing? ", links: [{ href: "/how-to-choose-a-validator", text: "How to choose a validator" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/hwn6eo-misp-solana-mzmisp",
    operatorAddress: "HwN6eoEe9N3kwHi66hpQDBMFPk6ASQGthWKPX5MZmisp",
    name: "Solya | sonda.network",
    shortName: "Solya",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Solya: Solana validator commission and rank",
    description: "The person behind the Solana validator Solya also builds SONDA, a free map of every Solana validator. See what it tells you and what Solya takes.",
    paragraphs: [
      { text: "Solya is a Solana validator with a gift for everybody who stakes SOL: SONDA, a free and open map of all the validators on the network. It shows where they are, what they take and how often they were offline. We use its record ourselves on these pages, next to other sources." },
      { text: "One person has run Solya from Ukraine since 2021. The server is in Hong Kong. Because Solya is on its own map, the website also says where others show the same numbers. Until July 2024, it kept all of the tips that traders pay to go first. On 1 January 2027, it took nothing from the tips and nothing from the new SOL. The vote address on its site ends in pBaSVC." },
    ],
    questions: [
      {
        question: "What does a validator's commission cost me?",
        answer: "Solya worked it out for 1,000 SOL staked for a year. A commission of 5% came to about 2.6 SOL, and a whole day offline to about 0.14 SOL. Those are numbers from the past, not a promise.",
      },
    ],
    links: [
      { lead: "Still comparing? ", links: [{ href: "/how-to-choose-a-validator", text: "How to choose a validator" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
];
