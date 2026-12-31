/**
 * The words of /what-is-a-crypto-wallet, and nothing else. Fixed text; nothing
 * is read live.
 *
 * RE-CHECK every three months: the sources, and what a wallet's maker says
 * about getting back in without a recovery phrase. The date in the byline
 * moves when the page has been read against its sources again.
 */

import type { LongPage } from "@/lib/long-page";

export const WHAT_IS_A_WALLET_PATH = "/what-is-a-crypto-wallet";

export const WHAT_IS_A_WALLET_TITLE = "What Is a Crypto Wallet? A Plain Guide for Beginners";

export const WHAT_IS_A_WALLET_DESCRIPTION =
  "A crypto wallet holds the secret keys to your coins, not the coins. See how it works, who holds the keys at an exchange, and what a recovery phrase does.";

export const WHAT_IS_A_WALLET: LongPage = {
  path: WHAT_IS_A_WALLET_PATH,
  crumb: "What is a crypto wallet?",
  heading: "What is a crypto wallet? A plain guide for beginners",
  byline: "Written by Blue Collar Crypto from public sources, 31 December 2026. This is information, not advice.",
  intro: [
    "A crypto wallet is an app or a small device that holds the secret keys to your coins. The coins themselves aren't in it. They stay on the blockchain, a shared record that many computers keep. Whoever has the keys can move the coins.",
  ],
  sections: [
    {
      heading: "What does a crypto wallet really hold?",
      blocks: [
        { kind: "p", text: ["Keys, not coins. The wallet shows you what the blockchain says is yours, and uses your keys when you approve something. Four words are easy to mix up:"] },
        {
          kind: "list",
          items: [
            [{ strong: "Address." }, " Where other people send coins to you, a bit like an email address. You can give it out. It doesn't let anyone move your coins."],
            [{ strong: "Private key." }, " The secret that approves what one account does. Whoever has it controls that account."],
            [{ strong: "Recovery phrase." }, " A list of words, usually 12 or 24, that can rebuild the wallet on another device. It's also called a seed phrase. Whoever has it controls every account in the wallet."],
            [{ strong: "Password or PIN." }, " In a wallet with a recovery phrase, it opens the wallet on one device only and can't rebuild it. In a wallet you open with a Google or Apple account, you may need it to get back in, so don't lose it."],
          ],
        },
        { kind: "p", text: ["So the recovery phrase is the one that matters most. Never give it to anyone: ", { label: "how to keep your wallet safe", href: "/keep-your-wallet-safe" }, "."] },
      ],
    },
    {
      heading: "Your own wallet or an account at an exchange?",
      blocks: [
        { kind: "p", text: ["An exchange is a company where people buy and sell crypto. Many people start there. The big difference is who holds the keys."] },
        {
          kind: "table",
          head: ["", "Your own wallet", "An account at an exchange"],
          rows: [
            ["Who holds the keys?", "You", "The exchange"],
            ["You forgot the password", "Your recovery phrase rebuilds the wallet, if you have one written down", "The exchange can usually help you back in"],
            ["You lost the recovery phrase too", "Nobody can reset it for you", "There isn't one"],
            ["The company gets into trouble", "Your coins are still on the blockchain", "You may lose access to your coins"],
          ],
        },
        { kind: "p", text: ["Keeping your own keys is called ", { strong: "self-custody" }, ". It means nobody else has to say yes when you want to move your coins. It also means nobody can fix a mistake for you. Neither way is free of risk."] },
      ],
    },
    {
      heading: "What kinds of wallets are there?",
      blocks: [
        {
          kind: "list",
          items: [
            [{ strong: "Phone app." }, " Always with you, and easy to use."],
            [{ strong: "Browser add-on." }, " It sits in the browser on your computer. Many crypto websites connect to one."],
            [{ strong: "Hardware wallet." }, " A small device that keeps the keys offline. You approve each request on the device itself."],
          ],
        },
        { kind: "p", text: ["Apps and add-ons are called ", { strong: "hot wallets" }, ", because they run on a device that is online. That makes them handy, and easier to attack. A hardware wallet is a ", { strong: "cold wallet" }, ". It's harder to attack, but it costs money, and a device can break or get lost. With the recovery phrase you can restore it on a new one."] },
        { kind: "p", text: ["Some newer wallets don't start with a phrase. You get back in with a Google or Apple account, often together with a password or PIN, or with a passkey, which is a key your phone or computer keeps for you. Then all of that is what you have to protect. Find out how you'd get back in before you put coins in any wallet."] },
      ],
    },
    {
      heading: "What can you do with a wallet?",
      blocks: [
        {
          kind: "list",
          items: [
            [{ strong: "Receive coins." }, " You give the sender your address and say which network to use."],
            [{ strong: "Send coins." }, " Most networks charge a small fee. Once a transfer is confirmed, it can't be taken back."],
            [{ strong: "Stake coins." }, " You lock them up to help run a network. More: ", { label: "what is staking?", href: "/what-is-staking" }],
            [{ strong: "Prove an address is yours." }, " You sign a message with your key, for example to sign in to a website. That moves nothing."],
          ],
        },
        { kind: "p", text: ["Each time, the wallet shows you a request first. ", { label: "What each request can do", href: "/what-your-wallet-asks" }, " is worth knowing before you press yes."] },
      ],
    },
    {
      heading: "What happens if you lose your phone?",
      blocks: [
        { kind: "p", text: ["Your coins don't disappear with it. They're on the blockchain. Get the wallet from its maker's own website on another device, choose to restore a wallet, and enter your recovery phrase there."] },
        { kind: "p", text: ["Could somebody else open the old phone? Then restoring isn't enough. Move your coins to a new wallet with a new phrase: ", { label: "the steps", href: "/keep-your-wallet-safe#page-your-phrase-got-out-what-now" }, "."] },
        { kind: "p", text: ["If the phone was the only place your keys were, and you have no phrase or other way back in, nobody can open the wallet for you. Its maker can't either."] },
      ],
    },
  ],
  questionsHeading: "Short questions",
  questions: [
    {
      question: "Does a crypto wallet cost money?",
      answer: "Wallet apps are often free. Hardware wallets cost money. Using a network usually costs a small fee each time you send something, whichever wallet you use.",
    },
    {
      question: "Can I have more than one wallet?",
      answer: "Yes. Some people keep one for their savings and another, with little in it, for trying out new websites. Then a bad approval in one can't reach the other, as long as each has its own recovery phrase. A harmful program on your device still could.",
    },
    {
      question: "Can other people see what is in my wallet?",
      answer: "On most blockchains, yes, if they know the address. The record is public: anyone can look up what an address holds and what it has done. Your name isn't on it, but once somebody connects the two, they can follow it.",
    },
    {
      question: "Do I need a wallet to use this site?",
      answer: "No. You can read our guides and look up validators without a wallet or an account.",
    },
  ],
  next: [
    { href: "/keep-your-wallet-safe", label: "How to keep your crypto wallet safe" },
    { href: "/what-your-wallet-asks", label: "What is your wallet asking you to agree to?" },
    { href: "/which-wallet-for-which-chain", label: "Which wallet works with which chain?" },
  ],
  sources: {
    heading: "Sources",
    blocks: [
      { kind: "p", text: ["Read on 31 December 2026."] },
      {
        kind: "list",
        items: [
          ["US Securities and Exchange Commission staff: ", { label: "crypto asset custody basics, December 2025", href: "https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins/crypto-asset-custody-basics-retail-investors-investor-bulletin-0" }],
          ["Ethereum: ", { label: "what a wallet is", href: "https://ethereum.org/wallets/" }, ", ", { label: "how to use one", href: "https://ethereum.org/guides/how-to-use-a-wallet/" }, " and ", { label: "staying safe", href: "https://ethereum.org/security/ethereum/" }],
          ["FINRA: ", { label: "storing crypto assets", href: "https://www.finra.org/investors/insights/cryptocurrency-storage" }],
          ["MetaMask: ", { label: "recovery phrase, password and private keys", href: "https://support.metamask.com/start/user-guide-secret-recovery-phrase-password-and-private-keys/" }],
          ["Bitcoin: ", { label: "the standard behind recovery phrases", href: "https://github.com/bitcoin/bips/blob/master/bip-0039.mediawiki" }],
        ],
      },
    ],
  },
};
