/**
 * The sign-up box's answer as it is sent, and the server's two refusals of
 * it (components/auth/SignupAgreement).
 */

import type { SignupAgreementFields } from "@/lib/api/types";
import { LEGAL } from "@/lib/legal/config";

export const SIGNUP_AGREEMENT_FIELDS: SignupAgreementFields = {
  age_and_terms_confirmed: true,
  terms_version: LEGAL.effectiveDate.terms,
  privacy_version: LEGAL.effectiveDate.privacy,
};

/** The box's own message, also for a sign-up that arrived without it. */
export const AGREEMENT_MISSING_COPY = "Please confirm that you're 18 or older and agree to the Terms.";

/**
 * Nothing was created or used up by either refusal: 400 for a sign-up without
 * the box, 409 for a page that was open while a document changed.
 */
export const AGREEMENT_ERROR_COPY = {
  bcc_age_not_confirmed: AGREEMENT_MISSING_COPY,
  bcc_terms_changed: "Our Terms have changed. Please reload the page.",
} as const;
