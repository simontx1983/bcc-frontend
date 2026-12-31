/**
 * The words of /what-your-wallet-asks, and nothing else. Fixed text; nothing is
 * read live.
 *
 * RE-CHECK every three months: the sources and the steps for taking back an
 * approval. "What does Blue Collar Crypto ask your wallet?" describes our own
 * messages (bcc-core, WalletChallenge): change it when they change. The date
 * in the byline moves when the page has been read against its sources again.
 */

import type { LongPage } from "@/lib/long-page";

export const WALLET_ASKS_PATH = "/what-your-wallet-asks";

export const WALLET_ASKS_TITLE = "Connect, Sign or Approve? What Your Wallet Is Asking";

export const WALLET_ASKS_DESCRIPTION =
  "Connecting shows your address. Signing, sending and approving can do more. See what each wallet request can do, what to check, and how to take one back.";

export const WALLET_ASKS: LongPage = {
  path: WALLET_ASKS_PATH,
  crumb: "What your wallet asks",
  heading: "What is your wallet asking you to agree to?",
  byline: "Written by Blue Collar Crypto from public sources, 31 December 2026. This is information, not advice.",
  intro: [
    "When a website wants something from your crypto wallet, the wallet shows you a window first. There are four kinds of requests: connect, sign a message, send a transaction, and approve spending. Connecting normally only shows your address. The other three can do more, and an approval can keep working long after you've left the site.",
  ],
  introMore: [["New to wallets? Start with ", { label: "what a crypto wallet is", href: "/what-is-a-crypto-wallet" }, "."]],
  sections: [
    {
      heading: "The four requests, side by side",
      blocks: [
        {
          kind: "table",
          head: ["Request", "What it does", "Can coins leave your wallet?"],
          rows: [
            ["Connect", "Shows the site your address and lets it send you requests", "No"],
            ["Sign a message", "Proves the address is yours, or agrees to the text you see", "Not when it only signs you in. Some messages give permission to spend"],
            ["Send a transaction", "Does something on the blockchain: sends, swaps, stakes or votes", "Yes, right away"],
            ["Approve spending", "Lets a program take tokens from your wallet later", "Yes, later, without asking you again"],
          ],
        },
        { kind: "p", text: ["Wallets use different words on their buttons, such as Confirm, Approve or Sign. Go by what the window says will happen, not by the button."] },
      ],
    },
    {
      heading: "What does connecting a wallet do?",
      blocks: [
        { kind: "p", text: ["The site learns your address. On most blockchains that also lets it see what the address holds and has done, because that record is public. Connecting is free and moves nothing."] },
        { kind: "p", text: ["On NEAR, a site can also ask for a key when you connect. With it, the site can do certain things without asking you each time. Your wallet shows you that request, so read it before you agree."] },
        { kind: "p", text: ["Connecting does open the door to the next request, so connect only to a site you meant to visit. Disconnecting later doesn't cancel anything you approved while you were there."] },
      ],
    },
    {
      heading: "What does signing a message do?",
      blocks: [
        { kind: "p", text: ["You put your signature under a text. Websites use it to sign you in, or to check that an address is yours. It's free. A good message says in plain words which site is asking and why."] },
        { kind: "p", text: ["But a signature can also give something away. On Ethereum-type chains, some messages let a program spend a token of yours. They cost no fee and can look harmless. Others hand a program control of your whole account. If a website asks for that, say no. So read a message as carefully as a payment. If you see only a long row of letters and numbers and no plain words, don't sign."] },
      ],
    },
    {
      heading: "What should you check before you send a transaction?",
      blocks: [
        {
          kind: "list",
          items: [
            [{ strong: "Who gets it." }, " Compare the whole address, not only the first and last few characters. Thieves make addresses that look alike. Don't copy an address from your list of past transfers, because theirs can turn up there."],
            [{ strong: "What and how much." }, " The coin, the amount and the fee."],
            [{ strong: "Which network." }, " You and the receiver have to use the same one."],
          ],
        },
        { kind: "p", text: ["Once it's confirmed, it can't be taken back. For a new address, send a small amount first and see that it arrives."] },
      ],
    },
    {
      heading: "What is an approval?",
      blocks: [
        { kind: "p", text: ["Permission for a program to take a certain token from your wallet. A trading site, for example, needs it to swap a token for you. On Ethereum-type chains, that permission normally stays until you remove it, even for years."] },
        {
          kind: "list",
          items: [
            [{ strong: "The amount." }, " Many sites ask for an unlimited amount, so you only have to approve once. If your wallet lets you, set it to what you need now."],
            [{ strong: "NFTs." }, " \"Approval for all\" covers every NFT you hold from that collection, not just one."],
            [{ strong: "Other chains." }, " Solana tokens and Cosmos-type chains have permissions of their own kind. The name differs, but the question is the same: who may do what, and until when?"],
          ],
        },
      ],
    },
    {
      heading: "How do you take back an approval?",
      blocks: [
        { kind: "p", text: ["On Ethereum-type chains:"] },
        {
          kind: "list",
          ordered: true,
          items: [
            ["Open a list of your approvals. Some wallets have one built in. ", { label: "Ethereum's own guide", href: "https://ethereum.org/guides/how-to-revoke-token-access/" }, " names websites that show it."],
            ["Choose the network where you gave the approval. Each network has its own list."],
            ["Pick the approval and remove it. That's a transaction, so it costs a small network fee."],
            ["Look at the list again after a few minutes to see that it's gone."],
          ],
        },
        { kind: "p", text: ["This stops the program from using that approval again. It doesn't bring back what was already taken. A permission you gave by signing a message may not be on the list until somebody uses it. So if you signed something you don't trust, or if your recovery phrase got out, it isn't enough: you need ", { label: "a new wallet", href: "/keep-your-wallet-safe#page-your-phrase-got-out-what-now" }, "."] },
      ],
    },
    {
      heading: "Five questions before you press yes",
      blocks: [
        {
          kind: "list",
          ordered: true,
          items: [
            ["Did I start this? If the window came up by itself, close it."],
            ["Am I on the right website? Look at the address, letter by letter."],
            ["What leaves my wallet, now or later?"],
            ["How much, and for how long?"],
            ["Is somebody hurrying me? Then stop. Hurry is one of a thief's best tools."],
          ],
        },
        { kind: "p", text: ["If your wallet shows a warning, stop. If the window doesn't answer the third and fourth question, say no. Saying no is free, and you can always start again."] },
      ],
    },
    {
      heading: "What does Blue Collar Crypto ask your wallet?",
      blocks: [
        { kind: "p", text: ["Only to connect and to sign a message. We never ask you to send coins or to approve spending. You may see a message to sign when you:"] },
        {
          kind: "list",
          items: [
            ["join or sign in with a wallet,"],
            ["link a wallet to your account, for example to join a group for holders of an NFT,"],
            ["claim the page of a validator you run,"],
            ["add an email address to an account that has none, or change your email or password or delete your account, if the account has no password."],
          ],
        },
        { kind: "p", text: ["Each message names Blue Collar Crypto and says whether you're signing in, verifying your wallet or changing your account. It also says: \"This request will not trigger a transaction or cost any fees.\" On Ethereum-type chains, your wallet may first ask to switch to the network you chose. That moves nothing."] },
        { kind: "p", text: ["If a window in our name asks for anything else, say no and please ", { label: "tell us", href: "/contact" }, "."] },
      ],
    },
  ],
  questionsHeading: "Short questions",
  questions: [
    {
      question: "Is it safe to connect my wallet to a website?",
      answer: "Connecting alone can't move your coins. What you approve afterwards can. That's why it matters which site you connect to.",
    },
    {
      question: "Can somebody take my coins with just a signature?",
      answer: "Yes, if the message gives permission to spend. A plain sign-in message doesn't. If your wallet can't show you what a message does, don't sign it.",
    },
    {
      question: "Does taking back an approval stop my staking?",
      answer: "No. An approval only says what a program may take from your wallet. Coins you've already staked or put into a program stay where they are.",
    },
    {
      question: "Does a hardware wallet check requests for me?",
      answer: "Not for you, but it shows them on its own screen. That helps when the computer can't be trusted. You still have to read the request and decide.",
    },
  ],
  next: [
    { href: "/keep-your-wallet-safe", label: "How to keep your crypto wallet safe" },
    { href: "/which-wallet-for-which-chain", label: "Which wallet works with which chain?" },
    { href: "/what-is-a-crypto-wallet", label: "What is a crypto wallet?" },
  ],
  sources: {
    heading: "Sources",
    blocks: [
      { kind: "p", text: ["Read on 31 December 2026."] },
      {
        kind: "list",
        items: [
          ["Ethereum: ", { label: "read before you sign", href: "https://ethereum.org/security/ethereum/" }, ", ", { label: "how to take back an approval", href: "https://ethereum.org/guides/how-to-revoke-token-access/" }, " and ", { label: "how to use a wallet", href: "https://ethereum.org/guides/how-to-use-a-wallet/" }],
          ["Ethereum's standards: ", { label: "tokens and approvals", href: "https://github.com/ethereum/ERCs/blob/master/ERCS/erc-20.md" }, ", ", { label: "approvals by signed message", href: "https://github.com/ethereum/ERCs/blob/master/ERCS/erc-2612.md" }, " and ", { label: "signing in with a wallet", href: "https://github.com/ethereum/ERCs/blob/master/ERCS/erc-4361.md" }],
          ["NEAR: ", { label: "keys a site can ask for", href: "https://docs.near.org/web3-apps/tutorials/wallet-login" }],
          ["MetaMask: ", { label: "what a token approval is", href: "https://support.metamask.com/stay-safe/safety-in-web3/what-is-a-token-approval/" }, " and ", { label: "addresses that look alike", href: "https://support.metamask.com/stay-safe/protect-yourself/wallet-and-hardware/address-poisoning-scams/" }],
          ["Solana: ", { label: "the token program, with its approvals", href: "https://github.com/solana-program/token/blob/main/interface/src/instruction.rs" }],
          ["Cosmos Hub: ", { label: "what a signature can allow", href: "https://docs.cosmos.network/hub/latest/delegators/delegator-security" }],
          ["Ledger: ", { label: "requests you can't read", href: "https://www.ledger.com/academy/topics/ledgersolutions/what-is-clear-signing" }],
        ],
      },
    ],
  },
};
