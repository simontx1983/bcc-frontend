/**
 * A review grade's chip label and accent colour: Trust, Neutral, Caution.
 *
 * Shared by the feed's review body and the landing page's reputation ledger,
 * so the two never drift. This module has no "use client" on purpose: the
 * ledger is a server component, and a value imported from a "use client"
 * module reaches a server component as a client reference, not the value.
 *
 * The grade itself is server-resolved (contract §4.36, and the review
 * view-models); this only names the tone it is shown in.
 *
 * The marks match the review composer's (`REVIEW_GRADE_OPTIONS`). NEUTRAL
 * was `--blueprint` here, the theme-blind #0f1e3c navy that the composer
 * already dropped: 1.09:1 on the dark theme's panels, so a neutral review
 * chip was all but invisible in the dark feed.
 */

export interface ReviewGradeTone {
  label: string;
  accent: string;
}

const TONES = new Map<string, ReviewGradeTone>([
  ["trust",   { label: "TRUST",   accent: "var(--verified)" }],
  ["neutral", { label: "NEUTRAL", accent: "var(--bcc-text-secondary)" }],
  ["caution", { label: "CAUTION", accent: "var(--bcc-text-safety)" }],
]);

/** The tone for a grade, or undefined for a value the client doesn't know. */
export function reviewGradeTone(grade: string): ReviewGradeTone | undefined {
  return TONES.get(grade);
}
