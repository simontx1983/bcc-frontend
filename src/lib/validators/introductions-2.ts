/**
 * The second list of validator introductions: twenty more, approved by the
 * project owner (2026-12-25). The rules, and what each field means, are in
 * `introductions.ts`, which joins the lists. Import them from there.
 */

import type { ValidatorIntroductionEntry } from "@/lib/validators/introductions";

export const VALIDATOR_INTRODUCTIONS_2: readonly ValidatorIntroductionEntry[] = [
  {
    path: "/v/p2p-org-cosmos-734g4w",
    operatorAddress: "cosmosvaloper132juzk0gdmwuxvx4phug7m3ymyatxlh9734g4w",
    name: "P2P.org",
    shortName: "P2P.org",
    written: "25 December 2026",
    changed: "2026-12-25",
    title: "P2P.org: Cosmos Hub validator commission and rank",
    description: "P2P.org's own Cosmos page lists this validator and mentions a private offer. See what that means for you, and how far its commission can go.",
    paragraphs: [
      { text: "P2P.org's Cosmos page invites people to ask for a private offer, and it doesn't say what the offer holds. You don't need one to stake: anyone can pick this validator in a wallet, at the commission on this page. That can go up to 50%, by one point a day at most." },
      { text: "The company sells staking services to businesses and says it works with about 40 networks. Its record on the chain says it was one of the winners of Game of Stakes, a contest that tested Cosmos Hub before it opened in 2019. The address here ends in 734g4w, and P2P.org's site lists it." },
    ],
    questions: [
      {
        question: "Does P2P.org hold my ATOM if I stake here?",
        answer: "No. Your ATOM stays tied to your own wallet, and P2P.org can't spend it or send it anywhere. Its mistakes can still cost you: if a validator breaks the chain's rules, the chain takes part of the stake behind it, and that includes yours.",
      },
      {
        question: "What is the private offer on P2P.org's site?",
        answer: "A form that asks for your name and email address, among other things, so that someone can contact you. We didn't fill it in, so we can't tell you what they'd offer.",
      },
    ],
    links: [
      { lead: "Also listed under this name: P2P.org on ", links: [{ href: "/v/p2p-org-💙-cryptoorgchain-llhjcf", text: "Cronos POS" }, { href: "/v/p2p-org-near-1near", text: "NEAR Protocol" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/blockdaemon-cosmos-5mpakx",
    operatorAddress: "cosmosvaloper10nzaaeh2kq28t3nqsh5m8kmyv90vx7ym5mpakx",
    name: "Blockdaemon",
    shortName: "Blockdaemon",
    written: "25 December 2026",
    changed: "2026-12-25",
    title: "Blockdaemon: Cosmos Hub validator commission and rank",
    description: "Blockdaemon says it works for large financial institutions, but anyone can stake ATOM with it. See its commission limits and the chain's record.",
    paragraphs: [
      { text: "Blockdaemon says it works for large financial institutions. Its Cosmos Hub validator is open to everyone, though: you can pick it from your own wallet without being a customer." },
      { text: "The company started in 2017 and says it works with more than 60 networks. Its commission here can't go above 20% or rise by more than one point a day. Blockdaemon's documentation shows this validator's address, which ends in 5mpakx." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 22 September 2021. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "Blockdaemon advertises \"zero-slashing reliability\". Does the record agree?",
        answer: "Not fully. Slashing means the chain takes part of the stake, and the record shows it happened here once, for 0.01%. Blockdaemon's About page doesn't say which networks or years its words cover.",
        needsRecord: true,
      },
      {
        question: "How much is a stake cut of 0.01%?",
        answer: "One ATOM for every 10,000 staked. Everyone who has staked with the validator at that moment loses the same share, not just the operator.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/blockdaemon-near-1near", text: "Blockdaemon on NEAR Protocol" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/nansen-stake-to-stack-points-cosmos-num5xr",
    operatorAddress: "cosmosvaloper1jlr62guqwrwkdt4m3y00zh2rrsamhjf9num5xr",
    name: "Nansen | Stake to Stack Points",
    shortName: "Nansen",
    written: "25 December 2026",
    changed: "2026-12-25",
    title: "Nansen: Cosmos Hub validator commission and rank",
    description: "This validator used to be StakeWithUs. Nansen, a blockchain data company, bought it in 2024. See what its points are and its commission limits.",
    paragraphs: [
      { text: "This validator used to be called StakeWithUs. Nansen, a company that sells data about what happens on blockchains, bought the team behind it in September 2024 and gave the validator its own name." },
      { text: "What sets it apart is the points. People who stake here collect Nansen Points, the company's own reward scheme. Its commission can go up to 25%, by as much as five points a day. We didn't find the address, which ends in num5xr, on Nansen's staking page. ECO Stake's open list of validators does give it as Nansen's." },
    ],
    questions: [
      {
        question: "What does \"Stake to Stack Points\" mean?",
        answer: "That you collect Nansen Points while you stake. They come from Nansen, not from Cosmos Hub, so Nansen decides what they're good for. Your ATOM rewards come from the chain and work the same as with any other validator.",
      },
      {
        question: "I staked with StakeWithUs. Do I have to do anything?",
        answer: "No. The validator kept its address, so your ATOM is still staked with it, now under Nansen's name. The new owner sets the commission, so it's worth a look at the rate on this page.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/nansen-stake-to-stack-points-injective-prtklt", text: "Nansen on Injective" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/kraken03-cosmos-a6fas9",
    operatorAddress: "cosmosvaloper1qe2s0gguw2khnpfteqy8mhsh5qtmmujfa6fas9",
    name: "Kraken03",
    shortName: "Kraken03",
    written: "25 December 2026",
    changed: "2026-12-25",
    title: "Kraken03: Cosmos Hub validator commission and rank",
    description: "Kraken's older Cosmos Hub validator is closing and sends people to Kraken03. See what moving involves and how far its commission can go.",
    paragraphs: [
      { text: "Kraken03 is the validator Kraken's older one points to. The older one is closing, and its record on Cosmos Hub asks people to move their stake here and gives Kraken03's full address." },
      { text: "Both carry the name, website and identity code of Kraken, a crypto exchange. We didn't find either address on Kraken's own site. Kraken03's address ends in a6fas9. Its commission can go up to 20%, by up to two points a day." },
    ],
    questions: [
      {
        question: "I'm moving from the closing Kraken validator. What should I know?",
        answer: "The switch takes effect at once, but that ATOM then can't be moved to another validator for 21 days. Kraken03 is only a suggestion: you can choose any validator.",
      },
      {
        question: "Do I need a Kraken account to stake here?",
        answer: "No. You pick Kraken03 in your own wallet, and you claim your rewards there too. Staking inside a Kraken account is a separate service with its own commission.",
      },
    ],
    links: [
      { links: [{ href: "/v/kraken01-cosmos-e0meuw", text: "The Kraken validator that's closing" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/figment-cosmos-dn6m9d",
    operatorAddress: "cosmosvaloper1hjct6q7npsspsg3dgvzk3sdf89spmlpfdn6m9d",
    name: "Figment",
    shortName: "Figment",
    written: "25 December 2026",
    changed: "2026-12-31",
    title: "Figment: Cosmos Hub validator commission and rank",
    description: "Figment runs validators and also owns Rated, which measures how validators perform. See its commission limits on Cosmos Hub and a past mistake.",
    paragraphs: [
      { text: "Figment runs validators and also measures them. In October 2025 it bought Rated Labs, a firm known for its data on how validators on Ethereum and Solana perform." },
      { text: "On Cosmos Hub, Figment can charge up to 30% commission and add one point a day at most. That isn't the same everywhere: on Cronos POS, one change could take it to 100%. Figment's documentation lists this address, which ends in dn6m9d. For about nine hours in November 2024, faulty code at Figment sent some rewards on Ethereum to the wrong place. Figment has since passed them on." },
    ],
    questions: [
      {
        question: "What does Figment charge on Cosmos Hub?",
        answer: "{commission} of your rewards. If you stake through an app that uses Figment, the app may take a fee as well, so check there too.",
      },
      {
        question: "What went wrong with Figment's rewards in 2024?",
        answer: "It wasn't on Cosmos Hub. For about nine hours in November 2024, faulty code sent Ethereum rewards to the wrong place. They belonged to Lido, a service that stakes for other people. Figment reported it publicly, passed the rewards on and says it now checks more.",
      },
    ],
    links: [
      { lead: "Also listed under this name: Figment on ", links: [{ href: "/v/figment-cryptoorgchain-4sr32t", text: "Cronos POS" }, { href: "/v/figment-injective-rtschp", text: "Injective" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/binance-node-cosmos-rh7w5s",
    operatorAddress: "cosmosvaloper18ruzecmqj9pv8ac0gvkgryuc7u004te9rh7w5s",
    name: "Binance Node",
    shortName: "Binance Node",
    written: "25 December 2026",
    changed: "2026-12-31",
    title: "Binance Node: Cosmos Hub validator commission and rank",
    description: "Binance Node can't charge more than 20% on Cosmos Hub. See why only its name links it to Binance, and how it differs from Binance Staking.",
    paragraphs: [
      { text: "Binance Node, ending in rh7w5s, can't charge more than 20%, though it can add ten points in a day." },
      { text: "Only its name connects this validator to Binance. Its record on Cosmos Hub has no website, no description and no identity code, and we didn't find its address on the Binance pages we read. Anyone can type any name into that record. Another validator with Binance in its name, Binance Staking, does give Binance's website. It ends in rsrrzf and can go up to 100%, by one point a day." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 20 October 2023. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "Is Binance Node really run by Binance?",
        answer: "We can't confirm it. Before you stake, ask Binance's support whether the full address is theirs.",
      },
      {
        question: "Is this where the ATOM in my Binance account is staked?",
        answer: "We don't know. We found nothing from Binance that names this validator. This page covers staking from your own wallet, where you choose the validator yourself.",
      },
    ],
    links: [
      { links: [{ href: "/v/binance-staking-cosmos-rsrrzf", text: "Binance Staking on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/ledger-by-chorus-one-cosmos-rucvtm",
    operatorAddress: "cosmosvaloper10wljxpl03053h9690apmyeakly3ylhejrucvtm",
    name: "Ledger by Bitwise",
    shortName: "Ledger by Bitwise",
    written: "25 December 2026",
    changed: "2026-12-25",
    title: "Ledger by Bitwise: Cosmos Hub validator commission and rank",
    description: "Ledger's name is on this validator, but Ledger doesn't run it. See who does, how that changed, and how far its commission can go.",
    paragraphs: [
      { text: "This validator carries Ledger's name, but Ledger, which makes hardware wallets, doesn't run it. Chorus One took over in July 2025. In February 2026 an investment firm, Bitwise, bought Chorus One, and the name later became Ledger by Bitwise." },
      { text: "Its commission can go up to 100%, which would leave stakers no rewards, but it can't rise by more than one point a day. We didn't find its address, which ends in rucvtm, on Ledger's own Cosmos page." },
    ],
    questions: [
      {
        question: "Do I need a Ledger to stake here?",
        answer: "No. You can pick this validator in any wallet that lets you stake ATOM. And if you own a Ledger, you're free to pick a different validator.",
      },
      {
        question: "Why does this page's web address still say Chorus One?",
        answer: "We made the page when the validator was called Ledger by Chorus One. It's the same validator: only the name changed.",
      },
    ],
    links: [
      { links: [{ href: "/v/ledger-by-chorus-one-injective-yvczpy", text: "Ledger's validator on Injective" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/sg-1-cosmos-vrj90c",
    operatorAddress: "cosmosvaloper196ax4vc0lwpxndu9dyhvca7jhxp70rmcvrj90c",
    name: "SG-1",
    shortName: "SG-1",
    written: "25 December 2026",
    changed: "2027-01-01",
    title: "SG-1: Cosmos Hub validator commission and rank",
    description: "SG-1's homepage and its terms both talk about stake cuts. See what each one says, its commission limits and the chain's own record.",
    paragraphs: [
      { text: "SG-1 runs public connection points that other people's apps can use. Its terms name the company behind it, Hubto GmbH. Its commission on Cosmos Hub can go up to 20%, by up to two points a day. The stake button for Cosmos Hub on its website leads to this validator's address, which ends in vrj90c." },
      { text: "It says two different things about paying you back. Its homepage promises \"100% soft slash protection\" on the networks it supports, and says stakers are fully repaid if their stake is cut. A soft slash usually means the small cut for being offline. Its terms of service say cuts won't be refunded. We read both on 25 December 2026. Ask SG-1 which one counts before you rely on it." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 7 November 2024. It also shows two stake cuts, each of 0.01%.",
    questions: [
      {
        question: "SG-1 says it has never been slashed. Is that right?",
        answer: "Not on Cosmos Hub. Slashing is another word for a stake cut, and the chain's record shows two here. Both were small: 0.01% of the stake.",
        needsRecord: true,
      },
    ],
    links: [
      { lead: "Also listed under this name: SG-1 on ", links: [{ href: "/v/sg-1-akash-4qkhle", text: "Akash" }, { href: "/v/sg-1-osmosis-mmarz7", text: "Osmosis" }, { href: "/v/sg-1-juno-qcnylw", text: "Juno" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/dokiacapital-cosmos-ju5zzy",
    operatorAddress: "cosmosvaloper14lultfckehtszvzw4ehu0apvsr77afvyju5zzy",
    name: "DokiaCapital",
    shortName: "DokiaCapital",
    written: "25 December 2026",
    changed: "2026-12-25",
    title: "DokiaCapital: Cosmos Hub validator commission and rank",
    description: "DokiaCapital's commission can't go above 15% on Cosmos Hub. A second validator, DKCMC, has the same identity code and very different limits.",
    paragraphs: [
      { text: "DokiaCapital's commission can't go above 15%, and 15% is what it charged when we checked on 25 December 2026. That ceiling was set when the validator was created, and nobody can raise it now." },
      { text: "Dokia's website explains Cosmos to newcomers, such as what a validator does and what it means to stake with one. That website, dokiacapital.mc, is on the record of a second validator called DKCMC, which has the same identity code as this one. The site on DokiaCapital's own record didn't open when we tried it. The address here ends in ju5zzy." },
    ],
    questions: [
      {
        question: "What's the difference between DokiaCapital and DKCMC?",
        answer: "How far the commission can go. DokiaCapital stops at 15%. DKCMC, ending in dn70nu, could go to 100% in a single change. We found no public explanation of why there are two.",
      },
      {
        question: "Can DokiaCapital's commission go down?",
        answer: "Yes, whenever the operator wants. After that it could rise again by up to one point a day, but never past 15%.",
      },
    ],
    links: [
      { links: [{ href: "/v/dkcmc-cosmos-dn70nu", text: "DKCMC on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/okxearn-cosmos-rnscjc",
    operatorAddress: "cosmosvaloper19yy989ka5usws6gsd8vl94y7l6ssgdwsrnscjc",
    name: "OKXEarn",
    shortName: "OKXEarn",
    written: "25 December 2026",
    changed: "2026-12-25",
    title: "OKXEarn: Cosmos Hub validator commission and rank",
    description: "OKXEarn gives OKX's website on Cosmos Hub, but staking here isn't the same as OKX's own service. See the difference and its commission limits.",
    paragraphs: [
      { text: "Staking with OKXEarn from your wallet isn't the same as using OKX, the crypto exchange. Here you deal with Cosmos Hub directly: you keep your own keys and claim your own rewards. OKX's service, On-chain Earn, works inside an OKX account." },
      { text: "The validator's record gives OKX's website and describes OKX Earn. We didn't find its address, which ends in rnscjc, on the OKX pages we read. The commission can go up to 20%, by one point a day at most." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 21 July 2023.",
    questions: [
      {
        question: "How can I check that OKXEarn belongs to OKX?",
        answer: "Ask OKX about the full address. The name and website on a validator's record are typed in by whoever runs it, so they aren't proof.",
      },
    ],
    links: [
      { lead: "Listed under a similar name: OKX Earn on ", links: [{ href: "/v/okx-earn-cryptoorgchain-6dugxs", text: "Cronos POS" }, { href: "/v/okx-earn-injective-sr3rhn", text: "Injective" }, { href: "/v/okx-earn-near-1near", text: "NEAR Protocol" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/informal-systems-cosmos-lu9qdv",
    operatorAddress: "cosmosvaloper16k579jk6yt2cwmqx9dz5xvq9fug2tekvlu9qdv",
    name: "Informal Systems",
    shortName: "Informal Systems",
    written: "25 December 2026",
    changed: "2027-01-01",
    title: "Informal Systems: Cosmos Hub validator commission and rank",
    description: "This validator still says Informal Systems, but OZ21 runs it now. See what changed for people who stake here, and its commission limits.",
    paragraphs: [
      { text: "The name says Informal Systems, but a company called OZ21 runs this validator now. It bought Informal Systems' staking business, and its website lists this address, which ends in lu9qdv." },
      { text: "OZ21 says it keeps to four networks on purpose: Cosmos Hub, Injective, Monad and Babylon. The commission on Cosmos Hub can go up to 42%, by about 1.2 points a day." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 10 November 2019. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "Do I have to do anything now that OZ21 runs it?",
        answer: "No. OZ21 says nothing changes for ATOM that's already staked here.",
      },
      {
        question: "Will the validator get a new name?",
        answer: "Yes. OZ21 says it will become \"Informal Systems x OZ21\". The address stays the same, so check that instead of the name.",
      },
    ],
    links: [
      { lead: "Also run by OZ21: ", links: [{ href: "/v/informal-systems-injective-gymqzp", text: "Informal Systems on Injective" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/coinbase02-cosmos-007nrl",
    operatorAddress: "cosmosvaloper1gqem6t55xrjc8nqf7y8jyp9xzgnm60zu007nrl",
    name: "Coinbase02",
    shortName: "Coinbase02",
    written: "25 December 2026",
    changed: "2027-01-01",
    title: "Coinbase02: Cosmos Hub validator commission and rank",
    description: "Coinbase02 is the validator Coinbase's own guide names for staking ATOM from your wallet. See its commission limits and how it differs from the app.",
    paragraphs: [
      { text: "Coinbase02 is the validator Coinbase uses in its own guide to staking ATOM from the Keplr wallet. The guide gives this address, which ends in 007nrl." },
      { text: "Two other validators here, Coinbase01 and Coinbase03, carry the same identity code, but the guide doesn't give their addresses. Coinbase02 could raise its commission to 100%, by up to 20 points a day. At 100%, the people staking would get no rewards." },
    ],
    questions: [
      {
        question: "Does this cost the same as staking ATOM in the Coinbase app?",
        answer: "No. This validator takes {commission} of your rewards. For ATOM in the app, Coinbase's fee page gives 35% as the standard rate. Here you also use your own wallet, so looking after the keys is up to you.",
      },
      {
        question: "Do I need a Coinbase account to stake with Coinbase02?",
        answer: "No. You choose it in a wallet that can stake ATOM, such as Keplr.",
      },
    ],
    links: [
      { lead: "Same identity code: ", links: [{ href: "/v/coinbase01-cosmos-wvh5ne", text: "Coinbase01" }, { href: "/v/coinbase03-cosmos-5dw7sg", text: "Coinbase03" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/everstake-injective-lgpp24",
    operatorAddress: "injvaloper134dct56cq5v7uerxcy2cn4m06mqf4dxrlgpp24",
    name: "Everstake",
    shortName: "Everstake",
    written: "25 December 2026",
    changed: "2026-12-25",
    title: "Everstake: Injective validator commission and rank",
    description: "Everstake publishes guides for staking INJ from several wallets. See its commission limits on Injective and what the chain's record shows.",
    paragraphs: [
      { text: "Everstake explains how to stake INJ step by step, with guides for several wallets, such as Keplr, Trust Wallet and MetaMask. The same documentation gives this validator's address, which ends in lgpp24." },
      { text: "Everstake works for institutions as well as for people staking from their own wallet, and says it covers more than 130 networks. On Injective its commission stops at 20%, and a rise can't be more than one point a day." },
    ],
    recordSentence: "The chain's record shows six stake cuts for this validator, the largest of 0.1%.",
    questions: [
      {
        question: "Why has Everstake lost stake on Injective?",
        answer: "The record gives the size of each cut, but not the reason. Injective's rules have changed since: today a validator that's offline is locked out but loses no stake. One that doesn't sign for the bridge to Ethereum in time loses 0.01%.",
        needsRecord: true,
      },
      {
        question: "How do I find the right Everstake in my wallet?",
        answer: "Look for the address that ends in lgpp24, then compare the rest with Everstake's documentation. A name alone can be copied.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/everstake-cosmos-6eete3", text: "Everstake on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/binance-staking-injective-ncrkrk",
    operatorAddress: "injvaloper1lsuqpgm8kgwpq96ewyew26xnfwyn3lh3ncrkrk",
    name: "Binance Staking",
    shortName: "Binance Staking",
    written: "25 December 2026",
    changed: "2026-12-31",
    title: "Binance Staking: Injective validator commission and rank",
    description: "Binance Staking's commission on Injective rises by one point a day at most, but it could reach 100%. See what we could check and what the record shows.",
    paragraphs: [
      { text: "Binance Staking can raise its commission on Injective by one point a day at most, so you'd have time to notice. But there's no real limit to how far it can go: the ceiling is 100%, which would leave the people staking with nothing." },
      { text: "Its record gives the address of Binance's website, but no description. We didn't find this validator, which ends in ncrkrk, on the Binance pages we read." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 13 January 2025. It also shows seven stake cuts, the largest of 0.1%.",
    questions: [
      {
        question: "Will an old stake cut affect INJ I stake now?",
        answer: "No. A cut only takes from what was staked at that moment. At 0.1%, that was one INJ in every thousand.",
        needsRecord: true,
      },
      {
        question: "Do my rewards go to a Binance account?",
        answer: "No. If you stake from your own wallet, the rewards wait on Injective until you claim them there.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/binance-staking-cosmos-rsrrzf", text: "Binance Staking on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/kiln-injective-we9fx2",
    operatorAddress: "injvaloper1vm2gflv53mzy9ak4f8cr9ml3xus980wywe9fx2",
    name: "Kiln",
    shortName: "Kiln",
    written: "25 December 2026",
    changed: "2026-12-31",
    title: "Kiln: Injective validator commission and rank",
    description: "Kiln has had two validators on Injective. This is the current one. See how to tell them apart, its commission limits and the 2025 break-in.",
    paragraphs: [
      { text: "If you staked INJ with Kiln some time ago, check which Kiln it was. This is the current validator, ending in we9fx2. An older one, ending in mpe7pe, has stopped, and its name now asks people to move their stake. Kiln's documentation lists both." },
      { text: "The new one has a much higher ceiling than Kiln's validators elsewhere. It can go up to 100% on Injective, against 20% on Cosmos Hub and 15% on Cronos POS. A rise is limited to one point a day. In 2025, someone broke into Kiln's systems, and one customer, the company SwissBorg, lost Solana. Kiln's posts about it don't mention Injective." },
    ],
    questions: [
      {
        question: "My INJ is with the old Kiln validator. What can I do?",
        answer: "It earns nothing there, but it's still yours. You can switch it to this validator or any other, or unstake it.",
      },
      {
        question: "Was Kiln hacked?",
        answer: "Yes, in 2025. Someone broke into its systems and changed a service that prepares staking transactions, and one customer lost Solana by signing a harmful one. Kiln made this public in September 2025. Its posts don't mention Injective.",
      },
    ],
    links: [
      { lead: "Also run by Kiln: ", links: [{ href: "/v/kiln-cosmos-mkeqee", text: "Cosmos Hub" }, { href: "/v/kiln-cryptoorgchain-3nwd3r", text: "Cronos POS" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/imperator-co-injective-cgmd3w",
    operatorAddress: "injvaloper1esud09zs5754g5nlkmrgxsfdj276xm64cgmd3w",
    name: "Imperator.co",
    shortName: "Imperator.co",
    written: "25 December 2026",
    changed: "2026-12-31",
    title: "Imperator.co: Injective validator commission and rank",
    description: "Imperator.co was bought by Hyperdash in 2026. See what we could check about this Injective validator, its commission limits and its record.",
    paragraphs: [
      { text: "Imperator.co's validator was still active on 25 December 2026, under a new owner. Hyperdash, which makes software for traders, bought Imperator.co that year. The commission can go up to 20%, by up to ten points a day. ECO Stake's open list of validators gives this address, ending in cgmd3w, as Imperator.co's." },
      { text: "We couldn't open any of its staking pages. The old web address now opens Hyperdash's own site, and the staking pages we tried are gone. The validator's record promises a \"100% refund on downtime slashing\", but we found nothing that says whether Hyperdash stands by that." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 16 December 2026. It also shows two stake cuts, of 0.1% and 0.001%.",
    questions: [
      {
        question: "Is Imperator.co shutting down its validators?",
        answer: "We found no announcement either way. On 25 December 2026, its validators on Injective and Cosmos Hub were active, and the ones on Akash and Osmosis were locked out.",
      },
      {
        question: "What happens to my INJ if a validator stops?",
        answer: "It stays yours, but it earns nothing. You can switch it to another validator or unstake it, which takes 21 days on Injective.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/imperator-co-cosmos-9xtkhc", text: "Imperator.co on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/forbole-akash-uzn073",
    operatorAddress: "akashvaloper14kn0kk33szpwus9nh8n87fjel8djx0y0uzn073",
    name: "Forbole",
    shortName: "Forbole",
    written: "25 December 2026",
    changed: "2026-12-26",
    title: "Forbole: Akash validator commission and rank",
    description: "Forbole built Big Dipper, an open-source website for looking things up on a blockchain. See its commission limits as a validator on Akash.",
    paragraphs: [
      { text: "Forbole made Big Dipper, a website where anyone can look up blocks, votes and validators on a chain. The code is public, so other people can run their own copy." },
      { text: "It has run validators since 2017 and says it was an early investor in Akash. Its staking page lists this validator, which ends in uzn073. The commission ceiling is 100%, and it can add up to ten points in a day. At 100%, the people staking would get no rewards." },
    ],
    questions: [
      {
        question: "Will Forbole really charge 100%?",
        answer: "The ceiling only shows how far it could go. Right now it takes {commission}. Nobody has to warn you about a rise.",
      },
      {
        question: "What is Big Dipper?",
        answer: "A block explorer: a website that shows what a blockchain has recorded, such as transactions, votes and who the validators are. You don't need it to stake.",
      },
    ],
    links: [
      { lead: "Also listed under this name: Forbole on ", links: [{ href: "/v/forbole-cosmos-70ymmj", text: "Cosmos Hub" }, { href: "/v/forbole-cryptoorgchain-cekzqa", text: "Cronos POS" }] },
      { links: [{ href: "/explore/validators?chain=akash", text: "All Akash validators" }] },
      { links: [{ href: "/staking/akash", text: "Staking on Akash" }] },
    ],
  },
  {
    path: "/v/lavender-five-nodes-🐝-akash-tqs903",
    operatorAddress: "akashvaloper140l6y2gp3gxvay6qtn70re7z2s0gn57ztqs903",
    name: "Lavender.Five Nodes 🐝",
    shortName: "Lavender.Five Nodes",
    written: "25 December 2026",
    changed: "2026-12-25",
    title: "Lavender.Five Nodes: Akash validator commission and rank",
    description: "Lavender.Five Nodes says it gives part of its income to environmental causes. See what else it does and how far its commission can go on Akash.",
    paragraphs: [
      { text: "Lavender.Five Nodes says it gives part of its income to environmental causes, through a donation service called The Giving Block." },
      { text: "Besides validators, it runs services that other projects build on: connection points for apps, records of a chain's full history, and relayers, which carry messages between blockchains. On Akash its commission can't pass 10%, though one day's rise can be as much as five points. Its website lists this validator, ending in tqs903." },
    ],
    questions: [
      {
        question: "What does \"100% soft slash protected\" mean?",
        answer: "Those are Lavender.Five's own words on Akash. A soft slash is the small cut a chain makes when a validator is offline too long, 0.01% on Akash. The words suggest it makes up for that, but the record doesn't say how. Ask the team before you count on it.",
      },
    ],
    links: [
      { lead: "Also listed under this name: Lavender.Five Nodes on ", links: [{ href: "/v/lavender-five-nodes-🐝-cosmos-fd832j", text: "Cosmos Hub" }, { href: "/v/lavender-five-nodes-🐝-osmosis-r5e57n", text: "Osmosis" }, { href: "/v/lavender-five-nodes-🐝-injective-g3jckk", text: "Injective" }] },
      { links: [{ href: "/explore/validators?chain=akash", text: "All Akash validators" }] },
      { links: [{ href: "/staking/akash", text: "Staking on Akash" }] },
    ],
  },
  {
    path: "/v/allnodes-osmosis-dulz7n",
    operatorAddress: "osmovaloper1e9ucjn5fjmetky5wezzcsccp7hqcwzrrdulz7n",
    name: "Allnodes",
    shortName: "Allnodes",
    written: "25 December 2026",
    changed: "2026-12-25",
    title: "Allnodes: Osmosis validator commission and rank",
    description: "Allnodes also runs PublicNode, a free service that connects apps to Osmosis and other blockchains. See its commission limits as a validator.",
    paragraphs: [
      { text: "Allnodes runs PublicNode, a free service that wallets and apps use to connect to more than 70 blockchains, Osmosis among them. So you may have used Allnodes without staking with it." },
      { text: "As a validator on Osmosis, it could raise its commission to 100%, which would leave stakers no rewards. It can only add one point a day. ECO Stake's open list of validators gives this address, ending in dulz7n, as Allnodes'." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 13 November 2026.",
    questions: [
      {
        question: "Did stakers lose OSMO when Allnodes was locked out?",
        answer: "No. Osmosis doesn't take stake from a validator that's offline too long, and the record shows no stake cut here. While a validator is locked out, though, it earns no rewards, and neither do the people staking with it.",
        needsRecord: true,
      },
      {
        question: "How long does it take to unstake OSMO from Allnodes?",
        answer: "14 days, the same as with any validator on Osmosis. Your OSMO earns nothing during that time.",
      },
    ],
    links: [
      { lead: "Also listed under this name: Allnodes on ", links: [{ href: "/v/allnodes-cosmos-3vp77d", text: "Cosmos Hub" }, { href: "/v/allnodes-injective-7qm6rm", text: "Injective" }] },
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/01node-osmosis-e7y8xd",
    operatorAddress: "osmovaloper1xaz2yf5l0qcta60nlc9v4vzufz2r3swte7y8xd",
    name: "01node",
    shortName: "01node",
    written: "25 December 2026",
    changed: "2026-12-31",
    title: "01node: Osmosis validator commission and rank",
    description: "01node, from Bucharest, is on its second validator on Osmosis. See what happened to the first one in March 2025 and how to recognise the new one.",
    paragraphs: [
      { text: "01node is based in Bucharest, Romania. It has run validators since 2019, on machines it owns. This is its second one on Osmosis, ending in e7y8xd. The commission can go up to 20%, by one point a day at most." },
      { text: "The first signed two versions of the same block on 6 March 2025. The chain took 5% of everything staked with it and shut it out for good. 01node blames a fault in its signing software and says it repaid all 4,650 people affected in full." },
      { text: "The closed one ends in td054x. Be careful with 01node's own Osmosis page: on 25 December 2026 it still showed that address." },
    ],
    questions: [
      {
        question: "My OSMO is still with the old 01node validator. What can I do?",
        answer: "It earns nothing there, and that validator can't come back. You can switch to the new one or any other active validator, or unstake.",
      },
      {
        question: "Do both validators really belong to 01node?",
        answer: "Everything we could check says so. They carry the same identity code, and the old one's name tells people to move to the new 01node validator.",
      },
    ],
    links: [
      { lead: "Also listed under this name: 01node on ", links: [{ href: "/v/01node-cosmos-u4qjcq", text: "Cosmos Hub" }, { href: "/v/01node-near-1near", text: "NEAR Protocol" }] },
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
];
