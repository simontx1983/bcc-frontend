/**
 * The twentieth list of validator introductions: nine more for Cronos POS,
 * approved by the project owner (2027-01-01). The rules, and what each field means, are in
 * `introductions.ts`, which joins the lists. Import them from there.
 */

import type { ValidatorIntroductionEntry } from "@/lib/validators/introductions";

export const VALIDATOR_INTRODUCTIONS_21: readonly ValidatorIntroductionEntry[] = [
  {
    path: "/v/🇪🇺-europa-lowest-commission-cryptoorgchain-ktcupv",
    operatorAddress: "crocncl1f5tczesgrq4p0que3qadekk56z3k5nj4ktcupv",
    name: "🇪🇺 Europa - Lowest Commission",
    shortName: "Europa",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Europa: Cronos POS validator commission and rank",
    description: "Europa explains in plain words how staking CRO works and how to choose a validator. See who runs it, where its computer is and what it takes.",
    paragraphs: [
      { text: "Europa's website is a short guide for people who are new to staking CRO. It explains what a validator is, which four things to look at when you choose one, and why you wait 28 days after unstaking. One person runs Europa and says openly where the computer is: in France, rented from the company OVH." },
      { text: "Europa also has a validator on Starknet, and the site links to a step-by-step guide for people who want to run one there themselves. Parts of the site are old: in one place, the name still says 0% commission. On 1 January 2027, Europa took 5%. That's the lowest rate Cronos POS allows, and 76 other validators took the same. It can go up to 20%, by up to five points a day. The address on the site ends in ktcupv." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 23 March 2025.",
    questions: [
      {
        question: "Should I pick a big validator or a small one?",
        answer: "Europa asks you to think about that, too. Size alone doesn't change what you earn. Smaller ones spread the say over the network more evenly. But only the 100 with the most CRO behind them earn rewards, so a very small one can drop out.",
      },
    ],
    links: [
      { lead: "New to this? ", links: [{ href: "/what-is-a-validator", text: "What is a validator?" }] },
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { links: [{ href: "/staking/cronos-pos", text: "Staking on Cronos POS" }] },
    ],
  },
  {
    path: "/v/ateamthrive-🌱-cryptoorgchain-ej85g6",
    operatorAddress: "crocncl1amcxa06n0djycz0qd2cvvdyvd35uunnfej85g6",
    name: "ATeamThrive 🌱",
    shortName: "ATeamThrive",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "ATeamThrive: Cronos POS validator commission and rank",
    description: "ATeamThrive built a page for the 1, 2 and 4-year locks on Cronos POS that works with any validator. See how far it is and what ATeamThrive takes.",
    paragraphs: [
      { text: "ATeamThrive built a page for locked staking on Cronos POS, where you commit your CRO for 1, 2 or 4 years and get a bonus. You don't have to choose ATeamThrive there: you can type in the address of any validator. It says it did that to be fair." },
      { text: "The page is a test version, and ATeamThrive is open about it. Nine of the ten functions are in, and leaving a lock hasn't been tested yet, because the time for that hasn't come. Its site also has a list of locks with the addresses of their owners. Anyone can look this up on Cronos POS, but a list makes it easier. On 1 January 2027, ATeamThrive took 5%. It can go up to 20%, by one point a day at most. The address on its site ends in ej85g6." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 13 October 2023.",
    questions: [
      {
        question: "Does a validator take commission from the lock bonus?",
        answer: "No. On Cronos POS, the commission comes only off the ordinary rewards, whichever validator you choose. The bonus for a lock is paid from a separate fund. If that fund runs short, you can't claim your rewards or leave the lock until it's filled up again.",
      },
      {
        question: "When does a lock end?",
        answer: "The 1, 2 or 4 years normally count from the day you ask to leave, not from the day you lock. After that, you wait the usual 28 days.",
      },
    ],
    links: [
      { lead: "Cronos POS and other chains: ", links: [{ href: "/unstaking-times", text: "Unstaking times on 12 chains, side by side" }] },
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { links: [{ href: "/staking/cronos-pos", text: "Staking on Cronos POS" }] },
    ],
  },
  {
    path: "/v/the-first-og-🌱-cryptoorgchain-xspwdl",
    operatorAddress: "crocncl103cwg3z4mpq5h552s8d0sn0pv2x0ruczxspwdl",
    name: "The First OG 🌱",
    shortName: "The First OG",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "The First OG: Cronos POS validator commission and rank",
    description: "The First OG is a community validator that came back to the Cronos POS top 100 in 2026. See who is behind it and how far its commission can go.",
    paragraphs: [
      { text: "The First OG is back. Only the 100 validators with the most CRO behind them can work on Cronos POS, and after a time outside that group, this one has been part of it again since 20 May 2026. Its website celebrates it, too." },
      { text: "The same team runs GrowVigorously, a validator on a network called BitCanna, and one website covers both. It's written for beginners, but it isn't finished: for the rewards and for the commission on BitCanna, it shows an X instead of a number. On 1 January 2027, The First OG took 5% on Cronos POS. It can go up to 50%, by up to five points a day. The address on the site ends in xspwdl." },
    ],
    questions: [
      {
        question: "What happens to my CRO if a validator drops out of the top 100?",
        answer: "It stays yours, but it earns nothing until the validator is back in. You don't have to wait for that: you can move your stake to another validator.",
      },
    ],
    links: [
      { lead: "Start here: ", links: [{ href: "/what-is-staking", text: "What is staking?" }] },
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { links: [{ href: "/staking/cronos-pos", text: "Staking on Cronos POS" }] },
    ],
  },
  {
    path: "/v/eco-stake-🌱-restake-app-cryptoorgchain-ekcrp9",
    operatorAddress: "crocncl10mfs428fyntu296dgh5fmhvdzrr2stlaekcrp9",
    name: "ECO Stake 🌱 | REStake.app",
    shortName: "ECO Stake",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "ECO Stake: Cronos POS validator commission and rank",
    description: "ECO Stake can add your CRO rewards to your stake twice a day, from 0.1 CRO. See how REStake works on Cronos POS and how it differs from a lock.",
    paragraphs: [
      { text: "With ECO Stake, small rewards don't sit around for long. If you allow it, it adds them to your stake twice a day, as soon as you have 0.1 CRO waiting. We saw both runs on the chain on 31 December 2026, one in the morning and one in the evening. The tool is called REStake. ECO Stake built it, and any validator may use it." },
      { text: "ECO Stake has a green side as well. It says that it gives 10% of its commission to climate projects and has helped to plant thousands of trees. On 1 January 2027, it took 5% on Cronos POS. It can't go above 10%, and it can rise by one point a day at most. Its public address file lists this validator, ending in ekcrp9." },
    ],
    questions: [
      {
        question: "Is REStake the same as locking CRO for 1, 2 or 4 years?",
        answer: "No. A lock ties up your CRO for that time. With REStake, you allow ECO Stake to stake CRO from your wallet, but only with its own validator. It can't send your CRO to anyone. The permission has an end date, and you can take it back before that.",
      },
    ],
    links: [
      { lead: "Also run by ECO Stake: ", links: [{ href: "/v/eco-stake-🌱-restake-app-cosmos-pyd0gq", text: "Cosmos Hub" }, { href: "/v/eco-stake-🌱-restake-app-osmosis-6m2n5t", text: "Osmosis" }, { href: "/v/eco-stake-🌱-restake-app-jackal-ar8q2s", text: "Jackal" }] },
      { lead: "Before you click: ", links: [{ href: "/what-your-wallet-asks", text: "What is your wallet asking you to agree to?" }] },
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { links: [{ href: "/staking/cronos-pos", text: "Staking on Cronos POS" }] },
    ],
  },
  {
    path: "/v/cro-army-cryptoorgchain-mdnfxr",
    operatorAddress: "crocncl1wt7dcgj7rrzk7djctgy2a5wpp2lg5eezmdnfxr",
    name: "CRO Army",
    shortName: "CRO Army",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "CRO Army: Cronos POS validator commission and rank",
    description: "CRO Army shows you how to stake CRO in five steps and says openly that its calculator is only an example. See what it takes and what it can do.",
    paragraphs: [
      { text: "CRO Army is honest about its rewards calculator: the rate in it is \"an editable example, not a promise\". Its website also shows in five steps how to stake CRO, with a tip that helps with every validator: check the address once more before you confirm." },
      { text: "The validator has been on Cronos POS since April 2021, only weeks after the network started. The website talks a lot about team spirit, but it doesn't say who the people behind it are. On 1 January 2027, CRO Army took 5%. It can't go above 10%, but it could get there in a single day. The address on the site ends in mdnfxr." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 5 July 2021.",
    questions: [
      {
        question: "Can CRO Army spend the CRO I stake?",
        answer: "No. Staking doesn't give a validator the right to move your CRO, and only you can unstake it. CRO Army does vote with it on changes to the network, unless you cast your own vote.",
      },
    ],
    links: [
      { lead: "First things first: ", links: [{ href: "/what-is-a-crypto-wallet", text: "What is a crypto wallet?" }] },
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { links: [{ href: "/staking/cronos-pos", text: "Staking on Cronos POS" }] },
    ],
  },
  {
    path: "/v/fish-🎣-cryptoorgchain-8fz8nw",
    operatorAddress: "crocncl1cspup9z0xy8cy2qgyrae43lfmyacz67v8fz8nw",
    name: "crow with knife 🐦\u200D⬛🔪",
    shortName: "crow with knife",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "crow with knife: Cronos POS validator commission and rank",
    description: "crow with knife is a Cronos POS validator with a playful name and plain answers. See what its catch is and why its commission can't go up.",
    paragraphs: [
      { text: "crow with knife has a playful name and gives straight answers. \"What's the catch?\" is one of the questions on its page, and the answer isn't hidden: unstaking takes 28 days without rewards. If a validator signs twice, the people who stake with it lose 5%. And rewards don't grow on their own, so you have to claim them and stake them again yourself." },
      { text: "The commission can't go up. On 1 January 2027 it was 5%, which is both this validator's ceiling and the lowest rate Cronos POS allows. The crow belongs to the community of a token called CAW, and it says that what's left after paying for the servers goes to that token. You don't need CAW to stake CRO. The page also lists every wallet that stakes with the crow, by size. Cronos POS makes that public anyway, but here it's easy to find. The address on the page ends in 8fz8nw." },
    ],
    questions: [
      {
        question: "Can I use REStake with crow with knife?",
        answer: "It doesn't look like it any more. The public REStake list still has this validator, under an older name, but the last run we found was in April 2025.",
      },
    ],
    links: [
      { lead: "What can go wrong: ", links: [{ href: "/staking-risks", text: "Can you lose crypto by staking?" }] },
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { links: [{ href: "/staking/cronos-pos", text: "Staking on Cronos POS" }] },
    ],
  },
  {
    path: "/v/veno-finance-cryptoorgchain-kmuzrt",
    operatorAddress: "crocncl1td4trxpsa3992sqh70erxyeuyjdxdce2kmuzrt",
    name: "Veno.finance",
    shortName: "Veno",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Veno: Cronos POS validator commission and rank",
    description: "Veno turns staked CRO into a token called LCRO that you can use elsewhere. See how that differs from staking with its validator, and what it takes.",
    paragraphs: [
      { text: "With Veno, staked CRO isn't stuck. When you stake in its app, you get LCRO, a token that stands for your staked CRO and that you can use in other apps. Veno runs its own validator for this. If you stake with the validator directly, it's ordinary staking, and you don't get LCRO." },
      { text: "Veno's guide also says what the app costs. Veno keeps 10% of the rewards, with the validator's commission already included, and 0.2% when you leave. Getting your CRO back takes 28 to 32 days. That page was last updated two years ago. On 1 January 2027, the validator took 10%, and it can go up to 20%, one point a day at most. The guide links to this validator, ending in kmuzrt." },
    ],
    questions: [
      {
        question: "Is LCRO as good as CRO?",
        answer: "It isn't the same thing. LCRO depends on Veno's program as well as on the validator. SlowMist, an outside company, checked that program in November 2022, but a check doesn't rule out mistakes. Veno's own risk page says that you can lose everything.",
      },
    ],
    links: [
      { lead: "What can go wrong: ", links: [{ href: "/staking-risks", text: "Can you lose crypto by staking?" }] },
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { links: [{ href: "/staking/cronos-pos", text: "Staking on Cronos POS" }] },
    ],
  },
  {
    path: "/v/kiln-cryptoorgchain-3nwd3r",
    operatorAddress: "crocncl1x0latp7jgk2hf27wakpnafnc4puvdwgq3nwd3r",
    name: "Kiln",
    shortName: "Kiln",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Kiln: Cronos POS validator commission and rank",
    description: "Kiln's guide to staking CRO lists two validators, and one of them has stopped. See which one this is, and what Kiln takes from your rewards.",
    paragraphs: [
      { text: "Kiln has written a guide to staking CRO. It tells you when your first rewards arrive, how long unstaking takes and how rewards can be added to your stake. One part is out of date: Cronos POS doesn't cut your stake when a validator was only offline. The guide also lists this validator, ending in 3nwd3r, and an older one, ending in 4k4kvs. The old one has stopped and earns nothing. Kiln's main website still gave the old address on 1 January 2027, so compare the last letters before you stake." },
      { text: "On the same day, this validator took 15%, and it can't go higher. Kiln's guide says it can add your rewards to your stake if you allow it. The last time we could find that was on 14 September 2026. In September 2025, Kiln found that someone had broken into its systems. One customer, the company SwissBorg, lost Solana. Kiln's posts about it don't mention Cronos." },
    ],
    questions: [
      {
        question: "My CRO is still with the old Kiln validator. What can I do?",
        answer: "It's still yours. You can switch it to this validator or any other with no wait. You can also unstake it, but that takes the usual 28 days, even though the old one has stopped.",
      },
    ],
    links: [
      { lead: "Also run by Kiln: ", links: [{ href: "/v/kiln-cosmos-mkeqee", text: "Cosmos Hub" }, { href: "/v/kiln-injective-we9fx2", text: "Injective" }] },
      { lead: "Still comparing? ", links: [{ href: "/how-to-choose-a-validator", text: "How to choose a validator" }] },
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { links: [{ href: "/staking/cronos-pos", text: "Staking on Cronos POS" }] },
    ],
  },
  {
    path: "/v/crosnest-cryptoorgchain-2euz8u",
    operatorAddress: "crocncl14lv20mvv7k0l87yc6nlqywz4jema2xua2euz8u",
    name: "Crosnest",
    shortName: "Crosnest",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Crosnest: Cronos POS validator commission and rank",
    description: "Crosnest's website shows the six people who run it, with names and what they did before. See what the validator takes on Cronos POS.",
    paragraphs: [
      { text: "Crosnest shows you its faces. Its website names the six people on the team and says what they studied or where they worked. By its own account, the team is active on more than 50 networks." },
      { text: "On Cronos POS, it has been in the group of 100 active validators without a break since 24 August 2026. Its staking page is missing the numbers, though: for most networks, there's only a percent sign where the reward rate should be. On 1 January 2027, Crosnest took 5% here, and it can go up to 20%, by up to five points a day. REStake lists it as adding rewards to people's stake every day, but the last time we could find that was on 15 August 2026. Crosnest's public address file lists this validator, ending in 2euz8u." },
    ],
    questions: [
      {
        question: "What happens to my rewards if nobody adds them to my stake?",
        answer: "They aren't lost. They wait for you until you claim them in your wallet, and then you can stake them yourself.",
      },
    ],
    links: [
      { lead: "Also run by Crosnest: ", links: [{ href: "/v/crosnest-cosmos-ujp9wv", text: "Cosmos Hub" }, { href: "/v/crosnest-osmosis-05lk04", text: "Osmosis" }, { href: "/v/crosnest-injective-vlt3rt", text: "Injective" }, { href: "/v/crosnest-juno-ak38wz", text: "Juno" }] },
      { lead: "Start here: ", links: [{ href: "/what-is-staking", text: "What is staking?" }] },
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { links: [{ href: "/staking/cronos-pos", text: "Staking on Cronos POS" }] },
    ],
  },
];
