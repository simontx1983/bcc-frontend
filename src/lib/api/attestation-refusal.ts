/**
 * What a refused vouch says, the same everywhere a member can vouch.
 *
 * The rules for who may vouch are the server's. When one of them says no
 * (`bcc_attestation_ineligible`), or couldn't be checked (`bcc_unavailable`),
 * the sentence comes with the answer in `error.data.unlock_hint` (contract
 * §4.20) and is shown as it is.
 */

import { BccApiError } from "./types";

const WITH_HINT = new Set(["bcc_attestation_ineligible", "bcc_unavailable"]);

/** The server's own sentence for a vouch it didn't take, or null. */
export function attestationHint(err: unknown): string | null {
  if (!(err instanceof BccApiError) || !WITH_HINT.has(err.code)) return null;
  const hint = err.data?.["unlock_hint"];
  return typeof hint === "string" && hint.trim() !== "" ? hint : null;
}

/** Refusals that trying again at once can't change. */
export const VOUCH_REFUSAL_COPY = {
  bcc_rate_limited: "Too many actions just now. Wait a moment.",
  bcc_attestation_self: "You can't vouch for yourself.",
  bcc_attestation_fraud_blocked: "Your account is temporarily restricted from vouching.",
} as const;
