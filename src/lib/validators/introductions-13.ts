/**
 * The thirteenth list of validator introductions: forty more for Solana,
 * approved by the project owner (2026-12-30). The rules, and what each field means, are in
 * `introductions.ts`, which joins the lists. Import them from there.
 */

import type { ValidatorIntroductionEntry } from "@/lib/validators/introductions";

export const VALIDATOR_INTRODUCTIONS_13: readonly ValidatorIntroductionEntry[] = [
  {
    path: "/v/etcw7i-mxtc-solana-mpmxtc",
    operatorAddress: "ETcW7iuVraMKLMJayNCCsr9bLvKrJPDczy1CMVMPmXTc",
    name: "Stakeware",
    shortName: "Stakeware",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Stakeware: Solana validator commission and rank",
    description: "Stakeware keeps two free tools running that hand out practice SOL to developers. See how it votes for its stakers and what it takes from rewards.",
    paragraphs: [
      { text: "Stakeware keeps two websites going that many Solana developers need: one gives out practice SOL for trying out apps, the other for test validators. It also maintains a public list of computers that can run a validator. All of it is free, and the validator's income pays for it." },
      { text: "Stakeware publishes how it votes on Solana's future, with its reasons. If you disagree, you can overrule its vote for your own stake. On 30 December 2026, it took nothing from the new SOL and 10% of the tips that traders pay to go first. Its site shows the vote address, which ends in uCzMX6." },
    ],
    questions: [
      {
        question: "Is practice SOL worth anything?",
        answer: "No. It only exists on Solana's test networks, so developers can try things without real money. You can't stake it here.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/ddnaqx-shdp-solana-hoshdp",
    operatorAddress: "DDnAqxJVFo2GVTujibHt5cjevHMSE9bo8HJaydHoshdp",
    name: "Block Logic +MEV +Triton",
    shortName: "Block Logic",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Block Logic: Solana validator commission and rank",
    description: "Block Logic runs validators.app, a free site for looking up Solana validators. See how it can warn you, and what its own validator takes.",
    paragraphs: [
      { text: "Block Logic runs validators.app, a free website where anyone can look up how Solana's validators are doing. If you sign up, it can email you when a validator you follow changes its commission." },
      { text: "So when you look Block Logic up there, you're on its own site. On 30 December 2026, it took 2% of the new SOL and 2% of the tips that traders pay to go first. The people who run it work from India and from Colorado in the US. The vote address on its site ends in xvD1Bs." },
    ],
    questions: [
      {
        question: "Do I have to stake with Block Logic to get the emails?",
        answer: "No. The watchlist on validators.app works for any Solana validator. You only need an account there.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/va1idl-rajh-solana-3erajh",
    operatorAddress: "Va1idLRtYEtVFJFsvz8vtt1uCJgea4Q1zi2Rh3eraJh",
    name: "validator.com",
    shortName: "validator.com",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "validator.com: Solana validator commission and rank",
    description: "validator.com made a free check that shows whether your staked SOL still earns anything. See how it works and what this validator takes.",
    paragraphs: [
      { text: "SOL that's staked with a validator that has stopped earns nothing, and that's easy to miss. validator.com made a free check for that. You paste your address, and it shows whether your stake is still at work. You don't connect a wallet or sign anything." },
      { text: "Its site also has guides, for example on staking step by step and on finding your rewards for a tax return. It has run its Solana validator since 2022. On 30 December 2026, it took 5% of the new SOL and 8% of the tips that traders pay to go first. The vote address on its site ends in L3uYKj." },
    ],
    questions: [
      {
        question: "What can I do if my validator has stopped?",
        answer: "Your SOL is still yours. You can unstake it, wait until the epoch ends, and stake it with another validator.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/vxida3-c8gp-solana-rqc8gp",
    operatorAddress: "vxida39xd7rX96zC4deP9gBteuRXhp9BbioHCrqC8gp",
    name: "Vortex 🌪",
    shortName: "Vortex",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Vortex: Solana validator commission and rank",
    description: "Vortex has a free dashboard that compares every Solana validator. See what it shows, who is behind it and what its own validator takes.",
    paragraphs: [
      { text: "Vortex measures how Solana's validators do their job and shows the results to everyone. Its dashboard covers votes, blocks, income and stake, and it's free without an account. Developers can get the same data for their own tools." },
      { text: "It ranks its own validator there as well, so you can compare it with the rest. On 30 December 2026, it took 5% of the new SOL and nothing from the tips that traders pay to go first. A company called Starry Studio runs it. The vote address on its site ends in 9yFiDD." },
    ],
    questions: [
      {
        question: "Does Vortex say who I should stake with?",
        answer: "The homepage invites you to stake with Vortex itself. Its legal notice says that the rankings are general information and no advice, and that this includes its own validator.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/r2d2im-fruq-solana-wbfruq",
    operatorAddress: "R2D2imoV8nXk1ngT9v4dEK65We4uLNyUarTBdWbFruq",
    name: "🤖 RoboRun.xyz",
    shortName: "RoboRun.xyz",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "RoboRun.xyz: Solana validator commission and rank",
    description: "RoboRun makes three free tools for people who run or build on Solana. See what they do and what its validator takes from your rewards.",
    paragraphs: [
      { text: "RoboRun gives away the tools it builds. There are three, all open for anyone to read and copy. One spreads an app's requests over several Solana servers. One teaches AI helpers to check on a validator. And one notices when a program on Solana changes the way it's used." },
      { text: "Its website, in English and Chinese, says that people who stake here help to keep the tools maintained. On 30 December 2026, the validator took 5% of the new SOL and nothing from the tips that traders pay to go first. The vote address on the site ends in uUUWNj." },
    ],
    questions: [
      {
        question: "Do I need these tools to stake?",
        answer: "No. They're for developers and for people who run validators. To stake, a wallet that supports Solana is enough.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/8vk6qp-5jhu-solana-5e5jhu",
    operatorAddress: "8vk6QpG93JSaQCSgnycBsv5qmfQBk4qC9FjNA35E5JhU",
    name: "Tinydancer",
    shortName: "Tinydancer",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Tinydancer: Solana validator commission and rank",
    description: "Tinydancer built a program that checks Solana without a big server. See why that matters and what its validator takes from your rewards.",
    paragraphs: [
      { text: "Checking what happens on Solana normally takes a powerful server. Tinydancer built a small program that does it by testing random samples instead. It calls this Solana's first light client. The code is public, but it's an early version from 2023." },
      { text: "It describes itself as a team of two engineers, and says the validator pays for its research. Today, that's about tools for programmers. On 30 December 2026, it took 5% of the new SOL and 10% of the tips that traders pay to go first. The vote address on its site ends in 5sVPa5." },
    ],
    questions: [
      {
        question: "What is a light client?",
        answer: "A program that checks a blockchain for itself without storing all of it. That way, you don't have to believe somebody else's server.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/syndic-xeug-solana-d9xeug",
    operatorAddress: "SyndicAgdEphcy5xhAKZAomTYhcF8xhC7za2UD9xeug",
    name: "Syndica",
    shortName: "Syndica",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Syndica: Solana validator commission and rank",
    description: "Syndica writes its own version of the software that Solana runs on. See why that helps, and how long its validator was offline in late 2026.",
    paragraphs: [
      { text: "Syndica is writing its own version of Solana's validator software, called Sig, and anyone can read the code. That helps the whole network: if every validator used the same program, one mistake in it could stop them all." },
      { text: "Its validator was offline for more than five days in December 2026, from the 19th to the 24th, according to Stakewiz. In October, it was offline for about a day. Stake earns nothing while a validator is offline. On 30 December 2026, it was back and took nothing, neither from the new SOL nor from the tips that traders pay to go first. The vote address on its site ends in xgevLH." },
    ],
    questions: [
      {
        question: "Did stakers lose SOL while it was offline?",
        answer: "No. Solana doesn't take stake as a penalty. They missed the rewards for the time it was offline.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/md1afz-fx1e-solana-effx1e",
    operatorAddress: "mD1afZhSisoXfJLT8nYwSFANqjr1KPoDUEpYTEfFX1e",
    name: "Block Parliament 🦉",
    shortName: "Block Parliament",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Block Parliament: Solana validator commission and rank",
    description: "Somebody who works on Solana's main software also runs this validator. See why, how openly it explains its security, and what it takes.",
    paragraphs: [
      { text: "The person who runs Block Parliament also works on Agave, the software most Solana validators use. The website gives the reason for doing both: to see Solana from the operator's side and not only from the code." },
      { text: "It also explains in public how the validator is protected, down to which key is kept offline. On 30 December 2026, it took 5% of the new SOL and 10% of the tips that traders pay to go first. The vote address on its site ends in KeuQPg." },
    ],
    questions: [
      {
        question: "Is this an official validator of the Agave team?",
        answer: "No. It's one contributor's own validator. The team behind Agave is called Anza, and it's listed on Solana under its own name.",
      },
    ],
    links: [
      { lead: "Anza, listed under its own name: ", links: [{ href: "/v/anza1r-sajd-solana-ibsajd", text: "Anza on Solana" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/1ggyzg-szlt-solana-pnszlt",
    operatorAddress: "1ggyZGbYtEo1WrV1kmXfnvhPeSPxrYAXoDBeApnszLT",
    name: "Iggyz",
    shortName: "Iggyz",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Iggyz: Solana validator commission and rank",
    description: "Iggyz is a small Solana validator named after a dog breed. See what its operator helped to build on Solana and what it takes from rewards.",
    paragraphs: [
      { text: "Whoever runs Iggyz has worked on something you use when you stake SOL: Solana's staking program itself. The website also names the program behind stake pools and the newer kind of Solana token as work its operator contributed to." },
      { text: "The name comes from the Italian greyhound, or iggy, a dog that's small and strong. On 30 December 2026, the validator took 5% of the new SOL and 8% of the tips that traders pay to go first. The vote address on its site ends in HhkaFh." },
    ],
    questions: [
      {
        question: "Who is behind Iggyz?",
        answer: "The website says a core engineer, without giving a name.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/nymsgg-ygdv-solana-lpygdv",
    operatorAddress: "nymsGg7ZXcYBwGYKZL8qEHk9PQ8sAkKvnXgUNLPyGDV",
    name: "Hypo Nyms",
    shortName: "Hypo Nyms",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Hypo Nyms: Solana validator commission and rank",
    description: "Hypo Nyms promises a month's notice before it raises its commission. See who runs it, what it does for Solana and what it takes today.",
    paragraphs: [
      { text: "Hypo Nyms makes a promise that few people think to ask for: if its commission ever goes up, it will say so at least a month before. You can subscribe to the page where it would be announced." },
      { text: "It's a promise and not a rule of the network. The operator does research on Solana's core software and says that most of the profit goes back into that work and into young teams that build on Solana. On 30 December 2026, it took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address on its page ends in gpmYaQ." },
    ],
    questions: [
      {
        question: "What does Solana itself require?",
        answer: "Only a short delay. A rise in the ordinary commission counts after one to two days. The commission on tips can change without that wait.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/refiqm-qnfr-solana-f2qnfr",
    operatorAddress: "ReFiqMfGnc7tW8WQtFFcJRPZSDAWDBnAsdoFYF2QnfR",
    name: "ReFi Hub",
    shortName: "ReFi Hub",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "ReFi Hub: Solana validator commission and rank",
    description: "ReFi Hub uses part of its staking fees to plant corals and mangroves. See with whom, who helps run the validator and what it takes from you.",
    paragraphs: [
      { text: "Part of what ReFi Hub earns from staking goes into the sea. It pays for corals and mangroves with partner groups, among them SeaTrees in Costa Rica and Coral Guardian in Indonesia." },
      { text: "Its website ties that share to its token, refiSOL, and to large stakes. If you stake directly with a smaller amount, ask whether yours counts. It runs the validator together with Pine Stake. On 30 December 2026, it took 5% of the new SOL and 10% of the tips that traders pay to go first. The vote address on its site ends in 359NUx." },
    ],
    questions: [
      {
        question: "Is staking here the same as investing in its energy projects?",
        answer: "No. ReFi Hub also offers shares in the income of solar plants and of chargers for electric cars. That's a separate product with its own risks. Staked SOL stays in a stake account that you control.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/lua1fx-2wsb-solana-uf2wsb",
    operatorAddress: "Lua1fxRRHCnjVAYdfGyv2GbUsRHGM2DN2wgpWuF2WSb",
    name: "Lua Sol Labs",
    shortName: "Lua Sol Labs",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Lua Sol Labs: Solana validator commission and rank",
    description: "Lua Sol Labs gives part of its income to children's charities and lists every transfer. See who has received money and what it takes from you.",
    paragraphs: [
      { text: "Lua Sol Labs sets part of its validator income aside for children's charities, and it lists every transfer on its website. The list shows three so far: for research on childhood cancer, for children with heart disease and for children who go hungry. The latest one is from 14 January 2026." },
      { text: "It's a small company and not a charity itself, as the website says. It also has a free tool for people who run validators. On 30 December 2026, it took 5% of the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in orf6tJ." },
    ],
    questions: [
      {
        question: "Does the donation come out of my rewards?",
        answer: "No. The website says it's a share of the validator's own income, so nothing comes off on top of the commission.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/afztwy-xtkc-solana-ryxtkc",
    operatorAddress: "AfZTWYoFQbzqCMmUBTD7XwxFvjob1FVyCvkaXRryxtKc",
    name: "Digital Energy",
    shortName: "Digital Energy",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Digital Energy: Solana validator commission and rank",
    description: "After 30 years as a dentist, its founder now runs this Solana validator. See the story, and why one of its pages gives the wrong commission.",
    paragraphs: [
      { text: "Digital Energy was built by a dentist. After 30 years with a practice in New Jersey, its founder now runs the validator full-time and tells the whole story on the website. It has worked on Solana since May 2023, from Singapore with a spare in Dallas." },
      { text: "One thing in that story is out of date. It still says there's no commission, but Digital Energy went from 0% to 5% on 30 March 2026, and its homepage gives the reason. On 30 December 2026, it took 5% of the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in 5r8sXo." },
    ],
    questions: [
      {
        question: "Why did the commission go up?",
        answer: "Digital Energy says it's to keep the validator going in the long run.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/2xmhzk-o82c-solana-9mo82c",
    operatorAddress: "2XmhZKHmfjku3T3nC9xKhgr5bm1CAmWXqNsNt49mo82C",
    name: "Soldea Kitchen",
    shortName: "Soldea Kitchen",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Soldea Kitchen: Solana validator commission and rank",
    description: "Soldea Kitchen is a Solana validator with a recipe collection. See what it has to do with staking and what it takes from your rewards.",
    paragraphs: [
      { text: "Soldea Kitchen comes with recipes. Its website has breakfasts, salads, dinners and sweets for people who spend long days in front of a screen. It calls itself Solana's first wellness validator." },
      { text: "Behind the recipes is a normal validator. On 30 December 2026, it took 5% of the new SOL and nothing from the tips that traders pay to go first. The website doesn't say much about how it's run. It does show the vote address, which ends in ZUmXmR." },
    ],
    questions: [
      {
        question: "Do I have to stake to see the recipes?",
        answer: "No. They're open to everyone on its website.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/minel1-kffy-solana-v8kffy",
    operatorAddress: "mineL1YNwcRnxN93B2sX6q22R11WfRqxnY4NBV8KfFY",
    name: "Exo Tech",
    shortName: "Exo Tech",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Exo Tech: Solana validator commission and rank",
    description: "Exo Tech builds software for other companies and publishes research about Solana. See what its validator pays for and what it takes from you.",
    paragraphs: [
      { text: "Exo Tech writes software for other companies, from payment systems to programs on Solana. It also publishes its research and has a podcast. Its description on the network says that the validator's income goes into open research on Solana." },
      { text: "The company started in 2024, and its founders have worked on Solana since 2020. On 30 December 2026, the validator took 5% of the new SOL and 10% of the tips that traders pay to go first. Its website shows the vote address, which ends in 71sW23." },
    ],
    questions: [
      {
        question: "Is Exo Tech the same as Exo Technologies?",
        answer: "Yes. The company is called Exo Technologies, and it uses the shorter name on Solana. Its website links the two through the vote address.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/8pyp3v-rv3w-solana-dcrv3w",
    operatorAddress: "8pyp3vfVPRziYdAYEyqkwytdBbdVbQmHqfQAVDcRV3w",
    name: "Rustiq Technology",
    shortName: "Rustiq Technology",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Rustiq Technology: Solana validator commission and rank",
    description: "Rustiq Technology works on hardware to make Solana faster. See what its validator takes, and why Stakewiz puts a warning next to its name.",
    paragraphs: [
      { text: "Rustiq Technology, from the UK, has been on Solana since 2020 and works on special hardware to make the network faster. It also gives new stakers a fair tip: split your SOL over five to ten validators in different places. On 30 December 2026, it took 1% of the new SOL and 8% of the tips that traders pay to go first." },
      // cadence-pressure-guard:allow — says what we didn't check, asks nothing of the reader
      { text: "One thing to know before you stake: Stakewiz, a site that compares Solana validators, puts a warning next to Rustiq. On 30 December 2026, it said that Rustiq has been identified as taking part in harmful trading such as sandwiching. That's what Stakewiz says, and we haven't checked it ourselves. The vote address on Rustiq's site ends in XGbFJr." },
    ],
    questions: [
      {
        question: "What is sandwiching?",
        answer: "Somebody sees your trade coming, buys just before it and sells just after. You get a worse deal, and they keep the difference. It hurts people who trade, not the SOL you've staked.",
      },
    ],
    links: [
      { lead: "Stakewiz's owner also runs: ", links: [{ href: "/v/la1nez-m3wc-solana-rpm3wc", text: "Laine on Solana" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/simpro-xyjb-solana-hjxyjb",
    operatorAddress: "simpRo1FrQYGa1moicfgnPDp6KyE38d4gYrZzhjXYJb",
    name: "Simpdigit",
    shortName: "Simpdigit",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Simpdigit: Solana validator commission and rank",
    description: "Simpdigit is a Solana validator from Brazil that also explains the downsides. See what it says about staking tokens and what it takes from you.",
    paragraphs: [
      { text: "Simpdigit tells you about the drawbacks as well as the advantages. It has a staking token of its own, digitSOL, and still explains that such tokens cost a fee and can lose touch with the value of the SOL behind them." },
      { text: "One person has run it from Brazil since 2022. The website is in English and Portuguese and takes its numbers straight from the network. On 30 December 2026, it took 5% of the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in 9UD1hp." },
    ],
    questions: [
      {
        question: "Should I stake directly or use digitSOL?",
        answer: "Simpdigit describes it like this: direct staking is simpler, but it takes until the next epoch to get your SOL back. The token can be used in the meantime, with extra risks.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/4k6wgp-5zsf-solana-eg5zsf",
    operatorAddress: "4k6wgP5WPBKQpsFGtzuXNrjcTE2fKWLj17nDvFeG5zSF",
    name: "Dawn Labs",
    shortName: "Dawn Labs",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Dawn Labs: Solana validator commission and rank",
    description: "Dawn Labs built its Solana validator for companies in Japan first. See what it says about its security audit and what it takes from your rewards.",
    paragraphs: [
      { text: "Dawn Labs says an outside auditor checked how it protects its systems, for the three months up to 1 October 2026. It built its validator for companies in Japan first, and its website is in Japanese and English." },
      { text: "You can stake here from your own wallet too. On 30 December 2026, it took nothing from the new SOL and nothing from the tips that traders pay to go first. The company behind it is called Chain Tec Lab. The vote address on its site ends in L19xBc." },
    ],
    questions: [
      {
        question: "What does the audit tell me?",
        answer: "It's called SOC 2 Type II. An auditor checks for a few months whether a company sticks to its own security rules. It doesn't promise that nothing can go wrong.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/c1ockd-yzca-solana-ysyzca",
    operatorAddress: "C1ocKDYMCm2ooWptMMnpd5VEB2Nx4UMJgRuYofysyzcA",
    name: "Overclock",
    shortName: "Overclock",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Overclock: Solana validator commission and rank",
    description: "Overclock is building a program that lets you check Solana on an ordinary computer. See what it's called and what its validator takes.",
    paragraphs: [
      { text: "Overclock wants people to be able to check Solana for themselves at home. Its program, Mithril, does that on a small computer, where you'd normally need a server in a data center. The code is public, but the team says it isn't finished and hasn't had a recent security audit." },
      { text: "The team started its validator in June 2022, and its website walks beginners through staking. On 30 December 2026, it took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in Ccyr1t." },
    ],
    questions: [
      {
        question: "Can I run Mithril myself?",
        answer: "Yes, if you know your way around a Linux computer. It's for checking the network. You don't need it to stake.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/leapzt-7crl-solana-qa7crl",
    operatorAddress: "LeapzTYnLnD19fbZiSToNFDfCCRJkxj4uL7htqa7cRL",
    name: "Leapfrog Systems 💎 No Fees",
    shortName: "Leapfrog Systems",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Leapfrog Systems: Solana validator commission and rank",
    description: "Leapfrog Systems tells stakers how to spot people who pretend to be a validator. See its advice and what it takes from your rewards.",
    paragraphs: [
      { text: "Leapfrog Systems warns its stakers about fakes. It says it will never send you an NFT, write to you first or ask for your secret recovery words, and it tells you not to connect your wallet to a site you don't fully trust." },
      { text: "It has run its validator since October 2021, from London, and also has a site called TopValidators, where you can see and manage your stake. On 30 December 2026, it took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in dbq2u4." },
    ],
    questions: [
      {
        question: "Does an epoch take 36 hours, as Leapfrog says?",
        answer: "Not any more. Solana shortened its periods in 2026, and an epoch now takes about 26 hours.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/7y5vhv-kwrl-solana-nwkwrl",
    operatorAddress: "7y5VhV4fkz6r4zUmH2UiwPjLwXzPL1PcV28or5NWkWRL",
    name: "Haus – Best APY & No Fees",
    shortName: "Haus",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Haus: Solana validator commission and rank",
    description: "Haus writes a digest about staking on Solana, the only network it works on. See which of its offers you have to ask for and what it takes.",
    paragraphs: [
      { text: "Haus works on Solana and nothing else, by its own account since 2021. It also writes a digest about what's new for people who stake SOL, and anyone can subscribe." },
      { text: "It offers to share half of what it earns for making blocks, but that isn't automatic. You need at least 5,000 SOL staked here, and you have to write to Haus first. On 30 December 2026, it took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in KnUVWH." },
    ],
    questions: [
      {
        question: "Can Haus change its offer?",
        answer: "Yes. It's an offer on its website and not a rule of the network. Ask for the current terms before you count on it.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/9pbhfu-7nx2-solana-du7nx2",
    operatorAddress: "9pBHfuE19q7PRbupJf8CZAMwv6RHjasdyMN9U9du7Nx2",
    name: "H2O Nodes💧",
    shortName: "H2O Nodes",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "H2O Nodes: Solana validator commission and rank",
    description: "H2O Nodes lets its stakers disagree with it. See how it votes on Solana's future, where it runs its server and what it takes from rewards.",
    paragraphs: [
      { text: "H2O Nodes shows how it votes on Solana's future, with a short reason for each vote. If you stake here and see it differently, you can write to them. They say they can split their vote or change it to match yours." },
      { text: "It has run its Solana validator since 2022, on its own hardware, and says no other validator is in the same data center. On 30 December 2026, it took 5% of the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in THKTHa." },
    ],
    questions: [
      {
        question: "How long does it take to get my SOL back?",
        answer: "Up to about 26 hours. The H2O Nodes page still says two days, but Solana shortened its periods in 2026.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/prgnnb-bgkn-solana-v1bgkn",
    operatorAddress: "PRGNnb8DxVcP2WjSHfVRGgc8SkA5u6dbMwoTVV1BGKN",
    name: "Paragon",
    shortName: "Paragon",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Paragon: Solana validator commission and rank",
    description: "Paragon has tools for splitting, merging and moving staked SOL. See how its extra rewards work, who gets them and what it takes from you.",
    paragraphs: [
      { text: "Paragon helps with the fiddly side of staking. On its website you can split a stake, put two together, unstake, or move SOL you've staked somewhere else." },
      { text: "It also pays extra rewards, but not to everyone who stakes here. You get them if you stake on its website or hold its token. If you stake from a wallet app, you have to verify that wallet with Paragon first. On 30 December 2026, it took 5% of the new SOL and 8% of the tips that traders pay to go first. The vote address on its site ends in ebPxXq." },
    ],
    questions: [
      {
        question: "Do I have to connect my wallet to Paragon?",
        answer: "Only for its tools and the extra rewards. You can stake with it from a normal wallet app without its website.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/ppppoq-iyhe-solana-rziyhe",
    operatorAddress: "ppppoqHcHVzigV6SK4856BAsNxhTAi32hqQQWrziyHE",
    name: "Pesky Penguins 🐧⚡ NOOT NOOT",
    shortName: "Pesky Penguins",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Pesky Penguins: Solana validator commission and rank",
    description: "Pesky Penguins is an NFT collection on Solana with a validator of its own. See what the community does and what it takes from your rewards.",
    paragraphs: [
      { text: "Pesky Penguins began in 2021 as a collection of penguin pictures on Solana, and the community is still going. Its website has a library with the story of a penguin city called Nootopia." },
      { text: "The collection also has a validator, and you don't need a penguin to stake with it. It says its profit goes back into the project. On 30 December 2026, it took 5% of the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in dSeNHx." },
    ],
    questions: [
      {
        question: "Do I get a penguin if I stake here?",
        answer: "No, but you may get something else on top of the rewards in SOL. By its paper of October 2025, people who stake here can also claim PESKY, the project's own token, and the amount grows over time. We couldn't tell whether that still works today.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/mflkso-htr4-solana-bchtr4",
    operatorAddress: "MFLKSo4XDfrBf4FByx76zYM2dXSWcigag7ec2bCHTR4",
    name: "The Mindfolk",
    shortName: "The Mindfolk",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "The Mindfolk: Solana validator commission and rank",
    description: "The Mindfolk's community took over an NFT collection and also runs a Solana validator. See what the income is for and what it takes from you.",
    paragraphs: [
      { text: "The Mindfolk is an NFT collection that its community saved. It started on Solana in January 2022 and ran into trouble, and in the end the founders handed it over to the people who owned the pictures. The website tells that story openly, scandal included." },
      { text: "The validator helps to pay for what the community does now, which includes a podcast. On 30 December 2026, it took 5% of the new SOL and 10% of the tips that traders pay to go first. The vote address on its site ends in NMdFXB." },
    ],
    questions: [
      {
        question: "Do I need a Mindfolk NFT to stake here?",
        answer: "No. Anyone with SOL and a wallet can stake with this validator. The rewards come from Solana and are paid in SOL.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/svsd6t-jsj3-solana-y8jsj3",
    operatorAddress: "svsD6T44XJnuXQWB15sy1pBxxruzrFy8rR7gXy8Jsj3",
    name: "Solana Vibe Station",
    shortName: "Solana Vibe Station",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Solana Vibe Station: Solana validator commission and rank",
    description: "Solana Vibe Station owns the machines it runs on and lets you watch its validator live. See why it wants stake and what it takes from you.",
    paragraphs: [
      { text: "At Solana Vibe Station you can watch the validator at work: its website has a live view of what the machine is doing. The company owns its hardware, in Atlanta and Amsterdam, and paid for its own start." },
      { text: "Its business is giving apps a connection to Solana. The SOL staked here helps it get their transactions through. On 30 December 2026, it took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in XN8hLa." },
    ],
    questions: [
      {
        question: "Why does the website mention two validators?",
        answer: "The company says it runs two, both without a commission. Compare the vote address in your wallet to see which one you've picked.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/bookov-a5lo-solana-m7a5lo",
    operatorAddress: "bookoVmqw4QjVj5BbkFacouadx9M7816wyRkfM7A5Lo",
    name: "The Library",
    shortName: "The Library",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "The Library: Solana validator commission and rank",
    description: "The Library is a free community for people who build on Solana, and it isn't about prices. See what its validator is for and what it takes.",
    paragraphs: [
      { text: "The Library is a free online community for people who start projects on Solana. They talk about technology, tokens and marketing, and the website tells you what it isn't for: if you want to talk about prices, it says, this isn't the right community for you." },
      { text: "It says its validator powers the community. On 30 December 2026, it took 5% of the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in mM3CNN." },
    ],
    questions: [
      {
        question: "Is The Library only about staking?",
        answer: "No. It also has a group that puts money into young companies. The website itself warns that most of those deals will probably go to zero.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/2zykwz-d5tq-solana-tvd5tq",
    operatorAddress: "2zykwzzo1pd3H2oSj5j5SRLTvmpa9Nr2S2Bh8tTVd5Tq",
    name: "zim.one | 0% fee + MEV",
    shortName: "zim.one",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "zim.one: Solana validator commission and rank",
    description: "zim.one builds and repairs servers and has done so since 2016. See until when it promises not to charge a commission on Solana.",
    paragraphs: [
      { text: "zim.one knows its machines from the inside. It has worked with servers since 2016, from putting them together to getting them running again when something breaks, and it shares some of its tools for free." },
      { text: "Its description on Solana says it will take nothing through 2027. That's a promise and not a rule of the network. On 30 December 2026, it did take nothing, neither from the new SOL nor from the tips that traders pay to go first. The vote address on its site ends in ZicB4n." },
    ],
    questions: [
      {
        question: "What happens after 2027?",
        answer: "It doesn't say. Solana lets any validator raise its commission, and a rise in the ordinary one counts after one to two days.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/limea3-vu6e-solana-dmvu6e",
    operatorAddress: "LimeA3gMLb2SjxrKbP7NsWk1UwTZrw4B6Ctc9dmVU6E",
    name: "LimeChain",
    shortName: "LimeChain",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "LimeChain: Solana validator commission and rank",
    description: "LimeChain runs its Solana validator in Sofia and calls it the first in Bulgaria. See who looks after it and what it takes from rewards.",
    paragraphs: [
      { text: "LimeChain put a Solana validator in Bulgaria, and calls it the first active one in the country. The machine stands in Sofia, and the engineers who look after it also build tools for Solana." },
      { text: "LimeChain writes software for other companies and uses the validator to try out new ideas. On 30 December 2026, it took nothing from the new SOL and 5% of the tips that traders pay to go first. The vote address on its site ends in SaWPiq." },
    ],
    questions: [
      {
        question: "Why does it matter where a validator is?",
        answer: "If too many of them stand in the same place, one power cut or one law can hit them all. Validators in more countries make the network harder to stop.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/acvl73-2xmi-solana-vh2xmi",
    operatorAddress: "ACvL73V4GNnxPVfZ7K89jCrYurLyzpEuE9qirjvh2Xmi",
    name: "Kiln2",
    shortName: "Kiln2",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Kiln2: Solana validator commission and rank",
    description: "Kiln2 is the Kiln validator that takes the same share of both kinds of rewards. See how to tell it from Kiln1 and what happened in 2025.",
    paragraphs: [
      { text: "With Kiln2 there's only one number to remember. On 30 December 2026, it took 7% of the new SOL and 7% of the tips that traders pay to go first. Kiln's documentation gives the same figures." },
      { text: "Its sister, Kiln1, takes less of the new SOL but all of the tips. Kiln mentions rebates there, but not who gets them. The two names look alike in a wallet, so check the vote address: Kiln2's ends in vAVzin. After a break-in at Kiln in 2025, one customer, the company SwissBorg, lost SOL. Kiln says it found no sign of other losses." },
    ],
    questions: [
      {
        question: "Was SOL stolen through Kiln?",
        answer: "Yes, from one customer in 2025, after somebody got into Kiln's systems. Kiln says it found no sign that anyone else lost anything. Our text about Kiln1 has more on it.",
      },
    ],
    links: [
      { lead: "Also run by Kiln: ", links: [{ href: "/v/5pprhn-hzsm-solana-gwhzsm", text: "Kiln1 on Solana" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/2t53lv-ebhm-solana-baebhm",
    operatorAddress: "2t53LvZfskcpXkdwLaBnfZLbNgyVHPu2BNFpcRBaEBhM",
    name: "Kevred",
    shortName: "Kevred",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Kevred: Solana validator commission and rank",
    description: "Kevred is a French team that works on the software behind Solana. See what it does for the network and what its validator takes from you.",
    paragraphs: [
      { text: "Kevred is a team from France that works on Solana from the bottom up: the servers, the network between them and the programs on top. It studies two versions of Solana's validator software, Agave and Firedancer, and says it has contributed to both." },
      { text: "It runs its own validator too. On 30 December 2026, it took 5% of the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in anPonS." },
    ],
    questions: [
      {
        question: "What does Kevred mean by instant unstaking?",
        answer: "It isn't something Solana does by itself. The staking form on Kevred's website uses JPool, a separate service, and gives you its token, JSOL. If you stake directly, from a wallet, you wait until the epoch ends.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/eaw9vx-4vtc-solana-854vtc",
    operatorAddress: "EAW9vxqogvdPNapq7QTDpiVTHK6o7begUhPVnf854VTc",
    name: "Solana Qubits",
    shortName: "Solana Qubits",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Solana Qubits: Solana validator commission and rank",
    description: "Solana Qubits writes free guides that show their sources and the day they were updated. See what they cover and what its validator takes.",
    paragraphs: [
      { text: "Solana Qubits writes free guides about staking, about how Solana makes decisions and about what quantum computers could mean for it. Each one shows its sources and the day it was last updated, which makes it easy to see what may be out of date." },
      { text: "Its own commission is a good example. The homepage says it takes 10% of the tips that traders pay to go first, checked in October 2026. On 30 December 2026, the network showed nothing for the tips and 5% of the new SOL. The vote address on its site ends in AngqyY." },
    ],
    questions: [
      {
        question: "Where should a beginner start?",
        answer: "With its short introduction to staking on Solana. It's in the education part of the website and explains the basics without technical words.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/margus-8tfj-solana-go8tfj",
    operatorAddress: "MargusJeV9bkePFLWbbzRNsMVo3Re6h9wKB5Ago8Tfj",
    name: "MARGUS.ONE - REDELEGATE",
    shortName: "MARGUS.ONE",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "MARGUS.ONE: Solana validator commission and rank",
    description: "MARGUS.ONE is closing and asks its stakers to move their SOL. See what happens to SOL that stays here and how to move it to another one.",
    paragraphs: [
      { text: "After 777 epochs, by its own count, MARGUS.ONE is closing, and it tells its stakers openly. Its website, and even its name on Solana, ask you to move your SOL to another validator." },
      { text: "If you still have SOL here, it earns you nothing: on 30 December 2026, the validator kept all of the new SOL and all of the tips that traders pay to go first. It had announced the higher commission as part of closing. Stakewiz, a site that compares Solana validators, also warns that it has been identified as taking part in harmful trading such as sandwiching. The vote address on its site ends in o1SPAc." },
    ],
    questions: [
      {
        question: "How do I move my SOL?",
        answer: "Unstake it in your wallet, wait until the epoch ends, usually up to about 26 hours, and stake it with a validator you choose. Your SOL is yours the whole time.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
    onlyAtFullCommission: true,
  },
  {
    path: "/v/greedk-mnkc-solana-gwmnkc",
    operatorAddress: "GREEDkgav1ox1jYyd9Anv6exLqKV2vYnxMw5prGwmNKc",
    name: "GREED Academy - funding education",
    shortName: "GREED Academy",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "GREED Academy: Solana validator commission and rank",
    description: "GREED Academy teaches the basics of crypto for free, paid for by its Solana validator. See how the lessons work and what it takes from you.",
    paragraphs: [
      { text: "GREED Academy teaches people about crypto for free, and its validator pays for it. There are courses about wallets, tokens and how to look into a project before you join, and one for beginners with six lessons, where a friend puts in 0.1 SOL for you to practise with." },
      { text: "The name comes from a joke in 2023 that got out of hand. It turned into a lesson about approving something without thinking first. On 30 December 2026, the validator took nothing from the new SOL and nothing from the tips that traders pay to go first. Its staking page uses the vote address that ends in WuixMv, but doesn't show it." },
    ],
    questions: [
      {
        question: "How does it pay for courses if it takes nothing from stakers?",
        answer: "With what a validator earns for making blocks. The website says those profits go into education.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/shftkx-vikj-solana-hfvikj",
    operatorAddress: "shftkxnsXmqAkmLgz9Mn7bNB5Fr6mKgFc58kFHfVikj",
    name: "blueshift",
    shortName: "Blueshift",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Blueshift: Solana validator commission and rank",
    description: "Blueshift teaches people to write programs for Solana, free and in several languages. See what's on offer and what its validator takes.",
    paragraphs: [
      { text: "Blueshift teaches people how to build on Solana, and all of its courses are free. They start with what a blockchain is and go on to writing your own programs. Its lessons are open, so other teachers may copy, change and translate them." },
      { text: "The validator is its own as well. On 30 December 2026, it took nothing from the new SOL and 10% of the tips that traders pay to go first. The vote address on its staking page ends in pjYCQ1." },
    ],
    questions: [
      {
        question: "Do I need to know how to code?",
        answer: "Not for the first course. It starts from zero. The later ones are for people who want to write programs.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/8w8v28-ob6z-solana-usob6z",
    operatorAddress: "8W8v28d1fBZE1fkaaHbowJM4hGZGnVHWNK1NyhUsob6Z",
    name: "Michigan Blockchain",
    shortName: "Michigan Blockchain",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Michigan Blockchain: Solana validator commission and rank",
    description: "Students at the University of Michigan run this Solana validator. See what they learn from it, where the income goes and what it takes.",
    paragraphs: [
      { text: "Students run this validator. Michigan Blockchain is a student organization at the University of Michigan, open to every subject, and one of its eight teams looks after the validator. New members learn how it works from the beginning." },
      { text: "What the validator earns goes to the club. On 30 December 2026, it took 5% of the new SOL and 5% of the tips that traders pay to go first. We didn't find the vote address on the club's website. The one with this name on Solana ends in msshrk." },
    ],
    questions: [
      {
        question: "Does the university run the validator?",
        answer: "The website calls it the student organization's own validator. Its members look after it and find people who stake with it.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/8akvj5-zv7c-solana-djzv7c",
    operatorAddress: "8AkVj5aAtJ27tYXeq89cnSf68V43NarFHMx2iSDjZv7c",
    name: "Theta",
    shortName: "Theta",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Theta: Solana validator commission and rank",
    description: "Theta runs its Solana validator in Tokyo and keeps a spare one ready. See how it handles updates and what it takes from your rewards.",
    paragraphs: [
      { text: "Theta runs its validator in Tokyo and keeps a second machine ready in another place. When the software needs an update, it switches to the spare first. If something breaks, though, a person has to make the switch, and the website says so." },
      { text: "On 30 December 2026, it took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in JoUae9." },
    ],
    questions: [
      {
        question: "Is this the Theta blockchain?",
        answer: "No. Theta Network is a blockchain of its own. This is a Solana validator from Japan, and its website doesn't mention any link between the two.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/8bwbbt-xgvr-solana-2dxgvr",
    operatorAddress: "8BwBBt23a6v8HgNsFybpLFiBKLV8vWko2Vft3D2DxGvR",
    name: "Meria",
    shortName: "Meria",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Meria: Solana validator commission and rank",
    description: "Meria is a French company with a licence from the financial regulator. See how long its Solana validator was offline in December 2026.",
    paragraphs: [
      { text: "Meria is a French company that has worked with crypto since 2017. It has a licence from France's financial regulator, the AMF, under the European rules for crypto companies. That licence is about the company's services. It doesn't rate its validator." },
      { text: "The Solana validator was offline for about three days in December 2026, from the 25th to the 28th, according to Stakewiz. Stake earns nothing during that time. On 30 December 2026, it was back and took 3% of the new SOL and 7% of the tips that traders pay to go first. The vote address on its site ends in KEuydk." },
    ],
    questions: [
      {
        question: "Do I need an account with Meria to stake here?",
        answer: "No. You can pick this validator in a wallet that lets you stake SOL. Meria's app is a separate service with its own terms.",
      },
    ],
    links: [
      { lead: "Also listed under this name: Meria on ", links: [{ href: "/v/meria-cosmos-aa5d4f", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/ana2y2-xcfy-solana-q9xcfy",
    operatorAddress: "ana2y2YvQ3ZPMwm6qhnN3nJoUSiT3qx5Pvetkq9xcfY",
    name: "Anagram Staking",
    shortName: "Anagram Staking",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Anagram Staking: Solana validator commission and rank",
    description: "Anagram Staking puts its terms and the company behind it on its website. See what it takes from your rewards and who gets something extra.",
    paragraphs: [
      { text: "Anagram Staking tells you who you're dealing with. Its terms name the company, Reorder the Blocks Ltd., and say that it never holds your SOL." },
      { text: "Stakers with more than 5,000 SOL get something on top, by its own account, and it arrives by itself. For everyone else it's the normal rewards. On 30 December 2026, it took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in oUUBBW." },
    ],
    questions: [
      {
        question: "Its page says I can stake from 0.1 SOL. Is that right?",
        answer: "Not on Solana today. The network needs at least 1 SOL for a new stake.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/asmpvj-1bwr-solana-te1bwr",
    operatorAddress: "AsMpvJ3DZ2Ydu1WTRMAyMH4QjSLiUG39rKzfzvtE1bWr",
    name: "Nordic Staking 0% fee top APY 3+ years",
    shortName: "Nordic Staking",
    written: "30 December 2026",
    changed: "2026-12-31",
    title: "Nordic Staking: Solana validator commission and rank",
    description: "Nordic Staking explains step by step how to stake SOL from two common wallets. See what it takes from your rewards and who runs it.",
    paragraphs: [
      { text: "Nordic Staking makes it easy to begin. Its website shows how to stake from Phantom or Solflare, two common wallets, step by step, and tells you to check the vote address before you choose." },
      { text: "A company called Nordic Staking LLC runs the validator and also advises other companies on software. On 30 December 2026, it took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in 9rRKE9." },
    ],
    questions: [
      {
        question: "Why should I leave some SOL in my wallet?",
        answer: "You need a little for the network's fees and for the account that holds your stake. Nordic Staking says so in its guide too.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
];
