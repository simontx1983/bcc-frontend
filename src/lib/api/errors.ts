/**
 * BCC API error helpers — thin, deliberately small.
 *
 * Phase γ doctrine: machine behavior MUST branch on `err.code`, never on
 * `err.message`. Human-readable strings are presentation only; the
 * server's English copy is free to change, but the code surface is part
 * of the public contract (§L5 of `docs/api-contract-v1.md`).
 *
 * This module is a handful of small predicates/helpers. There is no central
 * copy registry — each call site owns its own copy map because UX copy
 * evolves per surface (settings vs composer vs auth). The one exception is
 * an account that can't write (`accountHoldCopy`: suspended, or the one
 * question isn't answered yet): the server refuses every write with the same
 * answer, so `humanizeCode` says the same sentence everywhere, before it
 * looks at the call site's map. What we centralize
 * is the branching primitive (`isCode`), the safe code→copy lookup
 * (`humanizeCode`) that REFUSES to fall back to `err.message`, two
 * retryability predicates — `isPermissionDenial` (valid for any read,
 * paged included) and the narrower `isNonRetryableFixedReadFailure`
 * (fixed reads only) — and the React Query `retry` / `retryDelay`
 * functions, the app-wide default (`retryTransientRead`) among them.
 *
 * The safety property: every UI string returned by `humanizeCode` is
 * authored at the call site, the explicit `defaultCopy` argument, or
 * `accountHoldCopy`'s. The server's `error.message` is never user-visible through
 * this helper. That preserves the §Phase γ rule even when the server's
 * copy drifts.
 *
 * Anti-pattern this replaces (do not re-introduce):
 *     return err.message !== "" ? err.message : "Couldn't save.";
 *
 * Canonical replacement:
 *     return humanizeCode(err, {
 *       bcc_unauthorized: "Sign in to save these preferences.",
 *       bcc_rate_limited: "Saving too fast — try again in a moment.",
 *     }, "Couldn't save these preferences. Try again.");
 */

import { BccApiError } from "@/lib/api/types";
import { formatWaitDuration } from "@/lib/format";

/**
 * Type-narrowing predicate: did this `unknown` come back as a BCC
 * envelope error with the given stable `code`?
 *
 * Use at branch points where one specific error code unlocks a special
 * UI path (e.g. `bcc_unauthorized` → redirect to /login). For multi-
 * code copy mapping, prefer `humanizeCode`.
 */
export function isCode(err: unknown, code: string): boolean {
  return err instanceof BccApiError && err.code === code;
}

/**
 * The server's wait on a rate-limit 429, in whole seconds, or null when it
 * sent none (or an unusable value). Contract §1.4.4 (v1.176, F-289):
 * `data.retry_after_seconds` is the time LEFT on the limit that refused.
 */
export function retryAfterSeconds(err: unknown): number | null {
  if (!isCode(err, "bcc_rate_limited")) return null;
  const hinted = (err as BccApiError).data?.["retry_after_seconds"];
  return typeof hinted === "number" && Number.isFinite(hinted) && hinted > 0 ? hinted : null;
}

/**
 * When a refused request can work again, for the end of a sentence: "try
 * again in 12 minutes" with the server's wait, "try again later" without one.
 * `verb` replaces "try again" ("Try again", "you can post again");
 * `otherwise` replaces "later".
 */
export function tryAgain(err: unknown, verb = "try again", otherwise = "later"): string {
  const seconds = retryAfterSeconds(err);
  return `${verb} ${seconds === null ? otherwise : `in ${formatWaitDuration(seconds)}`}`;
}

