/**
 * Trust-layer load-bearing editorial copy.
 *
 * The strings in this module are CANONICAL per `docs/trust-attestation-layer.md` §J.7
 * and `docs/trust-attestation-phase-1-plan.md` §8.2. Multiple surfaces render
 * them: onboarding Card 3, /me/reliability self-mirror, and any future surface
 * that needs the same teaching. The point of lifting them here is **drift
 * prevention** — the verbatim "Absence of attestation is not a negative signal"
 * paragraph is the primary critical-risk-mitigation against the "no vouch = bad"
 * interpretation failure mode (risk assessment §2.9). If two surfaces drift,
 * one of them stops doing the mitigation.
 *
 * Editorial rule per the constitution: **softening, rephrasing, or breaking
 * up the absence-not-negative sentence reopens the failure mode**. Treat these
 * strings the same way you'd treat a contract — change the doc first, then
 * change the constant, then the surfaces re-render.
 *
 * Note on vocabulary — the canonical wording uses direct address ("you're
 * not expected to judge on a schedule") rather than the older mechanistic
 * Layer-2 voice ("the graph doesn't expect you to..."). Direct address
 * lands the reassurance more cleanly without sacrificing the mitigation.
 * The codebase uses "the floor" as the user-facing vernacular elsewhere;
 * this paragraph stays in a plainer register because it's the abstract
 * framing of how the mechanism works.
 */

/**
 * The §2.9 "Absence of attestation is not a negative signal" paragraph,
 * split into a bolded headline + body so each consumer can render the
 * prefix with its own emphasis treatment (italic block, semibold span,
 * larger size, etc.) without parsing a single string back apart.
 *
 * Use both `headline` AND `body` together — they're one paragraph in
 * the doc and the failure mode mitigation only works when the headline
 * frames the body. Don't render `body` alone.
 */
export const ABSENCE_NOT_NEGATIVE = {
  headline: "Absence of attestation is not a negative signal.",
  body:
    "Most members remain silent most of the time — that’s expected. " +
    "You’re not expected to judge on a schedule or participate constantly. " +
    "Attest only when you have genuine judgment to offer.",
} as const;

/**
 * The "reputation vs reliability" framing — the three short sentences
 * that anchor what the two axes mean and how they evolve. Card 3 of the
 * onboarding flow renders all three; the /me/reliability page renders
 * the same three above its own self-mirror-specific extensions.
 *
 * The bolded terms in each line are part of the load-bearing teaching:
 * the distinction between *reputation* (what others say) and *reliability*
 * (your own track record as judge) is the load-bearing concept. Don't
 * collapse the two sentences into one.
 */
export const REPUTATION_VS_RELIABILITY = {
  reputation_grows: "Your reputation grows from what others say about you.",
  reliability_definition:
    "Your reliability grows from your own track record of judging others accurately over time.",
  both_grow_slowly: "Both grow slowly. Both are durable.",
} as const;

/**
 * The §J.7 label table, as the frontend renders it (contract v1.56).
 *
 * These are LABELS, not editorial paragraphs — they're here for the same
 * drift-prevention reason as the strings above. Before v1.56 the scarce
 * primitive's label ("Stand Behind") was hardcoded across six components and
 * the roster tab's label was hardcoded in two unrelated tab arrays, which is
 * exactly how a rename ends up half-applied.
 *
 * **The wire name is `stand_behind` and always will be.** It is a stored `kind`
 * enum value plus the root of four view-model field families, the notification
 * type, and three persisted preference keys — renaming those would silently
 * reset every user's notification prefs. Never map these labels back onto
 * request payloads, permission keys, or query keys. Same divergence as
 * `endorse` → "Vouch" (contract v1.50).
 *
 * Naming rule: `BACK` is reserved for the attestation and always renders
 * either with its allocation (`BACK · 2 OF 5`) or as a card/profile primary
 * action. Back-*navigation* is always `← BACK TO <destination>` — never a bare
 * "Back". Both appear on `/u/[handle]`: the Photos album view renders
 * `← BACK TO ALBUMS` in this same mono-caps register.
 */
