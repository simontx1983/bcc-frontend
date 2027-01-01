/**
 * The fourth list of validator introductions: eleven for NEAR and nine for
 * Cosmos Hub, approved by the project owner (2026-12-26). The rules, and what
 * each field means, are in `introductions.ts`, which joins the lists. Import
 * them from there.
 *
 * On NEAR, `operatorAddress` is the validator's staking contract, and every
 * page address there ends the same way ("-1near"): the pool's name tells them apart.
 */

import type { ValidatorIntroductionEntry } from "@/lib/validators/introductions";

export const VALIDATOR_INTRODUCTIONS_4: readonly ValidatorIntroductionEntry[] = [
  {
    path: "/v/figment-near-1near",
    operatorAddress: "figment.poolv1.near",
    name: "figment",
    shortName: "Figment",
    written: "25 December 2026",
    changed: "2027-01-01",
    title: "Figment: NEAR validator commission and rank",
    description: "Figment runs two NEAR validators, and they don't charge the same. See how to tell them apart, and what to know before you move between them.",
    paragraphs: [
      { text: "Figment lists two NEAR validators in its documentation, and the one with its own name charged more on 25 December 2026. This one, figment.poolv1.near, took 10% of the rewards. The other carries Ledger's name and took 5%." },
      { text: "You don't have to be a customer of Figment to use either. Each one is a staking contract on NEAR, and any NEAR wallet that lets you choose a validator can stake with it. NEAR's record shows two gaps without rewards here from July to December 2026: about 14 hours in all on 12 and 13 November, and about 15 hours in all on 19 and 20 December. In December, the validator hadn't made enough of its chunks, the pieces of NEAR's blocks." },
    ],
    questions: [
      {
        question: "Can I use the Ledger one without owning a Ledger?",
        answer: "Yes. Its address, ledgerbyfigment.poolv1.near, is open to everyone. If your NEAR is already here, there's no direct switch: you unstake, wait about a day, withdraw, and stake again.",
      },
      {
        question: "Figment's guide says unstaking takes 48 to 60 hours. Is that right?",
        answer: "Not at today's speed. The wait is four epochs, and an epoch now lasts about seven hours, not 12. So it's 21 to 28 hours.",
      },
    ],
    links: [
      { lead: "Also run by Figment: ", links: [{ href: "/v/ledgerbyfigment-near-1near", text: "Ledger by Figment on NEAR" }] },
      { lead: "Also listed under this name: Figment on ", links: [{ href: "/v/figment-cosmos-dn6m9d", text: "Cosmos Hub" }, { href: "/v/agaspt-zxzz-solana-kszxzz", text: "Solana" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/ledgerbyfigment-near-1near",
    operatorAddress: "ledgerbyfigment.poolv1.near",
    name: "ledgerbyfigment",
    shortName: "Ledger by Figment",
    written: "25 December 2026",
    changed: "2027-01-01",
    title: "Ledger by Figment: NEAR validator commission and rank",
    description: "Ledger's name is on this NEAR validator, but Figment runs it. See why Ledger's app points to it, and whether you can choose a different one.",
    paragraphs: [
      { text: "Ledger sends its own customers here. Its page on staking NEAR tells you to choose Ledger by Figment in the app. Ledger makes hardware wallets, and Figment is the company that runs the validator." },
      { text: "Ledger's page says you don't need to spend time on your own research if you pick this one. A minute is still well spent: compare the commission. On 25 December 2026 it was 5%, and on NEAR it can change at any time, without warning. Figment's documentation gives the address, ledgerbyfigment.poolv1.near. On 19 and 20 December 2026, this validator brought no rewards for about 14 hours in all. NEAR's record gives the reason: it had missed too many of its chunks, the pieces that make up NEAR's blocks, and was left out for a while." },
    ],
    questions: [
      {
        question: "Can I stake with someone else from my Ledger?",
        answer: "Yes. Ledger's steps have you pick this validator from a list, so you can pick another one. A Ledger also works with other NEAR wallets, such as Meteor.",
      },
      {
        question: "Does Ledger hold my NEAR if I stake here?",
        answer: "No. It goes from your account into the validator's staking contract, and only you can take it out. Neither Ledger nor Figment can withdraw it.",
      },
    ],
    links: [
      { lead: "Also run by Figment: ", links: [{ href: "/v/figment-near-1near", text: "Figment on NEAR" }] },
      { lead: "Also listed under this name: ", links: [{ href: "/v/e8frwe-bnte-solana-swbnte", text: "Ledger by Figment on Solana" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/bitwise_1-near-1near",
    operatorAddress: "bitwise_1.poolv1.near",
    name: "bitwise_1",
    shortName: "Bitwise 1",
    written: "25 December 2026",
    changed: "2026-12-27",
    title: "Bitwise 1: NEAR validator commission and rank",
    description: "NEAR has a bitwise_1 and a bitwise_2. See which of them Bitwise lists on its staking page, and where Chorus One's validator fits in.",
    paragraphs: [
      { text: "Check the number before you stake. NEAR has a bitwise_1 and a bitwise_2, and on 25 December 2026 they took 5% and 3%. Bitwise's staking page gives only this one, bitwise_1.poolv1.near. We didn't find the other on the pages we read, so we can't say who runs it." },
      { text: "Bitwise is an investment firm. In February 2026 it bought Chorus One, a staking company that has a NEAR validator under its own name as well." },
    ],
    questions: [
      {
        question: "I staked with Chorus One on NEAR. Is my stake here now?",
        answer: "No. The two have different addresses, and NEAR doesn't move stake from one to the other. Yours is still with chorusone.poolv1.near until you move it yourself.",
      },
      {
        question: "Bitwise's page says NEAR has slashing. Does it?",
        answer: "Not today. Slashing means the network takes part of the stake as a penalty, and NEAR's documentation says it doesn't do that. A validator that does too little work loses rewards instead, and so do the people staking with it.",
      },
    ],
    links: [
      { links: [{ href: "/v/chorusone-near-1near", text: "Chorus One on NEAR" }] },
      { lead: "Also run by Bitwise: ", links: [{ href: "/v/bitwise-onchain-solutions-cosmos-e02707", text: "Bitwise on Cosmos Hub" }, { href: "/v/f2bvcy-9z2h-solana-k99z2h", text: "Bitwise on Solana" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/p2p-org-near-1near",
    operatorAddress: "p2p-org.poolv1.near",
    name: "p2p-org",
    shortName: "P2P.org",
    written: "25 December 2026",
    changed: "2027-01-01",
    title: "P2P.org: NEAR validator commission and rank",
    description: "P2P.org works on about 40 networks, and NEAR is one of them. See how rewards reach you here, and who its special offer for large stakes is meant for.",
    paragraphs: [
      { text: "Your rewards don't land in your wallet here. NEAR adds them to what you have staked, about three times a day, so there's nothing to claim. If you want to spend them, you unstake that part first." },
      { text: "P2P.org advertises a special offer for people with more than 200,000 NEAR, but the page doesn't say what they get. The ordinary commission was 7% on 25 December 2026, both on that page and on the network. The page also gives the address, p2p-org.poolv1.near. NEAR's record shows three gaps here from July to December 2026: no rewards for about 45 hours in all from 2 to 4 July and for about 15 in all on 10 and 11 July, and hardly any for seven hours on 23 October." },
    ],
    questions: [
      {
        question: "How soon can I get my NEAR back?",
        answer: "In 21 to 28 hours at today's speed, and then you withdraw it yourself. P2P.org's help page, dated August 2026, says 48 to 60. It counts 12 hours for an epoch, and one now lasts about seven.",
      },
    ],
    links: [
      { lead: "Also listed under this name: P2P.org on ", links: [{ href: "/v/p2p-org-cosmos-734g4w", text: "Cosmos Hub" }, { href: "/v/gnc339-qta6-solana-91qta6", text: "Solana" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/kiln-1-near-1near",
    operatorAddress: "kiln-1.poolv1.near",
    name: "kiln-1",
    shortName: "Kiln-1",
    written: "25 December 2026",
    changed: "2026-12-31",
    title: "Kiln-1: NEAR validator commission and rank",
    description: "Kiln has two NEAR validators with nearly the same name, and they work very differently for stakers. See which is which before you choose.",
    paragraphs: [
      { text: "Look twice at the name. Kiln has kiln.poolv1.near and kiln-1.poolv1.near. On 25 December 2026 this one, with the 1, took 5% of the rewards. The one without it took 100%, which leaves nothing for the people staking there." },
      { text: "Kiln's documentation lists both, with the same rates, but it doesn't say there why one keeps everything. Kiln provides staking to wallets and other companies, so you may meet its validators inside someone else's app. The address tells you which one you're using. In 2025, Kiln's systems were broken into and one customer, the company SwissBorg, lost Solana. We found no report of stolen NEAR." },
    ],
    questions: [
      {
        question: "My NEAR is with the one that has no 1. What can I do?",
        answer: "It's still yours. You can unstake it, wait about a day, withdraw it, and stake it again with any validator you like. NEAR has no quicker way to move.",
      },
      {
        question: "Was NEAR stolen through Kiln in 2025?",
        answer: "We found no report of that. Someone broke into Kiln's systems and changed a transaction a customer was about to approve, and that customer lost Solana. Kiln's posts about it don't mention NEAR.",
      },
    ],
    links: [
      { lead: "Also run by Kiln: ", links: [{ href: "/v/kiln-near-1near", text: "The other Kiln validator on NEAR" }, { href: "/v/kiln-cosmos-mkeqee", text: "Kiln on Cosmos Hub" }, { href: "/v/5pprhn-hzsm-solana-gwhzsm", text: "Kiln1 on Solana" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/everstake-near-1near",
    operatorAddress: "everstake.poolv1.near",
    name: "everstake",
    shortName: "Everstake",
    written: "25 December 2026",
    changed: "2027-01-01",
    title: "Everstake: NEAR validator commission and rank",
    description: "Everstake's NEAR page covers rewards, risks and unstaking. See where your NEAR goes when you stake, and what to do when the wait is over.",
    paragraphs: [
      { text: "Everstake explains NEAR staking at length. Its page says your NEAR stays in your own account, but that's not quite how it works. Your NEAR moves into the validator's staking contract, everstake.poolv1.near. What is true is that only you can take it out again, and Everstake can't." },
      { text: "The page also gives two answers to one question. At the top, unstaking takes about 24 to 28 hours. In a table further down, it's 52 to 65. The first is close to what we measured: 21 to 28. From 4 to 5 November 2026, NEAR's record shows no rewards from this validator for about 14 hours." },
    ],
    questions: [
      {
        question: "Does my NEAR come back by itself after the wait?",
        answer: "No. You send a second transaction to withdraw it. Until you do, it stays in the contract and earns nothing.",
      },
      {
        question: "What does Everstake take?",
        answer: "{commission} of your rewards, and nothing from the NEAR you staked. A NEAR validator can change its commission at any time, and it doesn't have to announce it.",
      },
    ],
    links: [
      { lead: "Also listed under this name: Everstake on ", links: [{ href: "/v/everstake-cosmos-6eete3", text: "Cosmos Hub" }, { href: "/v/everp5-tldt-solana-fztldt", text: "Solana" }, { href: "/v/everstake-injective-lgpp24", text: "Injective" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/zavodil-near-1near",
    operatorAddress: "zavodil.poolv1.near",
    name: "zavodil",
    shortName: "Zavodil",
    written: "25 December 2026",
    changed: "2026-12-27",
    title: "Zavodil: NEAR validator commission and rank",
    description: "Zavodil gives the people who stake with it an NFT badge. See what the badge is for, and what this NEAR validator says about who is behind it.",
    paragraphs: [
      { text: "Stake any amount here and you can claim an NFT, a digital badge that shows you stake with Zavodil. It says everyone who holds one can take part in its giveaways. The badge comes from Zavodil, not from NEAR, and your staking rewards don't depend on it." },
      { text: "Zavodil describes itself as independent, with no ties to a company. It says it built the staking screens of NEAR's official wallet, and that its servers are in Germany, Austria and Finland. Its site gives the address, zavodil.poolv1.near." },
    ],
    questions: [
      {
        question: "Do I have to use Zavodil's website?",
        answer: "No. Any NEAR wallet that lets you choose a validator works. Its site is useful for something else too: it lists other NEAR validators and their fees, so you can compare.",
      },
      {
        question: "What does Zavodil charge?",
        answer: "{commission} of your rewards. The number on this page comes from its contract on NEAR, and so does the one on its own site.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/npro-near-1near",
    operatorAddress: "npro.poolv1.near",
    name: "npro",
    shortName: "NPRO",
    written: "25 December 2026",
    changed: "2027-01-01",
    title: "NPRO: NEAR validator commission and rank",
    description: "Stake NEAR here and your rewards come in another token, NPRO. See who makes it, how you collect it and why the commission looks so high.",
    paragraphs: [
      { text: "Stake with this validator and you don't earn NEAR. You earn NPRO, a token made by NEAR Mobile, the wallet app that runs it. That explains the commission: on 25 December 2026 it was 100%, so the validator keeps all the NEAR rewards." },
      { text: "NEAR Mobile says those rewards go into the pool where NPRO is traded: half buys NPRO, and the other half is added beside it. It sets aside 60% of all NPRO for the people who stake here, over five years. The NEAR you staked stays yours. The address is npro.poolv1.near. From 20 to 22 July 2026, NEAR's record shows no rewards for this validator for more than two days. We can't tell whether that changed anyone's NPRO." },
    ],
    questions: [
      {
        question: "Will I get as much as with an ordinary validator?",
        answer: "We can't tell you. The market decides what NPRO is worth, and that can fall as well as rise. An ordinary validator pays you in NEAR.",
      },
      {
        question: "Does my NPRO arrive by itself?",
        answer: "No, you claim it in the wallet. NEAR Mobile takes a fee from it. On 25 December 2026 that was 5%, or nothing for people who had locked 500 NPRO for a year.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/meteor-near-1near",
    operatorAddress: "meteor.poolv1.near",
    name: "meteor",
    shortName: "Meteor",
    written: "25 December 2026",
    changed: "2027-01-01",
    title: "Meteor: NEAR validator commission and rank",
    description: "Meteor is a NEAR wallet that also has its own validator. See what staking with it adds inside the app, and what stays the same with any other.",
    paragraphs: [
      { text: "This validator belongs to a wallet. Meteor is an app for holding, sending and staking NEAR, and you can use it without staking here: the app lets you choose other validators too." },
      { text: "What staking here adds is inside the app. Meteor has a rewards programme, Harvest Moon, and staking with its validator counts towards a higher level there. That comes from Meteor, not from NEAR. We found the address, meteor.poolv1.near, in the wallet's own program, not on its website. By NEAR's record, the validator brought no rewards for about 15 hours in all on 31 July and 1 August 2026." },
    ],
    questions: [
      {
        question: "Do I need the Meteor app to stake here?",
        answer: "No. Any NEAR wallet that lets you choose a validator can do it. The Harvest Moon part only works in Meteor.",
      },
      {
        question: "What does Meteor take from my rewards?",
        answer: "{commission}, if you stake with its validator. If you use the app to stake with someone else, you pay that validator's commission instead.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/lunanova-near-1near",
    operatorAddress: "lunanova.poolv1.near",
    name: "lunanova",
    shortName: "LunaNova",
    written: "25 December 2026",
    changed: "2026-12-27",
    title: "LunaNova: NEAR validator commission and rank",
    description: "LunaNova is a small British operator that says it gives part of its NEAR profits to charity. See what it says about that and about its servers.",
    paragraphs: [
      { text: "LunaNova says a tenth of what it makes as a NEAR validator, after costs, goes to charity, and its homepage names medical research. We found no list of donations on the pages we read, so we can't tell you what has been given." },
      { text: "Behind the name is Cube3 Technologies, a British company. It says it builds its own servers and keeps them in two data centres, so that it doesn't depend on a big cloud company. It was one of the first validators on NEAR's main network, in 2020. The address is lunanova.poolv1.near." },
    ],
    questions: [
      {
        question: "Has LunaNova's commission changed over the years?",
        answer: "Yes. When it introduced itself on NEAR's forum in 2020, it gave 9%. On 25 December 2026 it was 7%. NEAR lets a validator charge anything up to 100%, so it could go back up.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/blockdaemon-near-1near",
    operatorAddress: "blockdaemon.poolv1.near",
    name: "blockdaemon",
    shortName: "Blockdaemon",
    written: "25 December 2026",
    changed: "2026-12-27",
    title: "Blockdaemon: NEAR validator commission and rank",
    description: "You can stake NEAR with Blockdaemon in its own app or from a wallet, and the rules aren't the same. See what differs, and which address is right.",
    paragraphs: [
      { text: "There are two ways in, and they differ. In Blockdaemon's own app, its guide asks for at least 1 NEAR, and when you withdraw you have to take out everything that's ready at once. From a NEAR wallet, the staking contract sets no minimum and lets you withdraw part of it." },
      { text: "Both lead to blockdaemon.poolv1.near, the address in Blockdaemon's guide. NEAR has another validator with the name in it, eno-blockdaemon0.pool.near. We didn't find that one in the guides, so we can't say who runs it." },
    ],
    questions: [
      {
        question: "Can I lose NEAR if Blockdaemon makes a mistake?",
        answer: "Not the NEAR you staked, under today's rules. Blockdaemon's guide says NEAR takes stake as a penalty, but NEAR's own documentation says it doesn't. What you can lose is rewards, if the validator does too little of its work.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/blockdaemon-cosmos-5mpakx", text: "Blockdaemon on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/keplr-cosmos-fp9md2",
    operatorAddress: "cosmosvaloper1gf3dm2mvqhymts6ksrstlyuu2m8pw6dhfp9md2",
    name: "Keplr",
    shortName: "Keplr",
    written: "25 December 2026",
    changed: "2026-12-31",
    title: "Keplr: Cosmos Hub validator commission and rank",
    description: "The Keplr wallet and the Keplr validator are two separate things. See how fast this validator's commission can move and where to check it.",
    paragraphs: [
      { text: "Keplr's own validator site shows this address, which ends in fp9md2. Most people know Keplr for its wallet, and using the wallet doesn't mean you stake here. The rate on 25 December 2026 was 5%, although that site gave 10%. The number on this page comes from the chain." },
      { text: "Keplr has more room to raise its commission than most. On Cosmos Hub it can add up to 50 points in one day and go as high as 99%. That day, more than half of the active validators there could add one point a day at most. In November 2026, coins were stolen from some Keplr wallets made with a Google or Apple login. We found no report that this validator was hit." },
    ],
    questions: [
      {
        question: "Did the wallet thefts of November 2026 affect people staking here?",
        answer: "We found no report that this validator was hit. Coins were stolen from some Keplr wallets made with a Google or Apple login. Keplr says the flaw was at Web3Auth, the company behind that login, and that wallets made with a recovery phrase or a hardware wallet weren't affected.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/keplr-osmosis-khr3rs", text: "Keplr on Osmosis" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/bitwise-onchain-solutions-cosmos-e02707",
    operatorAddress: "cosmosvaloper15urq2dtp9qce4fyc85m6upwm9xul3049e02707",
    name: "Bitwise Onchain Solutions",
    shortName: "Bitwise Onchain",
    written: "25 December 2026",
    changed: "2026-12-27",
    title: "Bitwise Onchain: Cosmos Hub validator commission and rank",
    description: "Bitwise runs two Cosmos Hub validators: this one, and one with Ledger's name. See how far each commission can go, and what became of Chorus One.",
    paragraphs: [
      { text: "Bitwise's two validators on Cosmos Hub took the same on 25 December 2026: 7.5%. The difference is how far that can go. This one stops at 25%, and it can add two points a day at most. The other, Ledger by Bitwise, can reach 100%." },
      { text: "This used to be Chorus One's validator. Bitwise, an investment firm, bought that staking company in February 2026. Both companies' sites give the same address for it, ending in e02707." },
    ],
    questions: [
      {
        question: "I staked ATOM with Chorus One. Where is it now?",
        answer: "Where it was. The validator kept its address and only the name changed, so there's nothing you have to do. If you'd like a different validator, you can switch to one without unstaking first.",
      },
    ],
    links: [
      { lead: "Also run by Bitwise: ", links: [{ href: "/v/ledger-by-chorus-one-cosmos-rucvtm", text: "Ledger by Bitwise on Cosmos Hub" }, { href: "/v/bitwise_1-near-1near", text: "Bitwise 1 on NEAR" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/🐠stake-fish-cosmos-2lcnj0",
    operatorAddress: "cosmosvaloper1sjllsnramtg3ewxqwwrwjxfgc4n4ef9u2lcnj0",
    name: "🐠stake.fish",
    shortName: "stake.fish",
    written: "25 December 2026",
    changed: "2026-12-31",
    title: "stake.fish: Cosmos Hub validator commission and rank",
    description: "stake.fish competed in Game of Stakes, the contest held before Cosmos Hub opened. See its commission limits and when it paid stakers back.",
    paragraphs: [
      { text: "stake.fish, also written stakefish, was here before the chain was. It says it won Game of Stakes, the contest that tested Cosmos Hub ahead of its start in March 2019. It wasn't alone: P2P.org's record says it was one of the winners too." },
      { text: "The ceiling for its commission is 100%, but it can only rise by one point a day, so a big jump would take months. Its Cosmos page shows the address, which ends in 2lcnj0. On Ethereum, outages and other trouble at stake.fish in 2022, 2023 and 2024 cost people staking through Lido some of their rewards. stake.fish sent money to make up for it." },
    ],
    questions: [
      {
        question: "Has stake.fish ever paid stakers back?",
        answer: "Yes, on Ethereum. After outages and other trouble in December 2022, February 2023 and January 2024, people who staked through a service called Lido got less than they should have. stake.fish reported each case in public and sent money to make up for it.",
      },
      {
        question: "What happens if this validator makes a mistake on Cosmos Hub?",
        answer: "The chain can take part of the stake behind it, and that includes yours. Its own page says so, and says it has its own ATOM at stake as well.",
      },
    ],
    links: [
      { lead: "Also run by stakefish: ", links: [{ href: "/v/8idenh-7wmb-solana-o17wmb", text: "stakefish on Solana" }] },
      { links: [{ href: "/v/p2p-org-cosmos-734g4w", text: "P2P.org on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/meria-cosmos-aa5d4f",
    operatorAddress: "cosmosvaloper1wrx0x9m9ykdhw9sg04v7uljme53wuj03aa5d4f",
    name: "Meria",
    shortName: "Meria",
    written: "25 December 2026",
    changed: "2026-12-27",
    title: "Meria: Cosmos Hub validator commission and rank",
    description: "Meria is a French crypto company with its own Cosmos Hub validator. See what its licence is about, its commission limits and the chain's record.",
    paragraphs: [
      { text: "Meria sells crypto services in France and runs its own validators as well. In June 2026 the French financial regulator licensed it under MiCA, Europe's rules for crypto companies. The licence is about the services Meria sells. If you stake here from your own wallet, you don't need an account with it." },
      { text: "Until December 2022 the company was called Just Mining. Its commission can go up to 100%, by up to five points a day. Meria's page about its staking service gives the address, which ends in aa5d4f." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 7 August 2023. It also shows six stake cuts, each of 0.01%.",
    questions: [
      {
        question: "Do those six stake cuts affect ATOM I stake now?",
        answer: "No. Each one took one ATOM in every 10,000 from what was staked at that moment. 0.01% is what Cosmos Hub takes when a validator has been offline too long.",
        needsRecord: true,
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/sikka-cosmos-873ae8",
    operatorAddress: "cosmosvaloper1ey69r37gfxvxg62sh4r0ktpuc46pzjrm873ae8",
    name: "Sikka",
    shortName: "Sikka",
    written: "25 December 2026",
    changed: "2026-12-27",
    title: "Sikka: Cosmos Hub validator commission and rank",
    description: "Sikka's record names two developers, one of whom helped build Cosmos itself. See how its commission can move and how to check its address.",
    paragraphs: [
      { text: "The people named in Sikka's record are software developers. One of them worked on the software that Cosmos Hub runs on, and later co-founded the company behind Osmosis, another chain you can look up here." },
      { text: "Its settings leave a lot open: the commission can go up to 100%, and it can get there in a single change. On 25 December 2026 it was 5%, the lowest Cosmos Hub allows. Sikka's website is dated 2019 and still gives 3%, so go by the chain for that. The address on it is right, and ends in 873ae8." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 5 October 2021. It also shows two stake cuts, each of 0.01%.",
    questions: [
      {
        question: "Does a validator have to tell me before it raises its commission?",
        answer: "No. Cosmos Hub allows one change a day and asks for no warning. If you don't like a new rate, you can switch to another validator without unstaking first.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/provalidator-cosmos-k0q50k",
    operatorAddress: "cosmosvaloper1g48268mu5vfp4wk7dk89r0wdrakm9p5xk0q50k",
    name: "Provalidator",
    shortName: "Provalidator",
    written: "25 December 2026",
    changed: "2026-12-27",
    title: "Provalidator: Cosmos Hub validator commission and rank",
    description: "Provalidator's Cosmos page spells out what a validator's mistakes can cost you. See those figures, its commission limits and its private offer.",
    paragraphs: [
      { text: "Provalidator tells you what its mistakes could cost you: 0.01% of your ATOM if it's offline too long, and 5% if it signs twice where it should sign once. Those figures on its Cosmos page match the chain's settings." },
      { text: "It says it ran one of the early validators on Cosmos Hub. Its commission can go up to 20%, by one point a day at most. It also advertises a special offer for people who stake a lot. You don't need one to stake here. Its page gives the address, which ends in k0q50k." },
    ],
    questions: [
      {
        question: "What is the offer for high-volume stakers?",
        answer: "An arrangement you have to ask for. The pages we read don't say what you'd get, or how much ATOM counts as a lot.",
      },
      {
        question: "Who loses ATOM when a validator is penalised?",
        answer: "Everyone staking with it at that moment, each by the same share. The operator's own stake there is cut too.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/stakecito-cosmos-faqjfq",
    operatorAddress: "cosmosvaloper1k2d9ed9vgfuk2m58a2d80q9u6qljkh4vfaqjfq",
    name: "Stakecito Labs",
    shortName: "Stakecito",
    written: "25 December 2026",
    changed: "2026-12-27",
    title: "Stakecito: Cosmos Hub validator commission and rank",
    description: "Stakecito has a page on how it votes for the people who stake with it. See why that matters on Cosmos Hub, and how far its commission can go.",
    paragraphs: [
      { text: "Your validator votes on changes to Cosmos Hub with your ATOM, unless you vote yourself. Stakecito has a page for this, where it says it shows its votes and explains the reasons. Cosmos Hub is one of the many chains on it." },
      { text: "The other thing it puts forward is teaching, with a blog and YouTube videos about staking. It says it was founded in 2021 by people who had been running validators since 2019. Its commission can go up to 20%, by one point a day at most. The address on its Cosmos page ends in faqjfq." },
    ],
    questions: [
      {
        question: "What if I disagree with how Stakecito votes?",
        answer: "Vote yourself. On Cosmos Hub, your own vote replaces the one your validator casts for you. You don't have to move your stake.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/posthuman-🧬-stakedrop-cosmos-rv8puv",
    operatorAddress: "cosmosvaloper157v7tczs40axfgejp2m43kwuzqe0wsy0rv8puv",
    name: "POSTHUMAN 🧬 StakeDrop",
    shortName: "POSTHUMAN",
    written: "25 December 2026",
    changed: "2026-12-27",
    title: "POSTHUMAN: Cosmos Hub validator commission and rank",
    description: "POSTHUMAN promises to pay back more than a stake cut takes. See what that covers, what the chain's record shows and what its PHMN token is.",
    paragraphs: [
      { text: "If a mistake by POSTHUMAN leads to a stake cut, it promises to pay back 125% of the loss. Its terms leave out other causes, such as a change to the network, and say the limits are the ones it has published in its community channels at that time." },
      { text: "People who stake here can also qualify for PHMN, its own token, which it hands out twice a quarter. Holders use it to vote on how the validator is run. The commission can go up to 20%, by one point a day at most. Its homepage gives the address, which ends in rv8puv." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 1 July 2026. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "Did POSTHUMAN pay stakers back for the cut in its record?",
        answer: "We don't know. It was small: one ATOM in every 10,000. On 25 December 2026, its blog said nothing about it. Its community channels would be the place to ask.",
        needsRecord: true,
      },
    ],
    links: [
      { lead: "Also run by POSTHUMAN: ", links: [{ href: "/v/posthuman-🧬-stakedrop-osmosis-fpaeam", text: "Osmosis" }, { href: "/v/posthuman-🧬-stakedrop-juno-jzn7qt", text: "Juno" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/highstakes-ch-daily-airdrops-cosmos-keggdn",
    operatorAddress: "cosmosvaloper1yh089p0cre4nhpdqw35uzde5amg3qzexkeggdn",
    name: "HighStakes.ch | Daily Airdrops",
    shortName: "HighStakes.ch",
    written: "25 December 2026",
    changed: "2026-12-28",
    title: "HighStakes.ch: Cosmos Hub validator commission and rank",
    description: "HighStakes.ch says it keeps a reserve to pay back one kind of stake cut. See which one, what its daily points are and how its commission can move.",
    paragraphs: [
      { text: "HighStakes.ch, a Swiss validator started by two brothers, says it keeps ATOM in reserve for one case: a stake cut because its validator was offline too long. Then it would give everyone back what they lost. Its page doesn't promise that for signing twice, the mistake Cosmos Hub punishes with 5%." },
      { text: "\"Daily Airdrops\" in the name means points called IBEX, which HighStakes.ch lets you exchange for ATOM. You only get them if you register with your wallet and stake at least a set minimum. Its commission can go up to 100%, by up to ten points a day. The address on its homepage ends in keggdn." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 26 October 2023. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "Are IBEX points the same as staking rewards?",
        answer: "No. Staking rewards come from Cosmos Hub, with any validator. The points come from HighStakes.ch, so it decides how many you get and what you can exchange them for.",
      },
      {
        question: "Was the cut in its record paid back from the reserve?",
        answer: "We couldn't find out. HighStakes.ch's page about the reserve doesn't mention that cut, or say when the reserve began. It's a fair question to ask them.",
        needsRecord: true,
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
];
