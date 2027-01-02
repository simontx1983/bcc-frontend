/**
 * Every word staff read about a claiming hold. Kept in one place so one
 * change of wording is one change here.
 */
export const HOLD_COPY = {
  eyebrow: "WALLET CLAIMS",
  nothingToHold: "Nobody can claim this page with a wallet, so there is nothing to put on hold.",
  open: "Open. Whoever has this validator's key can claim the page with one wallet signature.",
  when: "Put claiming on hold only when the network project has said publicly that this key was stolen. Then nobody can claim a page with it.",
  details: "Details: see the staff paper.",
  start: "Put claiming on hold",
  claimedWithWallet:
    "Already claimed with a wallet. If the wrong person claimed it, ask ops.",

  formHeading: "Put claiming on hold",
  compare:
    "Compare these with the announcement. Anybody can give a validator any name, so the address counts.",
  source: "LINK TO THE ANNOUNCEMENT",
  sourceHelp:
    "On the network project's own website or account, not the validator's. We save the link and don't open it.",
  sourceHost: "This link goes to",
  sourceRequired: "Enter a complete link starting with https://.",
  address: "ADDRESS IN THE ANNOUNCEMENT",
  addressHelp: "We check that it belongs to this validator. Leave it empty if the announcement names none.",
  addressHelpOwnerKey:
    "The identity, the vote account or the owner key. An owner key is put on hold too. Leave it empty if the announcement names none.",
  addressWrong:
    "This address doesn't belong to this validator. Look for it in the validator directory and use the page you find there. If you find none, tell the BCC developers.",
  addressUnreadable: "We can't read this address. Copy it again from the announcement.",
  note: "HOW DO YOU KNOW IT IS THIS VALIDATOR?",
  noteHelp: "Needed when the announcement names no address.",
  noteRequired: "The announcement names no address, so write how you know.",
  yes: "THE PLATFORM OWNER'S YES",
  yesHelp:
    "This needs a second person. Ask another administrator to do it, or write when and where the platform owner said yes.",
  ownerKeyYesHelp:
    "Needed only when the address above is an owner key. Ask another administrator to do it, or write when and where the platform owner said yes.",
  yesRequired: "Write when and where the platform owner said yes, or ask another administrator.",
  rejected: "The server didn't accept this. Check it and try again.",

  sameKey: "THIS KEY ALSO RUNS",
  sameKeyNone: "We know no other page with this key.",
  sameKeyCovered: "The hold covers these pages too, and pages we add later with the same key.",
  otherNetworks: "Does this operator run validators on other networks? Look at those pages too.",
  ownerKeyKnown:
    "Do you know other validators this owner key runs? Put each of their pages on hold too, even if the announcement doesn't name them.",
  ownerState: { none: "No owner", wallet: "Claimed with a wallet", staff: "Linked by staff" },

  submit: "Put on hold",
  cancel: "Cancel",
  saved: "Claiming is on hold. An email went to the administrators.",
  savedNoMail: "Claiming is on hold, but no email went out. Please tell the other administrators.",

  onHold: "On hold. Nobody can claim a page with this key.",
  byHandHeading: "Linking the real owner by hand",
  byHand: [
    "The platform owner decides each case. Get two proofs from two sources.",
    "The hold stays on after you link the owner.",
  ],
  lastTry: "A member with this key connected was refused.",

  endHeading: "End the hold",
  endIntro: "Wallet claims open again at once for everybody who has the key.",
  endReason: "WHY",
  endReasonRequired: "Write why the hold ends.",
  end: "End the hold",
  ended: "The hold has ended. An email went to the administrators.",
  endedNoMail: "The hold has ended, but no email went out. Please tell the other administrators.",

  linkOnHold: "Claiming is on hold for this key. The platform owner decides who is linked here.",
  linkElsewhere:
    "Another Solana validator's owner key is on hold. Read the staff paper before you link an owner here.",
  linkedNoMail: "Owner linked, but no email went out. Please tell the other administrators.",

  listHeading: "Claiming on hold",
} as const;

export const HOLD_SOURCE_MAX = 500;
export const HOLD_ADDRESS_MAX = 128;
export const HOLD_NOTE_MAX = 1000;
