/**
 * Loading the page again for another member clears what the old one kept in
 * this browser. A new kind of kept text has to be known here, or it is lost.
 */

import { beforeEach, expect, it } from "vitest";

import { forgetTyping, mayHoldUnsentText } from "@/lib/auth/unsent-text";
import { VIEWER_SCOPED_STORAGE_KEYS } from "@/lib/auth/viewer-storage";
import { EMPTY_FEEDBACK, keepFeedback } from "@/lib/feedback/kept-feedback";
import { keepAboutEdits } from "@/lib/profile/kept-about-edits";
import { keepDescription } from "@/lib/validators/kept-description";
import { keepLinks } from "@/lib/validators/kept-links";

/** What a member has written, kept as the app keeps it. */
const TEXT: Record<string, () => void> = {
  "bcc.blog.draft": () => window.localStorage.setItem("bcc.blog.draft::7", "Half an article"),
  "bcc.about.edits": () => keepAboutEdits("7", { overrides: {}, bioDraft: "About me" }),
  "bcc.validator.description": () => keepDescription("7", "We run nodes"),
  "bcc.validator.links": () => keepLinks("7", { website_url: "example.com" }),
  "bcc.feedback.draft": () => keepFeedback("7", { ...EMPTY_FEEDBACK, message: "It is good" }),
};

/** Cleared with the rest, but nothing somebody was writing. */
const NO_TEXT = [
  "bcc-recent-searches",
  "bcc-tour-seen",
  "bcc-tour-progress",
  "bcc-tour-dismissed",
  "bcc-onboarding-progress",
  "bcc-onboarding-resume-dismissed",
  "bcc.communities.dismissed",
  "bcc.celebrations.shown",
  // A post's cover and a notice; the text itself is the article's draft.
  "bcc.blog.handoff",
  "bcc-push-subscription-id",
  "bcc.2fa.challenge",
  "bcc.verify.email",
  "bcc.analytics.signup_completed",
  "bcc:pending-recovery-email",
  "bcc:signup-provider",
  "bcc:onboarding-return-to",
  "bcc:signup-return-to",
];

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  forgetTyping();
});

it("everything that is cleared for the next member is on one of the two lists", () => {
  expect([...Object.keys(TEXT), ...NO_TEXT].sort()).toEqual([...VIEWER_SCOPED_STORAGE_KEYS].sort());
});

it.each(Object.entries(TEXT))("%s is text to keep, for its own member only", (_base, keep) => {
  expect(mayHoldUnsentText("7")).toBe(false);
  keep();
  expect(mayHoldUnsentText("7")).toBe(true);
  expect(mayHoldUnsentText("8")).toBe(false);
});

it.each(NO_TEXT)("%s is not", (base) => {
  window.localStorage.setItem(`${base}::7`, "x");
  window.sessionStorage.setItem(`${base}::7`, "x");
  expect(mayHoldUnsentText("7")).toBe(false);
});

it("feedback: an answer to the second question counts, a form without a word doesn't", () => {
  keepFeedback("7", { ...EMPTY_FEEDBACK, kind: "bad", message: " ", followUps: { bad: "" }, mayMessage: true });
  expect(mayHoldUnsentText("7")).toBe(false);
  keepFeedback("7", { ...EMPTY_FEEDBACK, kind: "bad", followUps: { bad: "The colours" } });
  expect(mayHoldUnsentText("7")).toBe(true);
});
