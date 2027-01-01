/**
 * Whether post views are counted and shown at all. Off: no view is sent, no
 * count and no stats panel appear, and the privacy policy doesn't mention
 * view counts.
 *
 * It sits beside the policy's wording because the two go live together. Turn
 * it on only when the server counts (its option `bcc_post_views_enabled`, off
 * by default), and the owner has approved wording for the plain count: the
 * text below still describes a code per reader, daily unique viewers and
 * profile visits, which are gone. Being off here is what keeps the stats
 * panel away: the server answers it with the figures from before while it
 * counts nothing, and can't tell us that it is off.
 */
export const POST_VIEW_COUNTS_ON: boolean = false;

/**
 * The privacy policy's "Post view counts" paragraph.
 *
 * ⛔ VERBATIM. This is the wording the owner approved, and it ships exactly
 * as written. Do not "improve" it. In particular, never
 * upgrade it to an absolute like "can't be tied back to you": the code is a
 * keyed hash, so while it exists the server secret could confirm a guess.
 * "One-way" and "never stored as your identity" are literally true; an
 * absolute claim is not. Any change goes back to the owner first.
 *
 * The lead is rendered bold, the body as plain text after it.
 */
export const POST_VIEW_COUNTS_LEAD = "Post view counts.";

export const POST_VIEW_COUNTS_BODY =
  "When you read a post, BCC counts the view on our own servers. So we don't count you twice in one day, we create a short-lived code from your account — or, if you're signed out, from your IP address and browser — mixed with a secret that changes every day. The code is one-way: it is never stored as your identity, and it deletes itself automatically within 48 hours, so there is nothing left to delete on request. Authors see totals and a breakdown by where views came from, with small counts hidden: how many views, how many daily unique viewers, and how many people opened their profile from a post. No author, and nobody else, is ever shown who viewed a post.";

/**
 * The public view count's line, rendered right after the body. It is a separate constant so that the approved body
 * above stays byte-identical. Same rule as the body: any change goes back
 * to the owner first, and no absolute claim. "May be shown" is deliberate:
 * the server withholds the figure from some readers (for example a
 * non-member of the group a post is in), so "shown to everyone" would be
 * false.
 */
export const POST_VIEW_COUNTS_PUBLIC_LINE =
  "Once a post has 10 or more views, its total view count may be shown publicly with the post: one number, never who viewed it or how they found it. Below 10 views, no count is shown publicly.";