export const ATTESTATION_COPY = {
  /** Imperative button label, matching its sibling `VOUCH`. */
  back_action: "BACK",
  /** In-flight and settled cast state on the action button. */
  backing_pending: "BACKING…",
  backing_active: "BACKING",
  /** Past-tense badge on a roster row, matching its sibling `VOUCHED`. */
  backed_badge: "BACKED",
  /** The mechanic as a noun, in sentence case. */
  backing_noun: "Backing",
  /**
   * The roster of everyone attesting to an operator — vouches AND backings.
   * It is the genus term over both positive primitives, so it must not be
   * named after either one. "Roster" is unavailable: it is already the
   * follow-graph tab label on the same tab strip.
   */
  supporters_tab: "Vouches",
  /**
   * A vouch/back CAST against a page target that came back `bcc_not_found`
   * — the page has no claimed operator to attest to. Page targets only;
   * member targets keep their own not-found copy.
   */
  unclaimed_page_target:
    "Nobody has claimed this page right now, so it can't be vouched for or backed.",
  /** Backing tab empty state on a never-claimed validator page. */
  unclaimed_validator_backing_empty:
    "This validator hasn't been claimed yet. You can watch it or send a message, and it'll be delivered when the operator claims the page.",
  /** Reviews tab of a never-claimed validator page, where the review button would be. */
  unclaimed_validator_no_reviews:
    "This validator hasn't been claimed yet, so it can't be reviewed.",
  /** The same on a page claimed once, with no owner now. */
  unclaimed_page_no_reviews:
    "Nobody has claimed this page right now, so it can't be reviewed.",
} as const;

/**
 * What taking a vouch back asks, in the app's own dialog. "its" for a page,
 * "their" for a member.
 */
export const REVOKE_VOUCH_COPY = {
  title: "Remove your vouch?",
  body: (name: string, whose: "its" | "their") =>
    `Your vouch for ${name} will be removed and will stop counting toward ${whose} trust.`,
  confirm: "Remove vouch",
  cancel: "Keep vouch",
  retry: "Try again",
} as const;

/**
 * The two review tabs on a member profile, and the counts-strip tile that
 * mirrors one of them.
 *
 * Lifted here because the same words appear on three surfaces of one page —
 * the tab strip, the CountsStrip tile, and ReviewsPanel's own header — and
 * the pre-v1.48 labels ("Reviews" / "Written") had already drifted from the
 * panel's full wording. One const, no drift.
 *
 * `received` vs `written` is the v1.48 split: reviews filed ON this member
 * (public trust signal) vs reviews this member AUTHORED. Both keep their
 * original TabKey (`reviews`, `written`), so every deep link survives.
 */
export const REVIEW_TAB_COPY = {
  /** Reviews filed on this member. */
  received: "Reviews Received",
  /** Reviews this member authored. Uppercased at the tile in CountsStrip. */
  written: "Reviews Written",
} as const;

/**
 * The two directions of the follow graph, on the Roster tab's sub-strip.
 *
 * Replaces "Being Watched" / "Keeping Tabs", which required the reader to
 * work out which direction each meant. Direction verified against the hooks
 * they render: the `followers` sub-tab calls useUserFollowers (people
 * watching this operator) and `following` calls useUserFollowing (people
 * this operator watches). Keys unchanged.
 */
export const ROSTER_TAB_COPY = {
  /** People who watch this operator — useUserFollowers. */
  followers: "Watchers",
  /** People this operator watches — useUserFollowing. */
  following: "Watching",
} as const;

/** `BACK · 2 OF 5` when the allocation is known, bare `BACK` when it isn't. */
export function formatBackLabel(
  slotsUsed: number | undefined,
  slotsTotal: number | undefined,
): string {
  if (slotsUsed === undefined || slotsTotal === undefined) {
    return ATTESTATION_COPY.back_action;
  }
  return `${ATTESTATION_COPY.back_action} · ${slotsUsed} OF ${slotsTotal}`;
}