/**
 * Codes for which re-issuing an *identical* read cannot succeed, so a
 * failure state must not offer a Retry control. A button that fails the
 * same way on every press is worse than no button.
 *
 * **"Fixed" is load-bearing in the name.** This is only correct for a
 * read whose request cannot vary between attempts — no page argument,
 * no filters, no user input. `bcc_invalid_request` is terminal *because*
 * the identical request will be rejected identically; give the caller a
 * way to change the request and it stops being terminal.
 *
 *   - `bcc_forbidden` (403) — permission boundary; unchanged by repetition.
 *   - `bcc_not_found` (404) — the resource is gone.
 *   - `bcc_invalid_request` (400) — the request itself is rejected, so an
 *     identical retry repeats the same failure.
 *
 * Deliberately NOT here:
 *
 *   - `bcc_unauthorized` (401) — authentication can recover externally
 *     (a session refreshed in another tab), after which the same request
 *     genuinely succeeds.
 *   - `bcc_rate_limited`, `bcc_unavailable`, `bcc_internal_error`,
 *     `bcc_peepso_unavailable` — transient by definition.
 *
 * **Only valid for reads whose request cannot change between attempts.**
 * If a call site can repair or vary the request — different page, edited
 * filters, corrected input — `bcc_invalid_request` may be recoverable
 * there and this predicate is the wrong tool; branch explicitly instead.
 */
/**
 * A PERMISSION boundary: "you may not read this", as distinct from
 * "this read did not complete".
 *
 * Correct for **any** read, paged or fixed, which is what makes it the
 * right tool where `isNonRetryableFixedReadFailure` is the wrong one. A
 * permission boundary does not move when the request's page, cursor or
 * filters change, so repetition cannot cross it. The codes that predicate
 * adds — `bcc_not_found` and `bcc_invalid_request` — are NOT terminal on
 * a paged read: a stale `?page=200` answers 404 or 400 and PREV repairs
 * it, so treating those as permanent on a pager would hide the way back.
 *
 * The three codes are the permission members of the contract's own
 * non-retryable client-error class (§1.4.2: "No — the request is wrong;
 * show UX, do not retry"), which lists `bcc_invalid_request`,
 * `bcc_permission_denied`, `bcc_blocked` and `bcc_forbidden`:
 *
 *   - `bcc_forbidden` (403)         — authenticated, not the owner (§1.4)
 *   - `bcc_permission_denied` (403) — authenticated, gate not met (§1.4)
 *   - `bcc_blocked` (403)           — blocked by the subject
 *
 * ⚠ Only `bcc_forbidden` was previously listed anywhere, so a
 * `bcc_permission_denied` or `bcc_blocked` read offered a Retry that
 * could never succeed. `NON_RETRYABLE_FIXED_READ_CODES` below is now
 * composed from this set so the two cannot drift apart again.
 *
 * This is the predicate form of the branch `WatchingPanel` already makes
 * by hand (`queryError.code === "bcc_permission_denied"` → render the
 * private empty state, no Retry). That call site keeps its bespoke
 * branch because it maps denial onto a *domain* meaning (privacy);
 * callers that only need "is a Retry honest here" use this.
 */
const PERMISSION_DENIAL_CODES: ReadonlySet<string> = new Set([
  "bcc_forbidden",
  "bcc_permission_denied",
  "bcc_blocked",
]);

export function isPermissionDenial(err: unknown): boolean {
  return err instanceof BccApiError && PERMISSION_DENIAL_CODES.has(err.code);
}

/**
 * The profile owner's `profile_visibility` does not admit this viewer
 * (contract v1.91): `bcc_forbidden` 403 with `error.data.reason ===
 * "profile_private"`, on `GET /users/:handle` and its per-user siblings.
 *
 * ⚠ The same routes also answer `bcc_permission_denied` 403, which is about
 * the VIEWER's own standing (or `watching_hidden` on the follow lists). That
 * one keeps its own UI, so branch on code AND reason, never on status.
 *
 * Not a failure from the viewer's point of view: render a calm "this
 * profile is private" state, never an alert and never a Retry.
 */
export function isProfilePrivate(err: unknown): boolean {
  return (
    err instanceof BccApiError &&
    err.code === "bcc_forbidden" &&
    err.data?.["reason"] === "profile_private"
  );
}

/**
 * React Query `retry` for the per-user profile reads: the app-wide rule
 * (`retryTransientRead`), which already answers a private profile after
 * ONE request because the owner's setting does not change between two
 * attempts a second apart. The profile check is spelled out here so the
 * rule these hooks rely on cannot be lost by a change to the shared one.
 */
