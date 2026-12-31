/**
 * The words of /which-wallet-for-which-chain, and nothing else. Fixed text;
 * nothing is read live.
 *
 * RE-CHECK every month: the example wallets, against the pages named under
 * Sources. "Which wallets can you use on this site?" describes our own site:
 * change it together with lib/wallet/chain-catalog, lib/wallet/dispatch and
 * the server's list of chains whose validators can be claimed by wallet. The
 * date in the byline moves when the page has been read against its sources
 * again.
 */

import type { LongPage } from "@/lib/long-page";
import { chainPageOrListHref } from "@/lib/staking/chain-pages";

export const WHICH_WALLET_PATH = "/which-wallet-for-which-chain";

export const WHICH_WALLET_TITLE = "Which Crypto Wallet Works With Which Chain? 12 Chains";

export const WHICH_WALLET_DESCRIPTION =
  "A wallet only works with the chains its maker supports. See which kind of wallet each of 12 chains needs, with examples, and which ones work on this site.";

/** One row per chain: its slug, its name in the table, the kind of wallet, and examples in alphabetical order. */
export const CHAIN_WALLETS: readonly (readonly [string, string, string, string])[] = [
  ["akash", "Akash (AKT)", "Cosmos wallet", "Keplr"],
  ["cosmos", "Cosmos Hub (ATOM)", "Cosmos wallet", "Cosmostation, Keplr"],
  ["cryptoorgchain", "Cronos POS (CRO)", "Cosmos wallet", "Crypto.com Onchain Wallet, Keplr"],
  ["dungeon", "Dungeon Chain (DGN)", "Cosmos wallet", "Keplr, once you've added the chain to it"],
  ["injective", "Injective (INJ)", "Cosmos or Ethereum wallet", "Keplr, MetaMask"],
  ["jackal", "Jackal (JKL)", "Cosmos wallet", "Keplr"],
  ["juno", "Juno (JUNO)", "Cosmos wallet", "Keplr"],
  ["near", "NEAR", "NEAR wallet", "HOT Wallet, Intear Wallet, Meteor Wallet"],
  ["osmosis", "Osmosis (OSMO)", "Cosmos wallet", "Keplr"],
  ["polkadot", "Polkadot (DOT)", "Polkadot wallet", "Nova Wallet, SubWallet, Talisman"],
  ["solana", "Solana (SOL)", "Solana wallet", "Phantom, Solflare"],
  ["thorchain", "THORChain (RUNE)", "A wallet that names THORChain", "Gem Wallet, Trust Wallet, Vultisig"],
];

