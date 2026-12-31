/**
 * The fifth list of validator introductions: seven for Cronos POS, four each
 * for Osmosis and Akash, three for Injective and two for Juno, approved by the
 * project owner (2026-12-27). The rules, and what each field means, are in
 * `introductions.ts`, which joins the lists. Import them from there.
 */

import type { ValidatorIntroductionEntry } from "@/lib/validators/introductions";

export const VALIDATOR_INTRODUCTIONS_5: readonly ValidatorIntroductionEntry[] = [
  {
    path: "/v/fp-validated-injective-e78nxd",
    operatorAddress: "injvaloper1kfs4s96fmp00astyd56w4hpls2w2a5tre78nxd",
    name: "FP Validated",
    shortName: "FP Validated",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "FP Validated: Injective validator commission and rank",
    description: "The company behind FP Validated writes reports about crypto networks and also runs validators on them. See the rules it set itself for that.",
    paragraphs: [
      { text: "This validator belongs to a company that writes about the networks it works on. FP Validated is a division of Four Pillars, a crypto research firm based in Korea. Its rules say analysts can't trade a coin for profit while they write a report on it, or for 72 hours after it's published. A few coins, such as Bitcoin, are excepted." },
      { text: "It doesn't charge the same everywhere. On 27 December 2026 its site listed rates from 2% on Aptos to 60% on Walrus, and 10% on Injective. Here the commission can't go above 20%, and it can rise by one point a day at most. The site links to this validator, which ends in e78nxd." },
    ],
    questions: [
      {
        question: "Is a report still fair if the writer's company runs a validator there?",
        answer: "That's for you to judge, and it helps to know about the link. Four Pillars lists its networks on its site, and says that a report somebody paid for says so in its disclaimer.",
      },
      {
        question: "Do I need an account with Four Pillars to stake here?",
        answer: "No. You choose this validator in your own Injective wallet. Four Pillars never holds your INJ.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/informal-systems-injective-gymqzp",
    operatorAddress: "injvaloper10xhy8xurfwts9ckjkq0ga92mrjz9txyygymqzp",
    name: "Informal Systems",
    shortName: "Informal Systems",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "Informal Systems: Injective validator commission and rank",
    description: "Informal Systems gave its name to this Injective validator, and OZ21 now runs it. See how the two are linked and how the commission can move.",
    paragraphs: [
      { text: "Two company names appear here. The validator is still called Informal Systems, but its description already reads \"Informal Systems x OZ21\". OZ21 bought the staking business and runs it now. The two still work together, and Informal Systems owns a part of OZ21." },
      { text: "Staking is only one side of OZ21. Its website says it also builds computing centres for AI and mines crypto where power is cheap. On Injective, the commission can go up to 42%, by about 1.2 points a day. OZ21's staking page gives this address, ending in gymqzp." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 2 February 2023. It also shows two stake cuts, of 0.01% and 0.1%.",
    questions: [
      {
        question: "Do I have to move my INJ because of the new owner?",
        answer: "No. OZ21 says stakes that are already here stay as they are. If you'd rather leave, you can switch to another validator without unstaking first.",
      },
    ],
    links: [
      { lead: "Also run by OZ21: ", links: [{ href: "/v/informal-systems-cosmos-lu9qdv", text: "Informal Systems on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/solva-cryptocrew-injective-2r7zm6",
    operatorAddress: "injvaloper1nq37nq79w2j76xj8qhjzcn6vh0wlx0qk2r7zm6",
    name: "Solva (CryptoCrew)",
    shortName: "Solva (CryptoCrew)",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "Solva (CryptoCrew): Injective validator commission and rank",
    description: "Solva used to be called CryptoCrew Validators. See what the company does on Injective, how far its commission can go and what the record shows.",
    paragraphs: [
      { text: "If you're looking for CryptoCrew Validators, this is the same company under its new name. Solva, from Graz in Austria, worked under the name CryptoCrew from 2021 and dropped it in 2026. The old name is still there in brackets." },
      { text: "Besides validating, Solva runs relayers. Those are programs that carry coins and messages from one blockchain to another. It says it made the first transfer of that kind on a network called Terra. On Injective, its commission can go up to 20%, by one point a day at most. Its Injective page links to this validator, ending in 2r7zm6." },
    ],
    recordSentence: "The chain's record shows two stake cuts for this validator, of 0.1% and 0.01%.",
    questions: [
      {
        question: "I staked with CryptoCrew. Do I have to do anything?",
        answer: "Not because of the new name. Check the address in your wallet: if it ends in 2r7zm6, your INJ is with this validator.",
      },
      {
        question: "Does Solva hold my INJ?",
        answer: "No. Solva says you don't give up ownership when you stake with it. Unstaking takes 21 days on Injective, whichever validator you use.",
      },
    ],
    links: [
      { lead: "Also run by Solva: ", links: [{ href: "/v/solva-cryptocrew-osmosis-jep5d6", text: "Osmosis" }, { href: "/v/solva-cryptocrew-cosmos-dglqrc", text: "Cosmos Hub" }, { href: "/v/solva-cryptocrew-akash-vez88g", text: "Akash" }] },
      { links: [{ href: "/explore/validators?chain=injective", text: "All Injective validators" }] },
      { links: [{ href: "/staking/injective", text: "Staking on Injective" }] },
    ],
  },
  {
    path: "/v/🌲-finland-cryptoorgchain-57j5yc",
    operatorAddress: "crocncl1xkavscemvn45mva83q0zhpv0lgpnwzfs57j5yc",
    name: "🌲 Finland",
    shortName: "Cronos Finland",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "Cronos Finland: Cronos POS validator commission and rank",
    description: "Two friends from Finland run this Cronos POS validator. See why their commission can't go up, and what their raffle makes public about stakers.",
    paragraphs: [
      { text: "The commission here can't rise. The ceiling is 5%, and that's also the least Cronos POS lets anyone charge today. Two friends from Finland run it. They say they've known each other for more than 40 years and have worked on Nokia development, online security for banks and computer games." },
      { text: "They also hold raffles for the people who stake with them. The latest one we found on their site was in August 2025. For that raffle they published a list of their biggest stakers, with each address and amount. Anyone can look this up on Cronos POS, but a ready-made list makes it easier. Their site gives the address, ending in 57j5yc." },
    ],
    questions: [
      {
        question: "Their FAQ says 0% commission, and 1% at most. Is that right?",
        answer: "Not any more. Cronos POS has asked for at least 5% since February 2023. Another page on the same site says so.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { links: [{ href: "/staking/cronos-pos", text: "Staking on Cronos POS" }] },
    ],
  },
  {
    path: "/v/galaxystaking-uranus-🌑-cryptoorgchain-9p640f",
    operatorAddress: "crocncl1l5uvf66ry4a6jvdt4y695sc5d6dfld369p640f",
    name: "GalaxyStaking - Uranus 🌑",
    shortName: "GalaxyStaking Uranus",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "GalaxyStaking Uranus: Cronos POS validator commission and rank",
    description: "GalaxyStaking runs several Cronos POS validators, each named after a planet. See what that means if you want to spread your CRO.",
    paragraphs: [
      { text: "Uranus has two sisters. GalaxyStaking also runs Saturn and Neptune on Cronos POS. If you want to spread your CRO over different operators, picking two of these planets doesn't do that: the same team is behind all three. They have the same limits as well, a commission of 9% at most and rises of up to three points a day." },
      { text: "The people behind it took part in the test runs before the network started, and joined forces later. Their site lists all three addresses, and this one ends in 9p640f. The site also lists a validator on Stride, a network that stopped in November 2026, so not everything on it is up to date." },
    ],
    questions: [
      {
        question: "What's the difference between Uranus, Saturn and Neptune?",
        answer: "Mainly how much is staked with each, which you can see from the rank on their pages. The operator and the commission limits are the same.",
      },
    ],
    links: [
      { lead: "Also run by GalaxyStaking: ", links: [{ href: "/v/galaxystaking-saturn-🌑-cryptoorgchain-cm7fgq", text: "Saturn" }, { href: "/v/galaxystaking-neptune-🌑-cryptoorgchain-wtkafz", text: "Neptune" }] },
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { links: [{ href: "/staking/cronos-pos", text: "Staking on Cronos POS" }] },
    ],
  },
  {
    path: "/v/lotto-cronquerorsnode-cryptoorgchain-s348eg",
    operatorAddress: "crocncl1s078nr9kp4ulsxgnsasnr3k6zg5q9erps348eg",
    name: "CROnquerorsNode (cronosstaking.com)",
    shortName: "CROnquerorsNode",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "CROnquerorsNode: Cronos POS validator commission and rank",
    description: "CROnquerorsNode holds a lottery for the people who stake CRO with it. See how the tickets work, and which risk the draw has nothing to do with.",
    paragraphs: [
      { text: "Stake CRO here and you're in a lottery too. You get one ticket for every 200 CRO, and there's a draw every Thursday. The operator set this up. It isn't something Cronos POS offers, and a win is never certain." },
      { text: "The person behind it says they've worked in IT for more than 25 years and have been an ambassador for Crypto.com since 2019. They also built the website cronosstaking.com, where you can follow your stake and vote. The commission can go up to 20%, by one point a day at most. That website uses this address, ending in s348eg." },
    ],
    questions: [
      {
        question: "Can I lose my CRO in the lottery?",
        answer: "Not through the draw. The tickets are free, and the operator says your stake is never at risk in it. Staking has its own risk, though: if a validator signs twice, Cronos POS takes 5% of what's staked with it.",
      },
      {
        question: "What can the restaking bot do with my CRO?",
        answer: "Its website says the bot can only stake your rewards, not move or withdraw your CRO. Your wallet shows what you're allowing, so read that before you approve it.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { links: [{ href: "/staking/cronos-pos", text: "Staking on Cronos POS" }] },
    ],
  },
  {
    path: "/v/☕-staking-cafe-cryptoorgchain-delfgg",
    operatorAddress: "crocncl1kpjk50aeseqxltvkeclr5qzxq5eggt7ddelfgg",
    name: "☕ staking.cafe",
    shortName: "staking.cafe",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "staking.cafe: Cronos POS validator commission and rank",
    description: "staking.cafe keeps a public log of Cronos POS validators in trouble. See how to use it for your own validator, whoever you stake with.",
    paragraphs: [
      { text: "staking.cafe watches the other validators too. It keeps a public log of Cronos POS validators that miss a lot of blocks, get locked out or come back. It also has a free Telegram bot that sends you a message if a validator you picked is locked out or raises its commission." },
      { text: "You can use both without staking here. The operator is based in France and says it works only for this network. The commission can go up to 20%, by one point a day at most. Its site gives the address, which ends in delfgg." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 19 March 2025.",
    questions: [
      {
        question: "Did stakers lose CRO in that lockout?",
        answer: "No stake was taken. Cronos POS locks a validator out when it's offline too long, but doesn't cut the stake for it. Until it's back, though, nobody staking with it earns rewards.",
        needsRecord: true,
      },
      {
        question: "The log warns at 2,000 missed blocks. How close is that to a lockout?",
        answer: "Further away than it says. The log counts the last 5,000 blocks, but on 27 December 2026 the network counted 12,000. A validator is locked out when it has missed more than half of those.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { links: [{ href: "/staking/cronos-pos", text: "Staking on Cronos POS" }] },
    ],
  },
  {
    path: "/v/lastation-cryptoorgchain-8qp5lh",
    operatorAddress: "crocncl1sws8xvv440033vh6xnl79uh7x459a8yv8qp5lh",
    name: "Lastation",
    shortName: "Lastation",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "Lastation: Cronos POS validator commission and rank",
    description: "Lastation promises a month's notice before its commission changes. See which of its promises Cronos POS enforces, and which rest on its word.",
    paragraphs: [
      { text: "Lastation promises to tell you a month before it changes its commission. Cronos POS doesn't ask any validator to do that. Its page also shows the plan it published: from 0% in 2021 up to 5% in February 2023, when the network made 5% the minimum." },
      { text: "The page is in Korean, Japanese and English, and it's open about the limits. The network would allow Lastation up to 20%, by up to five points a day, and those two numbers can't be changed now. Lastation says it will stay within 5%. The page gives the address, which ends in 8qp5lh." },
    ],
    questions: [
      {
        question: "Could Lastation charge more than 5% anyway?",
        answer: "Yes. Staying within 5% is its own promise. The limit the network enforces is 20%.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { links: [{ href: "/staking/cronos-pos", text: "Staking on Cronos POS" }] },
    ],
  },
  {
    path: "/v/🇫🇷-crypto-bzh-cryptoorgchain-9seafz",
    operatorAddress: "crocncl1yr3pm394j5yz3zsz5gjc28eqhvnre9389seafz",
    name: "🇫🇷 Crypto.bzh",
    shortName: "Crypto.bzh",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "Crypto.bzh: Cronos POS validator commission and rank",
    description: "Crypto.bzh is a Cronos POS validator for people who speak French. See what its site offers, and how its own score for validators works.",
    paragraphs: [
      { text: "Crypto.bzh is there for people who'd rather read about staking in French. Its site has a step-by-step guide in French, and you can ask questions in French as well. The name ends in .bzh, the web ending of Brittany, and the servers are in France." },
      { text: "It also gives the validators on Cronos POS a score. A low commission, a low ceiling and small daily rises count in a validator's favour, and so does having less of the network's total stake. By those rules, Crypto.bzh itself can go up to 20%, by one point a day at most. Its site gives the address, which ends in 9seafz." },
    ],
    questions: [
      {
        question: "Is the score a good way to choose?",
        answer: "It's one operator's view, made by a validator that's in the list itself. It's open about what it counts, though, and says it leaves out how many blocks a validator missed in the past 30 days.",
      },
      {
        question: "Can I stake here if I don't speak French?",
        answer: "Yes. You choose the validator in your wallet, and that works the same in any language.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { links: [{ href: "/staking/cronos-pos", text: "Staking on Cronos POS" }] },
    ],
  },
  {
    path: "/v/ubik-capital-cryptoorgchain-03ffcj",
    operatorAddress: "crocncl149dyku4d4c36dmvvw583xqcflau3d9x303ffcj",
    name: "Ubik Capital",
    shortName: "Ubik Capital",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "Ubik Capital: Cronos POS validator commission and rank",
    description: "Ubik Capital says you accept its terms by staking with it. See what those terms say, and how high its commission can go on Cronos POS.",
    paragraphs: [
      { text: "Staking here comes with small print. Ubik Capital says you agree to its terms simply by staking with it. Cronos POS itself asks for nothing like that, so read them first. One of them says that Ubik isn't responsible to you if it stops being an active validator." },
      { text: "Its limits leave a lot of room. The commission can go up to 90%, by up to ten points a day. Ubik also has validators on Cosmos Hub and Solana, and calls itself an investor as well as a validator. Its site links to this one, ending in 03ffcj." },
    ],
    questions: [
      {
        question: "What would a 90% commission mean for me?",
        answer: "You'd keep a tenth of the rewards your stake earns. Commission never touches the CRO you staked. Right now, Ubik takes {commission}.",
      },
      {
        question: "What happens if a validator here stops being active?",
        answer: "Your CRO is still yours, but it earns nothing until the validator is back. You can switch to another one without waiting 28 days.",
      },
    ],
    links: [
      { lead: "Also run by Ubik Capital: ", links: [{ href: "/v/ubik-capital-cosmos-klue8s", text: "Ubik Capital on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=cryptoorgchain", text: "All Cronos POS validators" }] },
      { links: [{ href: "/staking/cronos-pos", text: "Staking on Cronos POS" }] },
    ],
  },
  {
    path: "/v/mad-scientists-osmosis-e86syc",
    operatorAddress: "osmovaloper1xvl4vrlh3epl7desfnqydt4tvexl380ue86syc",
    name: "Mad Scientists",
    shortName: "Mad Scientists",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "Mad Scientists: Osmosis validator commission and rank",
    description: "Mad Scientists is an NFT collection that has its own Osmosis validator. See whether you need an NFT to stake here, and how the commission works.",
    paragraphs: [
      { text: "Behind this validator is an NFT collection: 10,000 pictures of mad scientists, kept on Osmosis and Cosmos Hub. People who own one can start a science club around something their scientists share, such as a mouse." },
      { text: "The commission has no room to move. On 27 December 2026 it was 10%, the lowest Osmosis allows, and that's also this validator's ceiling. The collection's site links to the validator, which ends in e86syc." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 11 December 2026.",
    questions: [
      {
        question: "Do I need a Mad Scientists NFT to stake here?",
        answer: "No. Anyone with OSMO can stake with this validator. On the pages we read, we found nothing about extra rewards for people who own an NFT, or about getting an NFT for staking.",
      },
      {
        question: "Was any OSMO lost in that lockout?",
        answer: "No stake was taken. The record shows no cut, and Osmosis doesn't cut the stake of a validator that's offline too long. It just earns no rewards until it returns.",
        needsRecord: true,
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/inotel-osmosis-xx2fya",
    operatorAddress: "osmovaloper1z89utvygweg5l56fsk8ak7t6hh88fd0axx2fya",
    name: "Inotel",
    shortName: "Inotel",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "Inotel: Osmosis validator commission and rank",
    description: "Inotel, from Romania, also helps run Wormhole, a bridge between blockchains. See its commission limits on Osmosis and how to check its address.",
    paragraphs: [
      { text: "Inotel has a second job that few validators have. It says it's one of the 19 guardians of Wormhole, a service that moves coins between blockchains. The guardians confirm what happened on one network so that another can act on it. Inotel is based in Romania, where it keeps its own machines, and has been a validator since 2020." },
      { text: "Its commission can go up to 30%, and one change is enough to get there. Inotel's site still says 5%, but that's no longer possible on Osmosis: the lowest rate there is 10%. The address on the site is right, and ends in xx2fya." },
    ],
    questions: [
      {
        question: "Why did my commission on Osmosis go up to 10%?",
        answer: "Osmosis voted for it in November 2026. Since an update on 18 December 2026, no validator there can charge less than 10%. It wasn't Inotel's own choice.",
      },
      {
        question: "Does staking here have anything to do with Wormhole?",
        answer: "No. Inotel says no stake goes into that work. Your OSMO stays on Osmosis.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/stakely-io-osmosis-cwpt7y",
    operatorAddress: "osmovaloper1z5xyynz9ewuf044uaweswldut34z34z3cwpt7y",
    name: "Stakely.io",
    shortName: "Stakely.io",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "Stakely.io: Osmosis validator commission and rank",
    description: "Stakely gives a little OSMO to people who can't pay a network fee. See how its faucet works, who pays for it and what Stakely can charge here.",
    paragraphs: [
      { text: "Part of what Stakely earns with its validators goes into a faucet. That's a page that gives you a tiny amount of a coin when you have none left to pay a network fee. It covers about 40 networks, and Osmosis is one of them." },
      { text: "On 27 December 2026 you got 0.02 OSMO for a post on X. Stakely also writes guides to staking, in English, Spanish and French. Its commission on Osmosis can go up to 20%, by one point a day at most. Its Osmosis page gives the address, which ends in cwpt7y." },
    ],
    questions: [
      {
        question: "Do I have to stake with Stakely to use the faucet?",
        answer: "No. It asks for your wallet address, a check that you're human and a post on X. A faucet never needs your recovery phrase, so leave any page that asks for one.",
      },
    ],
    links: [
      { lead: "Also run by Stakely: ", links: [{ href: "/v/stakely-io-cosmos-hh54f2", text: "Stakely.io on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/bitszn-valopers-com-osmosis-q2qpk9",
    operatorAddress: "osmovaloper18kxyn3dpmwnmctzkgckfcgp7a4nzss0lq2qpk9",
    name: "bitszn | valopers.com",
    shortName: "bitszn | valopers.com",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "bitszn | valopers.com: Osmosis validator commission and rank",
    description: "bitszn built Valopers, a website for looking up networks and their validators. See what you can check there, and its commission limits on Osmosis.",
    paragraphs: [
      { text: "The team behind this validator made a tool you can use to check any validator, including this one. It's called Valopers: a website that shows networks, their validators, fees and votes. On 27 December 2026 it covered 36 live networks, and Osmosis was one of them." },
      { text: "Its own limits are wide. The commission can go up to 60%, by up to ten points a day. bitszn's website gives the address, which ends in q2qpk9." },
    ],
    questions: [
      {
        question: "What does \"valoper\" mean?",
        answer: "It's short for validator operator. On Osmosis, a validator's address starts with \"osmovaloper\", and yours starts with \"osmo1\". So you can tell the two apart at a glance.",
      },
      {
        question: "Do I have to stake here to use Valopers?",
        answer: "No. Anyone can open it and look things up. It does have a button for staking with bitszn, but you don't need it.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=osmosis", text: "All Osmosis validators" }] },
      { links: [{ href: "/staking/osmosis", text: "Staking on Osmosis" }] },
    ],
  },
  {
    path: "/v/praetor-app-akash-cuxt5t",
    operatorAddress: "akashvaloper1zn3efzs3dlxc8vz6yq2axrv68c8wqacxcuxt5t",
    name: "Praetor App",
    shortName: "Praetor App",
    written: "27 December 2026",
    changed: "2026-12-31",
    title: "Praetor App: Akash validator commission and rank",
    description: "Praetor App helped people rent out their computers on Akash, until Akash took it over. See what we found about the validator it left behind.",
    paragraphs: [
      { text: "The app this validator is named after now belongs to Akash. Praetor App helped people rent out their computers through the network. In April 2024 the community voted to help pay for the takeover, and the setup now happens in Akash's own Provider Console. Its website still has a button for the old app, and says that app asks for your seed phrase, which is another name for your recovery phrase. Don't type it in there." },
      { text: "The validator is a different matter. The proposal people voted on doesn't mention it. Praetor's site still invites you to stake here, but doesn't say who runs the validator today. The commission can go up to 50%, by up to two points a day. The site links to this address, ending in cuxt5t." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 19 April 2025. It also shows three stake cuts, each of 0.01%.",
    questions: [
      {
        question: "Can I still use Praetor App to rent out my computer?",
        answer: "Its site sends you to Akash's Provider Console for that. It still has a button for the old app too, and its FAQ says that app asks for your seed phrase, which is another name for your recovery phrase. Never type that phrase into a website or app you were sent to. You don't need to stake with this validator to use the console.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=akash", text: "All Akash validators" }] },
      { links: [{ href: "/staking/akash", text: "Staking on Akash" }] },
    ],
  },
  {
    path: "/v/cloudmos-akash-j7qy8f",
    operatorAddress: "akashvaloper14mt78hz73d9tdwpdvkd59ne9509kxw8yj7qy8f",
    name: "Cloudmos",
    shortName: "Cloudmos",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "Cloudmos: Akash validator commission and rank",
    description: "Cloudmos was a website for renting computers on Akash, and it lives on as Akash Console. See what became of the validator with the old name.",
    paragraphs: [
      { text: "Cloudmos lives on under another name. It was the website where people rented computers on Akash. The company that started Akash took it over in 2023, with two thirds of the money coming from the community, and its code is now part of Akash Console." },
      { text: "This validator kept the old name. The page it gives as its website holds one line of text and links to two validators, and this one ends in j7qy8f. It doesn't say who runs them now, or what the commission pays for. That commission can go up to 50%, by up to two points a day." },
    ],
    questions: [
      {
        question: "Do I need this validator to use Akash Console?",
        answer: "No. Renting a computer and staking AKT are two separate things. You can do either one without the other.",
      },
      {
        question: "Who gets the commission here?",
        answer: "The validator's operator does, on every network. We just couldn't find out who that is today.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=akash", text: "All Akash validators" }] },
      { links: [{ href: "/staking/akash", text: "Staking on Akash" }] },
    ],
  },
  {
    path: "/v/coinage-x-daic-akash-vvxpuf",
    operatorAddress: "akashvaloper18xmxazt7zjhhvzv7u49fs8hjy4w7l4dyvvxpuf",
    name: "Coinage x DAIC",
    shortName: "Coinage x DAIC",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "Coinage x DAIC: Akash validator commission and rank",
    description: "A crypto news outlet and an Austrian company share this Akash validator. See who does what, and when its insurance fund would pay you.",
    paragraphs: [
      { text: "Two partners share this validator. DAIC, a company in Austria, runs the machines. Coinage, a crypto news outlet owned by its members, brings its name and its audience. When they began in 2024, Coinage said its members would share in what the validators earn." },
      { text: "DAIC has an insurance fund for people who lose coins because a validator was offline too long. It only counts losses of more than $10, and DAIC has the final say. The commission can't go above 10%, and it can rise by one point a day at most. DAIC's site links to this validator, ending in vvxpuf." },
    ],
    questions: [
      {
        question: "Would the fund pay me after a penalty on Akash?",
        answer: "Only if you have a very large stake. Akash takes 0.01% when a validator is offline too long. To lose more than $10 that way, you'd need over $100,000 staked.",
      },
      {
        question: "Do I have to be a member of Coinage to stake here?",
        answer: "No. Anyone with AKT can choose this validator. Only the share for members depends on membership.",
      },
    ],
    links: [
      { lead: "Also run by them: ", links: [{ href: "/v/coinage-x-daic-cosmos-dnp684", text: "Coinage x DAIC on Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=akash", text: "All Akash validators" }] },
      { links: [{ href: "/staking/akash", text: "Staking on Akash" }] },
    ],
  },
  {
    path: "/v/cerebro-🚀-akash-nsnr6s",
    operatorAddress: "akashvaloper163zp6lyavlg7r2cru8djmv6d8qnpvlm0nsnr6s",
    name: "Cerebro 🚀",
    shortName: "Cerebro",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "Cerebro: Akash validator commission and rank",
    description: "Cerebro rents out computers on Akash and runs a validator there as well. See its commission limits and what the chain's record says about it.",
    paragraphs: [
      { text: "Cerebro uses Akash from both sides. It runs this validator, and it also rents out its own computers through the network. On top of that, it writes ready-made templates, so that others can start a validator for a network called Metal on a rented Akash computer." },
      { text: "It works on two more networks, XPR and Decred. The commission here can go up to 20%, by one point a day at most. Its site links to this validator, which ends in nsnr6s." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 9 June 2026. It also shows twelve stake cuts, each of 0.01%.",
    questions: [
      {
        question: "How much did those twelve cuts take?",
        answer: "About 0.12% in all, for someone who was staked here through every one of them. That's a little over one AKT in every 1,000. Akash makes such a cut when a validator has been offline too long.",
        needsRecord: true,
      },
      {
        question: "Does an old cut affect AKT I stake now?",
        answer: "No. A cut only takes from what was staked at that moment.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=akash", text: "All Akash validators" }] },
      { links: [{ href: "/staking/akash", text: "Staking on Akash" }] },
    ],
  },
  {
    path: "/v/kintsugi-nodes-juno-23gsmr",
    operatorAddress: "junovaloper1juczud9nep06t0khghvm643hf9usw45r23gsmr",
    name: "Kintsugi Nodes",
    shortName: "Kintsugi Nodes",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "Kintsugi Nodes: Juno validator commission and rank",
    description: "One of the founders of Kintsugi also helped start Juno itself. See what else the company does, and how far its commission can go.",
    paragraphs: [
      { text: "Kintsugi knows Juno from the inside: one of its two founders was also a co-founder of Juno. The company builds blockchain software as well, and has held meetings for people who run networks: in Vienna in 2023, Hokkaido in 2024 and Seoul in 2025." },
      { text: "Its commission can go up to 100%, by up to five points a day. At 100%, the people staking would get no rewards. On 27 December 2026 it was 10%, twice the lowest rate Juno allows. Kintsugi's Juno page links to this validator, which ends in 23gsmr." },
    ],
    questions: [
      {
        question: "Does Kintsugi control Juno?",
        answer: "No. Juno is run by all its active validators together, and Kintsugi is one of them. People who stake JUNO vote on changes.",
      },
      {
        question: "How long does unstaking take on Juno?",
        answer: "28 days, whichever validator you use. You can switch to another validator without that wait.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=juno", text: "All Juno validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
  {
    path: "/v/cogwheel-⚙️-juno-5ryep7",
    operatorAddress: "junovaloper1sz9nuewea8dlje7lzqymzyww8q0hun5q5ryep7",
    name: "Cogwheel ⚙️",
    shortName: "Cogwheel",
    written: "27 December 2026",
    changed: "2026-12-27",
    title: "Cogwheel: Juno validator commission and rank",
    description: "Cogwheel builds Spectra, a set of tools for looking things up and moving coins. See who can use them, and Cogwheel's commission limits on Juno.",
    paragraphs: [
      { text: "Cogwheel makes tools that anyone can use. One of them is Spectra: an explorer that shows what happens on a network, and a portal for sending coins from one network to another. For Juno it also keeps public access points open, which apps and wallets need to read the network." },
      { text: "It's one of the younger operators, and set up its first validator in 2023. Its commission can go up to 20%, by one point a day at most. Its Juno page links to this validator, which ends in 5ryep7." },
    ],
    questions: [
      {
        question: "Do I have to stake with Cogwheel to use Spectra?",
        answer: "No, both tools are open to everyone. If you send coins with the portal, check the network and the address first. A transfer that has arrived can't be undone.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=juno", text: "All Juno validators" }] },
      { links: [{ href: "/what-is-staking", text: "What is staking?" }] },
    ],
  },
];
