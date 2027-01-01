/**
 * unsent-text — whether loading this page again could lose something the
 * member has written.
 *
 * Asked before the page loads again because a request met another signed-in
 * member (SessionBoundaryBridge). Such a request may be one nobody pressed a
 * button for, so it must not cost anybody their text.
 *
 * Once a member has typed text, the answer stays yes for as long as the page
 * is open. An empty field proves nothing: the comment box empties itself while a
 * comment is on its way, and one that failed waits in memory. What stays then
 * is the refusal's own message.
 */

import { scopedKey } from "@/lib/auth/viewer-scope";
import { BLOG_DRAFT_KEY_BASE } from "@/lib/blog/long-form-handoff";
import { readKeptFeedback } from "@/lib/feedback/kept-feedback";
import { ABOUT_EDITS_KEY } from "@/lib/profile/kept-about-edits";
import { DESCRIPTION_DRAFT_KEY } from "@/lib/validators/kept-description";
import { LINKS_DRAFT_KEY } from "@/lib/validators/kept-links";

/**
 * Drafts that loading again for another member would clear with the rest.
 * Feedback is one too, but an emptied form is kept as well: see below.
 */
const KEPT_DRAFTS = [BLOG_DRAFT_KEY_BASE, ABOUT_EDITS_KEY, DESCRIPTION_DRAFT_KEY, LINKS_DRAFT_KEY];

/** Not a search word or a password. */
const TEXT_INPUTS = new Set(["text", "email", "url", "tel"]);

let typed = false;

function noteTyping(event: Event): void {
  const field = event.target;
  const holdsText =
    field instanceof HTMLTextAreaElement ||
    (field instanceof HTMLInputElement && TEXT_INPUTS.has(field.type));
  if (holdsText && field.value.trim() !== "") typed = true;
}

/** Starts noticing typed text. Returns the way to stop. */
export function watchTyping(): () => void {
  document.addEventListener("input", noteTyping, true);
  return () => document.removeEventListener("input", noteTyping, true);
}

export function mayHoldUnsentText(viewerId: string): boolean {
  if (typed) return true;
  // Put there by a button (an emoji, a mention) or brought back from a draft.
  if ([...document.querySelectorAll("textarea")].some((field) => field.value.trim() !== "")) return true;
  try {
    for (const base of KEPT_DRAFTS) {
      const key = scopedKey(base, viewerId) ?? "";
      const kept = window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key);
      if (kept !== null && kept.trim() !== "") return true;
    }
  } catch {
    // Storage can't be read, so nothing was kept there either.
  }
  const feedback = readKeptFeedback(viewerId);
  return (
    feedback !== null &&
    [feedback.message, ...Object.values(feedback.followUps)].some((text) => text.trim() !== "")
  );
}

/**
 * A visitor has signed in on this page. What they typed on the way (their
 * handle, a new account's address) is no text to keep.
 */
export function forgetTyping(): void {
  typed = false;
}