export const WHICH_WALLET: LongPage = {
  path: WHICH_WALLET_PATH,
  crumb: "Which wallet for which chain?",
  heading: "Which wallet works with which chain?",
  byline: "Written by Blue Collar Crypto from public sources, 31 December 2026. This is information, not advice.",
  intro: [
    "A crypto wallet only works with the chains its maker supports. Of the 12 chains on this site, eight work with a Cosmos wallet such as Keplr. Solana, Polkadot and NEAR have wallets of their own, and for THORChain you need a wallet that names it.",
  ],
  introMore: [["New to wallets? Start with ", { label: "what a crypto wallet is", href: "/what-is-a-crypto-wallet" }, "."]],
  sections: [
    {
      heading: "12 chains and the wallets they need",
      blocks: [
        { kind: "p", text: ["We read these lists on 31 December 2026."] },
        {
          kind: "table",
          head: ["Chain", "What you need", "Examples"],
          // A chain's name leads to its staking page, or to its validators while it has none.
          rows: CHAIN_WALLETS.map(([slug, name, need, examples]) => [
            { label: name, href: chainPageOrListHref(slug) },
            need,
            examples,
          ]),
        },
        { kind: "p", text: ["The examples come from the chains' own pages or from the wallet's maker, in alphabetical order. They aren't a recommendation, there are others, and nobody paid to be named."] },
        { kind: "p", text: ["Holding a coin and staking it are two things. If you want to stake, check that the wallet can do that on your chain. Many wallets also work with a hardware wallet, but not for every chain."] },
      ],
    },
    {
      heading: "Which wallets can you use on this site?",
      blocks: [
        { kind: "p", text: ["You don't need a wallet to read or to have an account here. You can use one to sign in, or link it to your account. If you run a validator, you can claim its page with one."] },
        {
          kind: "table",
          head: ["Wallet", "Sign in or link it", "Claim a validator's page"],
          rows: [
            [[{ label: "Keplr", href: "https://www.keplr.app/" }], "Yes", "Yes, with the operator account"],
            [[{ label: "Phantom", href: "https://phantom.com/" }], "Yes", "Yes, with the withdraw authority of the vote account"],
            [[{ label: "Nova Wallet", href: "https://novawallet.io/" }, ", ", { label: "Polkadot.js", href: "https://polkadot.js.org/extension/" }, ", ", { label: "SubWallet", href: "https://www.subwallet.app/" }, ", ", { label: "Talisman", href: "https://talisman.xyz/" }], "Yes", "Yes, with the stash account"],
            [[{ label: "MetaMask", href: "https://metamask.io/" }], "Yes", "No. The chains it's used for here have no validator pages"],
            ["NEAR wallets", "Not yet", "Not yet"],
          ],
        },
        {
          kind: "list",
          items: [
            [{ strong: "Keplr" }, " here covers Akash, Cosmos Hub, Cronos POS, Dungeon Chain, Injective, Jackal, Juno and Osmosis."],
            [{ strong: "MetaMask" }, " here covers Arbitrum One, Avalanche C-Chain, Base, BNB Smart Chain, Ethereum, Optimism and Polygon."],
          ],
        },
        { kind: "p", text: ["Do you run a validator on NEAR or THORChain? A wallet can't claim the page yet, but ", { label: "our team can link it by hand", href: "/for-validators#by-hand" }, "."] },
      ],
    },
    {
      heading: "Can one recovery phrase work on several chains?",
      blocks: [
        { kind: "p", text: ["Often, yes. Many wallets make the accounts for all their chains from one phrase. The addresses look different: they start with cosmos1 on Cosmos Hub, with osmo1 on Osmosis, and with 0x on Ethereum. On Ethereum-type chains, the same address usually works on all of them."] },
        { kind: "p", text: ["Two things follow from that:"] },
        {
          kind: "list",
          items: [
            ["If the phrase gets out, every chain is affected, not just one. ", { label: "What to do then", href: "/keep-your-wallet-safe#page-your-phrase-got-out-what-now" }],
            ["If an account looks empty after you restored the phrase in another wallet, your coins aren't necessarily gone. Wallets don't all build their accounts from the phrase in the same way. Compare the address with your old one first."],
          ],
        },
      ],
    },
    {
      heading: "Two mistakes when you send coins",
      blocks: [
        {
          kind: "list",
          items: [
            [{ strong: "The wrong network." }, " Some tokens exist on several networks. You and the receiver have to use the same one. If not, the coins may not come back."],
            [{ strong: "A missing memo." }, " Many exchanges share one address between customers and use a memo, a short number or text, to see whose coins they are. If the exchange shows you a memo, copy it as well. Forgot it? Only the exchange can help. Never put your recovery phrase in a memo: everyone can read it."],
          ],
        },
      ],
    },
    {
      heading: "How do you choose a wallet?",
      blocks: [
        {
          kind: "list",
          items: [
            ["Does its maker's own website name your chain?"],
            ["Can it do what you want there, such as staking or voting?"],
            ["How do you get back in if you lose the device?"],
            ["Does it explain requests in plain words before you say yes? ", { label: "Why that matters", href: "/what-your-wallet-asks" }],
            ["Does it work with a hardware wallet, in case you want one later?"],
          ],
        },
        { kind: "p", text: ["Get it only from the maker's own website, and type the address yourself."] },
      ],
    },
  ],
  questionsHeading: "Short questions",
  questions: [
    {
      question: "Is there one wallet for every chain?",
      answer: "Some wallets cover a lot of chains, but each has its own list. Check your chain on the maker's website before you send anything there.",
    },
    {
      question: "Which wallet does Blue Collar Crypto recommend?",
      answer: "None. We don't make a wallet, and nobody can pay us to name theirs. What suits you depends on your chain and on how you want to keep your keys.",
    },
    {
      question: "Can other members here see my wallet address?",
      answer: "We don't show other members which addresses you linked. Two things can be seen, though. Claiming a validator's page ties your account to that validator in public. And being in a community for NFT holders or for people who stake with a validator shows that you hold or stake at least what it asks for.",
    },
    {
      question: "Can I use a wallet on my phone?",
      answer: "Yes. A phone's normal browser usually can't reach your wallet, so open this site in the browser inside the wallet app.",
    },
  ],
  next: [
    { href: "/what-is-staking", label: "What is staking?" },
    { href: "/keep-your-wallet-safe", label: "How to keep your crypto wallet safe" },
    { href: "/what-your-wallet-asks", label: "What is your wallet asking you to agree to?" },
  ],
  sources: {
    heading: "Sources",
    blocks: [
      { kind: "p", text: ["Read on 31 December 2026."] },
      {
        kind: "list",
        items: [
          ["Keplr: ", { label: "its list of chains", href: "https://github.com/chainapsis/keplr-chain-registry/tree/main/cosmos" }, " and ", { label: "exchanges and memos", href: "https://help.keplr.app/troubleshooting/5R3bMyjtr2Qj3TcLwuW7J6/resolve-a-missing-memo-issue/5So5gM41LifQhxiMqFUt9k" }],
          ["Akash: ", { label: "using Keplr", href: "https://akash.network/docs/learn/akash-migrate/portal/" }],
          ["Cosmos Hub: ", { label: "wallets", href: "https://docs.cosmos.network/hub/latest/delegators/README" }, " and ", { label: "one phrase, many addresses", href: "https://docs.cosmos.network/hub/latest/resources/hd-wallets" }],
          ["Cronos POS: ", { label: "staking with the Onchain Wallet", href: "https://docs.cronos-pos.org/for-users/tokenomics-and-inflation/base-delegation-guide" }, " and ", { label: "wallets", href: "https://docs.cronos-pos.org/for-users/wallets" }],
          ["Injective: ", { label: "adding it to your wallet", href: "https://docs.injective.network/add-network-to-wallet" }],
          ["NEAR: ", { label: "wallets", href: "https://wallet.near.org/" }],
          ["Polkadot: ", { label: "wallets", href: "https://docs.polkadot.com/parachains/integrations/wallets/" }],
          ["Solana wallets: ", { label: "Phantom", href: "https://help.phantom.com/" }, " and ", { label: "Solflare", href: "https://www.solflare.com/" }],
          ["THORChain: ", { label: "wallets", href: "https://docs.thorchain.org/ecosystem" }],
          ["Ethereum: ", { label: "sending, networks and addresses", href: "https://ethereum.org/guides/how-to-use-a-wallet/" }],
        ],
      },
    ],
  },
};
