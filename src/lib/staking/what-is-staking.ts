/**
 * The words of /what-is-staking, and nothing else: what staking is, where the
 * rewards come from, what can go wrong and how long the wait is. Fixed text,
 * approved by the project owner; nothing is read live.
 *
 * RE-CHECK every month, with lib/staking/chain-pages and
 * lib/staking/unstaking-times: the waits, Cosmos Hub's 5 and 0.01 percent,
 * which networks take nothing from stakers, NEAR's 100 percent and Polkadot's
 * 84 days. Every three months: where rewards come from, the answer about
 * Ethereum, and the sources. The dates in the text move only when what they
 * stand beside has been read again.
 */

import type { LongPage } from "@/lib/long-page";

export const WHAT_IS_STAKING_PATH = "/what-is-staking";

/** The search title. The page's own heading is shorter. */
export const WHAT_IS_STAKING_TITLE = "What Is Staking in Crypto? A Plain Guide for Beginners";

export const WHAT_IS_STAKING_DESCRIPTION =
  "Staking means locking up coins to help run a crypto network. See how it works, where rewards come from, what can go wrong and how long you wait.";

export const WHAT_IS_STAKING: LongPage = {
  path: WHAT_IS_STAKING_PATH,
  crumb: "What is staking?",
  heading: "What is staking? A plain guide for beginners",
  intro: ["Staking means locking up crypto coins to help run a blockchain network, usually by backing somebody who does the technical work. In return, the network may pay you rewards, most often in the same coin. Rewards are not guaranteed, you often have to wait to get your coins back, and on some networks you can lose part of them."],
  introMore: [
    ["This guide explains how. It does not tell you whether to stake."],
  ],
  sections: [
    {
      heading: "What does staking mean in crypto?",
      blocks: [
        { kind: "p", text: ["A ", { strong: "blockchain" }, " is a shared record of who sent what to whom. Many computers keep it, instead of one bank. Somebody has to check each new entry. On many blockchains, that is where staking comes in."] },
        {
          kind: "list",
          items: [
            ["A ", { strong: "validator" }, " is a computer, and the person or company running it, that checks new entries and adds them to the record. More: ", { label: "what is a validator?", href: "/what-is-a-validator" }],
            ["Your ", { strong: "stake" }, " is the coins you lock up."],
            [{ strong: "Delegating" }, " means putting your stake behind a validator that somebody else runs. That is the kind of staking this guide is about."],
          ],
        },
        { kind: "p", text: ["Think of the deposit you leave when you hire a machine. You put down something of value, and you can lose some of it if things go wrong."] },
        { kind: "p", text: ["The comparison stops being true in three places:"] },
        {
          kind: "list",
          items: [
            ["You usually put your coins behind somebody else's work. On some networks, their mistake can cost you coins. On others, it only costs you rewards."],
            ["A deposit usually pays you nothing. Staking may pay rewards."],
            ["A deposit is a fixed sum of money. What a coin is worth changes all the time."],
          ],
        },
      ],
    },
    {
      heading: "How does staking work, step by step?",
      blocks: [
        {
          kind: "list",
          ordered: true,
          items: [
            [{ strong: "You have the network's own coin." }, " For example, ATOM on Cosmos Hub or DOT on Polkadot. You keep it in a ", { strong: "wallet" }, ", an app or device that holds the secret keys to your coins."],
            [{ strong: "You pick a validator." }, " On many networks you can split your coins between several. On Polkadot you name several, and the network picks which one your coins back."],
            [{ strong: "You approve the staking in your wallet." }, " There is usually a small fee for using the network."],
            [{ strong: "Your coins are locked." }, " With ordinary staking, you can't send or sell them until you unstake and any wait is over."],
            [{ strong: "The validator works, and the network may pay." }, " On most networks the validator keeps a share of the rewards, called ", { strong: "commission" }, ". On some networks your part is added to your stake, as on NEAR with the standard setup. On others, such as Cosmos Hub, you claim it yourself. On Polkadot, somebody has to start the payment, often the validator. Rewards that nobody pays out within about 84 days are lost, sometimes sooner."],
            [{ strong: "You ask to stop." }, " This is called ", { strong: "unstaking" }, ". Many networks then make you wait. On some, such as NEAR, Polkadot and Solana, you must then withdraw the coins yourself. Until you do, they earn nothing."],
          ],
        },
        { kind: "p", text: ["An exchange, a company where people buy and keep crypto, may offer to do this for you. Then the exchange holds the keys, and its own rules apply too."] },
      ],
    },
    {
      heading: "Why do networks use staking?",
      blocks: [
        { kind: "p", text: ["A network without an owner needs a way to stop cheats. Two ways are well known."] },
        { kind: "p", text: [{ strong: "Mining" }, ", also called ", { strong: "proof of work" }, ", is how Bitcoin does it. Computers race to solve a puzzle, which takes special machines and a lot of computing power. The winner adds the next batch of entries, called a ", { strong: "block" }, "."] },
        { kind: "p", text: [{ strong: "Proof of stake" }, " uses locked coins instead of a race. Validators with more coins behind them usually get more of the work. On many networks, a validator that cheats can lose coins. Ethereum changed from mining to proof of stake in 2022."] },
      ],
    },
    {
      heading: "Where do staking rewards come from?",
      blocks: [
        { kind: "p", text: ["There are two main sources: ", { strong: "new coins" }, " that the network creates, and ", { strong: "fees" }, " that people pay to use it. The mix differs (read on 26 December 2026):"] },
        {
          kind: "list",
          items: [
            [{ strong: "Cosmos Hub:" }, " new coins and fees."],
            [{ strong: "NEAR:" }, " new coins. The fees do not go to validators or stakers."],
            [{ strong: "Osmosis:" }, " fees and other income of the network. It no longer creates new coins."],
          ],
        },
        { kind: "p", text: ["New coins are not free money. Unless as many coins are destroyed, they make every existing coin a smaller part of the whole. People call this ", { strong: "dilution" }, ", or watering down. An example with made-up numbers:"] },
        {
          kind: "list",
          items: [
            ["A network has 1,000 coins and you hold 10. That is 1 in every 100."],
            ["The network creates 100 more. If you get none of them, you hold 10 out of 1,100. That is a smaller part."],
            ["If you stake and receive 1 of them, you hold 11 out of 1,100. More coins, same part as before."],
          ],
        },
        { kind: "p", text: ["So part of a reward paid in new coins only makes up for the watering down. A big number alone does not tell you that you are better off."] },
      ],
    },
    {
      heading: "Is staking safe? What can go wrong",
      blocks: [
        { kind: "p", text: ["No staking is free of risk. The main ones:"] },
        {
          kind: "list",
          items: [
            [{ strong: "The coin loses value." }, " This can happen quickly, even while your coins are locked."],
            [{ strong: "The network takes a penalty." }, " This is called ", { strong: "slashing" }, ". On Cosmos Hub, if your validator approves two conflicting blocks, 5 percent of everything staked with it is destroyed, your share included. If it is offline for too long, 0.01 percent is taken. Other networks have other amounts. On NEAR, Polkadot and Solana, nothing is taken today from people who stake behind somebody else's validator. (Read on 26 December 2026.) Such rules can change."],
            [{ strong: "You earn nothing." }, " If your validator goes offline, or drops out of the limited group that is allowed to work, rewards can stop. A validator can also raise its commission. On NEAR it can go up to 100 percent, which leaves you nothing."],
            [{ strong: "You lose your keys, or somebody steals them." }, " Your ", { strong: "recovery phrase" }, " is a list of words that can rebuild your wallet. Whoever has it can take your coins. Never tell it to anyone. Staking never needs it. Enter it only in your own wallet, when you restore it, and get that wallet only from its maker's own site."],
            [{ strong: "It is a scam." }, " The US Federal Trade Commission is blunt: if somebody promises that you will make a profit, it is a scam."],
          ],
        },
        { kind: "p", text: ["See the ", { label: "staking risks", href: "/staking-risks" }, " network by network, and ", { label: "how to choose a validator", href: "/how-to-choose-a-validator" }, "."] },
      ],
    },
    {
      heading: "How long does it take to get your coins back?",
      blocks: [
        { kind: "p", text: ["It depends on the network. Some examples, read on 26 December 2026:"] },
        {
          kind: "table",
          head: ["Network", "Wait after you unstake"],
          rows: [
            ["NEAR", "About a day"],
            ["Polkadot", "1 to 2 days"],
            ["Osmosis", "14 days"],
            ["Cosmos Hub", "21 days"],
            ["Cronos POS", "28 days. If you chose to lock your coins for longer, 1, 2 or 4 years come first"],
          ],
        },
        { kind: "p", text: ["During the wait, the coins usually earn nothing and you can't sell them. On some networks, such as Cosmos Hub, a penalty for something your validator did earlier can still reach them. See ", { label: "unstaking times", href: "/unstaking-times" }, " for more networks."] },
        { kind: "p", text: ["Some services stake your coins and give you another coin that stands for them. You can sell that coin without waiting. This is called ", { strong: "liquid staking" }, ", and it adds risks to the normal ones: the other coin can be worth less than the coins behind it, and a fault in the service's program can cost you coins."] },
      ],
    },
    {
      heading: "What do you keep control of?",
      blocks: [
        { kind: "p", text: ["If you stake from your own wallet, you keep your keys. You choose the validator and decide when to ask for your coins back. On some networks, such as Osmosis, you can also vote on changes to the rules. What you give up for a while is the freedom to move the coins."] },
        { kind: "p", text: ["Where the coins sit differs. On Osmosis, a validator can never spend the coins you stake with it. On NEAR, your coins go into the validator's contract, a small program on the network. NEAR's standard contract does not let its owner take out other people's coins. A contract written by somebody else may have other rules."] },
      ],
    },
    {
      heading: "Is staking like a savings account?",
      blocks: [
        { kind: "p", text: ["No. Both can pay you something over time, but the rest is different."] },
        {
          kind: "table",
          head: ["", "Savings account", "Staking"],
          rows: [
            ["Who owes you the money?", "A bank", "From your own wallet: nobody, the network follows its rules. Through an exchange: the exchange"],
            ["What do you hold?", "Ordinary money", "A coin whose value can change by the hour"],
            ["Is it insured?", "Often, up to a limit, for example at insured US banks", "Not by the US insurance that covers bank accounts. Elsewhere, check the rules"],
          ],
        },
      ],
    },
    {
      heading: "Common mix-ups",
      blocks: [
        {
          kind: "list",
          items: [
            [{ strong: "\"Staking is mining.\"" }, " Mining uses computing power, staking uses locked coins."],
            [{ strong: "\"The biggest validator is the best one.\"" }, " Size only shows how many coins are behind it."],
            [{ strong: "\"Commission is taken from my coins.\"" }, " It is a share of the rewards, not of your stake."],
          ],
        },
      ],
    },
  ],
  questionsHeading: "Short questions",
  questions: [
    {
      question: "Can every coin be staked?",
      answer: "No. Only networks that use some form of proof of stake have staking of their own. Bitcoin runs on mining, so it has none. Some services lock bitcoin to help secure other networks and call that \"Bitcoin staking\". Ask who holds the coins, who can take them, and how you get them back.",
    },
    {
      question: "Can I lose all my coins?",
      answer: "It depends on the network. On Cosmos Hub, the largest single penalty is the 5 percent named above. On Ethereum, a validator can lose its whole stake in the worst case, when many validators break the rules at about the same time. One case alone costs much less. On any network, a stolen recovery phrase can cost you everything.",
    },
    {
      question: "Where can I read about one network?",
      answer: ["In our guides for ", { label: "Cosmos Hub", href: "/staking/cosmos" }, ", ", { label: "Osmosis", href: "/staking/osmosis" }, ", ", { label: "Akash", href: "/staking/akash" }, ", ", { label: "Injective", href: "/staking/injective" }, ", ", { label: "Cronos POS", href: "/staking/cronos-pos" }, ", ", { label: "Polkadot", href: "/staking/polkadot" }, ", ", { label: "NEAR", href: "/staking/near" }, " and ", { label: "Solana", href: "/staking/solana" }, "."],
    },
  ],
  note: "This is information, not advice.",
  // The last question links to the guide for each network, so there is no "Where to go next".
  next: [],
  sources: {
    heading: "Sources",
    blocks: [
      { kind: "p", text: ["Read on 25 and 26 December 2026."] },
      {
        kind: "list",
        items: [
          ["Ethereum: ", { label: "proof of stake", href: "https://ethereum.org/developers/docs/consensus-mechanisms/pos/" }, ", ", { label: "penalties", href: "https://ethereum.org/developers/docs/consensus-mechanisms/pos/rewards-and-penalties/" }, ", ", { label: "proof of work", href: "https://ethereum.org/developers/docs/consensus-mechanisms/pow/" }, " and ", { label: "liquid staking and its risks", href: "https://ethereum.org/staking/pools/" }],
          ["Bitcoin.org: ", { label: "questions about mining", href: "https://bitcoin.org/en/faq" }],
          ["Cosmos Hub: ", { label: "questions from people who stake", href: "https://docs.cosmos.network/hub/latest/delegators/delegator-faq" }, ", ", { label: "questions from validators", href: "https://docs.cosmos.network/hub/latest/validators/validator-faq" }, ", ", { label: "staying safe", href: "https://docs.cosmos.network/hub/latest/delegators/delegator-security" }, " and ", { label: "liquid staking", href: "https://docs.cosmos.network/hub/latest/modules/liquid" }],
          ["NEAR: ", { label: "validators and rewards", href: "https://docs.near.org/protocol/network/validators" }, ", ", { label: "how to stake and unstake", href: "https://docs.near.org/protocol/tutorials/staking-tokens" }, ", ", { label: "how long an epoch is", href: "https://docs.near.org/protocol/network/epoch" }, " and ", { label: "the standard staking contract", href: "https://github.com/near/core-contracts/blob/master/staking-pool/README.md" }],
          ["Osmosis: ", { label: "the OSMO coin", href: "https://docs.osmosis.zone/learn/osmo/" }, ", ", { label: "staking and voting", href: "https://docs.osmosis.zone/learn/staking-and-governance/" }, " and ", { label: "list of terms", href: "https://docs.osmosis.zone/learn/terminology/" }],
          ["Polkadot: ", { label: "the July 2026 change", href: "https://forum.polkadot.network/t/staking-updates-nominators-no-longer-slashable-2-day-unbonding/18063" }, ", ", { label: "how rewards are paid", href: "https://developers.polkadot.com/wiki/learn/learn-staking-advanced/" }, " and ", { label: "the program behind staking", href: "https://raw.githubusercontent.com/paritytech/polkadot-sdk/master/substrate/frame/staking-async/src/pallet/mod.rs" }],
          ["Cronos POS: ", { label: "questions and answers", href: "https://docs.cronos-pos.org/resources-and-support/faq-and-troubleshooting" }, " and ", { label: "longer locks", href: "https://docs.cronos-pos.org/for-users/tokenomics-and-inflation/tiered-staking-rewards" }],
          ["Solana: ", { label: "staking", href: "https://github.com/solana-foundation/solana-com/blob/main/apps/docs/content/docs/en/references/staking/index.mdx" }, " and ", { label: "starting, stopping and withdrawing", href: "https://docs.anza.xyz/consensus/stake-delegation-and-rewards" }],
          ["US Securities and Exchange Commission staff: ", { label: "statement on staking, May 2025", href: "https://www.sec.gov/newsroom/speeches-statements/statement-certain-protocol-staking-activities-052925" }],
          ["US Federal Trade Commission: ", { label: "crypto and scams", href: "https://consumer.ftc.gov/articles/what-know-about-cryptocurrency-and-scams" }],
          ["US Federal Deposit Insurance Corporation: ", { label: "what is insured", href: "https://www.fdic.gov/resources/deposit-insurance/financial-products-insured" }, " and ", { label: "what is not", href: "https://www.fdic.gov/resources/deposit-insurance/financial-products-not-insured" }],
        ],
      },
    ],
  },
};
