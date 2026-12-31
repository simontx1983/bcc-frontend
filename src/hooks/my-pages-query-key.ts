/**
 * Query key of the pages the signed-in member runs or helps manage
 * (`GET /me/validator-pages`, useMyValidatorClaims). The answer is kept for
 * five minutes, so whatever changes it marks it stale: a claim, joining or
 * leaving a team, removing a wallet (the server ends the claims that rest on
 * it), and staff linking or ending an owner.
 * In its own file so those callers don't load the hook and its API module.
 */
export const MY_PAGES_QUERY_KEY = ["me", "validator-pages", "claims"] as const;
