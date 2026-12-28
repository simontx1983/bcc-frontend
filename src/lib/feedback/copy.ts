import type { FeedbackKind } from "@/lib/api/feedback-endpoints";

/** What the feedback box, its form and its page say. */
export const FEEDBACK_COPY = {
  boxHeading: "We're building this for you",
  boxText: "Give us your feedback: the good, the bad and the ugly! Tell us what you want to see and how we can serve you better.",
  open: "Give feedback",
  menuText: "The good, the bad, the ugly, and what you want to see",
  heading: "Your feedback",
  pageText: "We're building this for you. Tell us what you want to see and how we can serve you better.",
  message: "Tell us about it",
  optional: "(optional)",
  mayMessage: "You can message me about this",
  noSecrets: "Never send a seed phrase or a private key.",
  saves: "We also save the page you're on and what kind of device and browser you use.",
  savesMore: "What we save",
  send: "Send",
  sending: "Sending…",
  thanks: "Thank you.",
  thanksText: "We got your feedback.",
  close: "Close",
  back: "Go back",
  pickKind: "Pick one of the four first.",
  writeSomething: "Write a few words first.",
  failed: "Couldn't send your feedback. Your text is still here. Try again.",
  tooFast: "That was a lot at once. Wait a few minutes, then send it again. Your text is still here.",
  dailyLimit: "You've sent as much as we can take in one day. Your text is still here. Try again tomorrow.",
  signedOut: "Your session expired. Sign in again, then send. Your text is still here.",
  suspended: "Your account is suspended, so you can't send feedback here. Write to us on the",
  suspendedLink: "contact page",
} as const;

export const FEEDBACK_KINDS: ReadonlyArray<{
  kind: FeedbackKind;
  label: string;
  text: string;
  /** The optional question that belongs to this kind. */
  followUp: string;
}> = [
  { kind: "good", label: "The good", text: "something you like", followUp: "What should we do more of?" },
  { kind: "bad", label: "The bad", text: "something that bugs you", followUp: "What would you change?" },
  { kind: "ugly", label: "The ugly", text: "something is broken", followUp: "What were you trying to do?" },
  { kind: "idea", label: "The wish list", text: "something you want to see", followUp: "How would it help you?" },
];

/** The list behind "What we save". */
export const FEEDBACK_SAVED: readonly string[] = [
  "What you write here, and your name on this site",
  "The kind of page you were on. For Explore, validators, projects, NFT collections, guides and information pages, also which one",
  "Phone, tablet or computer, your browser and its version, and the window size",
  "Light or dark, and the version of the website",
  "The date and time",
  "Whether you run a validator page",
];
export const FEEDBACK_NOT_SAVED = "We never add your IP address, your location or your wallet.";
export const FEEDBACK_KEPT =
  "We keep it for 12 months, or until you delete your account. Our team also gets a copy by email, without your name, and deletes it within 12 months.";
