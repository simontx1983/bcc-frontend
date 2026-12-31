/**
 * The words of /keep-your-wallet-safe, and nothing else. Fixed text; nothing is
 * read live.
 *
 * RE-CHECK every three months: the steps for a phrase that got out, against
 * the wallet makers' own pages, and the sources. The FBI's figures are for
 * 2025; its next yearly report normally comes out in April. The date in the
 * byline moves when the page has been read against its sources again.
 */

import type { LongPage } from "@/lib/long-page";

export const KEEP_WALLET_SAFE_PATH = "/keep-your-wallet-safe";

export const KEEP_WALLET_SAFE_TITLE = "How to Keep Your Crypto Wallet Safe: A Plain Guide";

export const KEEP_WALLET_SAFE_DESCRIPTION =
  "Keep your recovery phrase offline, tell nobody, and read before you approve. See how people lose coins, and what to do right away if your phrase got out.";

export const KEEP_WALLET_SAFE: LongPage = {
  path: KEEP_WALLET_SAFE_PATH,
  crumb: "Keep your wallet safe",
  heading: "How to keep your crypto wallet safe",
  byline: "Written by Blue Collar Crypto from public sources, 31 December 2026. This is information, not advice.",
  intro: [
    "Keep your recovery phrase offline, tell it to nobody, and read every request before you approve it. Your recovery phrase is the list of words that can rebuild your wallet. Whoever has it can take your coins, and nobody can undo that.",
  ],
  introMore: [
    ["Has somebody seen your phrase, or did you type it into a website? ", { label: "Go to the steps now", href: "#page-your-phrase-got-out-what-now" }, "."],
  ],
  sections: [
    {
      heading: "Three habits that matter most",
      blocks: [
        {
          kind: "list",
          ordered: true,
          items: [
            [{ strong: "Keep the phrase offline." }, " Write it on paper or stamp it into metal. Don't take a photo or a screenshot of it. Don't keep it in email, notes, cloud storage or a chat with an AI assistant."],
            [{ strong: "Tell it to nobody." }, " No wallet maker, exchange, validator or support person needs it. Anyone who asks for it is trying to steal from you. The same goes for a private key. Type the phrase only into your own wallet, when you restore it, and never into a website. The phrase of a hardware wallet goes only into a hardware wallet, never into an app or a computer."],
            [{ strong: "Read before you approve." }, " A wallet shows you what a site is asking for. If you can't tell what it does, say no. More: ", { label: "what your wallet is asking", href: "/what-your-wallet-asks" }],
          ],
        },
      ],
    },
    {
      heading: "Your phrase got out. What now?",
      blocks: [
        { kind: "p", text: ["Act first and look for the cause later. Changing your password doesn't help, because the phrase opens your wallet on any device."] },
        {
          kind: "list",
          ordered: true,
          items: [
            [{ strong: "Use a clean device." }, " If something harmful may be on your phone or computer, take another one."],
            [{ strong: "Make a new wallet with a new phrase." }, " Get the app from its maker's own website. Write the new phrase down before you send anything there. Don't use the old phrase for it, and if you opened the old wallet with a Google or Apple account, don't use that account either."],
            [{ strong: "Send your coins to the new wallet." }, " Copy the address from the new wallet and check all of it. Start with what is worth most. If that's the coin that pays the network fees, send most of it now, but keep a little until the end. Without it you can't move the rest or get staked coins back."],
            [{ strong: "Ask for your staked coins back." }, " The waiting time only starts when you ask. It can be days or weeks: ", { label: "waiting times on 12 chains", href: "/unstaking-times" }, ". Move the coins as soon as they're free, because whoever has the phrase can move them too."],
            [{ strong: "Use the old wallet only to get your coins out." }, " Don't let anyone send new coins there. Keep the wallet and its phrase until it's empty, then stop using it. All this goes for every account made from the same phrase, on every chain, and for a hardware wallet that uses it."],
          ],
        },
        { kind: "p", text: [{ strong: "Do coins disappear from the old wallet as soon as they arrive?" }, " Then don't send anything more there, not even to pay a fee. A program may be watching it."] },
        { kind: "p", text: ["Then report it. In the US, report to the FBI at ", { label: "ic3.gov", href: "https://www.ic3.gov/" }, " and to the Federal Trade Commission at ", { label: "reportfraud.ftc.gov", href: "https://reportfraud.ftc.gov/" }, ". Elsewhere, go to the police. If you can see that the coins went to an exchange, tell that exchange as well."] },
        { kind: "p", text: ["Is your phrase still secret, but you approved something you regret? Start by ", { label: "taking back the approval", href: "/what-your-wallet-asks#page-how-do-you-take-back-an-approval" }, "."] },
      ],
    },
    {
      heading: "How do people lose coins?",
      blocks: [
        { kind: "p", text: ["Thieves rarely break a blockchain. They go after people, and they're good at it. The common ways:"] },
        {
          kind: "list",
          items: [
            [{ strong: "Somebody asks for the phrase." }, " The message seems to come from wallet support, a validator or a project you know, or a website looks just like the real one."],
            [{ strong: "The app is a fake." }, " It looks like a well-known wallet and passes on what you type."],
            [{ strong: "A request does more than it seems." }, " One press gives a program the right to take tokens."],
            [{ strong: "The investment isn't real." }, " People send coins to a site that shows made-up profits."],
            [{ strong: "The phrase is lost." }, " There's no thief, but without the phrase or another way in, the coins can't be reached."],
          ],
        },
        { kind: "p", text: ["In 2025, the FBI received 181,565 complaints that involved crypto, with reported losses of about $11.4 billion. Fake investments made up the largest part, about $7.2 billion. Those are only the cases that people reported."] },
      ],
    },
    {
      heading: "Where should you keep your recovery phrase?",
      blocks: [
        {
          kind: "list",
          items: [
            ["In a private place, on paper or metal, away from fire and water."],
            ["In two safe places, if you can, so one accident doesn't take the only copy."],
            ["Not together with your phone or hardware wallet."],
            ["Tested. Restore your wallet from the written words once, before you keep a lot in it. Test a hardware wallet's phrase only on a hardware wallet."],
          ],
        },
        { kind: "p", text: ["Think about how somebody you trust would find it if something happened to you, without giving them the words today."] },
      ],
    },
    {
      heading: "Does a hardware wallet help?",
      blocks: [
        { kind: "p", text: ["Yes, against one big danger: programs that steal keys from a computer or phone. The keys stay on the device, and you approve on its own screen. It doesn't help when:"] },
        {
          kind: "list",
          items: [
            [{ strong: "somebody gets the phrase." }, " They don't need the device."],
            [{ strong: "you approve a bad request." }, " The device does what you tell it. Read its screen, not only the one on your computer."],
            [{ strong: "somebody got to the device first." }, " Buy it from the maker or a seller the maker names, never second-hand. If it arrives with a recovery phrase already filled in, don't use it."],
          ],
        },
      ],
    },
    {
      heading: "How do you get the real app?",
      blocks: [
        { kind: "p", text: ["Type the maker's web address yourself, or use a bookmark you made. Don't follow an ad or a link in a message, and check the spelling of the address. Fake wallet sites and apps copy the name and the look of real ones. Then keep the app and your device up to date."] },
      ],
    },
    {
      heading: "Somebody offers to get your coins back",
      blocks: [
        { kind: "p", text: ["Be very careful. People who have lost coins are often contacted by a second group of thieves. They pose as lawyers, recovery firms or government offices, and ask for a fee or for access to your wallet. In 2025, the FBI received 10,516 complaints about this."] },
        { kind: "p", text: ["Nobody can reverse a confirmed transfer. US government offices don't charge for police work. The police can sometimes have coins frozen when they reach an exchange, which is a good reason to report quickly, but there's no promise."] },
      ],
    },
    {
      heading: "What Blue Collar Crypto never asks for",
      blocks: [
        { kind: "p", text: ["We never ask for your recovery phrase, your private key or your coins. Not on this site, not by email and not in a message. If somebody asks in our name, it isn't us. Please ", { label: "tell us", href: "/contact" }, "."] },
      ],
    },
  ],
  questionsHeading: "Short questions",
  questions: [
    {
      question: "Is it safe to share my wallet address?",
      answer: "Nobody can take coins with only your address, and you have to share it to receive any. But on most blockchains, anyone who knows it can see what it holds. Share it with the person who needs it, not with everyone.",
    },
    {
      question: "Can I change my recovery phrase?",
      answer: "No. The phrase and the wallet belong together. To get a new phrase, you make a new wallet and move your coins there.",
    },
    {
      question: "Coins or an NFT I never asked for showed up. What should I do?",
      answer: "Leave them alone. Some are bait: the name or the description leads to a website that wants you to approve something. Don't open the link, and don't try to sell them.",
    },
    {
      question: "Is my wallet safe if I only use well-known websites?",
      answer: "Safer, but not completely. Real websites have been broken into, and some requests still have to be read. If a site you know suddenly asks for something unusual, stop and check its official channels.",
    },
  ],
  next: [
    { href: "/what-your-wallet-asks", label: "What is your wallet asking you to agree to?" },
    { href: "/which-wallet-for-which-chain", label: "Which wallet works with which chain?" },
    { href: "/what-is-a-crypto-wallet", label: "What is a crypto wallet?" },
    { href: "/staking-risks", label: "Can you lose crypto by staking?" },
  ],
  sources: {
    heading: "Sources",
    blocks: [
      { kind: "p", text: ["Read on 31 December 2026."] },
      {
        kind: "list",
        items: [
          ["FBI: ", { label: "Internet Crime Report 2025", href: "https://www.ic3.gov/AnnualReport/Reports/2025_IC3Report.pdf" }, " and ", { label: "warning about false recovery lawyers, August 2025", href: "https://www.ic3.gov/PSA/2025/PSA250813" }],
          ["US Federal Trade Commission: ", { label: "crypto and scams", href: "https://consumer.ftc.gov/articles/what-know-about-cryptocurrency-scams" }],
          ["Ethereum: ", { label: "staying safe", href: "https://ethereum.org/security/ethereum/" }],
          ["Cosmos Hub: ", { label: "how ATOM is stolen, and what to do if a key is exposed", href: "https://docs.cosmos.network/hub/latest/delegators/delegator-security" }],
          ["MetaMask: ", { label: "when somebody else used your wallet", href: "https://support.metamask.com/stay-safe/protect-yourself/ive-been-hacked-scammed-unauthorized-transactions-on-my-account/" }, " and ", { label: "moving everything to a new wallet", href: "https://support.metamask.com/manage-crypto/move-crypto/transfer/account-migration-guide/" }],
          ["Phantom: ", { label: "moving to a new wallet", href: "https://help.phantom.com/articles/47679918675475" }, ", ", { label: "wallets that are being emptied", href: "https://help.phantom.com/articles/40330224994067" }, " and ", { label: "after a scam", href: "https://help.phantom.com/articles/5487893286291" }],
          ["Ledger: ", { label: "what a hardware wallet does and doesn't do", href: "https://www.ledger.com/academy/crypto-hardware-wallet" }],
        ],
      },
    ],
  },
};