export function retryUnlessProfilePrivate(failureCount: number, err: unknown): boolean {
  return !isProfilePrivate(err) && retryTransientRead(failureCount, err);
}

/**
 * Pauses before each retry of a rate-limited read when the 429 names no
 * wait (`retry_after_seconds`). bcc-trust #716 throttles `GET /cards?q=` at
 * 10 requests per 5 s per caller, so a 429 means "wait for the window to
 * roll". The reads behind such a limit (`retryRateLimitedRead`) get up to
 * three retries at these pauses, which add up to 12 s: past two full
 * windows. Any other read (`retryTransientRead`) gets one, after the first.
 */
export const RATE_LIMIT_RETRY_DELAYS_MS: readonly number[] = [2_000, 4_000, 6_000];

/** Added to the server's `retry_after_seconds` before retrying. */
const RETRY_AFTER_MARGIN_MS = 250;

/**
 * React Query `retry` for reads that can be rate-limited: a 429 is retried
 * after a pause (RATE_LIMIT_RETRY_DELAYS_MS) instead of becoming a load
 * failure; any other error follows the app-wide rule (`retryTransientRead`).
 */
export function retryRateLimitedRead(failureCount: number, err: unknown): boolean {
  if (isCode(err, "bcc_rate_limited")) {
    if (rateLimitOutlastsCap(err)) return false;
    return failureCount < RATE_LIMIT_RETRY_DELAYS_MS.length;
  }
  return retryTransientRead(failureCount, err);
}

/** The server's `data.retry_after_seconds` in ms, or null when absent or unusable. */
function retryAfterMs(err: unknown): number | null {
  const seconds = retryAfterSeconds(err);
  return seconds === null ? null : seconds * 1000;
}

/** Longest single wait before a retry. */
const RETRY_AFTER_CAP_MS = 30_000;

/**
 * #328 review: a rate limit whose wait is longer than the retry cap cannot
 * succeed early, so a capped retry would be refused again. Fail now; the
 * failure copy says to give it a moment.
 */
function rateLimitOutlastsCap(err: unknown): boolean {
  const hinted = retryAfterMs(err);
  return hinted !== null && hinted > RETRY_AFTER_CAP_MS;
}

/**
 * React Query `retryDelay`: the app-wide default (app/providers.tsx, as
 * `transientRetryDelay`) and the pair of `retryRateLimitedRead`.
 *
 * A rate limit waits exactly as the server says, because a retry before
 * its wait is over is refused again. Anything else takes React Query's own
 * backoff (1 s, 2 s, …) spread over 0.5×–1.5×: a server that refuses
 * connections refuses everyone at the same moment, and a fixed delay would
 * bring all of them back at the same moment too.
 */
export function rateLimitedRetryDelay(failureCount: number, err: unknown): number {
  if (isCode(err, "bcc_rate_limited")) {
    // Contract §1.4.4 (v1.176, F-289): a rate limit's 429 carries
    // `data.retry_after_seconds`, the time LEFT on the limit that refused.
    // Wait that (plus a small margin for clock and network); without it,
    // the fixed pauses. Neither is spread: earlier would be refused again.
    const hinted = retryAfterMs(err);
    if (hinted !== null) return Math.min(hinted + RETRY_AFTER_MARGIN_MS, RETRY_AFTER_CAP_MS);
    return RATE_LIMIT_RETRY_DELAYS_MS[Math.min(failureCount, RATE_LIMIT_RETRY_DELAYS_MS.length - 1)] ?? 2_000;
  }
  const backoff = Math.min(1000 * 2 ** failureCount, RETRY_AFTER_CAP_MS);
  return Math.min(Math.round(backoff * (0.5 + Math.random())), RETRY_AFTER_CAP_MS);
}

/**
 * The app-wide `retryDelay` (app/providers.tsx). The same function as
 * `rateLimitedRetryDelay`, named for what it does there.
 */
export const transientRetryDelay = rateLimitedRetryDelay;

