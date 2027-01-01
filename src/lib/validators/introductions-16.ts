/**
 * The sixteenth list of validator introductions: eighteen more for Solana,
 * approved by the project owner (2027-01-01). The rules, and what each field means, are in
 * `introductions.ts`, which joins the lists. Import them from there.
 */

import type { ValidatorIntroductionEntry } from "@/lib/validators/introductions";

export const VALIDATOR_INTRODUCTIONS_16: readonly ValidatorIntroductionEntry[] = [
  {
    path: "/v/fdzip8-fbyg-solana-rbfbyg",
    operatorAddress: "fdzip81euDS8jEZHx5H1mn27zGVMLzkgpQuzYRBfBYG",
    name: "fd1.zip 📦",
    shortName: "fd1.zip",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "fd1.zip: Solana validator commission and rank",
    description: "A security researcher runs fd1.zip and is writing guides that help other validators protect their keys. See how far they are and what it takes.",
    paragraphs: [
      { text: "What should a validator do when one of its keys leaks? The security researcher behind fd1.zip is writing a series of guides for other operators about questions like that. They'll be open to everyone. On 1 January 2027, all eleven were still marked \"coming soon\"." },
      { text: "The website says the commission hasn't changed since the start in 2025. That's true for the new SOL, but not for the tips that traders pay to go first: in November 2025, fd1.zip doubled its share of them, from 5% to 10%. It now promises to announce any change about five days ahead. On 1 January 2027, it took 5% of the new SOL and 10% of the tips. The vote address on its site ends in DvJtfm." },
    ],
    questions: [
      {
        question: "What is Firedancer?",
        answer: "It's a program for running a Solana validator, written from scratch by a second team. fd1.zip uses it. If validators don't all run the same program, a bug in one of them is less likely to stop the whole network.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/qzmh9g-qrbp-solana-xdqrbp",
    operatorAddress: "qZMH9GWnnBkx7aM1h98iKSv2Lz5N78nwNSocAxDQrbP",
    name: "Spectrum Staking",
    shortName: "Spectrum Staking",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Spectrum Staking: Solana validator commission and rank",
    description: "Spectrum Staking names the company behind its validator and links to places where you can check its claims. See where it runs and what it takes.",
    paragraphs: [
      { text: "Spectrum Staking has a fact sheet about its Solana validator. It says when it was last checked and links to four other websites where you can compare the facts. It also names the company behind it, in Kraków, with its number in Poland's company register." },
      { text: "The validator runs on Spectrum's own computer in a data center in Slovakia. The team started in 2021 and also has validators on NEAR and Monad. On 1 January 2027, this one took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in aHwFtQ." },
    ],
    questions: [
      {
        question: "Could the commission change?",
        answer: "Yes, and the fact sheet says so. The share of the tips has moved both ways before: up from 8% to 10% in March 2024, then down to 5% in October 2024 and to 0% in November 2024.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/lunaow-c57c-solana-rqc57c",
    operatorAddress: "LunaowJnt875WWoqDkhHhE93SNYHa6tfFNVn1rqc57c",
    name: "LunaNova",
    shortName: "LunaNova",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "LunaNova: Solana validator commission and rank",
    description: "LunaNova says it gives a tenth of its Solana profits to charity, with a focus on the illness ME. See who runs it and what it takes from rewards.",
    paragraphs: [
      { text: "LunaNova says that 10% of the profit from this validator goes to charity. Its website names the cause: research into ME, a serious illness that it says affects about 250,000 people in the UK. We didn't find any figures there on how much has been given so far." },
      { text: "It has been around for longer than Solana's main network: it took part in the tests in 2019. Cube3 Technologies, a British company that builds its own servers, is behind it. On 1 January 2027, the validator took 5% of the new SOL and 10% of the tips that traders pay to go first. The vote address on its site ends in tMLXdK." },
    ],
    questions: [
      {
        question: "Does the donation make my rewards smaller?",
        answer: "No. It comes out of LunaNova's own profit. What you pay is the commission, whether it gives anything away or not.",
      },
    ],
    links: [
      { lead: "Also listed under this name: LunaNova on ", links: [{ href: "/v/lunanova-near-1near", text: "NEAR" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/gwhh8c-bvji-solana-5tbvji",
    operatorAddress: "GwHH8ciFhR8vejWCqmg8FWZUCNtubPY2esALvy5tBvji",
    name: "ART3MIS.CLOUD ☘",
    shortName: "ART3MIS.CLOUD",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "ART3MIS.CLOUD: Solana validator commission and rank",
    description: "ART3MIS.CLOUD made a free, open map of Solana's validators and shows how to check its own figures. See how it works and what it takes.",
    paragraphs: [
      { text: "How many of Solana's validators sit in the same building, or rent from the same company? Big Brother, a free website by ART3MIS.CLOUD, shows you. You can look up a validator, a provider or a stake pool, without signing in." },
      { text: "The team is strict about proof. It publishes the record of its own validator along with the commands to work the figures out again from the blockchain. Since Solana changed how validators vote in October 2026, it has stopped giving a performance figure, even for itself, until there's one that anyone can check. On 1 January 2027, it took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in yPMhCD." },
    ],
    questions: [
      {
        question: "Why does it matter where validators are?",
        answer: "If many of them depend on one building or one provider, a single failure can stop them all at once. The more spread out they are, the harder it is to bring the network down.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/5pzvwj-ycnt-solana-m3ycnt",
    operatorAddress: "5pZvwjSpGYCxpJeySwSbSAji7kZe4YntL7rQvXM3YcNT",
    name: "Solstice",
    shortName: "Solstice",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Solstice: Solana validator commission and rank",
    description: "Solstice advises its own stakers to spread their stake over several validators. Its own pages disagree about the commission, so see what it really takes.",
    paragraphs: [
      { text: "Solstice gives its own stakers unusual advice: don't put everything with us. It encourages them to spread their stake over several validators and companies, because that makes networks stronger. It's a Swiss company that has worked on staking since 2019." },
      { text: "Its homepage still promises \"zero commission\", but the staking page that its button opens says 5%. The staking page is right: on 1 January 2027, the validator took 5% of the new SOL, and also 10% of the tips that traders pay to go first. From July to December 2026, it was offline for more than 11 hours in all, mostly in short pieces. The longest was more than two and a half hours, on 22 July. The website gives its identity address, ending in M3YcNT. The vote address ends in 1Hsrxb." },
    ],
    questions: [
      {
        question: "Was the commission ever zero?",
        answer: "Yes, for the new SOL. Solstice took nothing from it from July 2025 until the end of March 2026. Since then, it has taken 5%.",
      },
      {
        question: "Can I avoid the commission with solSOL?",
        answer: "No. solSOL is Solstice's token for staked SOL, and its website says the same validator is behind it. What's different is that you hold a token instead of a stake account of your own.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/4xspxd-wwny-solana-jmwwny",
    operatorAddress: "4XspXDcJy3DWZsVdaXrt8pE1xhcLpXDKkhj9XyjmWWNy",
    name: "Ubik Capital - 0% Fee, MEV",
    shortName: "Ubik Capital",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Ubik Capital: Solana validator commission and rank",
    description: "Ubik Capital tried the Solana phone and wrote down how to stake with it, step by step. See what else it explains and what its validator takes.",
    paragraphs: [
      { text: "Solana has its own phone, the Seeker, and Ubik Capital wrote a guide to staking with it, step by step. Two videos show the same for the Phantom wallet and for a Ledger, a device that keeps your keys offline. You won't find a promised rate on its Solana page: Ubik says it gives none, because the rate changes every epoch." },
      { text: "Before you stake, read its terms. Ubik says you accept them by staking with it. On 1 January 2027, the validator took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in owN5rk." },
    ],
    questions: [
      {
        question: "Has it always been free?",
        answer: "No. Until June 2024, Ubik took 5% of the new SOL, and until July 2024, 5% of the tips.",
      },
    ],
    links: [
      { lead: "Also listed under this name: Ubik Capital on ", links: [{ href: "/v/ubik-capital-cryptoorgchain-03ffcj", text: "Cronos POS" }, { href: "/v/ubik-capital-cosmos-klue8s", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/h3zxae-1nch-solana-kb1nch",
    operatorAddress: "h3ZXAE168mNxsszYYrUfkMVSCWx6DU2Uvrx97Kb1Nch",
    name: "Validation Cloud",
    shortName: "Validation Cloud",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Validation Cloud: Solana validator commission and rank",
    description: "Validation Cloud makes a podcast in which people who lead blockchain projects explain their work. See who asks the questions and what it takes.",
    paragraphs: [
      { text: "Want to hear from the people who build blockchains? Validation Cloud makes High Stakes, a podcast with guests such as the heads of Stellar, Obol and the dYdX Foundation. One of the company's founders asks the questions. You can listen on YouTube and Spotify." },
      { text: "The company mostly works for businesses: it connects their apps to blockchains and offers staking on more than ten networks. On Solana, anyone can stake with it. On 1 January 2027, the validator took 5% of the new SOL and 10% of the tips that traders pay to go first. The vote address on its site ends in HtahSf." },
    ],
    questions: [
      {
        question: "Has the commission changed before?",
        answer: "Yes, in March 2025, and in both directions. Its share of the new SOL went down from 7% to 5%, and its share of the tips went up from 7% to 10%.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/7mtjmt-hfge-solana-nxhfge",
    operatorAddress: "7MTjmteQHhthwwTZhUzsc2dP4NBvGNRqj8jzdqNxHFGE",
    name: "WEB34EVER ∞ POSTHUMAN",
    shortName: "WEB34EVER",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "WEB34EVER: Solana validator commission and rank",
    description: "WEB34EVER wrote a plain guide to what can go wrong when you stake SOL. See what its website says about the commission, and what the network says.",
    paragraphs: [
      { text: "Fake websites and stolen recovery phrases are the big dangers, not the staking itself: that's what WEB34EVER tells people in its guide to what can go wrong. It also asks you to check its own figures on Stakewiz instead of taking its word for it." },
      { text: "Do that with the commission. On 1 January 2027, its website still said 0% in several places, but on the network, it took 5% of the new SOL and 10% of the tips that traders pay to go first. It had raised both since September 2026, and the rates have gone up and down before. In 2024, it kept all of the tips for five months. The operator started in 2018 and works with POSTHUMAN, another validator team. At the start of July 2026, the validator was offline for an hour and three quarters. The vote address on its site ends in SwVcgB." },
    ],
    questions: [
      {
        question: "How often has the commission changed?",
        answer: "Four times in 2026 alone, counting only the share of the new SOL: down to 0% in February, up to 5% in April, down to 0% in June and up to 5% in September.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/bbva1h-pz9j-solana-6tpz9j",
    operatorAddress: "BBva1HAjEbT82VHador3jAhQb2NcgwzWNtMDYJ6tpz9J",
    name: "Xandeum Labs low fee + MEV = 🔥APY %",
    shortName: "Xandeum Labs",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Xandeum Labs: Solana validator commission and rank",
    description: "Xandeum gives Solana apps a place to keep large files. See how that works, who runs this validator and what it takes from rewards.",
    paragraphs: [
      { text: "Solana is quick, but it wasn't made for large files. Xandeum makes storage for it: special computers keep the data, and validators check that it's still there. In April 2026, Xandeum reported that this had started on Solana's main network, and that apps pay a fee when they save or read data." },
      { text: "The validator's website belongs to Xandeum Ventures, a company that works for the project. From April to August 2024, it kept all of the tips that traders pay to go first, and then 10% until July 2026. On 1 January 2027, it took 5% of the new SOL and nothing from the tips. We didn't see the vote address on its website. It ends in bMoeWP." },
    ],
    questions: [
      {
        question: "Do I need Xandeum's own token to stake here?",
        answer: "No. You stake SOL. XAND is the project's own token, and it's something separate.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/ha1iad-qjju-solana-cjqjju",
    operatorAddress: "Ha1iade1AH3B12K9SccfWoPdFtQKKQsj2ZyWwxcjqJJU",
    name: "Ha1iad3",
    shortName: "Ha1iad3",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Ha1iad3: Solana validator commission and rank",
    description: "Ha1iad3 calls itself a validator of Turbin3, a school that teaches people to build on Solana. See what the school does and what the validator takes.",
    paragraphs: [
      { text: "Ha1iad3 asks you to stake with it so that good lessons and research about Solana stay free. It calls itself a Turbin3 validator. Turbin3 is a school where people learn to write programs for Solana: six weeks with live classes, help from teachers, and a project of your own at the end." },
      { text: "Its website doesn't say how much of the validator's income goes to the school. On 1 January 2027, the validator took 5% of the new SOL and 10% of the tips that traders pay to go first. The website shows only the start of its identity address, Ha1iade1. The vote address ends in KYRPDQ." },
    ],
    questions: [
      {
        question: "Do I have to stake here to take a course?",
        answer: "The school's page on its program doesn't ask for that. You apply there. On 1 January 2027, it was taking applications for the first months of the year.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/fntpsu-fnrl-solana-yufnrl",
    operatorAddress: "FNTPSUuRpDoJx1hwFmB5ncNLLMX42aE83P4hsFYUfNRL",
    name: "Nodz",
    shortName: "Nodz",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Nodz: Solana validator commission and rank",
    description: "Nodz publishes monthly reports about its validators and explains who holds the keys when you stake. See who runs it and what it takes.",
    paragraphs: [
      { text: "On the first day of 2027, Nodz had already published what its validators did in December. There's been such a report for every month since October 2026. The latest covers eight networks and says how much was staked, what the validators earned and how well they took part." },
      { text: "Another article explains who can move your coins when you stake: with Nodz, only you. The operator is a company in Luxembourg, Nodz S.A.R.L. On 1 January 2027, its Solana validator took nothing from the new SOL and 7% of the tips that traders pay to go first. It was offline twice in the second half of 2026: for more than two and a half hours on 20 September, and for a bit more than an hour on 3 October. The vote address on its site ends in Q1iRQc." },
    ],
    questions: [
      {
        question: "Was it always 0% on the new SOL?",
        answer: "No. Until June 2026, Nodz took 5%. Solana lets every validator change its commission at any time.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/6tkkqq-e1ea-solana-yme1ea",
    operatorAddress: "6TkKqq15wXjqEjNg9zqTKADwuVATR9dW3rkNnsYme1ea",
    name: "melea 🚀 SOL 🤑2K",
    shortName: "melea",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "melea: Solana validator commission and rank",
    description: "melea has run validators since 2017 and also sets up Solana validators for others. See when it kept all of the tips and what it takes today.",
    paragraphs: [
      { text: "Would you like your own Solana validator, but not the work? melea sets one up and keeps it running for you. It has run validators since 2017, by its own account, and is based in Switzerland. People who stake with it can collect loyalty points, called Melepoints." },
      { text: "Twice, melea kept all of the tips that traders pay to go first: from the end of March to the start of August 2023, and for most of 2025. Its website calls the risks of staking with it \"practically zero\", but adds that each network has risks of its own. On 1 January 2027, it took nothing from the new SOL and nothing from the tips. The vote address on its site ends in kPme1e." },
    ],
    questions: [
      {
        question: "What are Melepoints worth?",
        answer: "melea's website gives only this answer: one Melepoint is one Melepoint. It calls them loyalty points and doesn't say what you can get for them.",
      },
    ],
    links: [
      { lead: "Also listed under this name: melea on ", links: [{ href: "/v/no-fee-to-2025-💸-melea-xyz-cosmos-6la9wc", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/6k1ykm-jycb-solana-l9jycb",
    operatorAddress: "6k1YkmTKwPRUhChnxA9ryJmbtuQMbro4xFTL6mL9jycB",
    name: "Sign Labs 🤟",
    shortName: "Sign Labs",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Sign Labs: Solana validator commission and rank",
    description: "Sign Labs took its logo from American Sign Language and is open about a project that didn't work out. See what it was and what the validator takes.",
    paragraphs: [
      { text: "The logo of Sign Labs shows the letter S in American Sign Language, as a nod to Solana. The team also runs a computer on Solana's test network, to help the people who write the network's software." },
      { text: "It's open about what didn't work. Few people used lpSOL, its token for staked SOL, so Sign Labs gave the project up. The token still works, but the team itself says you'd get a better rate when you swap a more common one. On 1 January 2027, the validator took nothing from the new SOL and nothing from the tips that traders pay to go first. The vote address on its page ends in w7JwGR." },
    ],
    questions: [
      {
        question: "How did the commission get to zero?",
        answer: "Step by step. In June 2024, Sign Labs still took 7% of the new SOL. That share went down to zero by December 2024, with one rise on the way, from 5% to 6% in July. Its share of the tips was 7% in August 2024 and reached zero in February 2025.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/hvxxmn-tlrg-solana-aktlrg",
    operatorAddress: "HVXXmNKkmDZbZwj74iL2Y9Wu4SyrchBoxAfFYVAktLrG",
    name: "fat tails lab",
    shortName: "fat tails lab",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "fat tails lab: Solana validator commission and rank",
    description: "fat tails lab keeps a spare server in another region in case the first one fails. See how long it has been around and what it takes from rewards.",
    paragraphs: [
      { text: "If the server of fat tails lab breaks down, a spare one in another region is meant to take over within seconds. The operator says it uses the same switch for updates, so the validator doesn't have to stop for them. It has been on Solana since 2021." },
      { text: "It says it runs a changed version of the validator software, to vote better and fill its blocks better. We didn't find a description of the changes on its website. Its share of the tips that traders pay to go first has moved: it was 9% in August 2023, fell to zero in steps by the end of March 2025, and was 10% in July and August 2025. On 1 January 2027, it took nothing from the new SOL and nothing from the tips. The vote address on its site ends in EpJ8h7." },
    ],
    questions: [
      {
        question: "Can I stake here through a stake pool?",
        answer: "Yes. Its website names two pools where you can choose the validator yourself, SolBlaze and JPool. You then hold the pool's token instead of a stake account of your own.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/e9hd3i-uhmo-solana-e5uhmo",
    operatorAddress: "E9hD3ikumJx1GVswDjnpCt6Uu4WG5mz1PDWCqdE5uhmo",
    name: "cp0x_by_STAKRspace",
    shortName: "cp0x_by_STAKRspace",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "cp0x_by_STAKRspace: Solana validator commission and rank",
    description: "STAKR.space gives developers free test coins for Solana and has a validator of its own. See what the coins are for and what the validator takes.",
    paragraphs: [
      { text: "If you build an app for Solana, you can get free coins for testing from STAKR.space, the team behind this validator: 0.1 test SOL a day for each address. The coins have no value. They let you try things out without spending real SOL." },
      { text: "From February to August 2024, the validator kept all of the tips that traders pay to go first. Since June 2025, its commission has changed six times, down and up. On 1 January 2027, it took 5% of the new SOL and nothing from the tips. The team also has a token for staked SOL, stakrSOL, which isn't the same as staking here directly. The vote address on its site ends in iAvWeA." },
    ],
    questions: [
      {
        question: "Is its loop calculator something for beginners?",
        answer: "No. It's for people who borrow SOL against SOL they've already staked, and do it again with what they borrowed. If the rates move against you, you can lose part of your deposit.",
      },
    ],
    links: [
      { lead: "Also listed under this name: cp0x_by_STAKRspace on ", links: [{ href: "/v/cp0x_by_stakrspace-cosmos-wq0s56", text: "Cosmos Hub" }] },
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/mastwe-zn1g-solana-rgzn1g",
    operatorAddress: "mastWEbKEMjvBCd1uaUBpNjWcfSPhXMWnH9tTrgzn1g",
    name: "MAS DeFi",
    shortName: "MAS DeFi",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "MAS DeFi: Solana validator commission and rank",
    description: "MAS DeFi has a free page that shows when any Solana validator gets to make blocks. See how to use it and what its own validator takes.",
    paragraphs: [
      { text: "Is your validator up next? Solana's validators take turns making blocks, and MAS DeFi has a free page that shows the turns of every one of them. Type in a name and you see when its next turn comes, and how many it has in the current epoch." },
      { text: "Its own commission has moved often. Since April 2025, it has raised or lowered its share of the tips that traders pay to go first four times, and its share of the new SOL three times. On 1 January 2027, it took 5% of the new SOL and nothing from the tips. From July to December 2026, it was offline for more than two and a half hours in all, mostly in short pieces. The longest was a bit more than an hour, on 2 July. The vote address on its site ends in VzpSYR." },
    ],
    questions: [
      {
        question: "Are more turns better for me?",
        answer: "Not by themselves. More turns mean more blocks, and tips come from blocks. But a validator gets more turns because more SOL is staked with it, so the tips are also shared among more SOL.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/7d7x84-8ovi-solana-py8ovi",
    operatorAddress: "7d7x84jiVtqpz9NK88ocLmu4L15uhdnzMEDmo8Py8oVi",
    name: "Validatize Validator",
    shortName: "Validatize",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Validatize: Solana validator commission and rank",
    description: "Validatize lists what can go wrong before you stake, and writes for stakers. See how long its validator was offline from July to December 2026.",
    paragraphs: [
      { text: "Before you stake, Validatize tells you what can go wrong: lost keys, waiting times, mistakes by the validator, and more. It has a page about that, and a blog for people who already stake. One article explains how to split a stake account or put two together, and why you might want to." },
      { text: "From July to December 2026, its own Solana validator was offline for about 39 hours in all. The longest times were six and a half hours on 25 August, almost 14 hours from 26 to 27 August and 13 hours on 16 September. Stake earns nothing while a validator is offline. Its website doesn't say who the people behind it are. On 1 January 2027, it took 5% of the new SOL and nothing from the tips that traders pay to go first. The vote address on its site ends in rotjQU." },
    ],
    questions: [
      {
        question: "Why would I split a stake account?",
        answer: "Each stake account can be with only one validator. If you split it, you can move one part to another validator, or unstake it, and leave the rest where it is.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
  {
    path: "/v/6gnbme-s6hu-solana-6ws6hu",
    operatorAddress: "6gnbmed7kzwQVQ7ghsjgEuCoYmGeWciV2qCwni6WS6HU",
    name: "Capital Alliance 🔥",
    shortName: "Capital Alliance",
    written: "1 January 2027",
    changed: "2027-01-01",
    title: "Capital Alliance: Solana validator commission and rank",
    description: "Capital Alliance explains staking SOL to beginners in ten guides. See what they say about risks and what the validator takes from rewards.",
    paragraphs: [
      { text: "Capital Alliance has ten guides for people who are new to staking SOL, from the first step to getting your SOL back. One of them is about risks. It says that Solana doesn't take away your stake when a validator goes offline, but that this isn't the same as having no risk." },
      { text: "If you stake here, you can look up your stake on its website by typing in your wallet's address, without connecting the wallet. From April 2024 to October 2025, Capital Alliance kept 10% of the tips that traders pay to go first. On 1 January 2027, it took nothing from the new SOL and nothing from the tips. The vote address on its site ends in MT1cG3." },
    ],
    questions: [
      {
        question: "In which languages can I read the website?",
        answer: "On 1 January 2027, you could choose between English, Portuguese, Spanish, German and Russian.",
      },
    ],
    links: [
      { links: [{ href: "/explore/validators?chain=solana", text: "All Solana validators" }] },
      { links: [{ href: "/staking/solana", text: "Staking on Solana, and the two commissions" }] },
    ],
  },
];
