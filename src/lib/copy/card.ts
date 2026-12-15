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

/**
 * What a MEMBER's card says for the trust score while nothing has moved it:
 * the server's own number (the baseline every member starts on), labelled as
 * a starting point, with the rank chip and its tier shown from the start
 * (Phillip, 2026-12-15). This supersedes the 2026-12-03 "No score yet" and
 * hidden-tier rulings for members ONLY: validators, projects and every other
 * kind keep CARD_NO_SCORE_YET and a hidden tier. Never print the number from
 * here: it comes from the card, so a baseline change on the server reaches
 * every surface without a frontend edit.
 */
export const CARD_STARTING_SCORE_LABEL = "Starting score";
