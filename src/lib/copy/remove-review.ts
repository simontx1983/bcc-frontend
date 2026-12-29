/**
 * What removing a review asks, in the app's own dialog (it was a
 * `window.confirm`). The body says everything that goes: the trust signal, the
 * text, the comments on it and the reply to it. The dialog stays open on a failed
 * removal, with the mapped error and a retry label (ConfirmDialog).
 *
 * The body is also what a writer reads before deleting the review's card in a feed
 * (PostOverflowMenu): both do the same. The words live here, because a card must not
 * load the review form.
 */
export const REMOVE_REVIEW_COPY = {
  title: "Remove your review?",
  body: (name: string, whose: "its" | "their") =>
    `Your review of ${name} will be deleted, including what you wrote, and will stop counting toward ${whose} trust. Comments on it and any reply from ${whose === "their" ? name : "the owner"} go too.`,
  confirm: "Remove review",
  cancel: "Keep review",
  retry: "Try again",
} as const;
