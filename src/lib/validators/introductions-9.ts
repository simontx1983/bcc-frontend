/**
 * The ninth list of validator introductions: forty more for Cosmos Hub,
 * approved by the project owner (2026-12-28). The rules, and what each field
 * means, are in `introductions.ts`, which joins the lists. Import them from
 * there.
 */

import type { ValidatorIntroductionEntry } from "@/lib/validators/introductions";

export const VALIDATOR_INTRODUCTIONS_9: readonly ValidatorIntroductionEntry[] = [
  {
    path: "/v/kjnodes-com-🦄-cosmos-38nd2q",
    operatorAddress: "cosmosvaloper1mnjg9xhraxljrccyw9y6u22ws0fa5asa38nd2q",
    name: "kjnodes.com 🦄",
    shortName: "kjnodes.com",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "kjnodes.com: Cosmos Hub validator commission and rank",
    description: "kjnodes keeps a public list of every stake cut it finds on Cosmos Hub, its own included. See what the list tells you, and its commission limits.",
    paragraphs: [
      { text: "kjnodes keeps a public list of stake cuts on Cosmos Hub: which validator was cut, on what day, and how much ATOM it cost. On 28 December 2026 the list held 779 cuts, up to 11 November. Five of them were for signing twice, all the others for being offline. You can look up any validator there." },
      { text: "The team has run validators since 2021. It also has free bots for Telegram and Discord that send a message when a network opens a new vote. Its commission can go up to 20%, by one point a day at most. Its Cosmos Hub page gives this address, ending in 38nd2q." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 9 September 2026. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "Has kjnodes been cut itself?",
        answer: "Yes, once, on 9 September 2026, and its own list shows it. The list has 18 cuts for that day, so it wasn't the only one. kjnodes promises to pay back cuts for being offline, but we found no list of such payments.",
        needsRecord: true,
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/oldcat-cosmos-fzjz53",
    operatorAddress: "cosmosvaloper17l8h67j4twpg25syn9kmjzpu4mqz4v9dfzjz53",
    name: "Oldcat",
    shortName: "Oldcat",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "Oldcat: Cosmos Hub validator commission and rank",
    description: "Oldcat moved to a new validator in December 2026, and the old one has stopped. See how to tell them apart and what to do if your ATOM is still there.",
    paragraphs: [
      { text: "Oldcat moved in December 2026. If you staked with Oldcat before then, look at where your ATOM is now. The old validator has stopped, and ATOM that's still staked with it earns nothing. Its name on the chain now asks people to switch to the new one." },
      { text: "This page is about the new one, ending in fzjz53. The old one ends in ms63vn. Both carry the same website and the same profile text: \"A cat living in HK\", which is Hong Kong. On 28 December 2026 the website still led to the old validator, so don't use its link. The commission can go up to 20%, by one point a day at most." },
    ],
    recordSentence: "The chain's record shows that this new validator was locked out and couldn't return before 24 December 2026. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "How do I get my ATOM away from the old Oldcat?",
        answer: "Open the old validator in your wallet and choose \"redelegate\" to switch, or unstake. The usual 21-day wait doesn't apply while that validator is fully out, as it was when we checked on 28 December 2026. You don't have to go to the new Oldcat; you can pick any validator.",
      },
    ],
    links: [
      { lead: "The old one: ", links: [{ href: "/v/oldcat-cosmos-ms63vn", text: "Oldcat's old validator" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/nexusecurus-cosmos-2842gc",
    operatorAddress: "cosmosvaloper1ta3zed9p4q2ynnpgrw7m63wqd9e4xg2p2842gc",
    name: "NexuSecurus",
    shortName: "NexuSecurus",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "NexuSecurus: Cosmos Hub validator commission and rank",
    description: "NexuSecurus' own Cosmos Hub page shows made-up figures, and says so in a small note. See what its five stake cuts were about.",
    paragraphs: [
      { text: "Don't go by the figures on NexuSecurus' own Cosmos Hub page. They look like live numbers, but a note underneath calls them \"representative dummy data\": placeholders until the real ones arrive. That goes for its comparison of validators too." },
      { text: "The rest of the site has more to offer. There's a dictionary of blockchain words that anyone can add to, and the story of how the team began in a small garage after one of them read about Bitcoin on a forum. The commission can go up to 100%, by up to five points a day. The site lists this validator, ending in 2842gc." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 19 November 2026. It also shows five stake cuts, each of 0.01%.",
    questions: [
      {
        question: "What were the five stake cuts for?",
        answer: "For being offline too long. Two of them, in June and September 2026, came about 9,500 blocks after the network was upgraded. That's what you see when a validator doesn't start again after an upgrade, because the chain cuts it once it has missed that many.",
        needsRecord: true,
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/encapsulate-cosmos-0m3udk",
    operatorAddress: "cosmosvaloper1p8uxq4ska2psv2k8wknljh568k5qfnwt0m3udk",
    name: "Encapsulate",
    shortName: "Encapsulate",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "Encapsulate: Cosmos Hub validator commission and rank",
    description: "Encapsulate says it announces a higher commission before it starts, which the chain doesn't ask for. New on Cosmos Hub since October 2026.",
    paragraphs: [
      { text: "Encapsulate promises to tell people about a higher commission before it starts. The chain doesn't ask for that: a validator may raise it from one day to the next. Here it could add up to four points in a day, to 20% at most." },
      { text: "It's new on Cosmos Hub, but not new to the work. It has run this validator since October 2026 and others since 2020, it says. It likes to join a network while it's still being tested, before there's anything to earn. Its Cosmos Hub page gives the address, ending in 0m3udk." },
    ],
    questions: [
      {
        question: "Where would I hear about a higher commission?",
        answer: "The site doesn't say where it announces it, so ask the team. You can also see the current commission here on this page: {commission}.",
      },
      {
        question: "Do I need a certain amount of ATOM to stake here?",
        answer: "No. Encapsulate sets no minimum of its own.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/cp0x_by_stakrspace-cosmos-wq0s56",
    operatorAddress: "cosmosvaloper1j3remw0kpu5cwkhhkwtmenutzcdn06c4wq0s56",
    name: "cp0x_by_STAKRspace",
    shortName: "cp0x_by_STAKRspace",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "cp0x_by_STAKRspace: Cosmos Hub validator commission and rank",
    description: "STAKR.space, the team behind this validator, dates its facts and marks what it can't confirm yet. See its commission limits on Cosmos Hub.",
    paragraphs: [
      { text: "STAKR.space, the team behind this validator, tells you how far you can trust its own pages. Each network it works on has a link to the source and the date it was last checked. If it can't confirm yet which operator is its own, it writes \"Operator ID pending\"." },
      { text: "Its Cosmos Hub page was checked on 28 September 2026 and gives this address, ending in wq0s56. The team also has a validator on Solana, with a token of its own for staked SOL. Here, the commission can go up to 20%, by one point a day at most." },
    ],
    questions: [
      {
        question: "Why doesn't STAKR.space show how well its validator does?",
        answer: "It says it doesn't track live figures and sends you to the network's own records. That's where the commission and rank on this page come from too.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/cryptostake-com-🇨🇭🇺🇦-cosmos-2defr6",
    operatorAddress: "cosmosvaloper1rxvkwfw3467nxgs6r7yav6cnygkjzkkc2defr6",
    name: "Cryptostake.com 🇨🇭🇺🇦",
    shortName: "Cryptostake.com",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "Cryptostake.com: Cosmos Hub validator commission and rank",
    description: "Cryptostake.com asks for at least 10 ATOM in its app. Cosmos Hub has no such minimum. See what it charges and what its record shows.",
    paragraphs: [
      { text: "Cryptostake.com asks for at least 10 ATOM if you stake through its app. That's the company's own rule, not the network's: Cosmos Hub has no such minimum. With another wallet you can stake a smaller amount with this same validator." },
      { text: "The two flags in the name fit its website. The company gives Zug in Switzerland as its address, and the site comes in English and Ukrainian. Its commission can't go above 10%, and it can add one point a day at most. The site gives this validator's address, ending in 2defr6." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 14 October 2025. It also shows two stake cuts, each of 0.01%.",
    questions: [
      {
        question: "Do I have to use the Cryptostake.com app?",
        answer: "No. With the app, you make a new wallet and send your ATOM there first. If you already have a wallet that works with Cosmos Hub, your ATOM can stay in it.",
      },
      {
        question: "When were the two stake cuts?",
        answer: "In May and June 2023, according to kjnodes, a validator that keeps a public list of them.",
        needsRecord: true,
      },
    ],
    links: [
      { lead: "Who keeps that list: ", links: [{ href: "/v/kjnodes-com-🦄-cosmos-38nd2q", text: "kjnodes.com" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/luckystar-cosmos-nz2r3g",
    operatorAddress: "cosmosvaloper1w0ashr4s08g06xh8gvzk458kx36n309anz2r3g",
    name: "LuckyStar",
    shortName: "LuckyStar",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "LuckyStar: Cosmos Hub validator commission and rank",
    description: "LuckyStar, in Ho Chi Minh City, draws maps of where a network's computers stand. See what such a map shows and what it leaves out.",
    paragraphs: [
      { text: "LuckyStar draws maps of where the computers behind a network stand. Every hour its program goes from one computer to the next and marks the city each seems to be in. That shows something a list of names can't: whether a network is spread over the world or sits in a few places." },
      { text: "The operator works from Ho Chi Minh City in Vietnam, and its site comes in English and Vietnamese. It also publishes short pieces; one says most validator failures start with how people work, not with the code. The commission can go up to 20%, by up to five points a day. We didn't find this validator's address, ending in nz2r3g, on the site." },
    ],
    questions: [
      {
        question: "Does the map show every computer?",
        answer: "No, and LuckyStar says so. Computers that hide behind others can be missing, and a location is only a rough guess at the city. The internet addresses themselves are never shown.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/tessellated-cosmos-rtvzvw",
    operatorAddress: "cosmosvaloper1fun809ksxh87nzf88yashp9ynjz6xkscrtvzvw",
    name: "Tessellated",
    shortName: "Tessellated",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "Tessellated: Cosmos Hub validator commission and rank",
    description: "Tessellated can add your ATOM rewards to your stake every four hours, with a program it wrote itself. See its commission limits and its record.",
    paragraphs: [
      { text: "Tessellated can add your rewards to your stake every four hours, if you switch that on in REStake. It wrote its own version of the program that does this work, and anyone can read the code. It also shares programs that keep watch over validators on several networks." },
      { text: "Its website says much less: one page that calls Tessellated an independent validator, at work since 2018. We found no names or company details there. The page does link to this validator, ending in rtvzvw. The commission can go up to 20%, by one point a day at most." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 23 June 2022. It also shows two stake cuts, each of 0.01%.",
    questions: [
      {
        question: "What is REStake?",
        answer: "A free tool from another validator, ECO Stake. You allow a validator to stake your rewards for you, and nothing else. It stays off until you turn it on, and you can turn it off again.",
      },
    ],
    links: [
      { lead: "Who made REStake: ", links: [{ href: "/v/eco-stake-🌱-restake-app-cosmos-pyd0gq", text: "ECO Stake" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/forbole-cosmos-70ymmj",
    operatorAddress: "cosmosvaloper14kn0kk33szpwus9nh8n87fjel8djx0y070ymmj",
    name: "Forbole",
    shortName: "Forbole",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "Forbole: Cosmos Hub validator commission and rank",
    description: "Forbole wrote articles to explain why it voted no on two Cosmos Hub plans. See its reasons, its commission limits and what its record shows.",
    paragraphs: [
      { text: "Forbole voted no on two plans for Cosmos Hub and wrote down why, so anyone can still read its reasons. In 2020 it found the pay for a project too high for the shared fund. In 2021 it was against a smaller deposit for new proposals: more proposals, it said, would mean less attention for each." },
      { text: "Those votes count for people who stake here too, unless they vote themselves. The company has run validators since 2017, with a team of 20 spread over Asia, Europe and Africa. Its commission can go up to 25%, by one point a day at most. Its staking page leads to this validator, ending in 70ymmj." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 28 September 2026. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "Can I vote differently from Forbole?",
        answer: "Yes. If you stake with Forbole and vote yourself, your own vote counts for your ATOM. Forbole's vote only covers the people who don't.",
      },
    ],
    links: [
      { lead: "Also run by Forbole: ", links: [{ href: "/v/forbole-akash-uzn073", text: "Akash" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/moonlet-cosmos-tqxqnu",
    operatorAddress: "cosmosvaloper1yfnaup5wa3vdzx3wx9auhvzl85saqj37tqxqnu",
    name: "Moonlet",
    shortName: "Moonlet",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "Moonlet: Cosmos Hub validator commission and rank",
    description: "Moonlet began in 2017 as a group inside Flutter, the betting company behind FanDuel. See who runs this Cosmos Hub validator today.",
    paragraphs: [
      { text: "Moonlet started inside a betting company. In 2017 it was a group of people at Flutter, the firm behind FanDuel, who wanted to find out what blockchains could do. A year later it became a company of its own, with its first grant." },
      { text: "Today it runs validators and makes a page where you can stake and follow your rewards. It's also one of the Guardians of Wormhole, the companies that check messages sent between blockchains through that service. The commission can go up to 20%, by up to five points a day. ECO Stake's public list has this address, ending in tqxqnu. On 29 December 2026 we didn't find it on Moonlet's own Cosmos page." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 24 May 2026.",
    questions: [
      {
        question: "What do its ISO 27001 and SOC 2 certificates mean?",
        answer: "That an outside firm looked at how the company protects its systems and information. Moonlet names Insight Assurance as that firm. It says nothing about your rewards, and it can't rule out a stake cut.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/spacestake-cosmos-l86uea",
    operatorAddress: "cosmosvaloper1x8yjkhrffte4850tzdtfuq6nhs5vf950l86uea",
    name: "Asterlane",
    shortName: "Asterlane",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "Asterlane: Cosmos Hub validator commission and rank",
    description: "Asterlane used to be called SpaceStake. See how to check that you have the right validator, how high its commission can go, and its record.",
    paragraphs: [
      { text: "Asterlane used to be called SpaceStake, and its guide warns that some wallets may still show the old name. It's the same validator: a new name doesn't change the address, and the ATOM of people who stake here stays where it was. So look at the address, not the name. This one ends in l86uea." },
      { text: "Its commission can't go above 10%, and it can add one point a day at most. ECO Stake, another validator, keeps a public list of validators, and it has this address too." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 19 November 2026. It also shows three stake cuts, each of 0.01%.",
    questions: [
      {
        question: "Why does a validator change its name?",
        answer: "Any reason will do: the chain lets an operator change its name, website and text at any time. The address and the record stay the same, so a new name doesn't wipe out old stake cuts.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/colossus-cosmos-n5mqjx",
    operatorAddress: "cosmosvaloper18s3k8dt73e28rraqk70u9xwtv9wlav83n5mqjx",
    name: "Colossus",
    shortName: "Colossus",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "Colossus: Cosmos Hub validator commission and rank",
    description: "Colossus helps people give their staking rewards to refugee work and keep their coins. See who takes part and how far its commission can go.",
    paragraphs: [
      { text: "With Colossus, you can give your staking rewards to refugee work and keep the coins themselves. It set this up with Switzerland for UNHCR, the Swiss partner of the UN's refugee agency. The Cardano Foundation takes part: it donates the rewards from some of its own coins." },
      { text: "Colossus Digital works mostly for banks, funds and foundations, and its site is written for them. Its commission on Cosmos Hub has no real ceiling: it can go to 100%, and the chain would allow that in a single day. At 100%, people who stake here would get no rewards. We didn't find this address, ending in n5mqjx, on the site." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 21 May 2026. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "Do my rewards go to refugees if I stake here?",
        answer: "Not by themselves. The donations are a separate programme that you join through Colossus Digital. If you simply stake here, your rewards are yours, minus the commission.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/unity-nodes-cosmos-krkx87",
    operatorAddress: "cosmosvaloper12qjmna3sd0hrg766etek5wkg3t7sahxmkrkx87",
    name: "Unity Nodes",
    shortName: "Unity Nodes",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "Unity Nodes: Cosmos Hub validator commission and rank",
    description: "Unity Nodes has a free page that shows how Cosmos Hub is running right now. See what else it makes, and its commission limits.",
    paragraphs: [
      { text: "Unity Nodes has a free page where you can see how Cosmos Hub is running right now: how many validators take part, how much of all ATOM is staked and how fast new blocks come in. It's called Pulse, and it covers a few other networks too." },
      { text: "It also built CCpedia, a search site for everything written about the Canton Network, from rule changes to explained words. Its commission on Cosmos Hub can go up to 25%, by up to five points a day. We didn't find this validator's address, ending in krkx87, on its site." },
    ],
    questions: [
      {
        question: "Can Pulse tell me which validator to choose?",
        answer: "No. It shows whether the network as a whole is running. For one validator, look at its commission, its limits and its record, like the ones on this page.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/anther-cosmos-sn3r2y",
    operatorAddress: "cosmosvaloper1ea086t78a54r0q6uaw3hd5dxx0jmmc8csn3r2y",
    name: "Anther",
    shortName: "Anther",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "Anther: Cosmos Hub validator commission and rank",
    description: "Anther's website isn't about staking. It holds rules for how websites should treat people. See what we could find out about this validator.",
    paragraphs: [
      { text: "The website behind Anther isn't about staking at all. It holds the start of a set of rules for how websites should treat people: no tracking, and saying no must be as easy as saying yes. The page calls itself a draft and says more parts will follow." },
      { text: "That tells you something about what the operator cares about, but not who it is. We found no name, no contact and no address on the site. The validator's address ends in sn3r2y. Its commission can go up to 50%, by one point a day at most." },
    ],
    questions: [
      {
        question: "Is it a problem that a validator doesn't say who runs it?",
        answer: "It doesn't have to be, and your ATOM stays in your own wallet's name either way. But you know less about whom you're dealing with. This validator's record on the chain does have an email address, so you can ask before you stake.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/decentra-cloud-cosmos-umyq8h",
    operatorAddress: "cosmosvaloper1cnj033042a8rqrl9vszh4ayw5msr5cfrumyq8h",
    name: "Decentra Cloud",
    shortName: "Decentra Cloud",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "Decentra Cloud: Cosmos Hub validator commission and rank",
    description: "Decentra Cloud sells and rents out servers to doctors, lawyers and others who want their own. Its commission here can never go above 10%.",
    paragraphs: [
      { text: "Decentra Cloud's main business is servers. It builds them, rents them out and also sells them, so that a customer can own the machine instead of paying by the hour. Doctors' offices and law firms are among the customers it has in mind, and so are people who run validators." },
      { text: "Its own validator on Cosmos Hub can never charge more than 10%. A validator sets that ceiling once, when it starts, and the chain doesn't let anyone move it later. We didn't find this validator's address, ending in umyq8h, on the site." },
    ],
    questions: [
      {
        question: "Can I run my own validator on a rented server?",
        answer: "Technically yes, and Decentra Cloud offers servers for it. But Cosmos Hub only has room for the 180 validators with the most ATOM staked, so most people stake with an existing one.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/n1stake-cosmos-6fvcqj",
    operatorAddress: "cosmosvaloper12ffumnqj96k5ryyldu0m4qhc6rm505656fvcqj",
    name: "n1stake",
    shortName: "n1stake",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "n1stake: Cosmos Hub validator commission and rank",
    description: "n1stake makes tools for the Sui network, not for Cosmos. See what that means if you stake ATOM here, and what the chain's record shows.",
    paragraphs: [
      { text: "Most of what n1stake makes is for another network, Sui. It has a page to compare Sui's validators, a tap for free Sui test coins, and Telegram bots that pass on news about Sui and Walrus. We found no tools for Cosmos Hub." },
      { text: "Its site says little about who is behind it, but it does give an email address and offers to build tools for others. The commission here can go up to 20%, by one point a day at most. We didn't find this validator's address on the site. It ends in 6fvcqj." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 19 November 2026. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "Do I need Sui to stake here?",
        answer: "No. On Cosmos Hub you stake ATOM, and your rewards come mostly in ATOM too. What n1stake does on Sui is separate.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/synergy-nodes-cosmos-m3f5l0",
    operatorAddress: "cosmosvaloper10s36m3337ez0f0g0s0jxlk3pfn48yfkdm3f5l0",
    name: "Synergy Nodes",
    shortName: "Synergy Nodes",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "Synergy Nodes: Cosmos Hub validator commission and rank",
    description: "Synergy Nodes has put its rules for protecting its machines online. See what they promise, what they don't, and how its commission can move.",
    paragraphs: [
      { text: "Synergy Nodes has put its rules for protecting its machines online, where anyone can read them. They say that only people who need it for their work get in, that this is checked again regularly, and that weak spots are fixed in order of how serious they are." },
      { text: "The team also gives away tools, most of them for other networks: one shows coins moving in and out of Sui, another follows staking on Monad. Its commission can go up to 20%, by up to five points a day. Its site has this validator's address, ending in m3f5l0." },
    ],
    questions: [
      {
        question: "Do rules like these protect my ATOM?",
        answer: "They're a promise, not proof, because we can't see whether they're followed. What you can check is the record, which is public. We found no lockouts or stake cuts there on 28 December 2026.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/🇨🇭-vortex-live-🟢-cosmos-lqe6m5",
    operatorAddress: "cosmosvaloper1gxju9ky3hwxvqqagrl3dxtl49kjpxq6wlqe6m5",
    name: "🇨🇭 Vortex.live 🟢",
    shortName: "Vortex.live",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "Vortex.live: Cosmos Hub validator commission and rank",
    description: "Vortex.live comes from crypto mining and also gives courses and talks. See how mining and staking differ, and what it charges on Cosmos Hub.",
    paragraphs: [
      { text: "Vortex.live comes from mining. It has worked with miners since 2015, it says, and it runs validators on a number of networks. It also teaches: it gives courses and talks, and shares written guides that anyone may use." },
      { text: "The name carries a Swiss flag, but we found no address or company name on the site to go with it. Its commission can go up to 20%, by one point a day at most. We didn't find this validator's address, ending in lqe6m5, on the site either." },
    ],
    questions: [
      {
        question: "What's the difference between mining and staking?",
        answer: "Both decide who may add the next block. Miners compete with computing power, as on Bitcoin, and that takes a lot of electricity. On Cosmos Hub, it depends on how much ATOM is staked with a validator.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/delight-cosmos-mezqam",
    operatorAddress: "cosmosvaloper1rjujxmsdk3n7hj07q54huh4esf4v0ts8mezqam",
    name: "DELIGHT",
    shortName: "DELIGHT",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "DELIGHT: Cosmos Hub validator commission and rank",
    description: "DELIGHT built Terraswap and says it earns nothing from it. See what else the team has made and how its Cosmos Hub commission can move.",
    paragraphs: [
      { text: "DELIGHT built Terraswap, a place to swap coins on the Terra network, and says it makes no money from it. Instead, it asks people who like it to stake with DELIGHT on Terra. That's one way a validator can pay for something everyone uses." },
      { text: "DELIGHT LABS has been around since 2018 and also worked on the blockchain XPLA, which is made for games. On Cosmos Hub, the commission can go up to 20%, by one point a day at most. We didn't find this validator's address, ending in mezqam, on its site." },
    ],
    questions: [
      {
        question: "Does staking ATOM here support Terraswap?",
        answer: "Only indirectly: DELIGHT earns commission here too, but it doesn't say what it spends that on. Its request is about staking on Terra.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/itrocket-cosmos-lkk07e",
    operatorAddress: "cosmosvaloper1s5kufhghcyqkpp0ps0w9kn3lmn9wp8g5lkk07e",
    name: "ITRocket",
    shortName: "ITRocket",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "ITRocket: Cosmos Hub validator commission and rank",
    description: "ITRocket builds sites where you can look up what happens on a blockchain. See which ones it runs and how its Cosmos Hub commission can move.",
    paragraphs: [
      { text: "ITRocket builds block explorers: sites where you can look up what happens on a blockchain. It has one that covers many networks, Cosmos Hub included, and separate ones for Canton and Monad. It also writes step-by-step guides for people who run their own computers in a network." },
      { text: "The team has been doing this since 2021. The commission here can go up to 20%, by one point a day at most. ITRocket's explorer is also where its own site sends you to stake with this validator, ending in lkk07e." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 28 June 2026.",
    questions: [
      {
        question: "What can I look up in a block explorer?",
        answer: "Your own staking, for one: with which validator, how much, and which rewards are waiting. You can also see votes and whether a payment arrived. You never need your recovery phrase for that.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/atlas-staking-auto-compound-rewards-with-restake-cosmos-vn46j3",
    operatorAddress: "cosmosvaloper12dm2v5yk62k3em0lu7g5ddzrymy832r6vn46j3",
    name: "Atlas Staking (Auto-compound rewards with REStake)",
    shortName: "Atlas Staking",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "Atlas Staking: Cosmos Hub validator commission and rank",
    description: "Atlas Staking's profile still offers its commission back \"until Q2 2026\". See what's left of that offer and how its commission can move.",
    paragraphs: [
      { text: "One offer in Atlas Staking's profile has run out. It promises people their whole commission back \"until Q2 2026\", and that time has passed. The profile also promises it until 2030 for some, but Atlas's own page says that offer has ended too. A few places until 2028 may be left, it says, for people who stake at least 1,000 ATOM." },
      { text: "What the site does have is an app where you can stake with Atlas on Cosmos Hub and other networks, from your own wallet. The machines stand in Amsterdam, and Atlas says it owns them. The commission can go up to 20%, by one point a day at most. The app contains this validator's address, ending in vn46j3." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 6 September 2025. It also shows two stake cuts, each of 0.01%.",
    questions: [
      {
        question: "Will I get my commission back here?",
        answer: "Don't count on it. The original offer has ended, Atlas says. If you're thinking about a place until 2028, ask before you stake whether any are left and how you get paid. The refund stops while your stake is below the minimum.",
      },
    ],
    links: [
      { lead: "Also run by Atlas Staking: ", links: [{ href: "/v/atlas-staking-akash-mapfdl", text: "Akash" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/kalpatech-cosmos-udztfe",
    operatorAddress: "cosmosvaloper1ehkfl7palwrh6w2hhr2yfrgrq8jetgucudztfe",
    name: "KalpaTech",
    shortName: "KalpaTech",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "KalpaTech: Cosmos Hub validator commission and rank",
    description: "KalpaTech wants over 90% of the power behind its validators to be green. See what it says about that, and what it charges on Cosmos Hub.",
    paragraphs: [
      { text: "KalpaTech wants more than 90% of the power its validators use to be green. It says it runs over 30 servers with firms that hold green energy certificates, and it names Germany, Finland and the United States as places. It doesn't say how close to 90% it is today." },
      { text: "The team says it has been on Cosmos Hub since the very first block, and that it works only on networks from the Cosmos family. Its commission can go up to 20%, by one point a day at most. We didn't find this validator's address, ending in udztfe, on its site." },
    ],
    questions: [
      {
        question: "Does a validator use a lot of power?",
        answer: "Far less than mining. A validator runs a few ordinary servers around the clock. Mining is a race in computing power, so it takes many machines working flat out.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/swiss-staking-cosmos-ztve7q",
    operatorAddress: "cosmosvaloper1y0us8xvsvfvqkk9c6nt5cfyu5au5tww2ztve7q",
    name: "Swiss Staking",
    shortName: "Swiss Staking",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "Swiss Staking: Cosmos Hub validator commission and rank",
    description: "Swiss Staking says it was never locked out on Cosmos Hub, and the chain's record agrees. See who runs it and how its commission can move.",
    paragraphs: [
      { text: "Swiss Staking says in its profile that it was \"never jailed\", which means never locked out by the network. That's a claim you can check, and the chain's record agrees: on 28 December 2026 it showed no lockout and no stake cut for this validator." },
      { text: "It's a company in Switzerland, Swiss Staking AG, that says it pays for everything itself. The website is in German and names Ethereum, Cosmos networks and shared AI networks as its fields. The commission can go up to 25%, by up to five points a day. The address, ending in ztve7q, isn't on the site." },
    ],
    questions: [
      {
        question: "Does a clean record mean it can't be cut?",
        answer: "No. It tells you how things went until now. Any validator can go offline or make a mistake tomorrow, and then everyone who stakes with it shares the cut.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/cosmic-validator-100-uptime-auto-compound-cosmos-g8fgh9",
    operatorAddress: "cosmosvaloper1de7qx00pz2j6gn9k88ntxxylelkazfk3g8fgh9",
    name: "Cosmic Validator | 100% Uptime & Auto-compound",
    shortName: "Cosmic Validator",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "Cosmic Validator: Cosmos Hub validator commission and rank",
    description: "Cosmic Validator has a YouTube channel about Cosmos. See how old the videos are, what the \"100%\" in its name leaves out, and what it charges.",
    paragraphs: [
      { text: "Cosmic Validator has made many videos about Cosmos. Its YouTube channel covers news, upgrades and votes, on Cosmos Hub and on networks such as Injective and Celestia. The newest one we found is from October 2024, so it won't tell you what people are voting on now." },
      { text: "Take the \"100%\" in its name with a grain of salt: it has been offline too long before. Its commission can go up to 100%, by up to ten points a day. We didn't find this validator's address, ending in g8fgh9, on its website." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 9 December 2022. It also shows three stake cuts, each of 0.01%.",
    questions: [
      {
        question: "What does \"auto-compound\" in the name mean?",
        answer: "That your rewards can be added to your stake for you, through the tool REStake, if you allow it. We saw no transaction from this validator's service between 29 September and 28 December 2026, so ask first whether it still runs.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/cosmos-spaces-cosmos-qheh26",
    operatorAddress: "cosmosvaloper13p5ckpmc9g2v8ez5qsxs00wadqvcc7q0qheh26",
    name: "Cosmos Spaces",
    shortName: "Cosmos Spaces",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "Cosmos Spaces: Cosmos Hub validator commission and rank",
    description: "Cosmos Spaces has hosted hundreds of hours of live talks about Cosmos. See how old its website is and what it charges on Cosmos Hub.",
    paragraphs: [
      { text: "Cosmos Spaces began with talking, not with servers. The team hosted more than 450 hours of live audio talks on Twitter, where projects introduced themselves and people talked about votes. Later it started running validators as well." },
      { text: "Its website hasn't kept up. The list of networks it works on still has Stargaze and Stride, whose own networks have since stopped, so don't use it to see where the team is active today. The page does link to this validator, ending in qheh26. The commission can go up to 20%, by one point a day at most." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 22 July 2022. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "How can I tell that this validator is still at work?",
        answer: "Look at its status on this page. It comes from the chain, not from the operator's website.",
      },
    ],
    links: [
      { lead: "Also run by Cosmos Spaces: ", links: [{ href: "/v/cosmos-spaces-☮️💜⚛️-osmosis-2gvyaa", text: "Osmosis" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/croutondigital-cosmos-tzfe8s",
    operatorAddress: "cosmosvaloper1nlfrwx5t3mm3cuqqkvjv6jv24m7s2z5utzfe8s",
    name: "CroutonDigital",
    shortName: "CroutonDigital",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "CroutonDigital: Cosmos Hub validator commission and rank",
    description: "Crouton Digital works for banks and payment firms and keeps their data inside the EU. See its commission limits as a validator on Cosmos Hub.",
    paragraphs: [
      { text: "Crouton Digital works mainly for banks, payment firms and company treasuries. It connects their bookkeeping to blockchains, and it keeps their data in Germany, Finland, Latvia and Austria. The company itself is registered in Singapore." },
      { text: "It also states plainly what it isn't: under the EU's crypto law, MiCA, it says it only supplies technology and isn't a crypto service company. Its commission on Cosmos Hub can go up to 15%, by one point a day at most. We didn't find this validator's address, ending in tzfe8s, on its site." },
    ],
    questions: [
      {
        question: "Can I stake here if I'm not a bank?",
        answer: "Yes. On Cosmos Hub anyone can choose any active validator, straight from their own wallet. You don't need an account with Crouton Digital.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/ez-staking-cosmos-7sxzwx",
    operatorAddress: "cosmosvaloper1gjtvly9lel6zskvwtvlg5vhwpu9c9waw7sxzwx",
    name: "EZ Staking",
    shortName: "EZ Staking",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "EZ Staking: Cosmos Hub validator commission and rank",
    description: "EZ Staking's commission has no real ceiling on Cosmos Hub, unlike on Akash. See how fast it could rise and what its record shows.",
    paragraphs: [
      { text: "EZ Staking left itself much more room here than on Akash. On Cosmos Hub its commission can go all the way to 100%, by up to three points a day; on Akash it stops at 20%. Limits like these are set per network, so look at them again each time, even with a name you know." },
      { text: "EZ Staking works on many networks from the Cosmos family and promises to pay back cuts for being offline. Its app asks for at least one coin, though it says that can differ by network. The site links to this validator, ending in 7sxzwx." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 11 June 2026. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "How would I notice a higher commission?",
        answer: "The chain doesn't send you a message. You can see the current figure on this page: {commission}. If it no longer suits you, you can switch to another validator without the 21-day wait.",
      },
    ],
    links: [
      { lead: "Also run by EZ Staking: ", links: [{ href: "/v/ez-staking-akash-ua3kt9", text: "Akash" }, { href: "/v/ez-staking-juno-jt8r7s", text: "Juno" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/pathrocknetwork-cosmos-gtkzxk",
    operatorAddress: "cosmosvaloper1ndgst9sslw5wdkag98ygsfytvctmymtugtkzxk",
    name: "PathrockNetwork",
    shortName: "PathrockNetwork",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "PathrockNetwork: Cosmos Hub validator commission and rank",
    description: "PathrockNetwork is a company in Estonia that also works on Polkadot. See what its own site leaves out about Cosmos Hub, and its record.",
    paragraphs: [
      { text: "PathrockNetwork says exactly where it's registered: its website gives a company name, PathrockNetwork OÜ, with a street address in Tallinn, Estonia. Many validators don't tell you that much, and it helps if you ever need to know who you're dealing with." },
      { text: "The site lists the networks it works on, with the start of its address on many of them, but Cosmos Hub isn't among them. So we couldn't confirm there that this validator, ending in gtkzxk, is theirs. Only the chain's record links to the site. The commission can go up to 20%, by one point a day at most." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 9 September 2026. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "Can someone else use a company's name on the chain?",
        answer: "Yes. Anyone can type in any name and website when they start a validator. That's why we say when an operator's own site doesn't mention the address.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/blocks-united-blocksunited-com-cosmos-l584xd",
    operatorAddress: "cosmosvaloper1jmykcq8gylmy5tgqtel4xj4q62fdt49sl584xd",
    name: "Blocks United | blocksunited.com",
    shortName: "Blocks United",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "Blocks United: Cosmos Hub validator commission and rank",
    description: "Blocks United tells subscribers about free coins for Cosmos users, and warns that some may be scams. See its commission limits and its record.",
    paragraphs: [
      { text: "Blocks United keeps track of airdrops, the free coins that projects sometimes give to people who stake. You can get its list by email. It's open about the danger too: it says it can't know whether a project will turn out to be a scam." },
      { text: "It runs its validators on physical servers in a data center, not in a rented cloud. Its commission on Cosmos Hub can go up to 20%, by one point a day at most. The website links to this validator, ending in l584xd." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 27 February 2025. It also shows three stake cuts, each of 0.01%.",
    questions: [
      {
        question: "How do I spot a fake airdrop?",
        answer: "A real one never needs your recovery phrase. Be careful with sites that ask you to approve something you don't understand, or to send coins first. If you're not sure, leave it.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/mantra-cosmos-uv234h",
    operatorAddress: "cosmosvaloper103agss48504gkk3la5xcg5kxplaf6ttnuv234h",
    name: "MANTRA",
    shortName: "MANTRA",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "MANTRA: Cosmos Hub validator commission and rank",
    description: "MANTRA has its own blockchain and also validates on Cosmos Hub. See what its seven stake cuts were for and how far its commission can go.",
    paragraphs: [
      { text: "MANTRA's main work isn't on Cosmos Hub. It has a blockchain of its own, MANTRA Chain, meant for what the trade calls real-world assets: things like property, recorded as coins. It publishes regular reports about that network, with figures on staking and votes." },
      { text: "On Cosmos Hub it's one validator among many, and one with a lot of room: its commission can go up to 88%, by up to eight points a day. MANTRA's website links to this validator, ending in uv234h." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 8 October 2025. It also shows seven stake cuts, each of 0.01%.",
    questions: [
      {
        question: "Were the seven cuts for cheating?",
        answer: "No. Each was 0.01%, which Cosmos Hub takes when a validator has been offline too long. Signing twice costs 5%, and the validator can never come back.",
        needsRecord: true,
      },
      {
        question: "Do I get MANTRA's own coin if I stake here?",
        answer: "No, your rewards come from Cosmos Hub. MANTRA once gave coins to people who had staked ATOM with it, but we found nothing that says it will again.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/cryptodungeon-cosmos-4djh7s",
    operatorAddress: "cosmosvaloper13x4pynlp86prhcmtns742kgsgu7pjtzj4djh7s",
    name: "CryptoDungeon",
    shortName: "CryptoDungeon",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "CryptoDungeon: Cosmos Hub validator commission and rank",
    description: "CryptoDungeon says its servers stand underground, in a place built to survive a tornado. See what that does and doesn't help against.",
    paragraphs: [
      { text: "CryptoDungeon says its servers stand underground, in a building made to withstand an F4 tornado. It also has backup power and three separate internet connections. All of that comes from its own profile on the chain, and we couldn't confirm it." },
      { text: "The website on its record showed only adverts from a seller of web addresses when we opened it on 28 December 2026, so there's little else to go by. ECO Stake's public list does give this address, ending in 4djh7s. The commission can go up to 20%, by one point a day at most." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 11 June 2026. It also shows three stake cuts, each of 0.01%.",
    questions: [
      {
        question: "If the servers are so well protected, why the stake cuts?",
        answer: "A strong building helps against storms, not against everything. A validator also stops when its software isn't updated in time or something breaks. We don't know what happened here; the size of the cuts only tells us it was offline too long.",
        needsRecord: true,
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/cryptodungeon-osmosis-z4a3nk", text: "Osmosis" }, { href: "/v/cryptodungeon-jackal-u5g6n9", text: "Jackal" }, { href: "/v/cryptodungeon-dungeon-5leye3", text: "Dungeon Chain" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/lavender-five-nodes-🐝-cosmos-fd832j",
    operatorAddress: "cosmosvaloper140l6y2gp3gxvay6qtn70re7z2s0gn57zfd832j",
    name: "Lavender.Five Nodes 🐝",
    shortName: "Lavender.Five Nodes",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "Lavender.Five Nodes: Cosmos Hub validator commission and rank",
    description: "Lavender.Five Nodes offers to pay back small stake cuts and wrote the program for it. See what that covers and what it charges here.",
    paragraphs: [
      { text: "Lavender.Five Nodes offers to pay you back after a small stake cut, and it wrote the program to do that itself. The code is online, so other validators can use it for their own people. The offer is about the small cut for being offline, not the big one for signing twice." },
      { text: "It also offers to add your rewards to your stake for you, through the tool REStake. The chain showed no sign of that service between 29 September and 28 December 2026, so ask before you count on it. On Cosmos Hub the commission can't go above 10%, though one rise can be as much as five points. Its website lists this validator, ending in fd832j." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 9 April 2022. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "What's the difference between a small and a big stake cut?",
        answer: "On Cosmos Hub, a validator that's offline too long costs you 0.01% of your stake, and it can come back after ten minutes. If it signs twice, it costs 5%, and it's out for good.",
      },
    ],
    links: [
      { lead: "Also run by Lavender.Five Nodes: ", links: [{ href: "/v/lavender-five-nodes-🐝-osmosis-r5e57n", text: "Osmosis" }, { href: "/v/lavender-five-nodes-🐝-akash-tqs903", text: "Akash" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/chaintools-cosmos-wpuvv7",
    operatorAddress: "cosmosvaloper1a8xaz7g2zjclatms09xf2dkd3n8kpqshwpuvv7",
    name: "ChainTools",
    shortName: "ChainTools",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "ChainTools: Cosmos Hub validator commission and rank",
    description: "ChainTools built GovPulse, one page for the votes of many Cosmos networks. See how a vote there works and what this validator charges.",
    paragraphs: [
      { text: "ChainTools built GovPulse, a page that brings together the votes of many Cosmos networks. That saves looking them up one by one, and you can take part in a vote from there too." },
      { text: "It works on Cosmos Hub as a validator itself. The commission can go up to 40%, by up to five points a day, which is half as fast as on Dungeon Chain. ChainTools' site has this address, ending in wpuvv7." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 9 September 2026. It also shows one stake cut, of 0.01%.",
    questions: [
      {
        question: "Why would I vote at all?",
        answer: "Because votes on Cosmos Hub change things for everyone who stakes, such as the rules or how shared money is spent. If you don't vote, your validator's vote counts for your ATOM.",
      },
    ],
    links: [
      { lead: "Also run by ChainTools: ", links: [{ href: "/v/chaintools-dungeon-cfsty6", text: "Dungeon Chain" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/bit-cat🐱-cosmos-fpnd9e",
    operatorAddress: "cosmosvaloper1wwspfe7whh3zu4ql5rvpg044lyk6cuu7fpnd9e",
    name: "Bit Cat🐱",
    shortName: "Bit Cat",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "Bit Cat: Cosmos Hub validator commission and rank",
    description: "Bit Cat says it has been on Cosmos Hub since 2019, and its commission last changed in May 2020. See its limits and its record.",
    paragraphs: [
      { text: "Bit Cat last changed its commission on 7 May 2020, according to the chain. The team says it has been a validator here since April 2019, when Cosmos Hub was still on its first version." },
      { text: "It also says it won first prize in contests for validators, held while networks such as Mina were still being tested. Its commission can go up to 20%, by one point a day at most. The website links to this validator, ending in fpnd9e." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 13 January 2026. It also shows two stake cuts, each of 0.01%.",
    questions: [
      {
        question: "Does a commission that hasn't changed for years stay that way?",
        answer: "Nobody promises that. A validator can change it whenever it likes, within its limits: here up to 20%, one point a day.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/enigma-cosmos-ddn8fs",
    operatorAddress: "cosmosvaloper1gah0q9gqypnr7ufzg0dcda3k6v8qp4ceddn8fs",
    name: "Enigma",
    shortName: "Enigma",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "Enigma: Cosmos Hub validator commission and rank",
    description: "Enigma made a map of the computers that keep Celestia going. See what else it builds, and how fast its Cosmos Hub commission could rise.",
    paragraphs: [
      { text: "Enigma likes to make the hidden parts of a network visible. It made a map of the computers that keep the network Celestia going, which shows what kind each one is and where it stands. It also built Hypedexer, a service for looking through everything that happens on Hyperliquid." },
      { text: "ECO Stake's public list has this address, ending in ddn8fs. It also names Enigma as a validator that adds your rewards to your stake for you, but we found no such transaction on the chain from 29 September to 28 December 2026. The commission can go up to 20%, by up to ten points a day: quicker than most validators here allow themselves." },
    ],
    questions: [
      {
        question: "Enigma offers a \"full refund\" for downtime. What does that cover?",
        answer: "The 0.01% you lose when a validator is offline too long. The chain's record shows no such cut for Enigma so far. The offer doesn't mention the 5% cut for signing twice.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/sr20de-cosmos-pwdccl",
    operatorAddress: "cosmosvaloper1zmgj4wx0ddgktmg9332f3szjsqlm4yk9pwdccl",
    name: "Sr20de",
    shortName: "Sr20de",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "Sr20de: Cosmos Hub validator commission and rank",
    description: "Sr20de shows you how to stake ATOM step by step, with pictures. See the one tip in it you shouldn't skip, and what this validator charges.",
    paragraphs: [
      { text: "Sr20de has a page that shows how to stake ATOM with the Keplr wallet, click by click and with pictures. It has one tip that's easy to miss: don't stake everything. Keep 0.1 ATOM back, or you may have nothing left to pay the network's fees." },
      { text: "The same site has guides in English and Russian for people who run their own computers in a network. The commission can go up to 20%, by up to five points a day. The guide gives this address, ending in pwdccl." },
    ],
    questions: [
      {
        question: "Why do I need ATOM left over after staking?",
        answer: "Every step costs a small fee, also collecting rewards or unstaking, and you pay it in ATOM that isn't staked. If you have none, you have to get some first.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/nodeify-cosmos-rka4zk",
    operatorAddress: "cosmosvaloper16s96n9k9zztdgjy8q4qcxp4hn7ww98qkrka4zk",
    name: "Nodeify",
    shortName: "Nodeify",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "Nodeify: Cosmos Hub validator commission and rank",
    description: "Nodeify gives each customer their own computers instead of sharing them. See what it does besides Cosmos Hub, and its commission limits.",
    paragraphs: [
      { text: "Nodeify doesn't share. Many validators open their connection to a network to everyone, but Nodeify sets up separate computers for each customer and has no public access at all. Customers talk directly to the people who run the machines, it says." },
      { text: "It also works for The Graph, a kind of search service for blockchain data. On Cosmos Hub the commission can go up to 25%, by up to ten points a day. The website links to this validator, ending in rka4zk." },
    ],
    questions: [
      {
        question: "Can I still stake here if I'm not a customer?",
        answer: "Yes. The separate computers are for companies that build on a network. For staking, you only need a wallet with ATOM.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/cex-io-validator-cosmos-p7578p",
    operatorAddress: "cosmosvaloper1yw5s259jkcg0jzmh7sce29uk0lqqw2ump7578p",
    name: "CEX.IO Validator",
    shortName: "CEX.IO Validator",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "CEX.IO Validator: Cosmos Hub validator commission and rank",
    description: "CEX.IO is a crypto exchange with a validator on Cosmos Hub. See how staking from your own wallet differs from leaving coins on an exchange.",
    paragraphs: [
      { text: "CEX.IO is a crypto exchange that has been around since 2013, and this validator carries its name. You don't need an account there to stake here: anyone can do it from their own wallet." },
      { text: "That's a real difference. In your own wallet, the ATOM stays under your key. On an exchange, the company holds it for you. We couldn't open a page about this validator on CEX.IO's site and didn't find its address there, which ends in p7578p. The commission can go up to 20%, by up to five points a day." },
    ],
    recordSentence: "The chain's record shows that this validator was locked out and couldn't return before 26 May 2024.",
    questions: [
      {
        question: "Is staking on CEX.IO's website the same as staking here?",
        answer: "Not necessarily. We couldn't find out whether the exchange uses this validator for its own customers. Ask CEX.IO if that matters to you.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/imperator-co-cosmos-9xtkhc",
    operatorAddress: "cosmosvaloper1vvwtk805lxehwle9l4yudmq6mn0g32px9xtkhc",
    name: "Imperator.co",
    shortName: "Imperator.co",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "Imperator.co: Cosmos Hub validator commission and rank",
    description: "The website on Imperator.co's record now opens another company's trading site. See what that means if you stake ATOM with this validator.",
    paragraphs: [
      { text: "The website on this validator's record no longer tells you anything about it. It opens Hyperdash, a trading site whose maker bought Imperator.co in 2026. The questions and answers there don't mention staking on Cosmos Hub." },
      { text: "On the chain, little has changed: the validator is active, and its commission was last set in March 2024. It can go up to 20%, by up to ten points a day. The record still offers a \"100% refund on downtime slashing\", but we don't know whether the new owner stands by that. The address ends in 9xtkhc." },
    ],
    questions: [
      {
        question: "Is my ATOM in danger because the owner changed?",
        answer: "A new owner can't take it: it stays in your wallet's name. What can change is how well the validator is looked after and what it charges.",
      },
    ],
    links: [
      { lead: "Also listed under this name: ", links: [{ href: "/v/imperator-co-injective-cgmd3w", text: "Injective" }] },
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
  {
    path: "/v/silk-nodes-cosmos-tfvfgm",
    operatorAddress: "cosmosvaloper1aewyh4gtvayx6v7w592jdfylawk4rsu9tfvfgm",
    name: "Silk Nodes",
    shortName: "Silk Nodes",
    written: "28 December 2026",
    changed: "2026-12-29",
    title: "Silk Nodes: Cosmos Hub validator commission and rank",
    description: "Silk Nodes keeps a list of upcoming software updates on the networks it works on. See why that matters, and what it charges on Cosmos Hub.",
    paragraphs: [
      { text: "Silk Nodes keeps a list of software updates that are coming up on the networks it works on, with the expected time. That matters more than it sounds: a validator that misses an update stands still, and the people who stake with it can lose a little of their stake." },
      { text: "It says it owns and hosts everything itself. If you allow it in REStake, it adds your rewards to your stake once a day. The commission can't go above 10%, and it can rise by one point a day at most. ECO Stake's public list has this address, ending in tfvfgm." },
    ],
    questions: [
      {
        question: "Do I have to do anything when Cosmos Hub gets an update?",
        answer: "No. That's the validator's job. Your ATOM and your rewards stay as they are, and now and then your wallet may need an update of its own.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=cosmos", text: "All Cosmos Hub validators" }] },
      { links: [{ href: "/staking/cosmos", text: "Staking on Cosmos Hub" }] },
    ],
  },
];
