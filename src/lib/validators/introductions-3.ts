/**
 * The third list of validator introductions: twenty for Solana, approved by
 * the project owner (2026-12-25). The rules, and what each field means, are
 * in `introductions.ts`, which joins the lists. Import them from there.
 *
 * `operatorAddress` is the validator's identity, which the server uses as its
 * address. The texts give the end of its vote address, the one people stake to.
 */

import type { ValidatorIntroductionEntry } from "@/lib/validators/introductions";

export const VALIDATOR_INTRODUCTIONS_3: readonly ValidatorIntroductionEntry[] = [
  {
    path: "/v/hel1us-e2tu-solana-v1e2tu",
    operatorAddress: "HEL1USMZKAL2odpNBj2oCjffnFGaYwmbGmyewGv1e2TU",
    name: "Helius",
    shortName: "Helius",
    written: "25 December 2026",
    changed: "2026-12-26",
    title: "Helius: Solana validator commission and rank",
    description: "Helius makes tools for Solana developers and also runs a validator. See why it wants people's stake, and how to find its address in your wallet.",
    paragraphs: [
      { text: "Helius takes nothing from the people who stake with it, and it explains why. It makes tools for Solana developers, and the more SOL is staked with its validator, the better it can get their transactions through when the network is busy." },
      { text: "That goes for both commissions: the ordinary one, and the one on tips that traders pay to go first. Both were 0% on 25 December 2026. Helius's staking guide shows the vote address you stake to, which ends in PauBtk." },
    ],
    questions: [
      {
        question: "Could Helius start charging later?",
        answer: "Yes. Any Solana validator can raise its ordinary commission, up to 100%. A rise only counts after one to two days, so there's time to react. The commission on tips can change without that wait.",
      },
      {
        question: "What is hSOL?",
        answer: "A token you get when you stake through Helius's pool. It stands for your staked SOL, and you can use it in other apps. This page is about staking with the validator directly.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/agaspt-zxzz-solana-kszxzz",
    operatorAddress: "AgasPtDaFpC1b9Zuj2xG5CzppnnySEE6F59Yk9KszXzZ",
    name: "Figment",
    shortName: "Figment",
    written: "25 December 2026",
    changed: "2026-12-26",
    title: "Figment: Solana validator commission and rank",
    description: "Figment runs two Solana validators: its own, and one with Ledger's name. See what each one takes and which address belongs to which.",
    paragraphs: [
      { text: "Figment's documentation lists two Solana validators: this one, and Ledger by Figment. Neither costs less than the other. On 25 December 2026, both took 7% of the new SOL and 7% of the tips that traders pay to go first." },
      { text: "What tells them apart is the vote address, the one you stake to. This validator's ends in BzoTN1, and the one with Ledger's name ends in c53dJx." },
    ],
    questions: [
      {
        question: "How do I collect my share of the tips?",
        answer: "It arrives in your stake account by itself, but it isn't staked for you. Figment's documentation has a page on claiming it.",
      },
      {
        question: "Do I need an account with Figment?",
        answer: "No. You can pick this validator in a wallet that lets you stake SOL. Your SOL stays in a stake account that you own.",
      },
    ],
    links: [
      { lead: "Also run by Figment: ", links: [{ href: "/v/e8frwe-bnte-solana-swbnte", text: "Ledger by Figment on Solana" }] },
      { lead: "Also listed under this name: ", links: [{ href: "/v/figment-cosmos-dn6m9d", text: "Figment on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/e8frwe-bnte-solana-swbnte",
    operatorAddress: "E8fRwe9kbkZLYVMq218BAD5fuTqQQe2ukr97cDSwbNTE",
    name: "Ledger by Figment",
    shortName: "Ledger by Figment",
    written: "25 December 2026",
    changed: "2026-12-26",
    title: "Ledger by Figment: Solana validator commission and rank",
    description: "Ledger's name is on this Solana validator, but Figment runs it. See what it takes from your rewards and why Ledger's name isn't always the same operator.",
    paragraphs: [
      { text: "Ledger makes hardware wallets, but it's Figment that runs this validator. Figment's documentation lists it by this name, with the vote address that ends in c53dJx." },
      { text: "Ledger's name can mean a different operator. Solana also has Ledger by Bitwise, and on Cosmos Hub the validator with Ledger's name is Bitwise's too. On 25 December 2026, both Solana ones took 7% of the new SOL and 7% of the tips from traders." },
    ],
    questions: [
      {
        question: "Where is my SOL if I stake it with my Ledger?",
        answer: "In a stake account on Solana that only your own keys control. It doesn't sit on the device, and neither Ledger nor Figment can move it.",
      },
      {
        question: "Can I use a Ledger with another validator?",
        answer: "Yes. This one only carries the name. A Ledger can sign for any Solana validator you choose.",
      },
    ],
    links: [
      { links: [{ href: "/v/ledbq9-ue3v-solana-daue3v", text: "Ledger by Bitwise on Solana" }, { href: "/v/agaspt-zxzz-solana-kszxzz", text: "Figment's own validator on Solana" }, { href: "/v/ledger-by-chorus-one-cosmos-rucvtm", text: "Ledger by Bitwise on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/jupite-fhkr-solana-bjfhkr",
    operatorAddress: "JUPiTERkf97eKN222JwY7bkpWuJnwqKtT44fsbJfhkr",
    name: "Jupiter",
    shortName: "Jupiter",
    written: "25 December 2026",
    changed: "2026-12-26",
    title: "Jupiter: Solana validator commission and rank",
    description: "You can stake SOL with Jupiter directly or through its JupSOL token. See how the two differ, what each one costs and which address to look for.",
    paragraphs: [
      { text: "How you stake with Jupiter decides what you pay. Stake directly with this validator, and it takes 5% of the new SOL and nothing from the tips that traders pay to go first. Choose its token, JupSOL, and a second fee of 5% comes off, but you also share in some of the fees the validator collects from traders." },
      { text: "Jupiter runs an app for swapping tokens on Solana. Its staking page explains both ways and shows the vote address, which ends in gZDiqb. We read it on 25 December 2026." },
    ],
    questions: [
      {
        question: "Can I get my SOL back faster with JupSOL?",
        answer: "Usually, yes. You can swap JupSOL for SOL at any time, for whatever the market gives you. If you staked directly, you wait until the epoch ends, usually up to about 26 hours.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/everp5-tldt-solana-fztldt",
    operatorAddress: "EverP5wPy5vUadUm9FFrw8LQJFMjNXnqvYuvzeFzTLDT",
    name: "Everstake",
    shortName: "Everstake",
    written: "30 December 2026",
    changed: "2027-01-01",
    title: "Everstake: Solana validator commission and rank",
    description: "A Solana validator can take a share of two kinds of rewards. See what Everstake says about each one, and how to check its address on Solana.",
    paragraphs: [
      { text: "Everstake's own Solana page shows the vote address you stake to, which ends in aM29mF, so you can check that you have the right one. It also gives the commission you see here, 7%." },
      { text: "That isn't its only commission on Solana. On 30 December 2026, it also kept all of the tips that traders pay to go first, and we didn't find that on its page. Tips are the smaller part. In an epoch we looked at in December 2026, they made up 2% to 3% of all rewards. On 15 September 2026, its validator was offline for more than an hour in all, in several short pieces." },
    ],
    questions: [
      {
        question: "Where can I see who keeps the tips?",
        answer: "Not on our pages yet. Sites that follow Solana validators, such as Stakewiz, show it as the MEV or Jito commission.",
      },
    ],
    links: [
      { lead: "Also listed under this name: Everstake on ", links: [{ href: "/v/everstake-cosmos-6eete3", text: "Cosmos Hub" }, { href: "/v/everstake-injective-lgpp24", text: "Injective" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/5pprhn-hzsm-solana-gwhzsm",
    operatorAddress: "5pPRHniefFjkiaArbGX3Y8NUysJmQ9tMZg3FrFGwHzSm",
    name: "Kiln1",
    shortName: "Kiln1",
    written: "25 December 2026",
    changed: "2026-12-31",
    title: "Kiln1: Solana validator commission and rank",
    description: "Kiln has two Solana validators, Kiln1 and Kiln2. See how they differ, what Kiln says about tips, and what happened to a customer's SOL in 2025.",
    paragraphs: [
      { text: "Kiln1 and Kiln2 belong to the same company, but they take different shares. On 25 December 2026, Kiln1 took 5% of the new SOL and all of the tips from traders. Kiln2 took 7% of each." },
      { text: "Kiln's documentation lists both. Next to Kiln1's 100% it says \"offchain rebates & compounding\", but not who gets that money back. If you stake from your own wallet, ask Kiln whether that includes you. The vote address here ends in u5v28m. In 2025, an attacker got into Kiln's systems and changed a service that prepares transactions, and one customer, the company SwissBorg, lost SOL. Kiln says it found no sign that anyone else did." },
    ],
    questions: [
      {
        question: "Was SOL stolen through Kiln?",
        answer: "Yes, in 2025. Someone got into Kiln's systems and changed a transaction that a customer was about to approve, and that customer's SOL was taken. Kiln says it found no sign that anyone else lost anything.",
      },
    ],
    links: [
      { lead: "Also run by Kiln: ", links: [{ href: "/v/acvl73-2xmi-solana-vh2xmi", text: "Kiln2 on Solana" }, { href: "/v/kiln-injective-we9fx2", text: "Kiln on Injective" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/gnc339-qta6-solana-91qta6",
    operatorAddress: "GnC339vkyXRm1jRX69dt9mapPPu2LbzXfSDoxc91qta6",
    name: "P2P.org",
    shortName: "P2P.org",
    written: "25 December 2026",
    changed: "2027-01-01",
    title: "P2P.org: Solana validator commission and rank",
    description: "P2P.org says it was an early investor in Solana. See what its validator takes from new SOL and from tips, and where its address is published.",
    paragraphs: [
      { text: "P2P.org says it isn't only a validator here: its record on Solana calls it an early investor in the network and a contributor to it. That's P2P.org's own account." },
      { text: "On 25 December 2026, its validator took 7% of the new SOL and 8% of the tips that traders pay to go first. On 23 July 2026, it was offline for about two hours in all. P2P.org's Solana page mentions tips but gives only the 7%. The same page shows the vote address, which ends in APndvk." },
    ],
    questions: [
      {
        question: "Can P2P.org change what it takes?",
        answer: "Yes, both parts. A rise in the commission on new SOL only counts after one to two days. The one on tips can change without that wait.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/p2p-org-cosmos-734g4w", text: "P2P.org on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/cw9c7h-cd1a-solana-vacd1a",
    operatorAddress: "CW9C7HBwAMgqNdXkNgFg9Ujr3edR2Ab9ymEuQnVacd1A",
    name: "Coinbase 02",
    shortName: "Coinbase 02",
    written: "25 December 2026",
    changed: "2026-12-31",
    title: "Coinbase 02: Solana validator commission and rank",
    description: "Coinbase 02 is one of several Solana validators run by Coinbase. See how to check you have the right address, and how it differs from the app.",
    paragraphs: [
      { text: "Coinbase runs several validators on Solana, and on 25 December 2026 all of the ones we have here took the same: 8% of the new SOL and 8% of the tips from traders." },
      { text: "Don't copy this validator's address from the text of Coinbase's guide. That day, the guide to staking SOL showed it with a letter missing. The right one has 44 characters, and the printed one has 43. No validator uses the printed address. The link on the validator's name does lead to the right one." },
    ],
    questions: [
      {
        question: "Is this the same as staking SOL in the Coinbase app?",
        answer: "No. In the app, Coinbase's standard rate for SOL is 35% of the rewards. This validator takes {commission}, but you use your own wallet and look after the keys yourself.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/fnkgx9-qb8a-solana-zfqb8a", text: "Coinbase 04" }, { href: "/v/9w3qtg-wws7-solana-jmwws7", text: "Coinbase 03" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/6wgdyh-tahn-solana-mbtahn",
    operatorAddress: "6WgdYhhGE53WrZ7ywJA15hBVkw7CRbQ8yDBBTwmBtAHN",
    name: "Luganodes",
    shortName: "Luganodes",
    written: "25 December 2026",
    changed: "2026-12-26",
    title: "Luganodes: Solana validator commission and rank",
    description: "Luganodes mainly works for institutions, but you can also stake SOL with it from your own wallet. See both commissions and which address to use.",
    paragraphs: [
      { text: "Luganodes says it's built for institutions rather than for private stakers. You can still pick its Solana validator from your own wallet." },
      { text: "On 25 December 2026, it took 10% of the new SOL and 8% of the tips that traders pay to go first. Some other validators do it the other way round, and a few keep all of the tips." },
    ],
    questions: [
      {
        question: "Why does Luganodes list two addresses?",
        answer: "Every Solana validator has two. You stake to the vote address, which Luganodes calls the vote key and which ends in H1VGPs. The other one, its identity, ends in mBtAHN. The web address of our page uses that one, in small letters.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/cog8d9-rgmj-solana-svrgmj",
    operatorAddress: "CoG8d9Fp2TFJRkAmrPMiPsGhQWHzdTTVoegEp9svRgmJ",
    name: "Nansen | Stake to Stack Points",
    shortName: "Nansen",
    written: "25 December 2026",
    changed: "2026-12-26",
    title: "Nansen: Solana validator commission and rank",
    description: "Nansen came to Solana by buying StakeWithUs in 2024. See what this validator takes, what its points are and where its address is published.",
    paragraphs: [
      { text: "Nansen is known for its data on what happens on blockchains. Running validators came later: in 2024 it bought StakeWithUs, which already worked on Solana, among other networks." },
      { text: "On 25 December 2026, this validator took nothing from the new SOL and 5% of the tips from traders. Nansen's staking page lists it, with the vote address that ends in xbGU9P." },
    ],
    questions: [
      {
        question: "What are the points in its name?",
        answer: "Nansen gives them to people who stake with it, on top of what Solana pays. They're Nansen's own reward scheme and not SOL, so Nansen sets the rules and can change them.",
      },
    ],
    links: [
      { lead: "Also listed under this name: Nansen on ", links: [{ href: "/v/nansen-stake-to-stack-points-cosmos-num5xr", text: "Cosmos Hub" }, { href: "/v/nansen-stake-to-stack-points-injective-prtklt", text: "Injective" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/f2bvcy-9z2h-solana-k99z2h",
    operatorAddress: "F2bVcy3dStjnfWtWhHS9EnvNqNsrzNKAT7eZfPK99z2h",
    name: "Bitwise Onchain Solutions 02",
    shortName: "Bitwise Onchain 02",
    written: "25 December 2026",
    changed: "2026-12-26",
    title: "Bitwise Onchain 02: Solana validator commission and rank",
    description: "This validator's address starts with Chorus, but Bitwise lists it as its own. See where that comes from and how it differs from Bitwise's other one.",
    paragraphs: [
      { text: "The address you stake to starts with \"Chorus\", and that isn't a mistake. It points to Chorus One, a staking company that Bitwise, an investment firm, bought in February 2026. Bitwise's staking page lists the address, which ends in XzY5KE." },
      { text: "Check which Bitwise validator you're choosing, because they don't take the same. On 25 December 2026, this one took 8% of the new SOL and half of the tips from traders. The one called Bitwise Onchain Solutions, without a number, took nothing from either." },
    ],
    questions: [
      {
        question: "I staked with Chorus One on Solana. Do I have to do anything?",
        answer: "Compare the vote address in your wallet with this one. If it's the same, your SOL is still staked here under the new name. The commission may have changed, so check that too.",
      },
    ],
    links: [
      { links: [{ href: "/v/e1r4ps-dxhl-solana-5rdxhl", text: "Bitwise Onchain Solutions on Solana" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/ninja1-rmjs-solana-firmjs",
    operatorAddress: "Ninja1spj6n9t5hVYgF3PdnYz2PLnkt7rvaw3firmjs",
    name: "Shinobi Systems 🚀 stakeview.app",
    shortName: "Shinobi Systems",
    written: "25 December 2026",
    changed: "2026-12-31",
    title: "Shinobi Systems: Solana validator commission and rank",
    description: "Shinobi Systems is the Solana validator behind stakeview.app. See what it says about its software and commission, and what the network showed.",
    paragraphs: [
      { text: "Shinobi Systems runs a changed version of Solana's software, and its homepage tells you so. It says the changes help it earn more for its votes. That page is from 2024, though, and Solana has changed how voting works since then, in October 2026." },
      { text: "The homepage also says it takes 3%. The network showed something else on 25 December 2026: nothing from the new SOL, but all of the tips from traders. Shinobi Systems works only on Solana. Its vote address ends in cKatZ2." },
    ],
    questions: [
      {
        question: "What is stakeview.app?",
        answer: "A site Shinobi Systems made for comparing Solana validators. It no longer shows returns, but it still has the history of how much SOL is staked.",
      },
      {
        question: "Should I stake everything with one validator?",
        answer: "That's your choice. Shinobi Systems itself suggests spreading your SOL over several.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/pumpki-4xjb-solana-o54xjb",
    operatorAddress: "PUmpKiNnSVAZ3w4KaFX6jKSjXUNHFShGkXbERo54xjb",
    name: "Pumpkin's Pool ❤",
    shortName: "Pumpkin's Pool",
    written: "25 December 2026",
    changed: "2026-12-26",
    title: "Pumpkin's Pool: Solana validator commission and rank",
    description: "Pumpkin's Pool gives part of its own income to animal rescue, and its stakers vote on who gets it. See how that works and what it takes from you.",
    paragraphs: [
      { text: "Pumpkin's Pool gives 5% of what it earns for making blocks to animal rescue and nature groups. It pays out every month, and the people who stake with it vote on who comes next. Its site lists the donations." },
      { text: "The money comes from the validator's side, not from your rewards. On 25 December 2026, it took nothing from the new SOL and nothing from the tips. The vote address ends in GzLJjx. And yes, Pumpkin is a cat." },
    ],
    questions: [
      {
        question: "Who has received money from Pumpkin's Pool?",
        answer: "Its donations page names Ocean Conservancy for November 2026, Humane World for Animals for October and Chimp Haven for September.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/la1nez-m3wc-solana-rpm3wc",
    operatorAddress: "LA1NEzryoih6CQW3gwQqJQffK2mKgnXcjSQZSRpM3wc",
    name: "Laine ❤ by SOL Strategies",
    shortName: "Laine",
    written: "25 December 2026",
    changed: "2026-12-26",
    title: "Laine: Solana validator commission and rank",
    description: "Laine's owner also runs Stakewiz, a site that compares Solana validators. See who owns both, what Laine takes and which address to look for.",
    paragraphs: [
      { text: "Stakewiz, a website for comparing Solana validators, comes from the same people as Laine. So if you look Laine up there, you're reading about a validator on its owner's own site." },
      { text: "Laine has worked on Solana since 2021. A company called SOL Strategies bought it in 2025 and has other validators too, such as Orangefin and Cogent. They don't all take the same. On 25 December 2026, Laine took 5% of the new SOL and 5% of the tips from traders. Its vote address ends in JLcAiL." },
    ],
    questions: [
      {
        question: "What is laineSOL?",
        answer: "A token you get if you stake through Laine's pool instead of directly. The number of tokens stays the same, and each one stands for a little more SOL as rewards come in.",
      },
    ],
    links: [
      { lead: "Also run by SOL Strategies: ", links: [{ href: "/v/stkesv-gd1t-solana-vkgd1t", text: "Orangefin" }, { href: "/v/cogent-ypda-solana-d4ypda", text: "Cogent" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/8idenh-7wmb-solana-o17wmb",
    operatorAddress: "8iDeNH2Lu23N6gcUdCsyw5TzNctNj1sq9bY2wUo17Wmb",
    name: "stakefish 🐟",
    shortName: "stakefish",
    written: "25 December 2026",
    changed: "2027-01-01",
    title: "stakefish: Solana validator commission and rank",
    description: "See both of stakefish's commissions on Solana, which address on its page is this validator's, and how long it was offline in December 2026.",
    paragraphs: [
      { text: "stakefish tells you about both commissions on its own Solana page: 5% of the new SOL and 10% of the tips that traders pay to go first. The network showed the same on 25 December 2026. Some other operators only mention the first one." },
      { text: "It works on 17 networks, by its own count. Its Solana page shows more than one address, because it lists two validators. The vote address of this one ends in t6rxNk. It was offline for almost two days in December 2026, from the 14th to the 16th, according to Stakewiz. Stake earns nothing while a validator is offline. It had already been offline twice for about an hour, on 3 July and on 1 September." },
    ],
    questions: [
      {
        question: "When do my first rewards arrive?",
        answer: "After the first full epoch. Your SOL starts to count when the next epoch begins, and the rewards come when that one ends. So it can take up to about two days.",
      },
    ],
    links: [
      { lead: "Also listed under a similar name: ", links: [{ href: "/v/🐠stake-fish-cosmos-2lcnj0", text: "stake.fish on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/2mmgsb-vhhd-solana-pavhhd",
    operatorAddress: "2mMGsb5uy1Q4Dvezr8HK2E8SJoChcb2X7b61tJPaVHHd",
    name: "Chainflow",
    shortName: "Chainflow",
    written: "25 December 2026",
    changed: "2026-12-26",
    title: "Chainflow: Solana validator commission and rank",
    description: "Chainflow was there before Solana opened to the public, and pays its own way. See what it takes from stakers and what its chainSOL token does.",
    paragraphs: [
      { text: "Chainflow says it has supported Solana since 2018, before the network opened to the public. It started in 2017, pays its own way and picks a small number of networks to work on. It also writes about how Solana is governed." },
      { text: "On 25 December 2026, it took 5% of the new SOL and 10% of the tips from traders. Its site shows the vote address, which ends in 7cPhNY." },
    ],
    questions: [
      {
        question: "What is chainSOL?",
        answer: "Chainflow's token for people who want to use their SOL while it's staked. It came out in September 2026. Chainflow says it gives its own commission on that SOL back to the people who hold the token.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/8h831a-qwaz-solana-5jqwaz",
    operatorAddress: "8h831APNLqSunofNt2rfyHpuo4hnnJiLoPo8Yt5JQwaz",
    name: "Quicknode",
    shortName: "Quicknode",
    written: "25 December 2026",
    changed: "2026-12-26",
    title: "Quicknode: Solana validator commission and rank",
    description: "Quicknode sells apps their connection to blockchains and also runs a Solana validator. See why it does, and how to view any stake without a wallet.",
    paragraphs: [
      { text: "Quicknode sells apps their connection to blockchains, and that's its business. About its Solana validator it says: \"We stake to improve network performance, not to collect fees.\"" },
      { text: "On 25 December 2026, it took nothing from the new SOL and nothing from the tips that traders pay to go first. It says it started in 2017. Its staking site shows the vote address, which ends in 4PYcYK." },
    ],
    questions: [
      {
        question: "Can I look at my stake without connecting my wallet?",
        answer: "Yes. Quicknode's staking site can show the stake of any Solana address in a view-only mode. That also means anyone can look up yours if they know the address.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/wunob9-jvwp-solana-ywjvwp",
    operatorAddress: "WUNoB9YQXmXXRcJsjY1G8PfVag5aAfnyGmFd6YwJVwp",
    name: "StakeCraft",
    shortName: "StakeCraft",
    written: "25 December 2026",
    changed: "2026-12-26",
    title: "StakeCraft: Solana validator commission and rank",
    description: "StakeCraft has made a promise about its Solana commission. See what that promise covers, what it doesn't, and how long it has been running.",
    paragraphs: [
      { text: "StakeCraft calls its 0% commission a permanent policy, not an offer for new stakers. That's a promise and not a rule: Solana lets any validator raise its commission, up to 100%." },
      { text: "The promise is about the new SOL. For the tips from traders, StakeCraft's page gives today's figure, which was also 0% on 25 December 2026. It has run a validator on Solana since April 2021. Its page shows the vote address, which ends in TAqd5g." },
    ],
    questions: [
      {
        question: "What does StakeCraft earn if it charges nothing?",
        answer: "Its Solana page doesn't say. A validator does receive the fees people pay for transactions in the blocks it makes, and Solana doesn't share those with stakers today.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/dxa6qf-8inh-solana-2h8inh",
    operatorAddress: "dxa6QFqLcByyHykLCAW5tv1VYNVQFV3v6oovM2h8inH",
    name: "Fidelity Center for Applied Technology (FCAT®)",
    shortName: "Fidelity FCAT",
    written: "25 December 2026",
    changed: "2026-12-26",
    title: "Fidelity FCAT: Solana validator commission and rank",
    description: "A research unit of Fidelity runs this Solana validator, and its page sets conditions. See who they apply to and what the validator takes.",
    paragraphs: [
      { text: "Fidelity, the investment company, has a technology research unit called FCAT, and this is its validator. Read its conditions before you stake. FCAT says the page is only for people in the US, that it isn't offering anyone a service, and that it may stop running the validator at any time." },
      { text: "On 25 December 2026, it took 5% of the new SOL and 5% of the tips from traders. FCAT's page shows the vote address, which ends in KLD98h." },
    ],
    questions: [
      {
        question: "What happens to my SOL if FCAT stops?",
        answer: "It stays yours. It would earn nothing until you stake it with another validator.",
      },
      {
        question: "Does unstaking take two days, as FCAT says?",
        answer: "Usually not any more. Solana shortened its periods in 2026, and it now takes up to about 26 hours.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/ndmv1c-cawr-solana-stcawr",
    operatorAddress: "NdMV1C3XMCRqSBwBtNmoUNnKctYh95Ug4xb6FSTcAWr",
    name: "Neodyme",
    shortName: "Neodyme",
    written: "25 December 2026",
    changed: "2026-12-26",
    title: "Neodyme: Solana validator commission and rank",
    description: "Neodyme looks for security holes for a living and runs a free checking tool for Solana. See how it runs its own validator and what it takes.",
    paragraphs: [
      { text: "Neodyme is a security company. Its team met in hacking contests, and today it checks code and systems for others. For Solana it runs Riverguard, a free tool that tries out attacks on programs without carrying them out, and lets their developers see what it found." },
      { text: "It describes its validator in unusual detail: its own machines in Berlin, and two spares, one of them somewhere else. Of the new SOL it took 5% on 25 December 2026, and of the tips from traders 10%. The vote address ends in HshZNk." },
    ],
    questions: [
      {
        question: "Does Riverguard check my stake?",
        answer: "No. It's for people who write programs on Solana. Staking doesn't need it.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
];
