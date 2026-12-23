/**
 * The onboarding wizard's steps, kept out of the `"use client"` wizard on
 * purpose. The /onboarding server page validates a resume link's `?step=`
 * with `isValidStep()` while it renders. An export of a client module is
 * only a reference on the server, so calling it there throws and the page
 * returns 500. A plain module works from both.
 * `src/app/server-client-boundary.test.ts` holds that rule for every
 * server file.
 */

export type Step =
  | "welcome"
  | "secure"
  | "identity"
  | "trust"
  | "watching"
  | "notifications"
  | "dopamine";

// Ordered for the progress bar. `dopamine` is the send-off — it reads as
// "done", so the bar sits at 100% there.
//
// `secure` is CONDITIONAL (F-332): it exists in the full order so a
// ?step=secure deep link and the analytics "advanced past" comparison
// resolve, but it only counts — and is only reachable — for an account
// without a recovery email. See activeOrder() in OnboardingWizard.
export const STEP_ORDER: readonly Step[] = [
  "welcome",
  "secure",
  "identity",
  "trust",
  "watching",
  "notifications",
  "dopamine",
];

/** Type guard for a resume deep link's `?step=` query param — untrusted input. */
export function isValidStep(value: string): value is Step {
  return (STEP_ORDER as readonly string[]).includes(value);
}
