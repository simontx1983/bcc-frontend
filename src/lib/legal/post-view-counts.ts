/**
 * F-324 — the privacy policy's "Post view counts" paragraph.
 *
 * ⛔ VERBATIM. This is the wording Phillip approved on 2026-11-12, and it
 * ships exactly as written. Do not "improve" it. In particular, never
 * upgrade it to an absolute like "can't be tied back to you": the code is a
 * keyed hash, so while it exists the server secret could confirm a guess.
 * "One-way" and "never stored as your identity" are literally true; an
 * absolute claim is not. Any change goes back to Phillip first.
 *
 * The lead is rendered bold, the body as plain text after it.
 */
export const POST_VIEW_COUNTS_LEAD = "Post view counts.";

export const POST_VIEW_COUNTS_BODY =
  "When you read a post, BCC counts the view on our own servers. So we don't count you twice in one day, we create a short-lived code from your account — or, if you're signed out, from your IP address and browser — mixed with a secret that changes every day. The code is one-way: it is never stored as your identity, and it deletes itself automatically within 48 hours, so there is nothing left to delete on request. Authors see totals only: how many views, how many daily unique viewers, and how many people opened their profile from a post. No author, and nobody else, is ever shown who viewed a post.";
