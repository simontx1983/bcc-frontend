/**
 * Card copy for the editors whose text shows on a card (structure A row
 * 16): a member's bio, a community's description. The card shows the
 * START of it — clamped to 1–3 lines, fewer on a validator card or a
 * phone — so the hint promises no more than that, on every card.
 */
export const CARD_BIO_HINT = "The start of your bio shows on your card.";
export const CARD_DESCRIPTION_HINT = "The start of the description shows on the community's card.";

/**
 * What a card says in place of its trust score while nothing has moved
 * it (`score_state: "unscored"`, contract §3.2). The number would be the
 * neutral baseline, 50, which reads as a real middling score (the audit's
 * "Trust 50 · 0 · 0"). Phillip's word, 2026-12-03: not "Untested", which
 * the Standing panel already uses for a different rule (two or fewer
 * active attestations, `divergence_state`).
 */
export const CARD_NO_SCORE_YET = "No score yet";
