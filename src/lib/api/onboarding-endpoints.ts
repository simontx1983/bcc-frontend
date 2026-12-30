/**
 * Typed wrappers for /onboarding/* and /me/onboarding/* endpoints.
 *
 * Each function is a one-liner around bccFetchAsClient (browser) or
 * bccFetch (server) — its job is to lock the URL, the HTTP method,
 * and the response type at the call site so React Query hooks
 * consuming them stay free of magic strings.
 */

import { bccFetch, bccFetchAsClient } from "@/lib/api/client";
import type {
  HandleUpdateResponse,
  HomeChain,
  OnboardingCompleteRequest,
  OnboardingCompleteResponse,
  OnboardingStatus,
  OnboardingSuggestions,
} from "@/lib/api/types";

/**
 * GET /onboarding/suggestions
 * Returns 4 admin-curated cards per bucket (validators / projects /
 * creators), top-ranked by trust. Auth required — bccFetchAsClient
 * attaches the BCC bearer JWT from the active NextAuth session.
 *
 * F-439: `chain` puts that chain's validators first (the validators
 * bucket only); `data.bias` says whether it did. Omitted when null.
 */
export function getOnboardingSuggestions(
  chain: HomeChain | null,
  signal?: AbortSignal,
): Promise<OnboardingSuggestions> {
  const search = new URLSearchParams();
  if (chain !== null) {
    search.set("chain", chain);
  }
  const qs = search.toString();
  const path = `onboarding/suggestions${qs !== "" ? `?${qs}` : ""}`;
  return bccFetchAsClient<OnboardingSuggestions>(path, {
    method: "GET",
    signal,
  });
}

/**
 * POST /me/onboarding/complete
 * Idempotent — server flips bcc_onboarding_completed to '1' and
 * fires `bcc_onboarding_completed` action. The optional `home_chain`
 * field carries §B4 wizard step 1's pick; omit when the user skipped.
 * Last-write-wins on subsequent calls (rare, but harmless).
 */
export function completeOnboarding(
  body: OnboardingCompleteRequest = {},
  signal?: AbortSignal
): Promise<OnboardingCompleteResponse> {
  return bccFetchAsClient<OnboardingCompleteResponse>("me/onboarding/complete", {
    method: "POST",
    body,
    signal,
  });
}

/**
 * GET /me/onboarding/status — server-side variant.
 *
 * Used by the /onboarding gate (a server component) which can't use
 * the client-only `bccFetchAsClient` (it'd throw the typeof-window
 * guard). The caller passes the BCC bearer token from
 * `getServerSession(authOptions).bccToken` directly through.
 *
 * Always-fresh by design: the gate's correctness depends on the
 * current server-side flag, not a cached JWT claim that may be stale
 * across tabs/browsers.
 */
export function getOnboardingStatusServerSide(
  bccToken: string,
  signal?: AbortSignal
): Promise<OnboardingStatus> {
  return bccFetch<OnboardingStatus>("me/onboarding/status", {
    method: "GET",
    token: bccToken,
    signal,
  });
}

/**
 * PATCH /me/handle — change the viewer's handle (§B6, contract §4).
 *
 * F-333: restored now that the backend retires the old handle (old links
 * and @mentions keep resolving, no one else can take it, the owner may
 * reclaim it) and sign-in works by the current handle. 7-day cooldown.
 *
 * Errors (by code): bcc_rate_limited 429 (cooldown, or the attempt
 * buckets) · bcc_forbidden 403 (suspended) · bcc_invalid_handle 422 ·
 * bcc_handle_reserved 422 · bcc_conflict 409 (taken, or retired by
 * another member) · bcc_internal_error 500 (old handle not recorded;
 * nothing changed). `next_change_at` is null on a no-op rename.
 */
export function updateHandle(handle: string): Promise<HandleUpdateResponse> {
  return bccFetchAsClient<HandleUpdateResponse>("me/handle", {
    method: "PATCH",
    body: { handle },
    onlyAsShownMember: true,
  });
}