const NON_RETRYABLE_FIXED_READ_CODES: ReadonlySet<string> = new Set([
  ...PERMISSION_DENIAL_CODES,
  "bcc_not_found",
  "bcc_invalid_request",
]);

export function isNonRetryableFixedReadFailure(err: unknown): boolean {
  return err instanceof BccApiError && NON_RETRYABLE_FIXED_READ_CODES.has(err.code);
}

/**
 * Codes the contract says never to retry (§1.4.2: the client-error,
 * resource-state and configuration classes). An AUTOMATIC retry re-sends
 * the identical request, so the "fixed read" caveat above always holds.
 *
 * `bcc_token_invalid` (§1.4.3, "do not retry") is deliberately absent: see
 * RETRYABLE_CLIENT_ERROR_STATUSES.
 */
const NON_RETRYABLE_CODES: ReadonlySet<string> = new Set([
  ...NON_RETRYABLE_FIXED_READ_CODES,
  "bcc_conflict",
  "bcc_push_not_configured",
  "x_not_configured",
  "github_not_configured",
]);

/**
 * The 4xx answers that can change on a second try.
 *
 * 401, whatever its code: the API client handles a 401 itself first (a
 * newer bearer, one refresh, a moved session; lib/api/client.ts) and is
 * what signs the member out when the token is dead. A 401 still reaches
 * React Query when that refresh could not finish (its own 5xx, 429 or no
 * network) and the session was kept; the one retry here runs the refresh
 * again. That includes `bcc_token_invalid`, which is also the answer for
 * a token superseded by another tab's refresh. Nothing else on the server
 * turns a bearer swap into a failure: an unreadable token state answers
 * 503 `bcc_unavailable` (F-462), never a 403.
 *
 * 408: the request timed out.
 *
 * A rate limit (429 `bcc_rate_limited`) is handled on its own. A 429
 * without that code came from the host, not the API, says no wait, and is
 * not retried.
 */
const RETRYABLE_CLIENT_ERROR_STATUSES: ReadonlySet<number> = new Set([401, 408]);

/**
 * The app-wide React Query `retry` (app/providers.tsx): one retry for a
 * failure that can pass on a second try, none for one that cannot.
 *
 * Not retried:
 *   - a code the contract marks non-retryable (NON_RETRYABLE_CODES);
 *   - any other 4xx except 401 and 408. By status, not only by code, on
 *     purpose: the contract tells clients to treat an unknown code as
 *     non-retryable, and a 4xx says the request itself was answered;
 *   - a rate limit whose wait is longer than the retry cap.
 *
 * Retried once: everything else — 5xx (a host's "Error establishing a
 * database connection" page arrives as a 500 `bcc_invalid_response`),
 * network failures, 401 and 408, and a rate limit within the cap.
 *
 * Every request starts a full WordPress request with its own database
 * connection, so a retry that cannot succeed only adds load, and most of
 * it lands on a server that is already refusing connections.
 */
export function retryTransientRead(failureCount: number, err: unknown): boolean {
  if (failureCount >= 1) return false;
  if (!(err instanceof BccApiError)) return true;
  if (err.code === "bcc_rate_limited") return !rateLimitOutlastsCap(err);
  if (NON_RETRYABLE_CODES.has(err.code)) return false;
  const clientError = err.status >= 400 && err.status < 500;
  return !clientError || RETRYABLE_CLIENT_ERROR_STATUSES.has(err.status);
}

/**
 * The read did not run, so it says nothing about the resource: show
 * "temporarily unavailable" with a Retry, never "not found".
 *
 *   - `bcc_unavailable`: the server's own answer (contract "Feed read
 *     failure", F-275).
 *   - Any 503, whatever the code. A 503 from the host or a proxy (a
 *     LiteSpeed HTML page, say) never reaches the BCC envelope, so the
 *     client labels it `bcc_invalid_response` (non-JSON body) or
 *     `bcc_unexpected_status` (JSON, no envelope). Only the status says
 *     what happened.
 *
 * Other 5xx are left to each call site: a 500 is not a promise that the
 * same read will work shortly.
 */
