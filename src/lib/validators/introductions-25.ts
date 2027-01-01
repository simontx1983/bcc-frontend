/**
 * List 25 of the validator introductions: twenty more for Solana,
 * words approved by the project owner. The rules, and what each field means, are in
 * `introductions.ts`, which joins the lists. Import them from there.
 */

import type { ValidatorIntroductionEntry } from "@/lib/validators/introductions";

export const VALIDATOR_INTRODUCTIONS_25: readonly ValidatorIntroductionEntry[] = [
  {
    path: "/v/dnvzms-ewkf-solana-23ewkf",
    operatorAddress: "DNVZMSqeRH18Xa4MCTrb1MndNf3Npg4MEwqswo23eWkf",
    name: "Firedancer Development",
    shortName: "Firedancer Development",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Firedancer Development: Solana validator commission and rank",
    description: "Firedancer Development is a validator for the team that writes Firedancer, software for Solana. See why that software matters and what it takes.",
    paragraphs: [
      { text: "Firedancer is a second program for running a Solana validator, written from scratch. If the older program has a mistake in it, a network with two doesn't have to stop. In its description on Solana, written in November 2025, this validator says that Firedancer's development team uses it." },
      { text: "We didn't find its vote address in Firedancer's public code, only its identity key, in a few test files. Since 1 July 2026, the validator was offline 50 times, for more than four hours in all. Stake earns nothing while a validator is offline. It has kept all of the tips that traders pay to go first since February 2025. Its share of the new SOL went from 10% to 1% on 1 November 2024. On 1 January 2027, it took 1% of the new SOL and all of the tips. The vote address ends in 36T4dy." },
    ],
    questions: [
      {
        question: "Who makes Firedancer?",
        answer: "Developers at Jump, a trading group, and everyone can read the code. Other validators use the software too, so a validator that runs Firedancer doesn't have to belong to Jump.",
      },
    ],
    links: [
      { lead: "New to this? ", links: [{ href: "/what-is-a-validator", text: "What is a validator?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/beachi-itpb-solana-eeitpb",
    operatorAddress: "BeaCHioStqCEFDFxKwAEzyrUPYxqnBPhJ98gDKeEiTPb",
    name: "Solana Beach Validator",
    shortName: "Solana Beach Validator",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Solana Beach Validator: Solana validator commission and rank",
    description: "Solana Beach shows live what happens on Solana, and a validator goes by the same name. See what it says about itself and what it takes.",
    paragraphs: [
      { text: "Solana Beach is a website where you can watch Solana at work: new blocks, transactions, tokens and validators. In its description on Solana, written in June 2021, this validator says that what it earns pays for running that website and for new features." },
      { text: "We couldn't check that. The website does show this validator's address, but only in the list of all validators, where everybody's address is. So the description is the only source for who runs it. We found no change in what it takes. On 1 January 2027, that was 8% of the new SOL and 8% of the tips that traders pay to go first. The vote address ends in z3jDBo." },
    ],
    questions: [
      {
        question: "What can I look up on Solana Beach?",
        answer: "An address, a transaction, a block, a token or a validator. You don't have to connect a wallet to look around, and you never need to type in your recovery phrase for that.",
      },
    ],
    links: [
      { lead: "Start here: ", links: [{ href: "/what-is-staking", text: "What is staking?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/6yy2vs-ptqm-solana-whptqm",
    operatorAddress: "6YY2VS44RP1sBosdEsvSaiw7gETDNx3tmg5mM5wHpTqM",
    name: "Cavey Cool",
    shortName: "Cavey Cool",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Cavey Cool: Solana validator commission and rank",
    description: "Cavey Cool is a software developer with a Solana validator. See which free tools are on the GitHub page, when it was offline and what it takes.",
    paragraphs: [
      { text: "Cavey Cool writes software for Solana and gives it away. The GitHub page named in the description has small building blocks for Solana programs, a tool for reading the chain from the command line, and a library that helps to work with maps of the universe. In the description, written in August 2026, the validator says that what it earns makes more of that work possible." },
      { text: "We couldn't check where the money goes, and we couldn't confirm on that GitHub page that this validator is Cavey Cool's. Since 1 July 2026, the validator was offline 34 times, for more than eight hours in all, more than five of them in the night from 21 to 22 August. Stake earns nothing while a validator is offline. We found no change in what it takes: on 1 January 2027, that was nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address ends in E8jDzr." },
    ],
    questions: [
      {
        question: "What does open source mean?",
        answer: "Everyone can read the code, and everyone can use it under the terms of its licence. Cavey Cool's tools are for people who write programs. You don't need them to stake.",
      },
    ],
    links: [
      { lead: "Still comparing? ", links: [{ href: "/how-to-choose-a-validator", text: "How to choose a validator" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/diman2-dzau-solana-didzau",
    operatorAddress: "Diman2GphWLwECE3swjrAEAJniezpYLxK1edUydiDZau",
    name: "diman",
    shortName: "diman",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "diman: Solana validator commission and rank",
    description: "diman runs an independent Solana validator. See which promise about the commission is written down in public and how you can check it.",
    paragraphs: [
      { text: "diman wrote down a promise: if the commission goes up, people will hear about it at least two months before. The promise stands in a public statement that the website diman.io links to. It's kept on GitHub, where every change stays visible with its date." },
      { text: "In the description on Solana, written in August 2025, diman calls itself an independent validator that has been on Solana since 2020. The first stake we found is from February 2021. We couldn't confirm on diman.io or in the statement that this validator is diman's. The statement gives 0%, and that was also what it took of the new SOL on 1 January 2027. It isn't on Jito's list of validators that share the tips that traders pay to go first. The vote address ends in dLUJjd." },
    ],
    questions: [
      {
        question: "How can I see whether diman's statement has changed?",
        answer: "Open the statement and choose \"Revisions\". GitHub then shows every version with its date. On 1 January 2027, there were six.",
      },
    ],
    links: [
      { lead: "Still comparing? ", links: [{ href: "/how-to-choose-a-validator", text: "How to choose a validator" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/stepqg-lyum-solana-oklyum",
    operatorAddress: "sTepQGoReJq2tBKStL19DT6nnGHcGiAvFjyYaokLyuM",
    name: "Step Finance",
    shortName: "Step Finance",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Step Finance: Solana validator commission and rank",
    description: "The Step Finance validator still runs, although Step Finance has closed. See what it says about itself now, what changed and what it takes.",
    paragraphs: [
      { text: "Step Finance's validator has kept going. Step Finance itself closed in February 2026, after a theft from the company's own wallets. In June 2026, the validator got a new description on Solana: the team of Step Finance started it, it says, but now it's independent and wants to support Solana for the long term." },
      { text: "It doesn't say who runs it today, and the website it still names, step.finance, didn't open on 1 January 2027. In 2024 and 2025, it kept all of the tips that traders pay to go first. That ended on 21 February 2026 with 10%, and on 11 March it became nothing. Two days before the first of those changes, its share of the new SOL went from 7% to 5%. On 1 January 2027, it took 5% of the new SOL and nothing from the tips. The vote address ends in a82LJp." },
    ],
    questions: [
      {
        question: "Was SOL staked with this validator part of the theft at Step Finance?",
        answer: "The reports speak of SOL that belonged to Step Finance itself. It had been staked, and it was unstaked before it was moved away. They don't say which validator it was staked with. Your own staked SOL stays in your stake account, and a validator can't move it.",
      },
    ],
    links: [
      { lead: "Still comparing? ", links: [{ href: "/how-to-choose-a-validator", text: "How to choose a validator" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/jagbne-z6vt-solana-sjz6vt",
    operatorAddress: "jagBNeXYncnn1hzwSq1JJ16XhWTgQ7DCFVqndSJZ6vT",
    name: "Jaguar",
    shortName: "Jaguar",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Jaguar: Solana validator commission and rank",
    description: "Jaguar is the validator behind JagPool, which spreads SOL over validators in Latin America and Asia. See how the two differ and what it takes.",
    paragraphs: [
      { text: "JagPool is a pool that helps validators in Latin America, Asia and the Pacific, and Jaguar says that it's the validator behind it. That's in its description on Solana, written in February 2026. JagPool's own map shows a validator with this address and the name Jaguar, in São Paulo, among the validators that get SOL from the pool." },
      { text: "On 12 July 2026, it was offline for almost five hours. Stake earns nothing while a validator is offline. Its share of the new SOL has changed three times: 2% from 18 January 2026, nothing from 11 April and 5% since 6 June. Before that, it was nothing too. On 1 January 2027, it took 5% of the new SOL and nothing from the tips that traders pay to go first. The vote address ends in h8BUUf." },
    ],
    questions: [
      {
        question: "Is staking with Jaguar the same as using JagPool?",
        answer: "No. With Jaguar, your SOL goes to one validator. JagPool spreads SOL over many validators and gives you a token for it, jagSOL. You can use that token in other apps, which adds risks that direct staking doesn't have.",
      },
    ],
    links: [
      { lead: "What can go wrong: ", links: [{ href: "/staking-risks", text: "Can you lose crypto by staking?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/2uxehi-t87m-solana-xjt87m",
    operatorAddress: "2uxEHizFmmnLekKG2LZJwxNabhpymEYfdVCpgDxjt87m",
    name: "Paddy | Superteam Ireland",
    shortName: "Paddy",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Paddy: Solana validator commission and rank",
    description: "Paddy is a Solana validator with an Irish sense of humour and Superteam Ireland in its name. See what it says about itself and what it takes.",
    paragraphs: [
      { text: "Paddy brings some Irish humour to Solana. In its description, written in November 2026, it calls itself an Irish wizard who works on custom hardware and makes the nodes dance a jig. Its name also carries Superteam Ireland, the local group for people who build on Solana." },
      { text: "The only link in the description goes to an account on X, and we couldn't read that without signing in. So the description is our only source for who runs it. It got its first stake in October 2021, and Stakewiz shows its server in Dublin. In April 2026, it took 1% of the new SOL for five days. On 1 January 2027, it took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address ends in Po8XDw." },
    ],
    questions: [
      {
        question: "What is a Superteam?",
        answer: "A local community for people who learn, work and build on Solana. There are groups in many countries, and Ireland is one of them.",
      },
    ],
    links: [
      { lead: "New to this? ", links: [{ href: "/what-is-a-validator", text: "What is a validator?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/czanbz-j6dr-solana-i4j6dr",
    operatorAddress: "CZanBzZHFzrGY5qKzaX3CNhJ5smHEMTWFFnoeUi4J6dr",
    name: "Omakase",
    shortName: "Omakase",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Omakase: Solana validator commission and rank",
    description: "Omakase is a company from Tokyo that helps firms in Japan with staking and runs validators. See what it explains and what this one takes.",
    paragraphs: [
      { text: "Omakase explains staking in Japanese. Its website has articles on how staking works, one of them about validators on Solana. The company is from Tokyo and helps firms in Japan that want to start with staking. In its description on Solana, written in October 2026, this validator says that it belongs to Omakase." },
      { text: "We couldn't confirm on Omakase's website that this validator is theirs. On 1 July 2026, the validator was offline for almost four hours. Stake earns nothing while a validator is offline. We found no change in what it takes since its first stake in April 2025. On 1 January 2027, that was 5% of the new SOL and 10% of the tips that traders pay to go first. The vote address ends in CWEFnp." },
    ],
    questions: [
      {
        question: "Is Omakase only for companies?",
        answer: "Its website is made for companies in Japan. Everyone can read the articles on the basics of staking, but they're in Japanese.",
      },
    ],
    links: [
      { lead: "Start here: ", links: [{ href: "/what-is-staking", text: "What is staking?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/c3rtom-khwx-solana-jwkhwx",
    operatorAddress: "c3rtoMCHSbFrLRTAdw4iRowKSn4BrDtvSPbuyJwkHwx",
    name: "Latitude.sh",
    shortName: "Latitude.sh",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Latitude.sh: Solana validator commission and rank",
    description: "Latitude.sh rents out servers, some of them made for Solana validators. See what its own validator promised in 2024 and what it takes now.",
    paragraphs: [
      { text: "Latitude.sh rents out whole servers, and some of them are put together for people who run a Solana validator. A validator on Solana has the same name and links to the company's website. In its description, written in August 2024, it says that it takes no commission, shares the tips with the people who stake, and doesn't want to earn from attacks on other people's swaps." },
      { text: "The first part isn't true any more: it has taken 2% of the new SOL since 8 December 2025 and 5% since 10 June 2026. Its share of the tips has moved up and down between nothing and 10%, most recently to nothing on 5 November 2026. On 3 December 2026, the validator was offline for more than two hours. Stake earns nothing while a validator is offline. We couldn't confirm on Latitude.sh's website that this validator is theirs. On 1 January 2027, it took 5% of the new SOL and nothing from the tips. The vote address ends in k4bzdA." },
    ],
    questions: [
      {
        question: "Does Latitude.sh's validator still take 0%?",
        answer: "No. On 1 January 2027, it took 5% of the new SOL, although its description on Solana still said 0%. The number on the network counts.",
      },
    ],
    links: [
      { lead: "Still comparing? ", links: [{ href: "/how-to-choose-a-validator", text: "How to choose a validator" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/3v2xac-1bg7-solana-3w1bg7",
    operatorAddress: "3V2xaccDpFib4DbTksdiveNDmiwpXBqSWyjSof3w1Bg7",
    name: "Aurora Validator",
    shortName: "Aurora Validator",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Aurora Validator: Solana validator commission and rank",
    description: "Aurora Validator works from Draper in Utah and wants to keep Solana spread out. See why that matters, what has changed and what it takes.",
    paragraphs: [
      { text: "Aurora Validator looks after Solana from Draper, a city in Utah. In its description, written in January 2025, it says that it wants to help keep the network spread out. That's good for everyone: if many validators stand in the same place, one power cut there can hit them all." },
      { text: "Its website, auroravalidator.com, showed nothing but the name on 1 January 2027, so the description is our only source. Stakewiz shows its server in Salt Lake City, close to Draper. It got its first stake in November 2023. Until 17 November 2025, it took nothing from the new SOL. Two weeks after that changed to 4%, it stopped taking 8% of the tips that traders pay to go first. On 1 January 2027, it took 4% of the new SOL and nothing from the tips. The vote address ends in tWpZRs." },
    ],
    questions: [
      {
        question: "How can I see where a Solana validator's server is?",
        answer: "Websites such as Stakewiz show the city and the company that owns the network. They work it out from the internet address, so it can be a little off.",
      },
    ],
    links: [
      { lead: "New to this? ", links: [{ href: "/what-is-a-validator", text: "What is a validator?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/awzhui-11hn-solana-i411hn",
    operatorAddress: "AWZhUiQjrjtxL8MEMWsCFbMausFQKkdTnDsFW2i411hN",
    name: "MeshMap",
    shortName: "MeshMap",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "MeshMap: Solana validator commission and rank",
    description: "MeshMap is building an open 3D map of the world, and a Solana validator goes with it. See how you can help, and when the validator was offline.",
    paragraphs: [
      { text: "MeshMap is building a 3D map of the world that everyone may use. Games and glasses need such a map to put things in real places. Anyone can help and scan a place with a phone. MeshMap's website says that it also runs a Solana validator, and the validator's description, written in May 2024, asks people to support the map by staking." },
      { text: "To find it, the website tells you to search for the name. From 15 to 17 December 2026, the validator was offline for 52 hours without a break. Stake earns nothing while a validator is offline. Its share of the new SOL was 4% from 16 May to 28 November 2024 and 5% from 28 October 2025 to 11 January 2026. On 1 January 2027, it took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address ends in tmyLDR." },
    ],
    questions: [
      {
        question: "Do I need crypto to help with MeshMap's map?",
        answer: "No. Its website says that people who scan places can connect a wallet, but don't have to.",
      },
    ],
    links: [
      { lead: "What can go wrong: ", links: [{ href: "/staking-risks", text: "Can you lose crypto by staking?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/swiz7q-2cov-solana-cb2cov",
    operatorAddress: "SWiz7QwnYPm61pWWUUkMhj4r5pZLP1SvYibdHcB2cov",
    name: "Solana Wizard",
    shortName: "Solana Wizard",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Solana Wizard: Solana validator commission and rank",
    description: "Solana Wizard asks six questions and then suggests Solana validators that fit you. See how it picks them and what the validator of that name takes.",
    paragraphs: [
      { text: "Solana Wizard helps you choose a validator with six questions, such as what matters most to you: helping a good cause, keeping the network spread out, or the yield. Its website then suggests validators that fit. To be suggested, a validator needs at least 20,000 SOL of stake, it says. On the website itself, the service is called Validator Wizard." },
      { text: "In its description on Solana, written in December 2026, this validator says that it makes staking simpler with personal suggestions, and it links to the website. We couldn't confirm on the website that this validator is theirs. The homepage loads its address only as part of Stakewiz's list of all validators. Until 24 September 2026, it took nothing from the new SOL. On 1 January 2027, it took 5% of the new SOL and nothing from the tips that traders pay to go first. The vote address ends in 5dsWXU." },
    ],
    questions: [
      {
        question: "Can Solana Wizard suggest its own validator?",
        answer: "Its website doesn't say. Whoever suggests validators can also run one, so it's good to know who is behind a suggestion.",
      },
    ],
    links: [
      { lead: "Still comparing? ", links: [{ href: "/how-to-choose-a-validator", text: "How to choose a validator" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/bjvrws-mtca-solana-bumtca",
    operatorAddress: "BJvrWSfonXnS2Km8iA9KLY6D6vS3GcsaUwUNPFBumTca",
    name: "rossi-mainnet",
    shortName: "rossi-mainnet",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "rossi-mainnet: Solana validator commission and rank",
    description: "rossi-mainnet was set up with a free tool for Solana validators. See what that tool does, where its server is and how its commission went up.",
    paragraphs: [
      { text: "rossi-mainnet was set up with a free tool that others can use too. It's called sv-manager. It gets a computer ready for Solana, starts the validator and connects it to a page where you can watch it. In its description, written in November 2021, rossi-mainnet names that tool and calls itself Swiss made." },
      { text: "The description is our only source for who runs it: neither of the two websites it names opened on 1 January 2027. The code of the tool is still on GitHub. In the month from 6 December 2025, its share of the new SOL rose from nothing to 4%, in three steps, and on 22 June 2026 to 5%. From 24 August to 24 December 2026, it took 10% of the tips that traders pay to go first. On 1 January 2027, it took 5% of the new SOL and nothing from the tips. The vote address ends in 74SXm9." },
    ],
    questions: [
      {
        question: "Is the server of rossi-mainnet in Switzerland?",
        answer: "It doesn't look like it. On 1 January 2027, Stakewiz showed it in Frankfurt, in Germany. \"Swiss made\" is how the validator describes itself.",
      },
    ],
    links: [
      { lead: "New to this? ", links: [{ href: "/what-is-a-validator", text: "What is a validator?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/yied69-wjrv-solana-eswjrv",
    operatorAddress: "YieD69sfAEwVoBgyseAGVzVGUWXenSouEQPwPeSwjRv",
    name: "Yield Lab",
    shortName: "Yield Lab",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Yield Lab: Solana validator commission and rank",
    description: "Yield Lab makes a website with figures on DeFi pools and runs a Solana validator. See how we know that, how often it was offline and what it takes.",
    paragraphs: [
      { text: "Yield Lab collects figures on pools where people swap and lend tokens, on Ethereum, Arbitrum, Base and Solana, and puts them on one website. In the description of its validator on Solana, written in December 2026, it says that what it earns goes back into the website and into tools for the community." },
      { text: "We couldn't check that last part. But the validator is theirs: the website offers Yield Lab's own token for staked SOL, and on the network, all the SOL behind that token is staked with this one validator. Since 1 July 2026, the validator was offline 36 times, for more than three and a half days in all. The longest ones began on 23 November, for more than 15 hours, and on 14 and 23 December, for more than 25 hours each. Stake earns nothing while a validator is offline. It took 10% of the tips that traders pay to go first until 15 December 2026. On 1 January 2027, it took 5% of the new SOL and nothing from the tips. The vote address ends in SQ2v9g." },
    ],
    questions: [
      {
        question: "What is yldSOL?",
        answer: "Yield Lab's own token for staked SOL. The SOL behind it is staked with this validator. On the network, the token still has an older name, Defi Station Staked SOL. You can use it in other apps, and that adds risks that direct staking doesn't have.",
      },
    ],
    links: [
      { lead: "What can go wrong: ", links: [{ href: "/staking-risks", text: "Can you lose crypto by staking?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/5fbkkg-q2a5-solana-csq2a5",
    operatorAddress: "5FbKKGdEaFcxGxxaLKVvBes2JxiKbreh8w2ZpMcSQ2a5",
    name: "Table Rock Jungle Lodge",
    shortName: "Table Rock Jungle Lodge",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Table Rock Jungle Lodge: Solana validator commission and rank",
    description: "Table Rock Jungle Lodge is a small hotel in Belize, and a Solana validator has its name. See what the two have to do with each other.",
    paragraphs: [
      { text: "A jungle hotel in Belize has a namesake on Solana. Table Rock Jungle Lodge has ten cabins, an organic farm and a nature reserve of 200 acres on the Macal River. This validator carries its name and links to its website. In its description, written in March 2023, it uses the lodge's words about nature and the local community, and adds that it wants to help crypto grow." },
      { text: "We couldn't confirm on the lodge's website that this validator is theirs. So the description is the only source for the connection. Since 1 July 2026, the validator was offline 16 times, for about four hours in all, most of that on 8 July. Stake earns nothing while a validator is offline. On 28 October 2025, its share of the new SOL went from 7% to 5%. On 1 January 2027, it took 5% of the new SOL and 8% of the tips that traders pay to go first. The vote address ends in dZyHfW." },
    ],
    questions: [
      {
        question: "Does the validator's server stand in the jungle?",
        answer: "It doesn't look like it. On 1 January 2027, Stakewiz showed it in Manchester, in the United Kingdom.",
      },
    ],
    links: [
      { lead: "Start here: ", links: [{ href: "/what-is-staking", text: "What is staking?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/73hojl-v6bz-solana-sdv6bz",
    operatorAddress: "73hojLdq1vZDSxeVQEqVFJ4iwLngdvEJPEpEHkSdv6BZ",
    name: "SuperteamDE x Staking Facilities | Public Goods Validator",
    shortName: "SuperteamDE",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "SuperteamDE: Solana validator commission and rank",
    description: "SuperteamDE brings together people who build on Solana in Germany. See what this validator says it does for public projects and what it takes.",
    paragraphs: [
      { text: "SuperteamDE brings together people in Germany who build on Solana, with workshops, hackathons and meetings. This validator carries its name. In its description on Solana, written in November 2023, it says that the company Staking Facilities runs it, and that it exists to pay for projects that everyone can use." },
      { text: "It doesn't say which projects have received money, and we couldn't check that. SuperteamDE's website shows Staking Facilities as a partner, but we couldn't confirm there or on Staking Facilities' website that this validator is theirs. It got its first stake in February 2023, and we found no change in what it takes. On 1 January 2027, that was 5% of the new SOL and 8% of the tips that traders pay to go first. The vote address ends in zGT7RS." },
    ],
    questions: [
      {
        question: "What is a public goods validator?",
        answer: "One that says it uses what it earns for things everyone can use, such as free software or lessons. Nobody on the network checks that, so you can ask which projects got the money.",
      },
    ],
    links: [
      { lead: "New to this? ", links: [{ href: "/what-is-a-validator", text: "What is a validator?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/3dapk6-k8bv-solana-gyk8bv",
    operatorAddress: "3DaPk6TdeGnEBwTR8fEyZSLkdayk6vZXrqGZhAgYK8BV",
    name: "Stand With Ukraine | 0% Commission + MEV + Block Rewards 20%",
    shortName: "Stand With Ukraine",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Stand With Ukraine: Solana validator commission and rank",
    description: "Stand With Ukraine is a Solana validator that says it gives part of what it earns to rebuild Ukraine. See who runs it and what we could check.",
    paragraphs: [
      { text: "Stand With Ukraine wants to help rebuild the country. In its description on Solana, written in September 2026, it says that the part of its block rewards that it doesn't share goes to the recovery and reconstruction of Ukraine. It doesn't say who gets the money or how much, and we couldn't check it." },
      { text: "Swissstarnode runs this validator: the company's website links to exactly this vote address, which ends in KpwgKP. On 13 August 2026, the validator was offline for more than an hour. Stake earns nothing while a validator is offline. From 2 to 22 December 2025, it took 4% of the new SOL. On 1 January 2027, it took nothing. It took nothing from the tips that traders pay to go first either, but on that day it wasn't on Jito's list of validators that share them. The list last showed it a few days earlier." },
    ],
    questions: [
      {
        question: "How can I check whether a validator really donates?",
        answer: "Ask who received the money, and ask for the transaction. With an address, you can look up a payment on Solana yourself. Without one, you only have the validator's word.",
      },
    ],
    links: [
      { lead: "Still comparing? ", links: [{ href: "/how-to-choose-a-validator", text: "How to choose a validator" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/e99w1x-spsv-solana-ltspsv",
    operatorAddress: "E99w1XfS4UNM1xUKXWEuDmj8Mduy7u65jm2NCULTspSV",
    name: "Project Super",
    shortName: "Project Super",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Project Super: Solana validator commission and rank",
    description: "Project Super is a Solana validator that says it earns money for nonprofits. See how that should work, what we couldn't find and what it takes.",
    paragraphs: [
      { text: "Project Super wants a validator to do good. The idea on its website: a community puts its stake together, 20% of the validator's profits go to charity, and the owners of its NFTs and the people who stake should get a say in which one. In its description on Solana, written in February 2026, the validator says that its income goes to nonprofits." },
      { text: "The validator is theirs: the code of its staking page names exactly this vote address, which ends in evQ1SV. But we couldn't check where the money goes. Project Super promised a page where everyone can follow it, and we found no such page. Since 1 July 2026, the validator was offline 14 times, for more than 21 hours in all, almost 20 of them on 28 and 29 July. Stake earns nothing while a validator is offline. From 12 to 14 September 2025, it kept all of the tips that traders pay to go first. On 1 January 2027, it took 5% of the new SOL and nothing from the tips." },
    ],
    questions: [
      {
        question: "Has Project Super said which charities got money?",
        answer: "Not on its website, as far as we could see on 1 January 2027. The homepage has a figure for donations per year, but that's a projection and not a report of what was given.",
      },
    ],
    links: [
      { lead: "What can go wrong: ", links: [{ href: "/staking-risks", text: "Can you lose crypto by staking?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/axy3tc-dnj4-solana-9adnj4",
    operatorAddress: "axy3tCRL3wmFMVG4c69rYurcf4fXhBo2RcuBj9ADnJ4",
    name: "Somos Validator",
    shortName: "Somos Validator",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Somos Validator: Solana validator commission and rank",
    description: "Somos Validator belongs to Somos Axolotl, which helps a rare salamander from Mexico. See how we know that, and what the validator takes.",
    paragraphs: [
      { text: "Somos Validator puts a rare animal first. The axolotl is a salamander that lives in Lake Xochimilco in Mexico City and is threatened with extinction. Somos Axolotl, by its own account a charity registered in the United States, raises money with art shows and events for the people who protect it. On its support page, it says that it also accepts income from staking on Solana." },
      { text: "The same page links to Somos Axolotl's own token for staked SOL. On the network, all the SOL behind that token is staked with this one validator, and that's how we know the two belong together. How much money comes in this way, the page doesn't say. On 10 October 2026, the validator was offline for more than an hour. Stake earns nothing while a validator is offline. Until 24 December 2025, it took 10% of the tips that traders pay to go first. On 1 January 2027, it took 5% of the new SOL and nothing from the tips. The vote address ends in AcNYcF." },
    ],
    questions: [
      {
        question: "Can I help the axolotl without staking?",
        answer: "Yes. Somos Axolotl has a page for donations, and it holds events. You don't need this validator for that.",
      },
    ],
    links: [
      { lead: "Still comparing? ", links: [{ href: "/how-to-choose-a-validator", text: "How to choose a validator" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/abrexu-txyv-solana-hktxyv",
    operatorAddress: "AbRexuio5vSaVJTz9uNAvDwnCBwMy1LeEpizCyHKTxYV",
    name: "ABREU Foundation",
    shortName: "ABREU Foundation",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "ABREU Foundation: Solana validator commission and rank",
    description: "ABREU Foundation is a Solana validator that says it helps young people in Brazil. See what it says, what we couldn't check and what it takes.",
    paragraphs: [
      { text: "The ABREU Foundation says that it wants to open doors for young people in Brazil who have little. In its description on Solana, written in December 2026, the validator also says that the foundation keeps alive the memory of the person it's named after." },
      { text: "We couldn't check what the foundation does. The description names no website, only an account on X, and we couldn't read that without signing in. Since 1 July 2026, the validator was offline 39 times, for more than twelve hours in all. It was offline longest on 14 September, 27 November and 9 December, for more than two hours each time. Stake earns nothing while a validator is offline. Until 13 April 2026, it took 10% of the tips that traders pay to go first. On 1 January 2027, it took 5% of the new SOL and nothing from the tips. The vote address ends in oTJLae." },
    ],
    questions: [
      {
        question: "Is the ABREU Foundation a registered charity?",
        answer: "We don't know. The description doesn't name a country of registration, a number or a website where you could look it up.",
      },
    ],
    links: [
      { lead: "What can go wrong: ", links: [{ href: "/staking-risks", text: "Can you lose crypto by staking?" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
];
