/**
 * The twenty-second list of validator introductions: 30 more for NEAR,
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

export const VALIDATOR_INTRODUCTIONS_22: readonly ValidatorIntroductionEntry[] = [
  {
    path: "/v/n0ok-near-1near",
    operatorAddress: "n0ok.poolv1.near",
    name: "n0ok",
    shortName: "n0ok",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "n0ok: NEAR validator commission and rank",
    description: "Behind the NEAR validator n0ok stands MantiCore, a community that began with five people in Ukraine in 2020. See what it teaches and what the validator takes.",
    paragraphs: [
      { text: "Five people from Ukraine tried out their first test network in 2020. Today MantiCore, the community behind this NEAR validator, says it has more than 90 active members around the world: developers, people who run validators and others who spread the word." },
      { text: "They teach what they've learned, with courses, guides and a channel of their own for people who run nodes. The validator has been on NEAR since December 2021. On 1 January 2027, it took 5% of the rewards, and 94 accounts had staked here. NEAR's record shows two gaps of about two and a half days each without rewards: from 5 to 7 July 2026 and from 20 to 22 July. Its website reads its figures from n0ok.poolv1.near." },
    ],
    questions: [
      {
        question: "Why is it called n0ok and not MantiCore?",
        answer: "The profile on NEAR uses n0ok, and the community's website gives the same name as its contact. Both lead to the same team.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/epic-near-1near",
    operatorAddress: "epic.poolv1.near",
    name: "epic",
    shortName: "epic",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "epic: NEAR validator commission and rank",
    description: "More than 4,600 accounts stake with the NEAR validator listed as epic, one of the 20 largest. See what it took from rewards on 1 January 2027.",
    paragraphs: [
      { text: "\"Enjoy it as medium rare!\" That's how the NEAR validator listed as epic greets people in its profile. More than 4,600 accounts had staked with it on 1 January 2027, and it was one of the 20 largest. It took only 1% of the rewards." },
      { text: "It has been there since October 2020 and runs on \"bare metal\", its profile says, so on real machines instead of virtual ones. The rewards came in every time, too: NEAR's record shows no gap from July to December 2026. The website in the profile belongs to a steak restaurant in San Francisco, so it doesn't tell us who runs this validator: epic.poolv1.near." },
    ],
    questions: [
      {
        question: "Why does its profile talk about 5.5%?",
        answer: "It compares its commission with a fee that it says San Francisco charges. For your rewards, only the 1% counts.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/allnodes-near-1near",
    operatorAddress: "allnodes.poolv1.near",
    name: "allnodes",
    shortName: "Allnodes",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Allnodes: NEAR validator commission and rank",
    description: "The NEAR validator listed as Allnodes took nothing from the rewards on 1 January 2027. See how many accounts stake here and what could change.",
    paragraphs: [
      { text: "People who stake with the NEAR validator listed as Allnodes kept all of their rewards on 1 January 2027, because its commission was 0%. 2,222 accounts had staked with it, and it was one of the 30 largest." },
      { text: "It has been there since July 2022. Its profile on NEAR calls it \"non-custodial\", so the operator never holds your NEAR. The commission can go up at any time. Between 20 and 29 December 2026, NEAR's record shows about 50 hours in all without rewards, most of them on 27 and 28 December. The website in its profile doesn't let our check in, so we couldn't look for the address there: allnodes.poolv1.near." },
    ],
    questions: [
      {
        question: "How does a validator earn anything at 0%?",
        answer: "Not from your rewards. It may earn on its own stake or in other ways, and its profile doesn't say which.",
      },
    ],
    links: [
      { lead: "Also listed under this name: Allnodes on ", links: [{ href: "/v/allnodes-injective-7qm6rm", text: "Injective" }, { href: "/v/allnodes-juno-256xjp", text: "Juno" }, { href: "/v/allnodes-osmosis-dulz7n", text: "Osmosis" }, { href: "/v/allnodes-cosmos-3vp77d", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/autostake-near-1near",
    operatorAddress: "autostake.poolv1.near",
    name: "autostake",
    shortName: "AutoStake",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "AutoStake: NEAR validator commission and rank",
    description: "The NEAR validator listed as AutoStake promises 0% commission, and it was 0% on 1 January 2027. See since when it's been there and who stakes.",
    paragraphs: [
      { text: "\"0% fee\" is part of the name that this NEAR validator gives itself: AutoStake. On 1 January 2027, that was true. 2,139 accounts had staked with it and got their rewards without a cut." },
      { text: "It has been there since May 2023, and its profile on NEAR says that it runs on real machines and not in a cloud. As NEAR's record shows, no rewards came in for about 14 hours in all on 19 November 2026, and hardly any for about seven hours on 9 July. The website in the profile gave only an error on 1 January 2027, so we couldn't look for the address there: autostake.poolv1.near." },
    ],
    questions: [
      {
        question: "Does a validator restake my rewards for me?",
        answer: "Yes, on NEAR that happens by itself with every validator. You don't have to collect anything.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/smart-stake-near-1near",
    operatorAddress: "smart-stake.poolv1.near",
    name: "smart-stake",
    shortName: "smart-stake",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "smart-stake: NEAR validator commission and rank",
    description: "Close to 2,500 accounts stake with the NEAR validator smart-stake, which has been there since 2020. See its commission and whether stakers missed any rewards.",
    paragraphs: [
      { text: "In English and in Russian, this NEAR validator promises smart staking at a low cost \"for everyone\". Many people took it up on that: 2,463 accounts had staked with smart-stake on 1 January 2027." },
      { text: "It has been there since October 2020 and took 5% of the rewards that day. From 11 to 13 September 2026, hardly any rewards came in for about 52 hours, as you can see in NEAR's record. Its profile on NEAR gives no website, so it doesn't tell you who runs it: smart-stake.poolv1.near." },
    ],
    questions: [
      {
        question: "Is this the Smart Stake that runs validators on other networks?",
        answer: "We don't know. The names are alike, but nothing in the profile shows a link between them.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/cryptogarik-near-1near",
    operatorAddress: "cryptogarik.poolv1.near",
    name: "cryptogarik",
    shortName: "Crypto Garik",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Crypto Garik: NEAR validator commission and rank",
    description: "The NEAR validator listed as Crypto Garik speaks of a 1% fee, but the network showed 10% on 1 January 2027. See what else its profile tells you.",
    paragraphs: [
      { text: "Supporting NEAR is the goal of this validator, its profile says. It's listed as Crypto Garik and names Germany as its home. 1,574 accounts had staked with it on 1 January 2027, and it has been there since November 2021." },
      { text: "Look at the commission before you choose it. The profile still says 1%, but the network showed 10% that day, and the network's figure is the one that counts. NEAR's record also shows about 31 hours in all without rewards, on 13 October and 9 December 2026. Questions go to a contact on Telegram. The address is cryptogarik.poolv1.near." },
    ],
    questions: [
      {
        question: "Why can a profile show an old commission?",
        answer: "The profile is just text that the owner once wrote. The real commission is set in the staking contract, and that's where our figure comes from.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/openshards-near-1near",
    operatorAddress: "openshards.poolv1.near",
    name: "openshards",
    shortName: "Open Shards Alliance",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Open Shards Alliance: NEAR validator commission and rank",
    description: "The NEAR validator listed for the Open Shards Alliance says it shares its income with a group of node runners. See how big its cut was in January 2027.",
    paragraphs: [
      { text: "Part of what this NEAR validator earns goes to a group, its profile says: the Open Shards Alliance, made up of people who run validators themselves and of others who like NEAR. It has been there since September 2020." },
      { text: "The profile speaks of 1% to begin with. On 1 January 2027, the commission was 5%, and 1,335 accounts had staked here. It worked steadily. We found no gap in its rewards in NEAR's record for the second half of 2026. The website in the profile no longer exists, so we couldn't find the address anywhere else: openshards.poolv1.near." },
    ],
    questions: [
      {
        question: "Is the Open Shards Alliance still active?",
        answer: "We can't tell. Its website is gone, and the profile doesn't show when it was written.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/appload-near-1near",
    operatorAddress: "appload.poolv1.near",
    name: "appload",
    shortName: "appload",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "appload: NEAR validator commission and rank",
    description: "More than 1,000 accounts stake with the NEAR validator appload, from Ukraine. See what it says about its profit and what it took from the rewards.",
    paragraphs: [
      { text: "More than 1,000 accounts had staked with appload on 1 January 2027. This NEAR validator names Ukraine as its home and has been there since October 2020, so it's been around for most of NEAR's life." },
      { text: "Its profile on NEAR says that it donates to Ukrainian forces from its profit. It took 5% of the rewards on 1 January 2027. According to NEAR's record, the people who staked here got no rewards for about eight days, from 4 to 12 November 2026. The profile links to a contact on Telegram and not to a website. The address is appload.poolv1.near." },
    ],
    questions: [
      {
        question: "Does appload give away my rewards too?",
        answer: "The profile speaks only of the validator's own profit, so of what it earns. Your rewards are added to your stake, minus the commission.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/buildlinks-near-1near",
    operatorAddress: "buildlinks.poolv1.near",
    name: "buildlinks",
    shortName: "buildlinks",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "buildlinks: NEAR validator commission and rank",
    description: "The NEAR validator listed as buildlinks, from Shanghai, has been there since the first year of NEAR. See what it takes and how many people stake.",
    paragraphs: [
      { text: "buildlinks is a NEAR validator from the early days. It names Shanghai as its home, its staking contract has been there since August 2020, and 1,139 accounts had staked with it on 1 January 2027." },
      { text: "In 2020, it celebrated a shopping festival with a commission of 0.01%, and its profile on NEAR promised to go back to 5% afterward. 5% is also what it took on 1 January 2027. NEAR's record has no period without rewards for the second half of 2026. The website in the profile shows only an error, so we couldn't look for the address there: buildlinks.poolv1.near." },
    ],
    questions: [
      {
        question: "Is the 0.01% offer still there?",
        answer: "It isn't. The offer ended in December 2020, but the text was never taken out of the profile.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/fresh-near-1near",
    operatorAddress: "fresh.poolv1.near",
    name: "fresh",
    shortName: "FreshSTAKING",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "FreshSTAKING: NEAR validator commission and rank",
    description: "The NEAR validator listed as FreshSTAKING says it runs on two machines in two data centers. See how steady it was in 2026 and what it takes.",
    paragraphs: [
      { text: "Two machines in two different data centers: that's the setup that this NEAR validator describes in its profile. If one place has a problem, the other could take over. It gives the website of FreshSTAKING and names the Netherlands as its home." },
      { text: "It has been there since August 2020. On 1 January 2027, it took 4.9% of the rewards, and 889 accounts had staked here. The commission is newer than it looks: until 7 December 2026, it was 1.9%. NEAR's record shows no gap in the rewards since July. FreshSTAKING's website was just a picture on 1 January 2027, without this address: fresh.poolv1.near." },
    ],
    questions: [
      {
        question: "What does a second machine do for me?",
        answer: "When one fails, the other can go on working, so you may miss fewer rewards. We can't check whether the second one really exists.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/wackazong-near-1near",
    operatorAddress: "wackazong.poolv1.near",
    name: "wackazong",
    shortName: "wackazong",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "wackazong: NEAR validator commission and rank",
    description: "The NEAR validator wackazong, from Switzerland, says it stays away from the big cloud companies. See what it takes and how many accounts stake.",
    paragraphs: [
      { text: "Many validators rent their machines from the same few cloud companies. This NEAR validator says it doesn't: it runs on its own hardware in a data center, apart from Amazon, Google and Microsoft. The network then depends less on them." },
      { text: "It's called wackazong, names Switzerland as its home and has been there since January 2023. On 1 January 2027, it took 1% of the rewards, and 742 accounts had staked with it. On 30 September 2026, hardly any rewards came in for about 15 hours, NEAR's record shows. The profile links only to a page with NEAR statistics, not to a website of its own. The address is wackazong.poolv1.near." },
    ],
    questions: [
      {
        question: "What happens when a big cloud company has a problem?",
        answer: "Every validator that runs there can stop at the same time. That's why networks like NEAR want them spread out.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/optimusvalidatornetwork-near-1near",
    operatorAddress: "optimusvalidatornetwork.poolv1.near",
    name: "optimusvalidatornetwork",
    shortName: "Optimus",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Optimus: NEAR validator commission and rank",
    description: "Pizza, new tech and a 1% commission: the NEAR validator OptimusValidatorNetwork introduces itself in its own words. See what it took in 2027.",
    paragraphs: [
      { text: "An Italian computer scientist in Munich who loves pizza and new technology: that's who runs this NEAR validator, according to its profile. It's called OptimusValidatorNetwork and has been there since October 2021." },
      { text: "The profile promises low fees, backup machines and a move to green power as soon as that's possible. On 1 January 2027, the commission was 1%, and 640 accounts had staked here. NEAR's record shows about 15 hours in all without rewards on 27 and 28 July 2026. We couldn't confirm on the website in the profile who runs this validator: optimusvalidatornetwork.poolv1.near." },
    ],
    questions: [
      {
        question: "Does it already run on green power?",
        answer: "The profile only says that it wants to, not that it does. It gives no date either.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/cryptoblossom-near-1near",
    operatorAddress: "cryptoblossom.poolv1.near",
    name: "cryptoblossom",
    shortName: "cryptoblossom",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "cryptoblossom: NEAR validator commission and rank",
    description: "The NEAR validator cryptoblossom told its stakers about a new commission in plain words: 3% since November 2026. See what it was before.",
    paragraphs: [
      { text: "When this NEAR validator, cryptoblossom, raised its commission, it said so in its profile on NEAR: from 1% to 3% on 1 November 2026, the first change since it began. NEAR's record shows the change on that very day. The profile also calls the new figure \"fixed, no spikes\"." },
      { text: "On 1 January 2027, it was 3%, and 581 accounts had staked with it. It names India as its home and has been there since November 2021. It also had two gaps. NEAR's record shows no rewards for about 30 hours from 13 to 15 July 2026, and for about four days from 14 to 18 December. The profile gives no website. The address is cryptoblossom.poolv1.near." },
    ],
    questions: [
      {
        question: "Would I have to do anything if the commission changed?",
        answer: "No, your stake stays where it is, and the new commission applies to rewards from then on. If you don't like it, you can move your stake.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/baziliknear-near-1near",
    operatorAddress: "baziliknear.poolv1.near",
    name: "baziliknear",
    shortName: "baziliknear",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "baziliknear: NEAR validator commission and rank",
    description: "The NEAR validator baziliknear has been there since 2020, and 447 accounts stake with it. See why its profile and its commission don't match.",
    paragraphs: [
      { text: "baziliknear was one of the 60 largest on 1 January 2027, and 447 accounts had staked with it. This NEAR validator has been there since September 2020." },
      { text: "Its profile still speaks of 0% until the end of 2020 and 1% after that. On 1 January 2027, the network showed 7%, and that's what counts. In the night to 2 September 2026, no rewards came in for about seven hours, by NEAR's record. The profile names no website. The address is baziliknear.poolv1.near." },
    ],
    questions: [
      {
        question: "Was the jump from 1% to 7% announced?",
        answer: "Not in the profile. NEAR doesn't make validators announce a change, so it's worth checking now and then.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/erm-near-1near",
    operatorAddress: "erm.poolv1.near",
    name: "erm",
    shortName: "erm",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "erm: NEAR validator commission and rank",
    description: "The NEAR validator erm names its commission openly: 8%, and it was 8% on 1 January 2027. See since when it's been there and how to ask questions.",
    paragraphs: [
      { text: "What it says is what you get: the profile of this NEAR validator, erm, names a commission of 8%, and the network showed the same on 1 January 2027. In Russian, it calls itself a validator \"from the people\"." },
      { text: "It's also one of the oldest. Its staking contract has been there since August 2020, and it was one of the 50 largest, with 215 accounts. In the second half of 2026, there was no period without rewards in NEAR's record. If you have a question, the profile links to a contact on Telegram. The address is erm.poolv1.near." },
    ],
    questions: [
      {
        question: "Which languages can I use with erm?",
        answer: "The profile is written in English and Russian, and it promises support for people who stake.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/qbit-near-1near",
    operatorAddress: "qbit.poolv1.near",
    name: "qbit",
    shortName: "Q-bit",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Q-bit: NEAR validator commission and rank",
    description: "The NEAR validator listed as Q-bit says it belongs to a community in Kharkiv, Ukraine, that helps engineers. See its commission and how many accounts stake.",
    paragraphs: [
      { text: "Kharkiv in Ukraine is home to the community that this NEAR validator, Q-bit, speaks for. It says that it guides talented engineers and helps them bring what they know to NEAR." },
      { text: "The validator has been there since January 2022 and was one of the 70 largest on 1 January 2027. That day, 181 accounts had staked with it, and it took 5% of the rewards. NEAR's record shows no rewards for about 21 hours on 4 November 2026, and hardly any for about 14 hours on 21 December. Its profile on NEAR links to a channel on Telegram and not to a website. The address is qbit.poolv1.near." },
    ],
    questions: [
      {
        question: "Does my commission pay for Q-bit's work with engineers?",
        answer: "The profile doesn't say so. It only tells you what the community does.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/minion-near-1near",
    operatorAddress: "minion.poolv1.near",
    name: "minion",
    shortName: "Minion",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Minion: NEAR validator commission and rank",
    description: "The NEAR validator listed as Minion works on its own, from a local data center in the Netherlands. See its commission and how 2026 went.",
    paragraphs: [
      { text: "Minion doesn't belong to a big company, its profile on NEAR says: it's an independent validator with its machine in a local data center. It names the Netherlands as its home and has been there since January 2023." },
      { text: "On 1 January 2027, it took 7% of the rewards, and 142 accounts had staked NEAR with it. On 24 and 25 November 2026, NEAR's record shows about 28 hours without rewards. The website in the profile said only \"under construction\" on 1 January 2027, so the address isn't on it yet: minion.poolv1.near." },
    ],
    questions: [
      {
        question: "What does \"independent\" mean for a validator?",
        answer: "Here, it's how the operator describes itself. Usually it means that no exchange or large company stands behind it.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/bee1stake-near-1near",
    operatorAddress: "bee1stake.poolv1.near",
    name: "bee1stake",
    shortName: "Bee1Stake",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Bee1Stake: NEAR validator commission and rank",
    description: "The NEAR validator listed as Bee1Stake, from Canada, runs on hardware of its own to keep NEAR spread out. See how much of the rewards it keeps.",
    paragraphs: [
      { text: "Bee1Stake wants NEAR to be run by many different people and not by a few. That's why this NEAR validator uses machines that it shares with nobody, its profile says. It names Canada as its home." },
      { text: "It has been there since December 2022. On 1 January 2027, it took 5% of the rewards, and 116 accounts had staked here. From July to December 2026, its rewards came in without a gap, as NEAR's record shows. The profile links to a page on GitHub, a site where developers share code. The address is bee1stake.poolv1.near." },
    ],
    questions: [
      {
        question: "Why does it matter who owns the machines?",
        answer: "If many validators sit in the same place, one problem there can hit them all. Separate machines make that less likely.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/davaymne-near-1near",
    operatorAddress: "davaymne.poolv1.near",
    name: "davaymne",
    shortName: "davaymne",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "davaymne: NEAR validator commission and rank",
    description: "The NEAR validator davaymne says that people who keep big systems running for a living look after it. See its commission and how steady it was in 2026.",
    paragraphs: [
      { text: "Keeping large computer systems running is a job of its own, and the people behind davaymne say that it's theirs. Their NEAR validator is watched around the clock and has a backup, according to its profile." },
      { text: "It has been there since January 2023. 87 accounts had staked with it on 1 January 2027, when it took 7% of the rewards. Until the middle of November 2026, it was 5%. In NEAR's record, we saw no gap in the rewards in the second half of the year. The profile links to GitHub, where developers show their code, and not to a website. The address is davaymne.poolv1.near." },
    ],
    questions: [
      {
        question: "What is an SRE, the job named in its profile?",
        answer: "Short for site reliability engineer: somebody who makes sure that computer systems keep working and gets them back up when they fail.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/encipher-near-1near",
    operatorAddress: "encipher.poolv1.near",
    name: "encipher",
    shortName: "encipher",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "encipher: NEAR validator commission and rank",
    description: "One person in Germany runs the NEAR validator encipher, its profile says, and promises support day and night. See what share of the rewards it takes.",
    paragraphs: [
      { text: "Not a company, just one person: that's how encipher describes itself in its profile on NEAR. It names Germany as its home and promises support at any hour. This NEAR validator has been there since January 2023." },
      { text: "87 accounts had staked with it on 1 January 2027, and it took 10% of the rewards that day. The work was steady: no gap in the rewards between July and December 2026, by NEAR's record. The profile links to Keybase, a service where people can show which accounts are theirs. The address is encipher.poolv1.near." },
    ],
    questions: [
      {
        question: "What if the one person behind it is away?",
        answer: "Then a problem can take longer to fix, and rewards may be missed until it is. The profile doesn't say whether somebody else can step in.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/ursamajor-near-1near",
    operatorAddress: "ursamajor.poolv1.near",
    name: "ursamajor",
    shortName: "UrsaMajor",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "UrsaMajor: NEAR validator commission and rank",
    description: "The NEAR validator UrsaMajor, named after the Great Bear, promises to look after its cubs. See what it takes and how many accounts stake here.",
    paragraphs: [
      { text: "UrsaMajor is Latin for the Great Bear, and this NEAR validator likes the picture: it \"takes care of his cubs\", its profile says. The cubs are the people who stake. There were 49 of these accounts on 1 January 2027." },
      { text: "It works on its own, with a machine that it doesn't share, and has been there since May 2023. The commission was 3% that day. It did look after them: NEAR's record shows rewards without a gap for the whole second half of 2026. The profile leaves the website out. The address is ursamajor.poolv1.near." },
    ],
    questions: [
      {
        question: "Is a validator with few accounts a bad choice?",
        answer: "Not because of that. Look at the commission and at whether the rewards came in regularly. Both are on this page or in NEAR's record.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/owa-near-1near",
    operatorAddress: "owa.poolv1.near",
    name: "owa",
    shortName: "Open Web Academy",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Open Web Academy: NEAR validator commission and rank",
    description: "The NEAR validator listed as Open Web Academy says it teaches new developers in Latin America. See what it takes: 20% on 1 January 2027.",
    paragraphs: [
      { text: "100,000 new developers from Latin America: that's the number the Open Web Academy wants to help, according to the profile of this NEAR validator. It speaks of courses and of support for young projects, and names Mexico as its home." },
      { text: "You should know its commission before you stake. On 1 January 2027, it took 20% of the rewards, more than most others. Until September 2026, it was 8%, and the change was voted on in a shared account. 45 accounts had staked here, and it has been there since December 2022. There were gaps, too: NEAR's record shows no rewards for about 31 hours on 20 and 21 July 2026, and for about three days from 4 to 7 November. The website in the profile had a problem with its certificate, so we couldn't look for the address there: owa.poolv1.near." },
    ],
    questions: [
      {
        question: "Does the 20% go to the courses?",
        answer: "The profile doesn't say what happens with the commission. If that matters to you, ask the team first.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/smartnode-near-1near",
    operatorAddress: "smartnode.poolv1.near",
    name: "smartnode",
    shortName: "GO2Pro",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "GO2Pro: NEAR validator commission and rank",
    description: "The NEAR validator listed as GO2Pro names Poland as its home and has been there since 2022. See what it took from the rewards and who stakes here.",
    paragraphs: [
      { text: "40 accounts had staked with this NEAR validator on 1 January 2027, and they gave up 3% of their rewards, less than with many others. It's listed as GO2Pro and names Poland as its home." },
      { text: "Its staking contract has been there since December 2022. Its profile calls the staking \"non-custodial\": the NEAR you stake stays yours, and the operator can't send it anywhere. By NEAR's record, no rewards came in for about 15 hours in all on 15 September 2026, and for about 28 hours on 26 and 27 December. We couldn't confirm on GO2Pro's website that this validator is theirs: smartnode.poolv1.near." },
    ],
    questions: [
      {
        question: "Can a NEAR validator take the NEAR that I staked?",
        answer: "It can't. With a normal staking contract, the operator can set the commission but can't pay out your stake to itself.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/alphanodes-near-1near",
    operatorAddress: "alphanodes.poolv1.near",
    name: "alphanodes",
    shortName: "AlphaNodes",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "AlphaNodes: NEAR validator commission and rank",
    description: "The NEAR validator listed as AlphaNodes is from Spain, its profile says, and took 3.5% of the rewards on 1 January 2027. See who stakes here.",
    paragraphs: [
      { text: "Running nodes is its profession, and Spain is its home: that's how AlphaNodes introduces itself on NEAR. This NEAR validator has been there since January 2024." },
      { text: "On 1 January 2027, it took 3.5% of the rewards, and 33 accounts had staked with it. On 4 November 2026, NEAR's record shows about 14 hours in all without rewards. The website in the profile didn't answer on 1 January 2027, so we couldn't look for the address there: alphanodes.poolv1.near." },
    ],
    questions: [
      {
        question: "What does \"Just HODL\" in its profile mean?",
        answer: "HODL is a joke among crypto people, from a typing error for \"hold\". It means keeping what you have.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/neardevgov-near-1near",
    operatorAddress: "neardevgov.poolv1.near",
    name: "neardevgov",
    shortName: "NEARDevGov",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "NEARDevGov: NEAR validator commission and rank",
    description: "The NEAR validator NEARDevGov says its whole commission goes to NEAR's developer community. See how that works and what it took from rewards.",
    paragraphs: [
      { text: "With most validators, the commission pays the operator. NEARDevGov says it's different here: all of it goes to Developer Governance, a way for NEAR's developers to decide together, and among other things it pays for grants to projects." },
      { text: "On the chain, a shared account of this group owns the validator, and its profile says that every payment goes through it. This NEAR validator has been there since November 2022. On 1 January 2027, it took 10% of the rewards, and 30 accounts had staked here. Three times in the second half of 2026, rewards were missing, NEAR's record shows: for about 29 hours on 11 and 12 July, and for about 14 hours each on 4 November and 14 December. The website in the profile now leads to another page about NEAR's developers, and we couldn't confirm there that this validator belongs to the group: neardevgov.poolv1.near." },
    ],
    questions: [
      {
        question: "How can I see what the money was spent on?",
        // cadence-pressure-guard:allow — says what we didn't check, asks nothing of the reader
        answer: "The profile names the shared account neardevgov.sputnik-dao.near. You can look it up in any NEAR explorer. We haven't checked its payments.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/piertwopool-near-1near",
    operatorAddress: "piertwopool.poolv1.near",
    name: "piertwopool",
    shortName: "MAVAN",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "MAVAN: NEAR validator commission and rank",
    description: "The NEAR validator piertwopool is listed as MAVAN and says it belongs to Bitmine, a listed company. See what it takes and how steady it was.",
    paragraphs: [
      { text: "Two names for one NEAR validator: the address says piertwopool, the profile says MAVAN and that it belongs to Bitmine, a company on the New York Stock Exchange. It has been there since February 2024." },
      { text: "The profile speaks to large investors. Still, 27 accounts had staked here on 1 January 2027, when it took 7% of the rewards. We looked at NEAR's record from July to December 2026 and found no gap in its rewards. We couldn't confirm on Bitmine's website that this validator is theirs: piertwopool.poolv1.near." },
    ],
    questions: [
      {
        question: "Why doesn't the address say MAVAN?",
        answer: "The address was chosen when the contract was made and can't be changed. The profile can be rewritten at any time, and it doesn't explain the older name.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/vitalpoint-near-lnear",
    operatorAddress: "vitalpoint.pool.near",
    name: "vitalpoint",
    shortName: "Vital Point",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Vital Point: NEAR validator commission and rank",
    description: "The NEAR validator listed as Vital Point, from Canada, began in June 2025 and brings together people who build with AI. See what it takes.",
    paragraphs: [
      { text: "Vital Point calls itself a network of people who invent and build things, with AI that isn't in the hands of a few companies as its theme. It names Canada as its home, and its NEAR validator has been there since June 2025." },
      { text: "It's still a small circle: 12 accounts had staked here on 1 January 2027, and the validator took 5% of the rewards. The rewards came in reliably: NEAR's record has no gap for July to December 2026. The website in the profile didn't answer our check, so we couldn't look for the address there: vitalpoint.pool.near." },
    ],
    questions: [
      {
        question: "Why does this address end in pool.near and not poolv1.near?",
        answer: "It was made with a newer kind of NEAR staking contract. For you, staking works the same way.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/nearbus-near-lnear",
    operatorAddress: "nearbus.pool.near",
    name: "nearbus",
    shortName: "NearBusPool",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "NearBusPool: NEAR validator commission and rank",
    description: "The NEAR validator listed as NearBusPool has only been there since February 2026. See who helps it, according to its profile, and what it takes.",
    paragraphs: [
      { text: "Hop on: NearBusPool is one of the newest NEAR validators, there since February 2026. Its profile says that Node Studio from Meta Pool supports it, and that the team also runs validators on a network called Flare." },
      { text: "There's plenty of room so far. Four accounts had staked here on 1 January 2027, and it took 5% of the rewards. It's off to a good start: NEAR's record shows that stakers got rewards in every period from July to December 2026. The profile gives no website where we could look for the address: nearbus.pool.near." },
    ],
    questions: [
      {
        question: "What is a new validator's biggest hurdle?",
        answer: "Getting enough stake. NEAR only gives a seat to validators above a certain amount, and without a seat there are no rewards.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/orion-near-lnear",
    operatorAddress: "orion.pool.near",
    name: "orion",
    shortName: "Orion",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Orion: NEAR validator commission and rank",
    description: "Stars gave the NEAR validator Constellation Orion Staking its name. It has been there since March 2026. See its commission and how it's doing.",
    paragraphs: [
      { text: "If you love the constellation Orion, you're in the right place, says the profile of this NEAR validator. Behind the friendly invitation is a serious aim: NEAR shouldn't depend on a few large validators." },
      { text: "It's called Constellation Orion Staking and has been there since March 2026. On 1 January 2027, 14 accounts had staked with it, and it took 7% of the rewards. So far, so good: from July to December 2026, no period without rewards shows up in NEAR's record. You won't find a website or contact in the profile. The address is orion.pool.near." },
    ],
    questions: [
      {
        question: "How does a small validator help NEAR?",
        answer: "The more validators share the work, the harder it is for a few to decide everything. So each one that does its job well counts.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
  {
    path: "/v/stingray-near-1near",
    operatorAddress: "stingray.poolv1.near",
    name: "stingray",
    shortName: "stingray",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "stingray: NEAR validator commission and rank",
    description: "The NEAR validator stingray, from Belarus, took 1% of the rewards on 1 January 2027. See how its rewards came in and what it says about itself.",
    paragraphs: [
      { text: "Variety is what stingray stands for: whoever stakes with this NEAR validator supports a crypto world with many different players, its profile says. It names Belarus as its home and has been there since November 2021." },
      { text: "24 accounts had staked here on 1 January 2027, when the commission was 1%. That's new: until 28 November 2026, it kept 9%. NEAR's record shows rewards for every period since July. The profile links to GitHub, a site for developers, and not to a website of its own. The address is stingray.poolv1.near." },
    ],
    questions: [
      {
        question: "Why do small validators often take so little?",
        answer: "Many want to attract stake that way. A low commission only helps you if the validator has a seat and earns rewards.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=near", text: "All NEAR validators" }] },
      { links: [{ href: "/staking/near", text: "Staking on NEAR, and how long unstaking takes" }] },
    ],
  },
];