export function isServiceUnavailable(err: unknown): boolean {
  return err instanceof BccApiError && (err.code === "bcc_unavailable" || err.status === 503);
}

/**
 * Map a BccApiError onto call-site-owned copy without ever leaking the
 * server's `error.message` through to the UI.
 *
 * A refusal about the whole account comes first, whatever the map says about
 * `bcc_forbidden`: on most forms that entry is about something else (a
 * locked field, a rank), and "Try again" never helps.
 *
 * If `err` is a BccApiError whose `.code` is present in `copyMap`,
 * returns the mapped copy. Otherwise returns `defaultCopy` verbatim —
 * including when `err` is not a BccApiError at all (network failures,
 * thrown plain Errors, etc.).
 *
 * The deliberate absence of an `err.message` fallback is the whole
 * point: presentation copy is owned at the call site, not by the
 * server. If a new server code surfaces that the call site cares
 * about, add it to that call site's `copyMap`.
 */
export function humanizeCode(
  err: unknown,
  copyMap: Record<string, string>,
  defaultCopy: string,
): string {
  const held = accountHoldCopy(err);
  if (held !== null) return held;
  if (err instanceof BccApiError) {
    const mapped = copyMap[err.code] ?? copyMap[copyCodeFallback(err) ?? ""];
    if (typeof mapped === "string") {
      return mapped;
    }
  }
  return defaultCopy;
}

/**
 * Codes that read as another code's copy when a call site has no entry of
 * its own. bcc-trust F-288: a 401 on a route that requires sign-in now says
 * WHY — `bcc_token_expired` or `bcc_token_invalid` instead of
 * `bcc_unauthorized`. For the member it is the same situation ("sign in
 * again"), so every copyMap written against `bcc_unauthorized` keeps
 * working without editing each call site.
 */
const COPY_CODE_FALLBACK: Readonly<Record<string, string>> = {
  bcc_token_expired: "bcc_unauthorized",
  bcc_token_invalid: "bcc_unauthorized",
};

function copyCodeFallback(err: BccApiError): string | null {
  // Where WordPress itself turns a caller away (the vouch, X and GitHub
  // routes), signed out is `rest_forbidden` with a 401. With a 403 the same
  // code means "signed in, but not allowed", which signing in won't change.
  if (err.code === "rest_forbidden" && err.status === 401) return "bcc_unauthorized";
  return COPY_CODE_FALLBACK[err.code] ?? null;
}

/** What every form says when the server refuses because of a suspension. */
export const ACCOUNT_SUSPENDED_COPY = "Your account is suspended, so you can't do this.";

/**
 * The server refuses a SUSPENDED (or banned) member's writes with 403
 * `bcc_forbidden` + `data.reason_code: "account_suspended"`, whatever the
 * route. It is about the account, so no other wallet, value or retry helps.
 * `humanizeCode` checks it; call this directly only where a form has to
 * decide something besides the sentence, or answers before the helper.
 */
export function isAccountSuspended(err: unknown): boolean {
  return isForbiddenFor(err, "account_suspended");
}

/** What every form says while the one question is open (components/auth/TermsQuestion). */
export const TERMS_PENDING_COPY = "Answer the question at the bottom of the page first. Then you can do this.";

/**
 * The same refusal with `reason_code: "terms_pending"`: the member hasn't
 * answered the one question yet. Once they have, the same press works.
 */
export function isTermsPending(err: unknown): boolean {
  return isForbiddenFor(err, "terms_pending");
}

/** The sentence for a refusal about the whole account, or null for any other failure. */
export function accountHoldCopy(err: unknown): string | null {
  if (isAccountSuspended(err)) return ACCOUNT_SUSPENDED_COPY;
  return isTermsPending(err) ? TERMS_PENDING_COPY : null;
}

function isForbiddenFor(err: unknown, reasonCode: string): boolean {
  if (!(err instanceof BccApiError) || err.code !== "bcc_forbidden") return false;
  const data = err.data;
  return (
    data !== null &&
    typeof data === "object" &&
    !Array.isArray(data) &&
    (data as Record<string, unknown>)["reason_code"] === reasonCode
  );
}
