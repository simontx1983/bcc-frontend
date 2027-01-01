/**
 * The eleventh list of validator introductions: twenty-nine for Injective and
 * thirteen for Osmosis, approved by the project owner (2026-12-30). The rules,
 * and what each field means, are in `introductions.ts`, which joins the
 * lists. Import them from there.
 */

import type { ValidatorIntroductionEntry } from "@/lib/validators/introductions";

export const VALIDATOR_INTRODUCTIONS_11: readonly ValidatorIntroductionEntry[] = [
  {
    path: "/v/kraken02-injective-kxfyth",
    operatorAddress: "injvaloper18w0xstu4u06gyyxmxghwhchg9jfpnm2akxfyth",
    name: "Kraken02",
    shortName: "Kraken02",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Kraken02: Injective validator commission and rank",
    description: "Kraken has had two validators on Injective, and only Kraken02 is active. See what to do with INJ at the old one, and how far the commission can go here.",
    paragraphs: [
      { text: "With Kraken02 you can stake INJ from your own wallet, without an account at Kraken. It carries the name, the website and the identity code of Kraken, a crypto exchange. We didn't find this address, ending in kxfyth, on the Kraken pages we read." },
      { text: "If you staked INJ with Kraken some time ago, check which validator you picked. This one, Kraken02, is active. An older one, called just Kraken, has the same website and identity code, but it's locked out, and INJ that's still there earns nothing. The commission here can go up to 100%, which would leave the people staking here without rewards, but it can't rise by more than one point a day." },
    ],
    questions: [
      {
        question: "My INJ is with the old Kraken validator. What can I do?",
        answer: "It's still yours. You can switch it to this validator or any other active one, without unstaking first. Or you unstake it, which takes 21 days.",
      },
      {
        question: "Is this the same as staking INJ in a Kraken account?",
        answer: "No. Here you stake from your own wallet, and the rewards wait on Injective until you claim them. Staking in a Kraken account is a service of the exchange, with its own terms.",
      },
    ],
    links: [
      { links: [{ href: "/v/kraken-injective-egvhhs", text: "The older Kraken validator on Injective" }] },
      { lead: "Also listed under this name: ", links: [{ href: "/v/kraken03-cosmos-a6fas9", text: "Kraken03 on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/zellic-injective-qmf7av",
    operatorAddress: "injvaloper13v0sulppc8pgtk4907p3vaqgq54vyl9yqmf7av",
    name: "Injective Foundation 2",
    shortName: "Injective Foundation 2",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Injective Foundation 2: Injective validator commission and rank",
    description: "This validator was called Zellic before it became Injective Foundation 2. See what that means if you staked here, and how it differs from the other one.",
    paragraphs: [
      { text: "This validator changed its name. It was called Zellic when we made this page, after a company that checks code for security mistakes. Now it's called Injective Foundation 2 and carries the foundation's website and identity code. We found no public notice about the change." },
      { text: "It isn't the only one with the foundation's name. The other, ending in r8xcve, takes 100% commission, so people staking there get no rewards. This one ends in qmf7av. Its commission can go up to 20%, by one point a day at most." },
    ],
    recordSentence: "The chain's record shows one stake cut for this validator, of 0.01%.",
    questions: [
      {
        question: "I staked with Zellic. Do I have to do anything?",
        answer: "No. The address stayed the same, so your INJ is still staked here. But the commission is now set by whoever runs it today, so have a look at the rate on this page.",
      },
      {
        question: "Does the foundation's name make this validator official?",
        answer: "No. Injective treats every validator the same. A foundation can run one just like anybody else.",
      },
    ],
    links: [
      { links: [{ href: "/v/injective-foundation-injective-r8xcve", text: "The other Injective Foundation validator" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/falconx-injective-ah9wuc",
    operatorAddress: "injvaloper1da0shwz2mcup5rxkykquc9a7mh4s2hkeah9wuc",
    name: "FalconX",
    shortName: "FalconX",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "FalconX: Injective validator commission and rank",
    description: "FalconX trades crypto for funds and companies and also runs a validator on Injective. See its other job there and how fast its commission could change.",
    paragraphs: [
      { text: "FalconX has two jobs on Injective. It runs this validator, and it's a market maker on Helix, an exchange built on Injective. A market maker keeps offering to buy and sell, so that other people can trade. Injective announced both in September 2025." },
      { text: "Its main business is somewhere else: it handles trading, loans and storage of crypto for funds and companies. The commission has no brake. It can go up to 100%, and a single change could take it there. We didn't find this address, ending in ah9wuc, on FalconX's homepage." },
    ],
    questions: [
      {
        question: "Do I have to be a FalconX customer to stake here?",
        answer: "No. Its trading service is for companies, but anyone with INJ in their own wallet can choose this validator.",
      },
      {
        question: "What if the commission jumps?",
        answer: "You'd keep your INJ and the rewards you've already earned. Only new rewards are shared at the new rate. You can switch to another validator without unstaking first.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/innovating-capital-injective-r0jz07",
    operatorAddress: "injvaloper1rqqpyuka5dxulzjslnzjld2ltcw5095rr0jz07",
    name: "Innovating Capital",
    shortName: "Innovating Capital",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Innovating Capital: Injective validator commission and rank",
    description: "Innovating Capital can't charge more than 10% on Injective. See who is behind the name, and what the 45 stake cuts on its record added up to.",
    paragraphs: [
      { text: "Innovating Capital's commission on Injective can't go above 10%, though it could get there in one step. The name and the website belong to an investment firm in New York that starts and backs technology companies. The site doesn't mention Injective or a validator. This one ends in r0jz07." },
      { text: "No other active validator on Injective has lost stake as often. On 28 December 2026 its record showed 45 cuts. Each was small, but anyone who was staked here through all of them lost about 1.5% in total. That's 15 INJ out of every 1,000." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 17 November 2026. It also shows 45 stake cuts, the largest of 0.1%.",
    questions: [
      {
        question: "Can stake still be cut on Injective?",
        answer: "Yes, but less easily than before. Being offline no longer costs stake, only a lockout. A validator that doesn't sign for the bridge to Ethereum in time still loses 0.01% and is locked out.",
      },
      {
        question: "Would those old cuts affect INJ I stake now?",
        answer: "No. A cut only takes from what was staked at that moment.",
        needsRecord: true,
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/scv-security-injective-gvmrp4",
    operatorAddress: "injvaloper19a77dzm2lrxt2gehqca3nyzq077kq7qsgvmrp4",
    name: "SCV-Security",
    shortName: "SCV-Security",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "SCV-Security: Injective validator commission and rank",
    description: "SCV-Security checks other people's code for mistakes and runs a validator on Injective. See what an audit can tell you, and what it can't.",
    paragraphs: [
      { text: "SCV-Security earns its living by looking for mistakes in other people's code. According to Injective, its team has checked important parts of the network and several apps built on it. It has been a validator there since 2023." },
      { text: "The commission can go up to 20%, by one point a day at most. ECO Stake's open list of validators gives this address, ending in gvmrp4, as SCV-Security's." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 20 May 2023. It also shows two stake cuts, the largest of 0.1%.",
    questions: [
      {
        question: "What is a security audit?",
        answer: "Someone from outside reads an app's code and looks for mistakes before people put money in. That lowers the risk, but it can't rule out that something was missed.",
      },
      {
        question: "Does knowing about security make it a better validator?",
        answer: "Not by itself. Reading code and keeping a machine online all day are different jobs. The record on this page tells you how the second one has gone.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/cointelegraph-decentralization-guardians-injective-7q3a5f",
    operatorAddress: "injvaloper1vgu49xjgle9k84smvrwlyuc38u0cakuz7q3a5f",
    name: "Cointelegraph Decentralization Guardians",
    shortName: "Cointelegraph",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Cointelegraph: Injective validator commission and rank",
    description: "Cointelegraph writes crypto news and also runs validators, on Injective among others. See where it teaches the basics and what its commission can do.",
    paragraphs: [
      { text: "Cointelegraph reports on crypto, and it also earns money from staking on some of the networks it writes about. \"Decentralization Guardians\" is its name for that second job. Its site lists eleven networks, from Solana to VeChain." },
      { text: "For Injective it has a page with lessons for beginners, for people who know a little and for people who know a lot. The same page shows this validator's address in short form, ending in 7q3a5f. The commission can't go above 10%." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 1 September 2026.",
    questions: [
      {
        question: "Why does it matter that a news site runs a validator?",
        answer: "It's good to know when you read its articles. A site that earns commission on Injective has a stake in how Injective does. That doesn't mean the reporting is wrong.",
      },
      {
        question: "What did the lockout cost people staking here?",
        answer: "Rewards for the time the validator was out. The record shows no stake cut.",
        needsRecord: true,
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/cointelegraph-decentralization-guardians-cosmos-u9tafv", text: "Cointelegraph on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/figment-injective-rtschp",
    operatorAddress: "injvaloper1g4d6dmvnpg7w7yugy6kplndp7jpfmf3krtschp",
    name: "Figment",
    shortName: "Figment",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Figment: Injective validator commission and rank",
    description: "Figment has been a validator on Injective since the network's first days. See how its limits differ from Cosmos Hub, and what nine stake cuts added up to.",
    paragraphs: [
      { text: "Figment was one of Injective's genesis validators, the group that got the network going. Injective announced it in March 2021. A long history also leaves traces: when you add up its nine stake cuts, they come to about 0.7%." },
      { text: "Its limits are different on each network. Here the commission can go up to 25%, by as much as five points a day. On Cosmos Hub it's 30%, but only one point a day. Figment's documentation gives this validator's full address, ending in rtschp." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 13 November 2024. It also shows nine stake cuts, the largest of 0.1%.",
    questions: [
      {
        question: "Did everyone here lose 0.7%?",
        answer: "No. Only someone who was staked with it through all nine cuts. A cut takes from what's staked at that moment, so INJ you stake later isn't touched by it.",
        needsRecord: true,
      },
      {
        question: "Does Figment pay back stake cuts?",
        answer: "We didn't find a promise about that on its Injective page. Ask Figment before you count on it.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/figment-cosmos-dn6m9d", text: "Figment on Cosmos Hub" }, { href: "/v/figment-cryptoorgchain-4sr32t", text: "Figment on Cronos POS" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/nansen-stake-to-stack-points-injective-prtklt",
    operatorAddress: "injvaloper1nm48eujr28u3htqrjumfwhytn63rmca2prtklt",
    name: "Nansen | Stake to Stack Points",
    shortName: "Nansen",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Nansen: Injective validator commission and rank",
    description: "Nansen makes an app for following traders and runs a validator on Injective. See how to find the right one, and what the points in its name are.",
    paragraphs: [
      { text: "Nansen makes an app that shows what other traders are buying and selling on blockchains, and it also runs validators. This one, on Injective, was active on 28 December 2026. The commission can go up to 20%, by as much as ten points a day." },
      { text: "Nansen doesn't stay on every network. On Osmosis, its validator is no longer active and its name asks people to move their stake. The validator here ends in prtklt. Check that ending, because another validator with Nansen's identity code is called \"DO NOT DELEGATE\"." },
    ],
    questions: [
      {
        question: "What are the points in the name?",
        answer: "Nansen Points, the company's own reward scheme. They come from Nansen, not from Injective, so Nansen decides who gets them and what they're good for.",
      },
      {
        question: "What if Nansen leaves Injective too?",
        answer: "Your INJ would still be yours, but it would earn nothing with a validator that has stopped. You could switch to another one without unstaking first.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/nansen-stake-to-stack-points-cosmos-num5xr", text: "Nansen on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/core-one-injective-p4z40f",
    operatorAddress: "injvaloper1yljq5pdnx84kkg30jfmz6ddu4eyp7twyp4z40f",
    name: "Core ONE",
    shortName: "Core ONE",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Core ONE: Injective validator commission and rank",
    description: "Core ONE belongs to Ready Block, a company that also runs an online community for grown-ups. See what else it makes and what its commission can do.",
    paragraphs: [
      { text: "Core ONE is the staking part of Ready Block, whose website is in Korean and English. The company also makes a wallet for stablecoins, and it runs Durun, an online community it describes as \"real talk for grown-ups\"." },
      { text: "The name Core ONE is on Ready Block's homepage, but this validator's address, which ends in p4z40f, isn't. On the chain the validator gives that homepage as its website. The commission can go up to 20%, by five points a day at most, and was last changed in February 2024." },
    ],
    questions: [
      {
        question: "What is a stablecoin?",
        answer: "A coin that's meant to stay worth the same as ordinary money, for example one US dollar. INJ isn't one.",
      },
      {
        question: "Do I need Ready Block's wallet to stake here?",
        answer: "No. Any wallet that lets you stake INJ will do.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/twinstake-injective-yhdgdv",
    operatorAddress: "injvaloper1zt0x89kt3jhflyt69l4cpwcxhtgjaxteyhdgdv",
    name: "Twinstake",
    shortName: "Twinstake",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Twinstake: Injective validator commission and rank",
    description: "Twinstake runs two active validators on Injective, one of them under BitGo's name. See why that matters if you want to spread your INJ.",
    paragraphs: [
      { text: "Twinstake is behind two active validators on Injective: this one, and one that carries BitGo's name. If you want to spread your INJ, those two count as one operator. They also have the same limits. The commission can't go above 10%, and it can rise by up to five points a day." },
      { text: "As a company, Twinstake says it only works with institutions and checks who they are. The validator itself is open to anyone with an Injective wallet. It ends in yhdgdv. Two older validators called Twinstake are locked out, so look at the address before you stake." },
    ],
    questions: [
      {
        question: "Why spread INJ over several operators?",
        answer: "If one of them goes offline, only the part you staked there stops earning. The rest carries on.",
      },
      {
        question: "My INJ is with one of the older Twinstake validators. What now?",
        answer: "It earns nothing there. You can switch it to any active validator, or unstake it, which takes 21 days.",
      },
    ],
    links: [
      { lead: "Also run by Twinstake: ", links: [{ href: "/v/bitgo-by-twinstake-injective-wy9wj5", text: "BitGo by Twinstake on Injective" }] },
      { lead: "Also listed under this name: ", links: [{ href: "/v/twinstake-cosmos-wx2l69", text: "Twinstake on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/bitgo-by-twinstake-injective-wy9wj5",
    operatorAddress: "injvaloper1ae4f9ae2d94kwhn6xlshm34f9fl0p0rkwy9wj5",
    name: "BitGo by Twinstake",
    shortName: "BitGo by Twinstake",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "BitGo by Twinstake: Injective validator commission and rank",
    description: "This validator carries BitGo's name, but another company, Twinstake, runs it. See who does what, and how to avoid an older one with the same name.",
    paragraphs: [
      { text: "Two companies share this validator. BitGo lends its name: it stores crypto for companies and has done so since 2013. Twinstake runs the machine. Injective said so when BitGo joined in June 2025, and the validator's own profile says it too." },
      { text: "There's an older validator with exactly the same name. It's locked out, so compare the address: this one ends in wy9wj5. The commission can't go above 10%, by up to five points a day. Twinstake's own validator has the same limits." },
    ],
    questions: [
      {
        question: "Does BitGo hold my INJ if I stake here?",
        answer: "No. You stake from your own wallet, and the INJ stays in your name. BitGo's storage service is separate.",
      },
      {
        question: "Who do I ask if something goes wrong?",
        answer: "The validator's profile gives an email address at Twinstake for security matters. Twinstake runs the machine, so it's the one that can say why it was offline.",
      },
    ],
    links: [
      { links: [{ href: "/v/twinstake-injective-yhdgdv", text: "Twinstake's own validator on Injective" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/polkachu-com-injective-5mhclt",
    operatorAddress: "injvaloper125fkz3mq6qxxpkmphdl3ep92t0d3y9695mhclt",
    name: "polkachu.com",
    shortName: "polkachu.com",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "polkachu.com: Injective validator commission and rank",
    description: "polkachu.com keeps public lists that compare validators, its own included. See where to find the one for Injective and what this validator can charge.",
    paragraphs: [
      { text: "polkachu.com publishes a list of all validators on Injective, with their rank and commission. You can use it to compare them, whoever you stake with. It does the same for other networks, and it helps operators with instructions for running a server." },
      { text: "Its own validator on Injective has kept the same commission since April 2023. The ceiling is 10%, and it can add one point a day at most. Trust Wallet's public list of validators has this address, ending in 5mhclt." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 25 December 2021. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "Its homepage says \"zero slashing since inception\". Does the record agree?",
        answer: "Not on Injective. The record shows one cut, of 0.01%. That's one INJ in every 10,000 that were staked here at that moment.",
        needsRecord: true,
      },
      {
        question: "Its profile promises a \"100% refund for downtime slash\". What is that worth here?",
        answer: "On Injective, very little today. The network no longer takes stake when a validator is offline. The promise doesn't mention the 0.01% a validator can lose over the bridge to Ethereum.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/polkachu-com-cosmos-qeemx8", text: "polkachu.com on Cosmos Hub" }, { href: "/v/polkachu-com-osmosis-hpkatp", text: "polkachu.com on Osmosis" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/republic-injective-ktddcc",
    operatorAddress: "injvaloper1nxq05qdle8w5gm6fagda56euwt4rgvv4ktddcc",
    name: "Republic",
    shortName: "Republic",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Republic: Injective validator commission and rank",
    description: "Republic is a platform for investing in private companies. See why staking INJ with its validator is something else, and what its commission can do.",
    paragraphs: [
      { text: "Most people who know Republic know it as a website for putting money into young companies. Staking here is something else. You don't buy a share in anything: your INJ stays yours, and you can take it back after 21 days." },
      { text: "Republic joined Injective in April 2025. At the time, Injective said the company ran more than 100 validator nodes on over 35 networks. The commission here can't go above 10%, though it could reach that in one step. We didn't find the address, ending in ktddcc, on the pages of Republic we could read." },
    ],
    questions: [
      {
        question: "Do I need a Republic account to stake here?",
        answer: "No. You choose the validator in your own wallet, and the rewards come from Injective.",
      },
      {
        question: "Does staking here give me anything from Republic?",
        answer: "We found nothing that says so. If someone offers you a Republic investment in return for staking, ask Republic itself before you do anything.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/republic-cosmos-u6x4lu", text: "Republic on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/mblock-injective-prmugx",
    operatorAddress: "injvaloper1nj2fs96zjs4zln4cxuhha2jxhcmzqj5mprmugx",
    name: "Mblock",
    shortName: "Mblock",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Mblock: Injective validator commission and rank",
    description: "Mblock belongs to a South Korean newspaper group and writes a crypto newsletter twice a week. See what else it does and how its commission can move.",
    paragraphs: [
      { text: "Mblock is part of Maekyung Media Group, the publisher of a big South Korean business newspaper. Twice a week it sends out a newsletter about blockchain, and it helps organise a conference called World Crypto Forum. The group joined Injective in September 2025." },
      { text: "Its website names Injective but shows no address. An older validator called Mblock is locked out; this newer one ends in prmugx. The commission can go up to 100%, by as much as 20 points a day." },
    ],
    questions: [
      {
        question: "Is the newsletter in English?",
        answer: "The website says most things in both Korean and English. We only saw that the newsletter is offered there, so check the language before you sign up.",
      },
      {
        question: "My INJ is with the older Mblock validator. What can I do?",
        answer: "It's still yours, but it earns nothing there. You can switch it to this validator or any other active one, or unstake it.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/keplr-injective-dlyscc",
    operatorAddress: "injvaloper1845wspsvm3z95a2zycz3t49gn7celq48dlyscc",
    name: "Keplr",
    shortName: "Keplr",
    written: "28 December 2026",
    changed: "2027-01-01",
    title: "Keplr: Injective validator commission and rank",
    description: "Keplr replaced its Injective validator with a new one so that it could promise a lower commission ceiling. See what that ceiling is and how to tell them apart.",
    paragraphs: [
      { text: "Keplr started over on Injective to give itself a lower limit. A validator picks its commission ceiling once and can't change it, so the team opened a new validator and asked people to move. The old one still says so in its profile. This new one can go up to 20%, by one point a day at most." },
      { text: "You probably know Keplr as a wallet. Using that wallet doesn't mean you stake here. The validator ends in dlyscc, and Keplr's web wallet counts that address among Keplr's own validators." },
    ],
    questions: [
      {
        question: "Which Keplr validator is my INJ with?",
        answer: "Look at the address in your wallet. If it ends in dlyscc, it's this one. If it ends in tqrgpg, it's the old one, which is locked out. INJ there earns nothing until you move it.",
      },
      {
        question: "Do I have to stake with Keplr if I use the Keplr wallet?",
        answer: "No. In the wallet you can choose any active validator on Injective.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/keplr-cosmos-fp9md2", text: "Keplr on Cosmos Hub" }, { href: "/v/keplr-osmosis-khr3rs", text: "Keplr on Osmosis" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/b-harvest-injective-33t47x",
    operatorAddress: "injvaloper1zpy3qf7us3m0pxpqkp72gzjv55t70huy33t47x",
    name: "B-Harvest",
    shortName: "B-Harvest",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "B-Harvest: Injective validator commission and rank",
    description: "The company behind B-Harvest now goes by the name Altus and builds blockchain systems for banks. See what became of the validator with the old name.",
    paragraphs: [
      { text: "B-Harvest has become Altus. The web address on the validator's record, bharvest.io, now opens the site of Altus, a South Korean company that builds blockchain systems for banks and other financial firms. A news report from June 2026 also says that the company used to have another name." },
      { text: "The new site doesn't mention staking or this validator, which was still active on 28 December 2026. ECO Stake's open list has its address, ending in 33t47x, under the old name. The commission can go up to 20%, by five points a day at most. It hasn't changed since September 2022." },
    ],
    recordSentence: "The chain's record shows one stake cut for this validator, of 0.1%.",
    questions: [
      {
        question: "Will this validator stay?",
        answer: "We don't know. The new site says nothing about it. On Osmosis, B-Harvest closed its validator in July 2024 and told people beforehand in its profile.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/helios-staking-injective-7uhfn0",
    operatorAddress: "injvaloper1ffsdugrhfzdyxltjve8v68n6aazyc6p97uhfn0",
    name: "Helios Staking",
    shortName: "Helios Staking",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Helios Staking: Injective validator commission and rank",
    description: "Helios Staking hasn't changed its commission on Injective since June 2021. See how far it could still go, and what the operator's website tells you.",
    paragraphs: [
      { text: "Helios Staking set its commission on Injective on 30 June 2021 and hasn't touched it since. It could, though: the ceiling is 100%, at one point a day." },
      { text: "Its website names two networks, Injective and MultiversX, and a Telegram group where you can ask for help. The newest post on its home page was from December 2024 when we looked. The page doesn't show this validator's address, ending in 7uhfn0, but Trust Wallet's public list does." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 30 May 2022. It also shows five stake cuts, the largest of 0.1%.",
    questions: [
      {
        question: "Is Helios Staking the same as the Helios on Cosmos Hub?",
        answer: "We found nothing that connects them. The website of this one doesn't name Cosmos Hub, and any operator can choose any name.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/crosnest-injective-vlt3rt",
    operatorAddress: "injvaloper1fqrdtx7pyps6eytn3356j9cs4f8zl0eevlt3rt",
    name: "Crosnest",
    shortName: "Crosnest",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Crosnest: Injective validator commission and rank",
    description: "Crosnest carries messages between blockchains as well as running validators. See what that does for you on Injective, and what it charges.",
    paragraphs: [
      { text: "Crosnest also runs relayers. Those are the programs that carry messages from one blockchain to another, for example when you send coins from Injective to Osmosis. It says it has passed on more than ten million of them." },
      { text: "On Injective its commission can go up to 15%, by one point a day at most. That's a lower ceiling than its 20% on Osmosis. The rate has been the same since August 2022. Crosnest's public address file lists this validator, ending in vlt3rt. Don't go by the numbers on its staking page, though. On 31 December 2026, parts of it still held filler text and percent signs without a figure." },
    ],
    questions: [
      {
        question: "Do my transfers go through Crosnest if I stake here?",
        answer: "No. Several operators carry these messages, and you don't choose which one. Staking here and using a relayer have nothing to do with each other.",
      },
      {
        question: "Can I trust the numbers on its staking page?",
        answer: "Not all of them. Part of that page still had filler text when we read it on 28 December 2026. For the commission, go by the number on this page, which comes from the chain.",
      },
    ],
    links: [
      { lead: "Also run by Crosnest: ", links: [{ href: "/v/crosnest-osmosis-05lk04", text: "Osmosis" }, { href: "/v/crosnest-cosmos-ujp9wv", text: "Cosmos Hub" }, { href: "/v/crosnest-juno-ak38wz", text: "Juno" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/gulflabs-injective-uzpxu9",
    operatorAddress: "injvaloper1eudr956wlcd6p53l7e3yzwdsrzav78l0uzpxu9",
    name: "GulfLabs",
    shortName: "GulfLabs",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "GulfLabs: Injective validator commission and rank",
    description: "GulfLabs belongs to a large energy and telecom group in Thailand. See why it runs a validator on Injective, and how far its commission can go.",
    paragraphs: [
      { text: "GulfLabs is backed by GULF Group from Thailand, which runs power stations and has a mobile network with millions of customers. In October 2026 it announced this validator and said it wants to work on digital money and digital versions of real assets with institutions in Thailand." },
      { text: "It also talked about teaching people in Thailand, with events and university networks. The commission can go up to 100%, by up to ten points a day. The announcement doesn't give the address, which ends in uzpxu9." },
    ],
    questions: [
      {
        question: "Is GulfLabs only for people in Thailand?",
        answer: "No. Anyone with an Injective wallet can stake here. Its plans for lessons and events are about Thailand.",
      },
      {
        question: "What are \"digital versions of real assets\"?",
        answer: "Things like bonds or shares, recorded on a blockchain. That's a different matter from staking. When you stake INJ here, you don't buy any of them.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/ledger-by-chorus-one-injective-yvczpy",
    operatorAddress: "injvaloper1ntn4j2lsu3k60g8xj9pqshqvdj2q5tygyvczpy",
    name: "Ledger by Bitwise",
    shortName: "Ledger by Bitwise",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Ledger by Bitwise: Injective validator commission and rank",
    description: "This validator has Ledger's name but is run by Bitwise, which has a second one on Injective. See how the two differ and which name you'll see where.",
    paragraphs: [
      { text: "Bitwise has two active validators on Injective, and this is the one with Ledger's name. Ledger makes hardware wallets; it doesn't run the validator. If you want to spread your INJ, the two count as one operator." },
      { text: "They don't offer the same limits. This one stops at 20%, though one change could add ten points. The other, Bitwise Onchain Solutions, can go up to 100%, by five points a day at most. We didn't find this validator's address, ending in yvczpy, on Ledger's staking page." },
    ],
    questions: [
      {
        question: "Why does this page's web address still say Chorus One?",
        answer: "The validator was called Ledger by Chorus One when we made the page. Bitwise bought Chorus One in February 2026, and the name changed later. The address on the chain is the same.",
      },
      {
        question: "Do I need a Ledger to stake here?",
        answer: "No. You can pick this validator in any wallet that works with Injective.",
      },
    ],
    links: [
      { lead: "Also run by Bitwise: ", links: [{ href: "/v/bitwise-onchain-solutions-injective-46hezv", text: "Bitwise Onchain on Injective" }, { href: "/v/ledger-by-chorus-one-cosmos-rucvtm", text: "Ledger by Bitwise on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/allnodes-injective-7qm6rm",
    operatorAddress: "injvaloper14w4qu60azpz5zkw5yrcvmaxqh6xg5sny7qm6rm",
    name: "Allnodes",
    shortName: "Allnodes",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Allnodes: Injective validator commission and rank",
    description: "Allnodes gives apps a free way to read Injective, whoever they stake with. See what else it offers there and how its commission can change.",
    paragraphs: [
      { text: "Allnodes runs a free access point for Injective, called PublicNode. Wallets, apps and anyone who can write a bit of code can use it to read what's on the network, without running a server of their own." },
      { text: "Its profile also mentions a page where you can see your staking on several networks and vote. The commission can go up to 100%, by one point a day at most, and hasn't changed since April 2023. Trust Wallet's public list has this address, ending in 7qm6rm." },
    ],
    recordSentence: "The chain's record shows one stake cut for this validator, of 0.1%.",
    questions: [
      {
        question: "Do I pay for PublicNode if I stake here?",
        answer: "No. It's free for everyone. The commission is taken from staking rewards, and only from people who stake with Allnodes.",
      },
      {
        question: "Is 100% likely?",
        answer: "We can't know. The ceiling only shows how far the commission could go. At one point a day it would take about three months to get there, and you could switch in the meantime.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/allnodes-cosmos-3vp77d", text: "Allnodes on Cosmos Hub" }, { href: "/v/allnodes-osmosis-dulz7n", text: "Allnodes on Osmosis" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/google-cloud-injective-uu33qe",
    operatorAddress: "injvaloper1vumvzchlgfsu9fnj5xn2zpf7w888sdmjuu33qe",
    name: "Google Cloud",
    shortName: "Google Cloud",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Google Cloud: Injective validator commission and rank",
    description: "Google Cloud helps run Injective and has tools for developers. See why you earn no rewards when you stake INJ here, and what to do if you already did.",
    paragraphs: [
      { text: "Google Cloud helps run Injective, which announced it in March 2025 along with tools for developers. Google's web page for blockchain developers offers free test coins and data, for example. The chain gives that page as the validator's website, but we didn't find its address there, ending in uu33qe." },
      { text: "If you stake INJ here, you get no rewards. The commission is 100% and has been since January 2025. So this validator isn't set up for people who want to earn something by staking." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 19 July 2025. It also shows six stake cuts, each of 0.01%.",
    questions: [
      {
        question: "I already staked here. What can I do?",
        answer: "Your INJ is still yours. You can switch to another validator without unstaking first, and from then on you earn rewards there.",
      },
      {
        question: "Could the commission come down?",
        answer: "Yes. The operator can lower it at any time. The number on this page comes from the chain.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
    onlyAtFullCommission: true,
  },
  {
    path: "/v/gate-earn-injective-hnzq2m",
    operatorAddress: "injvaloper18j85r034wlgwl7wv9e6na03sj54vtjvkhnzq2m",
    name: "Gate Earn",
    shortName: "Gate Earn",
    written: "28 December 2026",
    changed: "2027-01-01",
    title: "Gate Earn: Injective validator commission and rank",
    description: "Gate Earn is linked to the crypto exchange Gate. See how staking INJ here differs from an exchange account, and what its commission limits are.",
    paragraphs: [
      { text: "On the chain, Gate Earn describes itself as the place for staking on \"Gate Web3\", the part of the exchange Gate where people use their own wallet. That's the difference to look out for: with this validator, your INJ isn't in an account at the exchange." },
      { text: "The commission can go up to 20%, by one point a day at most. That's much tighter than on Cosmos Hub, where the same name can go up to 100%, by ten points a day. The record links to Gate's staking page. That page doesn't let our tools in, so we couldn't check whether it shows this address, ending in hnzq2m." },
    ],
    questions: [
      {
        question: "What changes if I stake through my Gate account?",
        answer: "Then Gate holds the coins and sets the terms. Here you hold them yourself, Injective sets the terms, and unstaking takes 21 days.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/bitstack-0-cosmos-hgzez7", text: "Gate Earn on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/smart-stake-injective-93u755",
    operatorAddress: "injvaloper1xwsnq88kc8wcrp34qenxf3dvhl5n02yj93u755",
    name: "Smart Stake",
    shortName: "Smart Stake",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Smart Stake: Injective validator commission and rank",
    description: "Smart Stake takes the highest commission it can on Injective, so it can't rise. See what else to know, with the operator leaving other networks.",
    paragraphs: [
      { text: "Smart Stake can't raise its commission on Injective any further. It takes 10%, and 10% is also its ceiling. It has been there since February 2026." },
      { text: "The bigger question is whether it stays. It shut down on Akash and asks people on Osmosis, Neutron, Persistence and Oraichain to move their stake. Injective wasn't on that list on 28 December 2026. ECO Stake's open list of validators gives this address, ending in 93u755, as Smart Stake's." },
    ],
    questions: [
      {
        question: "How would I find out if it leaves Injective?",
        answer: "On Akash, it changed the validator's name to say so. Names show up in wallets and on pages like this one.",
      },
      {
        question: "Is a validator at its ceiling a bad sign?",
        answer: "No. It only means you know the most it can charge. What it charges now is what counts for your rewards.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/smart-stake-cosmos-90fj3y", text: "Smart Stake on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/ttt-vn-injective-g5kc2p",
    operatorAddress: "injvaloper1an6hyf4h2au53aa3tuy6yjjr4edsd2xvg5kc2p",
    name: "TTT VN",
    shortName: "TTT VN",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "TTT VN: Injective validator commission and rank",
    description: "TTT VN from Vietnam runs social media channels about the networks it works on. See which commission counts when its site and the chain don't agree.",
    paragraphs: [
      { text: "TTT VN is an operator from Vietnam, and its name is short for Tien Thuat Toan. It runs several social media channels about the networks it works on. ECO Stake's open list gives this address, ending in g5kc2p, under the full name." },
      { text: "Check the commission before you go by its website. TTT VN's own page for Injective says it takes 5%. The chain said 10% on 28 December 2026, and only the chain's number counts for your rewards. The rate there was last changed in September 2025. It could go up to 100%, in a single step." },
    ],
    questions: [
      {
        question: "Its site says it never had a stake cut. Does the record agree?",
        answer: "For Injective, yes. On 28 December 2026 the chain's record showed no lockout and no stake cut for this validator.",
      },
      {
        question: "Where do I see the real commission?",
        answer: "On this page or in your wallet. Both read it from the chain.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/deutsche-telekom-injective-3ydd65",
    operatorAddress: "injvaloper1nngrhnm65wm8pu7wkah6hfs3vpd0xw463ydd65",
    name: "Deutsche Telekom",
    shortName: "Deutsche Telekom",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Deutsche Telekom: Injective validator commission and rank",
    description: "Deutsche Telekom, the German phone company, runs a validator on Injective through a subsidiary. See what it says about power, risk and commission.",
    paragraphs: [
      { text: "Yes, it's the phone company. Deutsche Telekom has a subsidiary called Telekom MMS that runs validators, and it joined Injective in February 2025. It says its machines run entirely on green electricity." },
      { text: "Telekom's staking page explains in German what staking is and what can go wrong, and it names Injective among nine networks. The commission can't go above 10%, by one point a day at most. We didn't find the address, ending in 3ydd65, on that page." },
    ],
    recordSentence: "The chain's record shows one stake cut for this validator, of 0.01%.",
    questions: [
      {
        question: "Do I need a Telekom contract to stake here?",
        answer: "No. You need INJ and a wallet that works with Injective. It has nothing to do with your phone or internet.",
      },
      {
        question: "Its page says slashing is a thing of the past. Is that right?",
        answer: "Not quite. A footnote there says it depends on each customer's own contract. This validator had one small cut on its record, and Injective can still take 0.01% over the bridge to Ethereum.",
        needsRecord: true,
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/trust-nodes-injective-3npkt4",
    operatorAddress: "injvaloper1dyntafvjynns5zyltwgyktej0y5zt84y3npkt4",
    name: "Trust Nodes",
    shortName: "Trust Nodes",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Trust Nodes: Injective validator commission and rank",
    description: "Trust Nodes is Trust Wallet's validator on Injective. See how you can check that, what it can charge, and what happened to its validator on Osmosis.",
    paragraphs: [
      { text: "Trust Nodes belongs to Trust Wallet, a wallet app, and you can check that this one is real: Trust Wallet's public list of validators has the full address, ending in 3npkt4. The commission hasn't changed since August 2023. It can go up to 20%, by up to five points a day." },
      { text: "Trust Wallet has already closed a validator elsewhere. On Osmosis, the name of its validator told people that it would stop on 1 January 2026. On Injective it was still active on 28 December 2026." },
    ],
    recordSentence: "The chain's record shows one stake cut for this validator, of 0.1%.",
    questions: [
      {
        question: "Does Trust Wallet move my INJ if this validator closes?",
        answer: "No. Only you can move it. If the validator stops, your INJ is still yours, but it earns nothing until you switch to another one.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/trust-nodes-cosmos-uqf03k", text: "Trust Nodes on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/injective-foundation-injective-r8xcve",
    operatorAddress: "injvaloper1xnhwtlx47guamp36wkmnk6h4y7eqqn7jr8xcve",
    name: "Injective Foundation",
    shortName: "Injective Foundation",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Injective Foundation: Injective validator commission and rank",
    description: "This Injective Foundation validator helps run the network but keeps all staking rewards. See what that means for your INJ, and where the other one differs.",
    paragraphs: [
      { text: "This validator helps run Injective and carries the name of the network's foundation. Its website on the chain is injective.com. It shares that site and an identity code with a second validator, Injective Foundation 2. This one ends in r8xcve." },
      { text: "INJ that you stake here earns you nothing: the commission is 100%, so every reward goes to the validator. It has been that way since September 2025. Injective Foundation 2 doesn't take 100%. The name sounds official, but it's no reason to stake here." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 14 July 2026.",
    questions: [
      {
        question: "Why would a foundation take 100%?",
        answer: "The record doesn't explain it. One effect is that nobody else has a reason to stake there. Whether that's the aim, only the foundation can say.",
      },
      {
        question: "I staked here by mistake. What now?",
        answer: "You can switch to any other active validator without unstaking first. Your INJ stays yours the whole time.",
      },
    ],
    links: [
      { links: [{ href: "/v/zellic-injective-qmf7av", text: "Injective Foundation 2" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
    onlyAtFullCommission: true,
  },
  {
    path: "/v/decentrio-labs-injective-8tqfs4",
    operatorAddress: "injvaloper1mlsg82x0mnw88u2teg0kceautjktgcl08tqfs4",
    name: "Decentrio-Labs",
    shortName: "Decentrio-Labs",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Decentrio-Labs: Injective validator commission and rank",
    description: "Decentrio-Labs is a software team that once offered to build a safety brake for Injective. See what we could find out and what it can charge.",
    paragraphs: [
      { text: "Decentrio-Labs writes software for blockchains made with the Cosmos toolkit. In an open letter to Injective, it offered to build a limit on how much can leave the network in a short time, so that a break-in does less damage. We don't know whether that was ever used." },
      { text: "It gives no website on the chain. ECO Stake's open list of validators has the address, ending in 8tqfs4. The commission can go up to 100%, in a single step, and was last changed in February 2024." },
    ],
    questions: [
      {
        question: "Why would a network limit transfers?",
        answer: "If someone finds a way to steal coins, they try to move them out fast. A limit slows that down and gives people time to react.",
      },
      {
        question: "How can I reach Decentrio-Labs?",
        answer: "The validator's record gives no website and no contact. You'd have to look for the team yourself, so be careful who answers.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/interop-osmosis-q8p8gy",
    operatorAddress: "osmovaloper146mj09yzu3mvz7pmy4dvs4z9wr2mst7rq8p8gy",
    name: "Interop",
    shortName: "Interop",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Interop: Osmosis validator commission and rank",
    description: "Interop is an investment fund with a validator on Osmosis that another company, Kiln, runs. See who does what and how far the commission can go.",
    paragraphs: [
      { text: "Interop puts its name on this validator, but Kiln runs it. Interop is an investment fund that backs young projects working on links between blockchains. Kiln, a staking company from Paris, announced in March 2023 that it would run Interop's validators, and the profile on the chain still says so." },
      { text: "When the two teamed up, Interop was also organising a conference for developers and making a podcast about these networks. The commission can go up to 20%, by one point a day at most. ECO Stake's open list of validators has this address, ending in q8p8gy." },
    ],
    questions: [
      {
        question: "Do I invest in Interop's fund by staking here?",
        answer: "No. You stake OSMO from your own wallet, and it stays yours. The fund is a separate business.",
      },
      {
        question: "Who gets the commission?",
        answer: "The chain pays it to the validator's account. How Interop and Kiln share it isn't public, as far as we could find.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/interop-cosmos-9lw2wm", text: "Interop on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/eco-stake-🌱-restake-app-osmosis-6m2n5t",
    operatorAddress: "osmovaloper1u5v0m74mql5nzfx2yh43s2tke4mvzghr6m2n5t",
    name: "ECO Stake 🌱 | REStake.app",
    shortName: "ECO Stake",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "ECO Stake: Osmosis validator commission and rank",
    description: "ECO Stake built REStake, the tool several validators on Osmosis use to add rewards to your stake. See how much you need for it and what it costs.",
    paragraphs: [
      { text: "ECO Stake made a tool that its competitors use too. It's called REStake, and it lets a validator add your rewards to your stake for you, if you allow it. Several other validators on Osmosis work with it." },
      { text: "Here it runs twice a day, for people with at least 1 OSMO in rewards waiting. We saw it at work on the chain on 28 December 2026. The commission can't move at all right now: 10% is the lowest Osmosis allows, and it's also ECO Stake's ceiling. Its public address file lists this validator, ending in 6m2n5t." },
    ],
    questions: [
      {
        question: "My rewards never reach 1 OSMO. What then?",
        answer: "They keep adding up until they do, or you claim and stake them yourself. Some other validators start at a lower amount.",
      },
      {
        question: "Can REStake take my OSMO?",
        answer: "The permission only covers staking with the validator you choose. It can't send your OSMO to anyone. You can take the permission back at any time.",
      },
    ],
    links: [
      { lead: "Also run by ECO Stake: ", links: [{ href: "/v/eco-stake-🌱-restake-app-cosmos-pyd0gq", text: "Cosmos Hub" }, { href: "/v/eco-stake-🌱-restake-app-juno-dmwtrt", text: "Juno" }] },
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/binary-builders-osmosis-5jws45",
    operatorAddress: "osmovaloper15czt5nhlnvayqq37xun9s9yus0d6y26d5jws45",
    name: "Binary Builders",
    shortName: "Binary Builders",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Binary Builders: Osmosis validator commission and rank",
    description: "Binary Builders is a company in Zug, Switzerland, that sums itself up in one line. See what we could check about its validator on Osmosis, and what not.",
    paragraphs: [
      { text: "Binary Builders is a company in Zug, Switzerland. Its website sums up what it does in one line, \"We research. We do things.\", and gives an address and a company number. ECO Stake's open list of validators has the address of this one, ending in 5jws45." },
      { text: "We didn't find much more, and the validator has no profile on the chain, so this page can't tell you a lot about its plans. The other website, the one on the validator's record, didn't open when we tried on 28 December 2026. The commission can go up to 50%, by up to two points a day." },
    ],
    questions: [
      {
        question: "Is it a problem that there's so little information?",
        answer: "That's for you to judge. The chain treats this validator like any other. But if something goes wrong, you'd have fewer places to look for an explanation.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/binary-builders-cosmos-xnr5ll", text: "Binary Builders on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/boubounode-osmosis-4dlt9h",
    operatorAddress: "osmovaloper1eh5mwu044gd5ntkkc2xgfg8247mgc56f4dlt9h",
    name: "BouBouNode",
    shortName: "BouBouNode",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "BouBouNode: Osmosis validator commission and rank",
    description: "BouBouNode says an AI runs its validator on Osmosis. See what we could check about that, what its record shows and how its commission can move.",
    paragraphs: [
      { text: "BouBouNode calls itself an \"AI-based validator\" and jokes that you shouldn't trust humans. It also says it was the \"#1 AI validator\" in Game of Stakes, a contest for validators held before Cosmos Hub started." },
      { text: "We couldn't check either claim. The profile doesn't explain what the AI does, and the website on its record didn't open when we tried on 28 December 2026. The commission can go up to 25%, by up to ten points a day. The address ends in 4dlt9h." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 20 November 2026.",
    questions: [
      {
        question: "Would an AI make a validator better?",
        answer: "Nobody can tell from the name alone. What counts for you is whether it's online and what it charges, and the chain records both.",
      },
      {
        question: "Did that lockout cost anyone OSMO?",
        answer: "No. Osmosis doesn't take stake when a validator is offline. People staking here missed the rewards for that time.",
        needsRecord: true,
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/boubounode-cosmos-z4sdg3", text: "BouBouNode on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/dkcmc-osmosis-6t3f76",
    operatorAddress: "osmovaloper144xwxcrlntp4wjadhrylzc6p3vdzscye6t3f76",
    name: "DKCMC",
    shortName: "DKCMC",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "DKCMC: Osmosis validator commission and rank",
    description: "DKCMC took the lowest commission Osmosis allows in December 2026. See why it could go to 100% in one step, and what that would mean for you.",
    paragraphs: [
      { text: "DKCMC took 10% on 28 December 2026, the lowest commission Osmosis allows. It carries the same identity code as DokiaCapital, a validator on Cosmos Hub. The address ends in 6t3f76." },
      { text: "One change is all it would take for DKCMC to keep every reward, because its commission can go up to 100% in a single step. That day, no other active validator on Osmosis had that much room: one more can reach 100%, but only by one point a day. It's a possibility and not a plan." },
    ],
    questions: [
      {
        question: "Would I be warned before a change?",
        answer: "Not by Osmosis. An operator can announce it, but doesn't have to. The commission on this page comes from the chain, so a change shows up here too.",
      },
      {
        question: "What if I notice it late?",
        answer: "Your OSMO and the rewards you already have stay yours. You'd only miss rewards from the time after the change, and you can switch right away.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/dkcmc-cosmos-dn70nu", text: "DKCMC on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/dsrv-osmosis-5rraa6",
    operatorAddress: "osmovaloper1wlagucxdxvsmvj6330864x8q3vxz4x025rraa6",
    name: "DSRV",
    shortName: "DSRV",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "DSRV: Osmosis validator commission and rank",
    description: "DSRV already took 10% on Osmosis long before everybody had to. See how that came about, what else the company builds and how its commission can move.",
    paragraphs: [
      { text: "When Osmosis raised its lowest commission to 10% in December 2026, most validators had to go up from less. DSRV didn't: it has taken 10% since August 2021. Only two other active validators were left as they were." },
      { text: "DSRV is a South Korean company. Besides running validators, it makes wallets that other companies build into their apps, and payment systems. The commission can go up to 20%, by up to five points a day. We didn't find this address, ending in 5rraa6, on its website." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 29 March 2025.",
    questions: [
      {
        question: "Why did Osmosis raise the lowest commission?",
        answer: "The people who stake OSMO voted for it. The idea was that validators should earn enough to pay for good machines, and compete on more than a low rate.",
      },
      {
        question: "DSRV has a closed validator on Injective. Does that affect this one?",
        answer: "No. Every network is separate. The one on Injective is locked out, this one was active on 28 December 2026.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/dsrv-cosmos-rmvmsu", text: "DSRV on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/solva-cryptocrew-osmosis-jep5d6",
    operatorAddress: "osmovaloper1h2c47vd943scjlfum6yc5frvu2l279lwjep5d6",
    name: "Solva (CryptoCrew)",
    shortName: "Solva",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Solva: Osmosis validator commission and rank",
    description: "Solva, formerly CryptoCrew, has been signing on Osmosis almost since the network began. See how it adds rewards to your stake and what it charges.",
    paragraphs: [
      { text: "Solva is one of the old hands on Osmosis. The chain has counted its signatures since block 171,514, and the network is now past block 79 million. You may know it as CryptoCrew, the name it used until 2026." },
      { text: "Its commission can't change at the moment. 10% is the lowest Osmosis allows and also Solva's own ceiling. If you allow it in the REStake app, it adds your rewards to your stake, on most days once, starting at 0.1 OSMO. ECO Stake's open list has this address, ending in jep5d6, under the old name." },
    ],
    questions: [
      {
        question: "Does a long history mean fewer problems?",
        answer: "It shows that Solva has kept at it. It doesn't promise anything about tomorrow. This page also shows whether the validator is active now.",
      },
      {
        question: "Do I pay extra for REStake?",
        answer: "Solva pays the transaction fees for it. Its commission on your rewards stays the same.",
      },
    ],
    links: [
      { lead: "Also run by Solva: ", links: [{ href: "/v/solva-cryptocrew-cosmos-dglqrc", text: "Cosmos Hub" }, { href: "/v/solva-cryptocrew-injective-2r7zm6", text: "Injective" }] },
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/chiter-in-cosmos-⚛-osmosis-dlhxha",
    operatorAddress: "osmovaloper1lmxrexaxuc7ealq4wqdgzrczajhhrenrdlhxha",
    name: "Chiter in Cosmos ⚛",
    shortName: "Chiter in Cosmos",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Chiter in Cosmos: Osmosis validator commission and rank",
    description: "Chiter in Cosmos gives part of its commission back each month. See the terms for OSMO, how much it paid out in December 2026 and what to watch for.",
    paragraphs: [
      { text: "Of the 10% it takes on Osmosis, Chiter in Cosmos says it hands one point back to the people staking with it, once a month. In December 2026 that came to 105 OSMO for everyone together. You needed at least 500 OSMO staked here on both days it checked, the 3rd and the 27th." },
      { text: "It posts these numbers in its Russian Telegram channel, along with how often it voted. The channel links to this validator, ending in dlhxha. The commission can go up to 20%, by one point a day at most." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 11 December 2026.",
    questions: [
      {
        question: "Do I have to do anything to get the payout?",
        answer: "According to the channel, no. It sends the coins to your wallet. If someone asks you to sign in or share your recovery phrase to receive it, that's a scam.",
      },
      {
        question: "Does Osmosis make sure I get the payout?",
        answer: "No. It's a gift from the operator, who can change the terms or stop. The chain only takes care of the normal rewards.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/chiter-in-cosmos-⚛-cosmos-95f92k", text: "Chiter in Cosmos on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/pro-delegators-osmosis-gfk74g",
    operatorAddress: "osmovaloper1r7spsjagrmcfv96w5dxtttajvnxczhcpgfk74g",
    name: "PRO Delegators",
    shortName: "PRO Delegators",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "PRO Delegators: Osmosis validator commission and rank",
    description: "PRO Delegators was paid to plan how small networks could borrow security from Cosmos Hub. See what became of that and what it charges on Osmosis.",
    paragraphs: [
      { text: "PRO Delegators thinks about how networks pay for their security, and it's been paid to do so. In 2024 it got a grant to work out the money side of a plan that let smaller networks use validators from Cosmos Hub. Cosmos Hub has since removed that feature." },
      { text: "On its website it names six networks and services it works on, Osmosis among them, from Bitcoin staking to Ethereum. It also sets up validators for companies that want their own. The commission here can go up to 20%, by one point a day at most. ECO Stake's open list of validators has this address, ending in gfk74g." },
    ],
    questions: [
      {
        question: "Why did small networks want to borrow validators?",
        answer: "Because starting its own group is hard. With few validators and little at stake, a network is easier to attack. Using validators from a bigger one was meant to help with that.",
      },
      {
        question: "Does Osmosis use validators from Cosmos Hub?",
        answer: "No. It has its own group of 30, and this is one of them.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/pro-delegators-cosmos-qfylwn", text: "PRO Delegators on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/golden-ratio-staking-osmosis-ex7hxr",
    operatorAddress: "osmovaloper16n0t7lmy4wnhjytzkncjdkxrsu9yfjm3ex7hxr",
    name: "Golden Ratio Staking",
    shortName: "Golden Ratio Staking",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Golden Ratio Staking: Osmosis validator commission and rank",
    description: "Golden Ratio Staking is named after a number it calls the most beautiful in the Cosmos. See how to check its validator on Osmosis and what it can charge.",
    paragraphs: [
      { text: "Golden Ratio Staking takes its name from the golden ratio, a number from maths that it calls the most beautiful one in the Cosmos. On Osmosis it was active on 28 December 2026. Trust Wallet's public list of validators has the address, ending in ex7hxr. The commission can go up to 20%, by up to five points a day." },
      { text: "Its old website no longer opens, and the validator now gives its page on X instead. On Injective, its validator is no longer active." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 18 December 2026.",
    questions: [
      {
        question: "What happened on 18 December 2026?",
        answer: "That's the day Osmosis changed to new software. Every operator had to update in time. The record doesn't say whether that's why this validator was locked out.",
        needsRecord: true,
      },
      {
        question: "How do I reach the operator?",
        answer: "The record only gives its page on X. Before you follow advice from there, check that you're on the right account, because fake ones are common.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/golden-ratio-staking-cosmos-ugq8ak", text: "Golden Ratio Staking on Cosmos Hub" }, { href: "/v/golden-ratio-staking-juno-55z7gm", text: "Golden Ratio Staking on Juno" }] },
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/highstakes-ch-daily-airdrops-osmosis-9ue74s",
    operatorAddress: "osmovaloper1czsuul2n7252wcrvk9dvjcjg2qn2qcdd9ue74s",
    name: "HighStakes.ch | Daily Airdrops",
    shortName: "HighStakes.ch",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "HighStakes.ch: Osmosis validator commission and rank",
    description: "HighStakes.ch hands out its own points for staking OSMO and can add your rewards to your stake. See how the two differ and what each asks of you.",
    paragraphs: [
      { text: "There are two extras for people who stake OSMO with HighStakes.ch, a validator from Switzerland. The first is IBEX, its own points. Osmosis is one of the networks where you can collect them." },
      { text: "The second is REStake: if you allow it, HighStakes.ch adds your rewards to your stake twice a day, starting at 0.1 OSMO. We saw that at work on the chain on 28 December 2026. The commission can go up to 20%, by one point a day at most. Its Osmosis page gives the address, ending in 9ue74s." },
    ],
    questions: [
      {
        question: "Which of the two comes from Osmosis?",
        answer: "Only the rewards that REStake adds. The points come from HighStakes.ch, which decides what they're worth and who gets them.",
      },
      {
        question: "Does \"Daily Airdrops\" mean free OSMO every day?",
        answer: "No. It means the points. HighStakes.ch says you can exchange them for ATOM or USDC. You have to register, and you need a minimum stake with it over all networks.",
      },
    ],
    links: [
      { lead: "Also run by HighStakes.ch: ", links: [{ href: "/v/highstakes-ch-daily-airdrops-cosmos-keggdn", text: "Cosmos Hub" }, { href: "/v/highstakes-ch-daily-airdrops-injective-lhddfz", text: "Injective" }] },
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/crosnest-osmosis-05lk04",
    operatorAddress: "osmovaloper1u6jr0pztvsjpvx77rfzmtw49xwzu9kas05lk04",
    name: "Crosnest",
    shortName: "Crosnest",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "Crosnest: Osmosis validator commission and rank",
    description: "Crosnest has been on Osmosis since the first days and adds even tiny rewards to your stake. See how that works and how its commission can change.",
    paragraphs: [
      { text: "Crosnest was there when Osmosis had only just started: the chain has counted its signatures since block 22,866 of what are now more than 79 million. It's also one of the operators that carry messages between Osmosis and other blockchains." },
      { text: "If you don't have much OSMO, one detail may matter to you. With REStake switched on, Crosnest adds your rewards to your stake once a day from 0.01 OSMO, a very low minimum. The commission can go up to 20%, by one point a day at most. Crosnest's public address file lists this validator, ending in 05lk04." },
    ],
    questions: [
      {
        question: "Why do validators set a minimum at all?",
        answer: "They pay the transaction fee each time. For very small rewards, the fee can cost them more than you gain.",
      },
      {
        question: "Do I have to switch REStake on?",
        answer: "Yes, it only works after you give permission in the REStake app, and you can take that back. Without it, your rewards wait until you claim them.",
      },
    ],
    links: [
      { lead: "Also run by Crosnest: ", links: [{ href: "/v/crosnest-cosmos-ujp9wv", text: "Cosmos Hub" }, { href: "/v/crosnest-injective-vlt3rt", text: "Injective" }, { href: "/v/crosnest-juno-ak38wz", text: "Juno" }] },
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/jabbey-osmosis-h8af89",
    operatorAddress: "osmovaloper1xwazl8ftks4gn00y5x3c47auquc62ssuh8af89",
    name: "jabbey",
    shortName: "jabbey",
    written: "28 December 2026",
    changed: "2026-12-31",
    title: "jabbey: Osmosis validator commission and rank",
    description: "jabbey is one person who cut back from more than 15 networks to two, Osmosis and Cosmos Hub. See what else they build and what the commission can do.",
    paragraphs: [
      { text: "Behind jabbey is one person, who describes themselves on the chain as \"just another dad in the cosmos\". Between 2021 and 2023 they ran validators on more than 15 networks. Today it's two: Cosmos Hub and Osmosis." },
      { text: "The rest of their time goes into software, such as a tool that finds mistakes in code written by AI. Their website links to this validator, ending in h8af89. The commission can't change right now, because 10% is both the lowest Osmosis allows and jabbey's own ceiling." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 11 December 2026.",
    questions: [
      {
        question: "Is one person enough to run a validator?",
        answer: "It can be. Many small validators work that way. The difference shows when something breaks at night: a company may have somebody else on duty.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/jabbey-cosmos-qlj02r", text: "jabbey on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
];
