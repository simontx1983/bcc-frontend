/**
 * The twentieth list of validator introductions: 40 more for NEAR,
 * approved by the project owner (2027-01-01). The rules, and what each field
 * means, are in `introductions.ts`, which joins the lists. Import them from
 * there.
 *
 * On NEAR, `operatorAddress` is the validator's staking contract. Page
 * addresses end in "-1near" for a contract under poolv1.near and in "-lnear"
 * for one under pool.near.
 *
 * Periods without rewards are named by one rule for every NEAR validator: when
 * the people who staked got none, or hardly any, for at least one whole epoch
 * between July and December 2026. They come from the reward lines that each
 * staking contract writes on NEAR.
 */

import type { ValidatorIntroductionEntry } from "@/lib/validators/introductions";

export const VALIDATOR_INTRODUCTIONS_20: readonly ValidatorIntroductionEntry[] = [
  {
    path: "/v/stakesabai-near-1near",
    operatorAddress: "stakesabai.poolv1.near",
    name: "stakesabai",
    shortName: "StakeSabai",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "StakeSabai: NEAR validator commission and rank",
    description: "StakeSabai is a NEAR validator from Thailand that wants to keep staking simple. See how many people stake NEAR with it and what it takes from rewards.",
    paragraphs: [
      { text: "Sabai is a Thai word for feeling well and at ease, and StakeSabai promises to keep staking simple. Its website fits on one page and names three networks: NEAR, Band and Terra. Close to 2,000 accounts stake NEAR with it, which makes it one of the larger communities for a validator of its size." },
      { text: "On 1 January 2027, StakeSabai took 4% of the rewards. The website promises a clear fee but doesn't give the figure, so look it up in your wallet or on this page. If you have a question, you can reach the team on Telegram or by email. The address is stakesabai.poolv1.near." },
    ],
    questions: [
      {
        question: "Do I have to claim my rewards at StakeSabai?",
        answer: "There's nothing to claim. NEAR adds them to your stake by itself, about every seven hours, and from then on they earn rewards too.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/nodeasy-near-1near",
    operatorAddress: "nodeasy.poolv1.near",
    name: "nodeasy",
    shortName: "Nodeasy",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Nodeasy: NEAR validator commission and rank",
    description: "Nodeasy comes from China's staking scene and has been running a NEAR validator next to ten other networks. See who it is and what it takes from rewards.",
    paragraphs: [
      { text: "Nodeasy grew up in the Chinese-speaking crypto world. Its profile on NEAR describes a portal for staking, with its own news channel and chat groups where tens of thousands of readers follow along. Today its website lists eleven networks, from NEAR and Polkadot to Cardano and Mina." },
      { text: "You can start with any amount, the site says. On 1 January 2027, Nodeasy took 3% of the rewards, and 640 accounts had staked NEAR with it. The site also promises large customers extra service and better rewards. It doesn't say how that works, and everyone else gets the normal ones. The address is nodeasy.poolv1.near." },
    ],
    questions: [
      {
        question: "Is there a smallest amount for staking NEAR?",
        answer: "The network has no minimum. Keep a little NEAR in your wallet, though, because every step costs a small fee.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/pathrocknetwork-near-1near",
    operatorAddress: "pathrocknetwork.poolv1.near",
    name: "pathrocknetwork",
    shortName: "PathrockNetwork",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "PathrockNetwork: NEAR validator commission and rank",
    description: "PathrockNetwork takes 1% on NEAR and shares chain copies that help others run a node. See who is behind this NEAR validator and where else it works.",
    paragraphs: [
      { text: "Bike, stake, love: that's how every page on PathrockNetwork's website ends. Behind the motto is a team that runs validators on a long list of networks, NEAR among them, and helps new projects on the way from their first test to the real start." },
      { text: "It also gives something back to people who run their own machines: fresh copies of several blockchains, though not of NEAR, so that a new node doesn't have to collect everything from the beginning. On 1 January 2027, it took 1% of the rewards on NEAR, and 665 accounts had staked with it. The address is pathrocknetwork.poolv1.near." },
    ],
    questions: [
      {
        question: "Who runs PathrockNetwork?",
        answer: "The website describes three people by their roles, not by name. One has worked with blockchains since 2017, one is a programmer, and one comes from finance.",
      },
    ],
    links: [
      { lead: "Also listed under this name: PathrockNetwork on ", links: [{ href: "/v/pathrocknetwork-cosmos-gtkzxk", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/cryptostake-near-1near",
    operatorAddress: "cryptostake.poolv1.near",
    name: "cryptostake",
    shortName: "CryptoStake",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "CryptoStake: NEAR validator commission and rank",
    description: "CryptoStake, from Zug in Switzerland, has its own app where you can stake NEAR. See how its NEAR validator works without the app and what it takes.",
    paragraphs: [
      { text: "CryptoStake built its own wallet app, and NEAR is one of seven networks that you can stake there. The company is in Zug, in Switzerland, and its NEAR page shows day by day what the validator has earned." },
      { text: "You don't need the app to stake here. Its page gives two minimums, 50 NEAR at the top and 1 NEAR further down. Both are about the app, and any NEAR wallet lets you choose this validator with less. The page also speaks of four days to get your NEAR back. These days it's about one. On 1 January 2027, CryptoStake took 3% of the rewards. NEAR's record shows two times without rewards for the people who staked here: about 16 hours in all on 20 and 21 July 2026, and about 29 hours on 14 and 15 December. The address on its page is cryptostake.poolv1.near." },
    ],
    questions: [
      {
        question: "Does CryptoStake hold my NEAR?",
        answer: "It says it doesn't, and on NEAR your stake sits in a contract that only pays out to your own account.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/p2pstaking-near-1near",
    operatorAddress: "p2pstaking.poolv1.near",
    name: "p2pstaking",
    shortName: "P2P Staking",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "P2P Staking: NEAR validator commission and rank",
    description: "P2P Staking runs its NEAR validator in France and teaches people how to look after their own crypto. See what you can learn there and what it takes.",
    paragraphs: [
      { text: "P2P Staking is half school, half NEAR validator. Its website has lessons that take you from your first wallet to keeping your own keys, in three levels. The person who writes them is an engineer and also runs the validators." },
      { text: "The NEAR machine is in France, where the team says it uses power with a low carbon footprint and makes up for the rest. It earned a place in NEAR's delegation program after a test called Shardnet, and it also works on Solana, Mina, Polkadot and Kusama. Its NEAR page still says it takes 1% of the rewards. On 1 January 2027, the network showed 4%, and that's the figure that counts. In the second half of 2026, its stakers went without rewards for about 51 hours in all, NEAR's record shows: on 29 and 30 July, on 6 and 7 August, and on 4 and 5 November. The address is p2pstaking.poolv1.near." },
    ],
    questions: [
      {
        question: "Is P2P Staking the same as P2P.org?",
        answer: "We didn't see any link between the two. The names look alike, but they have different websites and different validators, so compare the whole address before you stake.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/pinrocks-near-1near",
    operatorAddress: "pinrocks.poolv1.near",
    name: "pinrocks",
    shortName: "KonsorTech",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "KonsorTech: NEAR validator commission and rank",
    description: "The NEAR validator called pinrocks belongs to KonsorTech, a team from Indonesia. See what it shares with other operators and what it takes from rewards.",
    paragraphs: [
      { text: "Looking for pinrocks? That's the name KonsorTech, a team from Indonesia, gave to its NEAR validator. On its website, the page about NEAR shows what matters in one place: the address, the commission and how many people stake." },
      { text: "The same page has a guide for anyone who'd like to set up a NEAR validator of their own. KonsorTech works on 15 main networks and runs an explorer as well. On 1 January 2027, it took 5% of the rewards, just as its page said. The address is pinrocks.poolv1.near." },
    ],
    questions: [
      {
        question: "Why isn't the validator called KonsorTech?",
        answer: "We found no explanation. What counts is that KonsorTech's own website shows this exact address.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/2pilot-near-1near",
    operatorAddress: "2pilot.poolv1.near",
    name: "2pilot",
    shortName: "2pilot",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "2pilot: NEAR validator commission and rank",
    description: "2pilot took part in Stake Wars, NEAR's program for new operators, and runs a NEAR validator. See what it takes from rewards and where else it runs.",
    paragraphs: [
      { text: "2pilot would like to be your co-pilot for staking. It took part in the third Stake Wars, a program that helped people from the community become NEAR validators, and today it runs one on the main network." },
      { text: "It keeps its circle small: besides NEAR, its website lists three main networks, Haqq, Namada and Uptick. On 1 January 2027, it took 1% of the rewards, and 275 accounts had staked NEAR here. The address is 2pilot.poolv1.near." },
    ],
    questions: [
      {
        question: "What were the Stake Wars?",
        answer: "A series of tests where future NEAR validators could practice and show what they can do. The third one was about making room for smaller operators.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/rockxv2-near-1near",
    operatorAddress: "rockxv2.poolv1.near",
    name: "rockxv2",
    shortName: "RockX",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "RockX: NEAR validator commission and rank",
    description: "RockX, from Singapore, mostly works for companies, and anyone can stake NEAR with its validator. See how it works and what it takes from rewards.",
    paragraphs: [
      { text: "RockX is based in Singapore and has run validators and network connections since 2019. Its customers are mostly companies, such as the custodian Cactus and the Amber Group. But its NEAR validator is open to everyone, and its website links straight to it." },
      { text: "How to stake NEAR with RockX takes five short steps on that website: get NEAR, open your wallet, choose RockX, stake, and collect rewards. On 1 January 2027, it took 3% of the rewards, and 110 accounts had staked. Note the v2 in the address: rockxv2.poolv1.near." },
    ],
    questions: [
      {
        question: "What does the v2 in the address mean?",
        answer: "It looks like a second version, but we found no explanation from RockX. Its website links to this address, so this is the one to look for.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/cunum-near-1near",
    operatorAddress: "cunum.poolv1.near",
    name: "cunum",
    shortName: "Cunum",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Cunum: NEAR validator commission and rank",
    description: "Cunum made a free website where you can watch NEAR validators at work, live. See what its tools show and what its own NEAR validator takes from rewards.",
    paragraphs: [
      { text: "Want to see how a NEAR validator is doing right now? Cunum's website lets you follow validators live through the current epoch, look back at their history and see how well they kept up. It also has tools for staking and for looking through the whole network." },
      { text: "The pages are made for people who like numbers, and there's little text to explain them. Cunum is from Germany. On 1 January 2027, it took 1% of the rewards, and 264 accounts had staked NEAR with it. The address is cunum.poolv1.near." },
    ],
    questions: [
      {
        question: "What is an epoch?",
        answer: "On NEAR, it's a stretch of about seven hours. At the end of each one, rewards are paid and the list of active validators is made again.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/taxistake-near-1near",
    operatorAddress: "taxistake.poolv1.near",
    name: "taxistake",
    shortName: "TaxiStake",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "TaxiStake: NEAR validator commission and rank",
    description: "TaxiStake joined NEAR in January 2025 and runs on its own machines, not in a cloud. See who already rides with this NEAR validator and what it takes.",
    paragraphs: [
      { text: "TaxiStake picked up NEAR in January 2025, and it announced the new stop on its blog with a friendly introduction to what NEAR does for AI. The validator runs on bare metal, which means a whole machine instead of a slice of a cloud." },
      { text: "The drivers are people from IT and security. On other networks, they've also run validators for ShapeShift DAO since 2021. On NEAR, it's still a quiet ride: 12 accounts had staked here on 1 January 2027, when TaxiStake took 5% of the rewards. The ride had some stops in 2026. By NEAR's record, no rewards came in for about 31 hours on 20 and 21 July, and for about 15 hours each on 4 November and 14 December. The address is taxistake.poolv1.near." },
    ],
    questions: [
      {
        question: "Which wallets work with TaxiStake on NEAR?",
        answer: "Its article names MyNearWallet and Ledger. Any other NEAR wallet works too, as long as it lets you choose the validator yourself.",
      },
    ],
    links: [
      { lead: "Also listed under this name: TaxiStake on ", links: [{ href: "/v/taxistake-cosmos-9nmuxf", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/saxemberg-near-1near",
    operatorAddress: "saxemberg.poolv1.near",
    name: "saxemberg",
    shortName: "Saxemberg",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Saxemberg: NEAR validator commission and rank",
    description: "Saxemberg runs its NEAR validator in Lithuania, on hardware it owns. See why it cares so much about privacy and what it takes from your rewards.",
    paragraphs: [
      { text: "Saxemberg tells you where each of its machines stands, flag by flag. The NEAR validator is in Lithuania. It avoids the big cloud companies, uses hardware of its own and looks for places with strong privacy laws." },
      { text: "You'll meet it most often around Polkadot, where it runs several validators and follows how public money is spent. It also offers a free connection to Monero. On 1 January 2027, it took 3.88% of the rewards on NEAR, and 14 accounts had staked. The address is saxemberg.poolv1.near." },
    ],
    questions: [
      {
        question: "Does Saxemberg keep records of visitors?",
        answer: "It says it keeps them for as short a time as it can, looks at them only to protect its machines, and doesn't sell them.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/staking-power-near-1near",
    operatorAddress: "staking-power.poolv1.near",
    name: "staking-power",
    shortName: "Staking Power",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Staking Power: NEAR validator commission and rank",
    description: "Staking Power is a team of programmers from Chengdu in China with a NEAR validator. See what else it has built and what it takes from your rewards.",
    paragraphs: [
      { text: "Staking Power is made by people who write software. The company is in Chengdu, in China. It programs in Rust, the language most NEAR contracts are written in, and it has published its own wallet for the Mina network." },
      { text: "Its website greets visitors with \"Happy staking day\" and calls this validator one of NEAR's top 100. On 1 January 2027 it was number 134 by stake, with 375 accounts, and it took 10% of the rewards. The address is staking-power.poolv1.near." },
    ],
    questions: [
      {
        question: "Does a place in the top 100 matter for me?",
        answer: "Your rewards don't depend on it. The rank only shows how much is staked with a validator. Commission and steady work make the difference.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/spectrum-near-1near",
    operatorAddress: "spectrum.poolv1.near",
    name: "spectrum",
    shortName: "Spectrum Staking",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Spectrum Staking: NEAR validator commission and rank",
    description: "Spectrum Staking wrote a clear guide to staking NEAR that works with any validator. See what this NEAR validator explains and what it takes.",
    paragraphs: [
      { text: "Spectrum Staking's guide to staking NEAR is fair: it shows you how to do it with any validator, and only then how to do it with Spectrum. It names six wallets, tells you what to check first and speaks openly about the risks." },
      { text: "The company is in Kraków, in Poland, and its engineers have run validators since 2021. If you prefer, you can stake on its own website. Two figures in the guide are older than NEAR's current pace: rewards now come about every seven hours, and getting your NEAR back takes about a day. On 1 January 2027, Spectrum took 7% of the rewards, as it says. The address is spectrum.poolv1.near." },
    ],
    questions: [
      {
        question: "Can I use a Ledger to stake NEAR here?",
        answer: "Yes, the guide says so. You connect the Ledger to a NEAR wallet that supports it, and then confirm each step on the device.",
      },
    ],
    links: [
      { lead: "Also listed under this name: Spectrum Staking on ", links: [{ href: "/v/qzmh9g-qrbp-solana-xdqrbp", text: "Solana" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/cryptocrew-near-1near",
    operatorAddress: "cryptocrew.poolv1.near",
    name: "cryptocrew",
    shortName: "CryptoCrew",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "CryptoCrew: NEAR validator commission and rank",
    description: "CryptoCrew, from Graz in Austria, reports on how it votes and runs a NEAR validator next to 40 other networks. See what it takes from your rewards.",
    paragraphs: [
      { text: "CryptoCrew runs a NEAR validator and takes voting seriously on the networks that ask for it. The team from Graz in Austria writes reports on what it did with its votes. In December 2025 alone, it voted on 60 proposals across 21 networks." },
      { text: "In all, it validates on more than 40 networks, and NEAR has a page of its own on the website. On 1 January 2027, CryptoCrew took 5% of the rewards, and 11 accounts had staked NEAR here. According to NEAR's record, there were no rewards here for about 28 hours on 4 and 5 November 2026, and for about 15 hours in all on 14 December. The address is cryptocrew.poolv1.near." },
    ],
    questions: [
      {
        question: "Is there more to CryptoCrew than validators?",
        answer: "Yes. It also passes messages between networks, more than 50 of them by its own count, and builds tools for that.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/originstake-near-1near",
    operatorAddress: "originstake.poolv1.near",
    name: "originstake",
    shortName: "OriginStake",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "OriginStake: NEAR validator commission and rank",
    description: "OriginStake has run validators since 2021 and explains new networks in Vietnamese. See what its NEAR validator takes and what to ask about its bonus.",
    paragraphs: [
      { text: "OriginStake writes for people who'd rather read about crypto in Vietnamese. Its news section explains how networks work, and NEAR is one of six main networks where it runs a validator. The team has done this since 2021." },
      { text: "Its homepage also mentions cashback and a bonus for staking. It doesn't say which networks that's for or how you'd get it, so ask the team before you count on it. On 1 January 2027, OriginStake took 7% of the ordinary NEAR rewards, and 11 accounts had staked. The address is originstake.poolv1.near." },
    ],
    questions: [
      {
        question: "Where can I ask OriginStake about the bonus?",
        answer: "Its website links to a Telegram group and to X. Nobody there needs your recovery phrase, so never give it to anyone who asks.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/meria-staking-near-1near",
    operatorAddress: "meria-staking.poolv1.near",
    name: "meria-staking",
    shortName: "Meria",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Meria: NEAR validator commission and rank",
    description: "Meria is a licensed French crypto company with a NEAR validator anyone can use. See how to stake NEAR with it, with or without its app.",
    paragraphs: [
      { text: "With Meria, you can stake NEAR in two ways. Beginners can do it in the French company's own app, and it explains NEAR in French for them. If you already have a NEAR wallet, you can choose Meria's validator there and keep your coins with you." },
      { text: "Meria has been around since 2017 and runs machines on more than 30 networks. In 2026 it got a license from France's financial regulator, the AMF, for its services. On 1 January 2027, the validator took 8% of the rewards, and the app has its own terms. The address is meria-staking.poolv1.near." },
    ],
    questions: [
      {
        question: "Does the license cover this validator?",
        answer: "No. It's for the services that Meria offers as a company. It says nothing about how well a validator works.",
      },
    ],
    links: [
      { lead: "Also listed under this name: Meria on ", links: [{ href: "/v/8bwbbt-xgvr-solana-2dxgvr", text: "Solana" }, { href: "/v/meria-cosmos-aa5d4f", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/itrocket-near-1near",
    operatorAddress: "itrocket.poolv1.near",
    name: "itrocket",
    shortName: "ITRocket",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "ITRocket: NEAR validator commission and rank",
    description: "ITRocket publishes a guide for running your own NEAR node and keeps it current. See what this team builds and what its NEAR validator takes from rewards.",
    paragraphs: [
      { text: "Thinking about running a NEAR machine yourself? ITRocket has the whole path written down, from the hardware you need to the security settings. When NEAR put out an emergency update in December 2026, the guide already used the new version by 1 January." },
      { text: "The team has worked since 2021 on 25 main networks, with machines in Europe, America and Asia. On NEAR, it's still small: 11 accounts had staked here on 1 January 2027, and it took 7% of the rewards. From 1 to 3 December 2026, the people who staked here got no rewards for about 41 hours in all, as NEAR's record shows. Its website links to this validator, itrocket.poolv1.near." },
    ],
    questions: [
      {
        question: "Do I need a node to stake NEAR?",
        answer: "No, a wallet is enough. The guide is for people who want to run a validator or connect an app to the network.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ITRocket on ", links: [{ href: "/v/itrocket-cosmos-lkk07e", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/stakeflow-near-1near",
    operatorAddress: "stakeflow.poolv1.near",
    name: "stakeflow",
    shortName: "Stakeflow",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Stakeflow: NEAR validator commission and rank",
    description: "Stakeflow has a free explorer where you can look up every NEAR validator. See what it shows, which other validator belongs to it and what it takes.",
    paragraphs: [
      { text: "On stakeflow.io, you can look up any NEAR validator and see who stakes with it. Stakeflow built this explorer for many networks, and other operators link to it, too. It has worked as a validator since 2018." },
      { text: "On NEAR, it has two: this one and genesislab.poolv1.near, which names the same website in its profile. If you'd like to spread your NEAR over different teams, count them as one. On 1 January 2027, this one took 5% of the rewards and the other 7%. The address on its website is stakeflow.poolv1.near." },
    ],
    questions: [
      {
        question: "Is it free to look things up on stakeflow.io?",
        answer: "Yes, and you don't have to connect a wallet to see validators and their stakers.",
      },
    ],
    links: [
      { lead: "Also listed under this name: Stakeflow on ", links: [{ href: "/v/stakeflow-cosmos-2qmyna", text: "Cosmos Hub" }, { href: "/v/stakeflow-juno-k7uvng", text: "Juno" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/bitmanna-near-1near",
    operatorAddress: "bitmanna.poolv1.near",
    name: "bitmanna",
    shortName: "bitManna",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "bitManna: NEAR validator commission and rank",
    description: "bitManna runs validators on NEAR, Cardano, Avalanche and Celo, and lists them on one page. See what it takes and when rewards stopped.",
    paragraphs: [
      { text: "If you want to stake NEAR with bitManna, its website makes that easy to check: it's a single page, and it lists each of its validators, with the full address for NEAR. Cardano, Avalanche and Celo are there as well. So you can compare it with what your wallet shows." },
      { text: "The operator is from the United States and says it runs more than 100 machines around the globe. On 1 January 2027, it took 3% of the rewards, and 162 accounts had staked NEAR with it. The rewards stopped for long stretches in 2026, though. NEAR's record shows four gaps without any rewards, about 89 days in all: 17 July to 13 September, 7 to 9 October, 24 to 30 October and 4 to 27 November. Since then, they've come in normally. The address is bitmanna.poolv1.near." },
    ],
    questions: [
      {
        question: "The website writes bitManna with a capital M. Does that matter?",
        answer: "It doesn't. NEAR addresses only use small letters, so bitmanna.poolv1.near is the same one.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/block-pro-near-1near",
    operatorAddress: "block-pro.poolv1.near",
    name: "block-pro",
    shortName: "BlockPro",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "BlockPro: NEAR validator commission and rank",
    description: "BlockPro is a team of three with its own machine for NEAR staking in Montreal. See who does what, what it promises and what it takes from rewards.",
    paragraphs: [
      { text: "Three people run BlockPro: one looks after the machines, one writes the updates, and one keeps an eye on the numbers and the chats. Their NEAR validator has a whole machine to itself in Montreal, in Canada." },
      { text: "BlockPro promises to pay you back if a network cuts your stake because it was offline. On NEAR, that doesn't happen today. A validator that's offline only misses rewards. On 1 January 2027, it took 5% of the rewards, and six accounts had staked here. The address is block-pro.poolv1.near." },
    ],
    questions: [
      {
        question: "Can a small validator like this one keep up with the big ones?",
        answer: "Yes, size isn't what decides that. What counts is that the machine does its share of the work in every epoch.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/noders-near-1near",
    operatorAddress: "noders.poolv1.near",
    name: "noders",
    shortName: "NODERS",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "NODERS: NEAR validator commission and rank",
    description: "NODERS has been working with blockchains since 2017 and had its security processes certified. See what that means for its NEAR validator and your rewards.",
    paragraphs: [
      { text: "NODERS let an outside firm check how it protects its systems, and it got a certificate for that, ISO 27001. It has worked with blockchains since 2017 and keeps an eye on its machines with a monitoring system that it built itself. NEAR is one of the first networks that its website offers for staking." },
      { text: "So far, few people have found this validator: four accounts had staked NEAR here on 1 January 2027, when it took 7% of the rewards. NEAR's record also shows a gap: from 1 to 4 November 2026, hardly any rewards came in for about two and a half days. During most of it, nearly all of the stake was gone. The address behind the button on its website is noders.poolv1.near." },
    ],
    questions: [
      {
        question: "What does ISO 27001 tell me?",
        answer: "That a company has rules for handling information and follows them. It's not a promise about rewards.",
      },
    ],
    links: [
      { lead: "Also listed under this name: NODERS on ", links: [{ href: "/v/3pfubj-bxuc-solana-9mbxuc", text: "Solana" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/stakeup-near-1near",
    operatorAddress: "stakeup.poolv1.near",
    name: "stakeup",
    shortName: "StakeUp",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "StakeUp: NEAR validator commission and rank",
    description: "StakeUp helps people who stake with it at any hour, on Discord and Telegram. See what else its NEAR validator offers and what it takes from rewards.",
    paragraphs: [
      { text: "Stuck in the middle of staking? StakeUp says it helps its stakers around the clock, on Discord and on Telegram, and its website answers the most common questions. It names NEAR among the networks it works on and links to this validator." },
      { text: "Its machines belong to the team and stand in independent data centers, so it doesn't share them with strangers. On 1 January 2027, StakeUp took 5% of the rewards, and five accounts had staked NEAR here. The address is stakeup.poolv1.near." },
    ],
    questions: [
      {
        question: "What should I have ready when I ask for help?",
        answer: "Your public address and the time of the transaction are enough. Your recovery phrase stays with you, whoever asks.",
      },
    ],
    links: [
      { lead: "Also listed under this name: StakeUp on ", links: [{ href: "/v/stakeup-cosmos-4hm06u", text: "Cosmos Hub" }, { href: "/v/stakeup-jackal-l5zmrq", text: "Jackal" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/metatarz-near-lnear",
    operatorAddress: "metatarz.pool.near",
    name: "metatarz",
    shortName: "Metatarz",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Metatarz: NEAR validator commission and rank",
    description: "Metatarz shows the commission and stakers of its NEAR validator on its own website. See its figures and what makes its address on NEAR different.",
    paragraphs: [
      { text: "Metatarz's NEAR validator is one line in a table, and that table tells you a lot. It shows which of its validators are running and which aren't, such as the one on Solana right now, and for NEAR it also gives the commission and the number of stakers. The website looks like an old computer terminal." },
      { text: "For NEAR, it showed a commission of 5% and four stakers on 1 January 2027. Metatarz uses NEAR's newer kind of staking contract, so the address ends differently from most: metatarz.pool.near." },
    ],
    questions: [
      {
        question: "Can this newer contract pay out other tokens?",
        answer: "It can, if the operator sets it up. On 1 January 2027, Metatarz had nothing like that running, so you get the normal NEAR rewards.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/mexa-staking-near-1near",
    operatorAddress: "mexa-staking.poolv1.near",
    name: "mexa-staking",
    shortName: "Mexa Staking",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Mexa Staking: NEAR validator commission and rank",
    description: "Mexa Staking is a Mexican team that won its place on NEAR in a contest and answers in Spanish. See what it plans for its commission and what it takes now.",
    paragraphs: [
      { text: "Proudly Mexican: that's how Mexa Staking introduces itself. The team was one of the winners of NEAR's third Stake Wars and has looked after this validator since then. It answers questions in Spanish and at Latin American hours, and it helps others set up a NEAR validator too." },
      { text: "The plan is to lower the commission step by step, down to 1%. On 1 January 2027, the validator took 10%, the figure the plan starts from, and 92 accounts had staked NEAR here. On 12 September 2026, no rewards came in for about seven and a half hours, by NEAR's record. The address is mexa-staking.poolv1.near." },
    ],
    questions: [
      {
        question: "Does Mexa Staking give out extra tokens?",
        answer: "Its website says that it will share tokens and NFTs from partners with its stakers. We didn't find a list of any so far.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/legends-near-1near",
    operatorAddress: "legends.poolv1.near",
    name: "legends",
    shortName: "Legends",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Legends: NEAR validator commission and rank",
    description: "Legends is one of NEAR's larger validators and tests updates on separate machines first. See how it works, what it takes and how many people stake.",
    paragraphs: [
      { text: "\"Stake with Legends to become a Legend\" is the promise, with a wink. Behind it is a careful routine: before Legends updates a validator, it tries the change on separate test machines. It was among the 35 largest NEAR validators on 1 January 2027, with 394 accounts." },
      { text: "Its website makes clear that your NEAR stays yours and that it can't touch it. It took 10% of the rewards that day, and the page for stakers gives the same figure. On Solana, it takes nothing. The address is legends.poolv1.near." },
    ],
    questions: [
      {
        question: "Why does Legends take 10% on NEAR and 0% on Solana?",
        answer: "We found no reason on its website. Each network is separate, and an operator can choose a different commission on each.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/dexagon-near-1near",
    operatorAddress: "dexagon.poolv1.near",
    name: "dexagon",
    shortName: "Blockscope",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Blockscope: NEAR validator commission and rank",
    description: "Blockscope built Nearscope, a free dashboard for the whole NEAR network. Its validator is called dexagon. See what it shows you and what it takes.",
    paragraphs: [
      { text: "If you've ever looked up a NEAR validator on Nearscope, you've used Blockscope's work. The team from Madrid built that free dashboard. It shows how well validators do their job, how the stake is spread and which software they run." },
      { text: "Its own validator goes by another name, dexagon. Blockscope says the NEAR Foundation chose it for its delegation program. On 1 January 2027, it took 1% of the rewards, the figure on its website, and 691 accounts had staked NEAR here. Nearscope itself points to the address, dexagon.poolv1.near." },
    ],
    questions: [
      {
        question: "Blockscope promises insurance. Do I need it on NEAR?",
        answer: "It covers stake that a network takes away because a validator was offline. NEAR doesn't do that today, so here it has nothing to pay for.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/staking4all-near-1near",
    operatorAddress: "staking4all.poolv1.near",
    name: "staking4all",
    shortName: "Staking4All",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Staking4All: NEAR validator commission and rank",
    description: "Staking4All has run its NEAR validator since 2020, and it took 1% of the rewards on 1 January 2027. See when stakers got no rewards for a while.",
    paragraphs: [
      { text: "Staking4All's NEAR validator is one of the older ones and has been there since October 2020. Its profile on NEAR promises \"easy staking\", names South Africa as its home and gives a contact on Telegram." },
      { text: "On 1 January 2027, it took 1% of the rewards, and 644 accounts had staked NEAR with it. On 14 December 2026, NEAR's record shows no rewards for about 14 hours. The address is staking4all.poolv1.near, and pictures in the staking guide on Staking4All's website show it, too." },
    ],
    questions: [
      {
        question: "Is 1% a low commission on NEAR?",
        answer: "Yes, many validators take between 5% and 10%. But the commission isn't everything: a validator that misses work brings in fewer rewards.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/kiln-near-1near",
    operatorAddress: "kiln.poolv1.near",
    name: "kiln",
    shortName: "Kiln",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Kiln: NEAR validator commission and rank",
    description: "Kiln has two NEAR validators with nearly the same name. This one keeps all of the rewards, and the other shares them. See how to tell them apart.",
    paragraphs: [
      { text: "Kiln runs staking for companies and puts it into other people's apps, and it has two NEAR validators. For people who stake from their own wallet, the one to know is kiln-1.poolv1.near, which took 5% of the rewards on 1 January 2027." },
      { text: "This one, kiln.poolv1.near, took 100%. Whoever stakes here gets nothing from it. Kiln lists both openly in its documentation, with these figures, but doesn't explain there who this one is for. On that day, 77 accounts had NEAR here." },
    ],
    questions: [
      {
        question: "I have NEAR here. Is it lost?",
        answer: "No, it still belongs to you. You can take it out whenever you like: unstake, wait about a day, then withdraw.",
      },
    ],
    links: [
      { lead: "Kiln's other validator on NEAR: ", links: [{ href: "/v/kiln-1-near-1near", text: "Kiln-1 on NEAR" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/hashquark-near-1near",
    operatorAddress: "hashquark.poolv1.near",
    name: "hashquark",
    shortName: "HashQuark",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "HashQuark: NEAR validator commission and rank",
    description: "HashQuark is now called HashKey Cloud and belongs to a group from Hong Kong. Its NEAR validator kept the old name. See what it takes from rewards.",
    paragraphs: [
      { text: "HashQuark started in 2018 and changed its name to HashKey Cloud in 2023. If you've staked NEAR with HashQuark for years, nothing is wrong: the validator simply kept its old name. It's part of HashKey Group from Hong Kong." },
      { text: "The company now speaks to funds and professional investors, but anyone can stake here. The validator's address isn't easy to find on its website: we only saw it in the code behind the pages. On 1 January 2027, it took 3% of the rewards, and 671 accounts had staked here. On 4 November 2026, the people who staked here got no rewards for about 14 hours, according to NEAR's record. The address is hashquark.poolv1.near." },
    ],
    questions: [
      {
        question: "Is there a HashKey Cloud validator on NEAR as well?",
        answer: "We didn't find a second one under that name. If you see one, compare its address with the one on this page.",
      },
    ],
    links: [
      { lead: "Listed as HashKey Cloud on ", links: [{ href: "/v/hashkey-cloud-cosmos-zp06e6", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/incrypted-near-1near",
    operatorAddress: "incrypted.poolv1.near",
    name: "incrypted",
    shortName: "Incrypted",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Incrypted: NEAR validator commission and rank",
    description: "Incrypted's NEAR validator promises a stable commission of 3%, and it was 3% on 1 January 2027. See when its rewards were less steady.",
    paragraphs: [
      { text: "Incrypted's NEAR validator makes a simple promise. Its profile on NEAR speaks, in English and in Russian, of a stable commission of 3%. On 1 January 2027, the figure fit: it took 3% of the rewards, and 344 accounts had staked here." },
      { text: "The rewards themselves weren't as steady: NEAR's record shows none for about 30 hours on 13 and 14 July 2026, and none for almost seven days from 4 to 11 November. The record doesn't give a reason. This validator has been on NEAR since October 2021. Incrypted's website has a staking guide for it, in Russian, and the pictures there show the address: incrypted.poolv1.near." },
    ],
    questions: [
      {
        question: "Can this validator still raise the commission?",
        answer: "Technically, yes. NEAR doesn't hold a validator to such a promise, so a look at the current figure never hurts.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/stardust-near-lnear",
    operatorAddress: "stardust.pool.near",
    name: "stardust",
    shortName: "Stardust Next Generation",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Stardust Next Generation: NEAR validator commission and rank",
    description: "This is the newer of two NEAR validators from Stardust Staking. See how it differs from the older one, what both take and which address is which.",
    paragraphs: [
      { text: "Stardust Staking calls this its next generation NEAR validator. It uses a newer kind of staking contract, one that can hand out extra tokens on top of the NEAR rewards. It did that once, for a week in October 2022. Nothing extra was running on 1 January 2027." },
      { text: "So for now, the two Stardust validators give you the same deal: each took 5% of the rewards that day. Here, 186 accounts had staked. Stardust's staking page, near.stardust.pub, knows both, so check the ending if you want this one: stardust.pool.near." },
    ],
    questions: [
      {
        question: "Which of the two should I choose?",
        answer: "On the commission, there's no difference. If you want to spread your NEAR over different teams, pick just one of them, because the same company runs both.",
      },
    ],
    links: [
      { lead: "Also from Stardust Staking: ", links: [{ href: "/v/stardust-near-1near", text: "Stardust Staking on NEAR" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/twinstake-near-1near",
    operatorAddress: "twinstake.poolv1.near",
    name: "twinstake",
    shortName: "Twinstake",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Twinstake: NEAR validator commission and rank",
    description: "The NEAR validator under the name Twinstake has been there since 2022 and is one of the 50 largest. See how steady its rewards were and what it takes.",
    paragraphs: [
      { text: "The NEAR validator listed as Twinstake has been there since October 2022. On 1 January 2027, it was one of the 50 largest by stake, with 99 accounts. Its rewards were steady, too: from July to December 2026, we found no period without them in NEAR's record." },
      { text: "That day, it took 10% of the rewards. Its profile on NEAR calls it a \"staking pool operated by Twinstake\" and gives an email address for support. Before you stake: Twinstake's own guide to NEAR says that it doesn't offer staking to private customers (\"retail customers\"). We didn't find the address twinstake.poolv1.near on Twinstake's website." },
    ],
    questions: [
      {
        question: "Who can write a validator's profile on NEAR?",
        answer: "Only the account that owns the staking contract. So it shows what the owner says about itself, and nobody checks it.",
      },
    ],
    links: [
      { lead: "Also listed under this name: Twinstake on ", links: [{ href: "/v/twinstake-injective-yhdgdv", text: "Injective" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/dsrvlabs-near-1near",
    operatorAddress: "dsrvlabs.poolv1.near",
    name: "dsrvlabs",
    shortName: "DSRV",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "DSRV: NEAR validator commission and rank",
    description: "The NEAR validator listed as DSRV has been there since 2020, the year NEAR's main network began. See what it takes and how its rewards came in.",
    paragraphs: [
      { text: "This NEAR validator goes back to NEAR's first year: its staking contract has been there since August 2020. Its profile on NEAR gives the name DSRV and names South Korea as its home." },
      { text: "On 1 January 2027, 238 accounts had staked NEAR here, and the validator took 10% of the rewards. NEAR's record shows about 15 hours in all without rewards on 29 and 30 July 2026. We didn't find the address dsrvlabs.poolv1.near on DSRV's own website." },
    ],
    questions: [
      {
        question: "Why does the address say dsrvlabs?",
        answer: "Its profile gives dsrvlabs.com as the website, and the address uses that name. The same owner wrote both, so this alone doesn't show who runs it.",
      },
    ],
    links: [
      { lead: "Also listed under this name: DSRV on ", links: [{ href: "/v/dsrv-osmosis-5rraa6", text: "Osmosis" }, { href: "/v/dsrv-cosmos-rmvmsu", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/moonlet-near-1near",
    operatorAddress: "moonlet.poolv1.near",
    name: "moonlet",
    shortName: "Moonlet",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Moonlet: NEAR validator commission and rank",
    description: "More than 1,300 accounts stake with the NEAR validator listed as Moonlet, there since 2020. See what it takes from rewards and when they were missing.",
    paragraphs: [
      { text: "More than 1,300 accounts had staked with the NEAR validator listed as Moonlet on 1 January 2027. Its staking contract has been there since September 2020, NEAR's first year." },
      { text: "Its commission was 5% of the rewards that day. NEAR's record shows one longer gap in the second half of 2026: no rewards for about 44 hours in all, from 31 July to 2 August. Its profile on NEAR links to moonlet.io, but we didn't find this address on Moonlet's website. So compare it letter by letter before you stake: moonlet.poolv1.near." },
    ],
    questions: [
      {
        question: "How do I check an address letter by letter?",
        answer: "Copy it from a source you trust and paste it into the search of your wallet. Don't type it, and don't go by the name alone.",
      },
    ],
    links: [
      { lead: "Also listed under this name: Moonlet on ", links: [{ href: "/v/moonlet-cosmos-tqxqnu", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/avado-near-1near",
    operatorAddress: "avado.poolv1.near",
    name: "avado",
    shortName: "AVADO",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "AVADO: NEAR validator commission and rank",
    description: "450 accounts stake with the NEAR validator listed as AVADO, which has been there since 2022. See what it takes and when stakers missed rewards in 2026.",
    paragraphs: [
      { text: "450 accounts had staked with this NEAR validator on 1 January 2027, and it has been there since January 2022. Its profile on NEAR gives the name AVADO, names Switzerland as its home and speaks of hardware for staking at home and in the cloud." },
      { text: "Its commission that day was 5% of the rewards. NEAR's record shows two long gaps without rewards in 2026, about 29 days in all: from 20 to 23 July, and from 27 August to 22 September with hardly a break. The record gives no cause. We didn't find this address on AVADO's website: avado.poolv1.near." },
    ],
    questions: [
      {
        question: "Do I need special hardware to stake NEAR here?",
        answer: "Not at all. A NEAR wallet is enough. You choose the validator there and enter how much you'd like to stake.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/polkachu-near-1near",
    operatorAddress: "polkachu.poolv1.near",
    name: "polkachu",
    shortName: "Polkachu",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Polkachu: NEAR validator commission and rank",
    description: "The NEAR validator listed as Polkachu took 0% of the rewards on 1 January 2027, so stakers kept them all. See how steady it was and what could change.",
    paragraphs: [
      { text: "If you stake with the NEAR validator listed as Polkachu, all of the rewards are yours for now: on 1 January 2027, its commission was 0%. They also came in regularly. In NEAR's record, we saw no period without rewards here in the second half of 2026." },
      { text: "The validator has been there since January 2023, and 396 accounts had staked with it. A commission of 0% isn't a promise, and a NEAR validator can change it at any time. Polkachu's website has a page about NEAR, but that page doesn't let our check in. So we couldn't look for the address there: polkachu.poolv1.near." },
    ],
    questions: [
      {
        question: "How will I notice if the commission changes?",
        answer: "Nobody writes to you. Look at this page or in your wallet every few months.",
      },
    ],
    links: [
      { lead: "Listed as polkachu.com on ", links: [{ href: "/v/polkachu-com-injective-5mhclt", text: "Injective" }, { href: "/v/polkachu-com-juno-vzc6k3", text: "Juno" }, { href: "/v/polkachu-com-cosmos-qeemx8", text: "Cosmos Hub" }, { href: "/v/polkachu-com-osmosis-hpkatp", text: "Osmosis" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/gfi-validator-near-1near",
    operatorAddress: "gfi-validator.poolv1.near",
    name: "gfi-validator",
    shortName: "GFI",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "GFI: NEAR validator commission and rank",
    description: "Close to 400 accounts stake with the NEAR validator listed as GFI, there since 2023. See what it takes from rewards and when they were lower than usual.",
    paragraphs: [
      { text: "The NEAR validator listed as GFI comes from Vietnam, its profile on NEAR says. It has been there since May 2023, and 399 accounts had staked with it on 1 January 2027." },
      { text: "On the same day, it took 5% of the rewards. For about seven hours on 29 July 2026, people who staked here got only about a quarter of the usual rewards, NEAR's record shows. We looked for the address on GFI's website and didn't find it: gfi-validator.poolv1.near." },
    ],
    questions: [
      {
        question: "What do I need to stake with GFI?",
        answer: "A NEAR wallet that lets you choose a validator, and a little NEAR on top for the network fees.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/grassets-near-1near",
    operatorAddress: "grassets.poolv1.near",
    name: "grassets",
    shortName: "Grassets Tech",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Grassets Tech: NEAR validator commission and rank",
    description: "The NEAR validator listed as Grassets Tech has been there since 2021. See how steady its rewards were in the second half of 2026 and what it takes.",
    paragraphs: [
      { text: "Steady work is what this NEAR validator can show. In the second half of 2026, NEAR's record shows rewards for every period. It's listed as Grassets Tech and has been there since November 2021." },
      { text: "Its profile on NEAR names Dublin as its home and says that the team has more than 15 years of experience with large infrastructure projects. On 1 January 2027, it took 5% of the rewards, and 274 accounts had staked NEAR here. We didn't find the address on Grassets Tech's website: grassets.poolv1.near." },
    ],
    questions: [
      {
        question: "What is a period on NEAR?",
        answer: "About seven hours, also called an epoch. When one ends, NEAR pays the rewards for the work done in it.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/bonynode-near-1near",
    operatorAddress: "bonynode.poolv1.near",
    name: "bonynode",
    shortName: "BonyNode",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "BonyNode: NEAR validator commission and rank",
    description: "One of the newer NEAR validators is listed as BonyNode, there since October 2025. See how the second half of 2026 went and what it takes from rewards.",
    paragraphs: [
      { text: "The NEAR validator listed as BonyNode is still young: it has been there since October 2025, and four accounts had staked with it on 1 January 2027. Its profile promises that the team watches over it day and night." },
      { text: "In the second half of 2026, there was one long gap. From 20 to 31 July, NEAR's record shows almost no rewards for about 11 days. For most of that time, hardly any NEAR was staked here. Since August, they've come in normally. On 1 January 2027, it took 7% of the rewards. BonyNode's website doesn't show this address, as far as we could see: bonynode.poolv1.near." },
    ],
    questions: [
      {
        question: "Are my rewards smaller with only four accounts?",
        answer: "They don't depend on how many others stake. What counts is your own stake, the commission and how well the validator works.",
      },
    ],
    links: [
      { lead: "Also listed under this name: BonyNode on ", links: [{ href: "/v/bonynode💚-cosmos-zsyh4e", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/hapi-near-1near",
    operatorAddress: "hapi.poolv1.near",
    name: "hapi",
    shortName: "HAPI",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "HAPI: NEAR validator commission and rank",
    description: "The NEAR validator listed as HAPI has been there since 2022 and took 1% of the rewards on 1 January 2027. See when stakers got none for a while.",
    paragraphs: [
      { text: "The name of this NEAR validator, HAPI, stands for a project against stolen crypto. That's what its profile on NEAR says: it collects data on stolen funds and hacked wallets, and its home is Ukraine." },
      { text: "The validator has been there since December 2022. On 1 January 2027, it took 1% of the rewards, and 383 accounts had staked NEAR with it. From 1 to 3 August 2026, no rewards came in for about 22 hours in all, as you can see in NEAR's record. We didn't find the address on HAPI's website: hapi.poolv1.near." },
    ],
    questions: [
      {
        question: "Does HAPI watch over the NEAR I stake here?",
        answer: "We saw no sign of that. Your stake is kept by a staking contract on NEAR, as with any validator.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
];
