/**
 * BCC API client — the single fetch wrapper every endpoint hook calls.
 *
 * Responsibilities (intentionally narrow):
 *   1. Resolve URL relative to NEXT_PUBLIC_BCC_API_URL.
 *   2. Set Authorization: Bearer when a token is provided.
 *   3. Set Content-Type: application/json for JSON bodies.
 *   4. Parse the §L5 envelope: unwrap `data` on success, throw
 *      `BccApiError` (with code + status + body) on `error` envelope
 *      OR on a non-2xx response missing the envelope.
 *   5. Pass through abort signals for React Query cancellation.
 *
 * Non-responsibilities:
 *   - Token storage / refresh (NextAuth owns the session JWT).
 *   - Retry logic (React Query owns retries via defaultOptions).
 *   - Caching in the browser (React Query owns the query cache). The one
 *     server-side exception is an anonymous read that passes `revalidate`:
 *     see `anon-read-cache.ts`.
 *
 * Error contract: every non-2xx returns a BccApiError. UI components
 * branch on `err.code` (stable) not `err.message` (humanizable text
 * may be localized later).
 */

import type { Session } from "next-auth";

import { clientEnv } from "@/lib/env";
import { toAnonSeed, type AnonSeed } from "./anon-seed";
import type { ApiErrorBody, ApiSuccess } from "./types";
import { BccApiError } from "./types";

export interface RequestOptions {
  /** HTTP method. Defaults to GET. */
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE" | undefined;
  /** JSON-serializable body. Stringified before send; sets Content-Type. */
  body?: unknown;
  /** Bearer token from the active session. Omit for unauth endpoints. */
  token?: string | null | undefined;
  /** Forwarded to fetch — React Query passes one for cancellation. */
  signal?: AbortSignal | undefined;
  /** Additional headers; merged on top of defaults. */
  headers?: Record<string, string> | undefined;
  /**
   * How the BROWSER's own HTTP cache treats this request, as `fetch` names
   * it. Omitted → fetch's default, which may answer from a copy the server
   * allowed the browser to keep for some seconds.
   */
  cache?: RequestCache | undefined;
  /**
   * SSR-only shared-cache window, in seconds, for an ANONYMOUS read. The
   * answer (the data, or a "gone" answer) is kept for this long and shared
   * by every visitor; see `anon-read-cache.ts` for what is and is not kept.
   * The cache is used only for a token-less GET with no body: a request
   * that carries a token (or an Authorization / Cookie header), a body or
   * a non-GET method ignores this option and is never cached. It is a
   * no-op outside the Next server runtime (the browser, unit tests).
   * Omitted → uncached. See lib/api/cache-policy.ts.
   */
  revalidate?: number | undefined;
}

/**
 * Send a request to /wp-json/bcc/v1/{path}, parse the envelope,
 * return `data` on success, throw BccApiError on failure.
 */
export async function bccFetch<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { method = "GET", body, token, signal, headers: extraHeaders, cache, revalidate } = options;

  // Anonymous reads go through the shared outcome cache (a "gone" answer
  // replaces the saved copy; a temporary failure keeps it). Only inside the
  // Next server runtime: `NEXT_RUNTIME` is "" in the browser bundle, so the
  // bundler drops this branch there and `next/cache` never reaches a client
  // chunk. The cache's own read re-enters bccFetch WITHOUT `revalidate`.
  if (
    revalidate !== undefined &&
    process.env["NEXT_RUNTIME"] &&
    isAnonymousRead({ method, body, token, headers: extraHeaders })
  ) {
    const { readAnonCached } = await import("./anon-read-cache");
    return readAnonCached<T>(path, extraHeaders, revalidate);
  }

  const url = buildUrl(path);

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...extraHeaders,
  };
  // FormData bodies (file uploads) need different handling: the browser
  // sets the multipart Content-Type with the correct boundary itself, and
  // we must NOT JSON.stringify. Detect by instance check rather than a
  // separate flag so callers just pass FormData and it Just Works.
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  if (body !== undefined && !isFormData) {
    headers["Content-Type"] = "application/json";
  }
  if (token !== undefined && token !== null && token !== "") {
    headers["Authorization"] = `Bearer ${token}`;
  }

  // `omit` is intentional. The headless cross-origin chain (Vercel
  // frontend → Hostinger WP backend) is Bearer-only — sending WP
  // cookies on these requests adds nothing useful and breaks auth in
  // multiple ways on LiteSpeed:
  //   1. LiteSpeed cache keys vary on Cookie header, so cookie-bearing
  //      requests land in a different cache bucket than cookie-less
  //      ones (Authorization is not in the cache key).
  //   2. With wordpress_logged_in_* cookies present from a prior
  //      wp-admin visit on the WP origin, WordPress's cookie-auth
  //      filter fires before BearerAuth; if the cookie is stale or
  //      from a different user, the result is a silent 401 with no
  //      indication that BearerAuth was even consulted.
  //   3. Combined Cookie + Authorization headers can exceed LiteSpeed's
  //      HTTP/2 per-request header budget, in which case Authorization
  //      is the one that gets dropped (empirically observed 2026-05-21).
  // For same-origin deployments (frontend and WP on the same host),
  // 'omit' still works because BCC is JWT-auth, not cookie-auth — WP's
  // session cookies aren't part of the BCC contract.
  const init: RequestInit = {
    method,
    headers,
    credentials: "omit",
  };
  if (body !== undefined) {
    init.body = isFormData ? (body as FormData) : JSON.stringify(body);
  }
  if (signal !== undefined) {
    init.signal = signal;
  }
  if (cache !== undefined) {
    init.cache = cache;
  }
  const response = await fetch(url, init);

  // Phase 4c: the server stamps every BCC response with X-Request-Id (exposed
  // via CORS). Carry it on any error so a frontend failure can be correlated to
  // the backend logs. Reshaped error envelopes now also carry
  // `_meta: {version, request_id}` (bcc-trust #383), but the header is read
  // first: it is present on every response, including ones that never
  // reached the envelope layer.
  const requestId = response.headers.get("X-Request-Id");

  // 204 No Content — no body to parse. Return undefined cast as T;
  // callers using bccFetch<void> see this cleanly.
  if (response.status === 204) {
    return undefined as T;
  }

  let parsed: unknown;
  try {
    parsed = await response.json();
  } catch {
    throw new BccApiError(
      "bcc_invalid_response",
      `Non-JSON response from ${path} (${response.status})`,
      response.status,
      null,
      requestId
    );
  }

  // Error envelope: {error: {code, message, status}, _meta: ...}
  if (isErrorEnvelope(parsed)) {
    throw new BccApiError(
      parsed.error.code,
      parsed.error.message,
      parsed.error.status,
      parsed,
      requestId
    );
  }

  // Non-2xx without proper envelope — unexpected; surface generically.
  if (!response.ok) {
    throw new BccApiError(
      "bcc_unexpected_status",
      `Unexpected ${response.status} response from ${path}`,
      response.status,
      null,
      requestId
    );
  }

  if (!isSuccessEnvelope<T>(parsed)) {
    throw new BccApiError(
      "bcc_invalid_envelope",
      `Response from ${path} did not match the BCC envelope shape`,
      response.status,
      null,
      requestId
    );
  }

  return parsed.data;
}

/**
 * Whether a request may use the shared anonymous cache: a plain GET with no
 * body, no token, and no credential-bearing header. Anything else is
 * personal or a write, and is never cached whatever the caller passed.
 */
export function isAnonymousRead(req: {
  method: string;
  body: unknown;
  token: string | null | undefined;
  headers: Record<string, string> | undefined;
}): boolean {
  if (req.method !== "GET" || req.body !== undefined) return false;
  if (req.token !== undefined && req.token !== null && req.token !== "") return false;
  for (const name of Object.keys(req.headers ?? {})) {
    const lower = name.toLowerCase();
    if (lower === "authorization" || lower === "cookie") return false;
  }
  return true;
}

/**
 * A token-less GET through the shared anonymous cache that also says how
 * old the copy is: the seed a server render hands to a browser query
 * (`anon-seed.ts`). It takes no token or headers, so it is always an
 * anonymous read. Outside the Next server runtime (the browser, unit tests)
 * it is a plain read, and the copy is new.
 */
export async function bccFetchAnonSeed<T>(path: string, revalidate: number): Promise<AnonSeed<T>> {
  // The same server-runtime check as bccFetch: the bundler drops this
  // branch from the browser bundle, so `next/cache` never reaches it.
  if (process.env["NEXT_RUNTIME"]) {
    const { readAnonCachedWithAge } = await import("./anon-read-cache");
    const { data, fetchedAt } = await readAnonCachedWithAge<T>(path, undefined, revalidate);
    return toAnonSeed(data, fetchedAt, revalidate);
  }
  const fetchedAt = Date.now();
  const data = await bccFetch<T>(path, { method: "GET", token: null });
  return toAnonSeed(data, fetchedAt, revalidate);
}

function buildUrl(path: string): string {
  // Accept either "/auth/login" (preferred) or full "/wp-json/bcc/v1/auth/login".
  // Strip a leading slash so the join is unambiguous.
  const trimmed = path.startsWith("/") ? path.slice(1) : path;
  if (trimmed.startsWith("wp-json/")) {
    return `${clientEnv.BCC_API_URL}/${trimmed}`;
  }
  return `${clientEnv.BCC_API_URL}/wp-json/bcc/v1/${trimmed}`;
}

function isErrorEnvelope(value: unknown): value is ApiErrorBody {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  if (typeof v["error"] !== "object" || v["error"] === null) return false;
  const e = v["error"] as Record<string, unknown>;
  return (
    typeof e["code"] === "string" &&
    typeof e["message"] === "string" &&
    typeof e["status"] === "number"
  );
}

function isSuccessEnvelope<T>(value: unknown): value is ApiSuccess<T> {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return "data" in v && typeof v["_meta"] === "object";
}

// =====================================================================
// Client-only session-aware wrapper
// =====================================================================
// The base `bccFetch` above is server-safe (no React deps) — server
// components and route handlers call it directly with a token sourced
// from `getServerSession(authOptions)`. Browser code uses this thin
// wrapper instead so it doesn't have to thread the token through
// every component.
//
// IMPORTANT: this import pulls in `next-auth/react` which is
// client-only. Calling `bccFetchAsClient` from a server component or
// route handler is a programming error — guarded below with a
// `typeof window` check that fails loud rather than silently shipping
// the wrong fetch path. Server-side callers use `bccFetchWithSession`
// (or `bccFetch` with an explicit token) — see helpers below.
// =====================================================================

import { getSession } from "next-auth/react";

import {
  currentViewerEpoch,
  endSession,
  isStaleEpoch,
} from "@/lib/auth/session-boundary";
import {
  pendingBearer,
  rememberSessionBearer,
  sessionBearerAfterRejectedRefresh,
  supersedingBearer,
} from "@/lib/auth/current-bearer";
import { getEstablishedViewer } from "@/lib/auth/session-identity";
import { updateSessionBearer } from "@/lib/auth/session-update";

/**
 * Session-aware fetch for client components. Reads the BCC token
 * out of the active NextAuth session and forwards it as Bearer.
 *
 * If no session is active, the request still goes out — useful for
 * routes that work for anon users (e.g. /feed/hot). Anon endpoints
 * that DO require auth return 401 with a typed BccApiError.
 *
 * Token-expiry handling: a 401 on a request that carried a Bearer token
 * means the server rejected that JWT, but it does NOT by itself mean the
 * session is over. We ask `POST /auth/refresh` and let IT decide:
 *
 *   refreshed        → swap token, retry once, carry on.
 *   rejected (401)   → proven dead; end the session (single-flight).
 *   standing-refused → a 403 carrying the VERIFIED `bcc_forbidden` code.
 *                      The backend refuses the refresh precisely to push
 *                      the viewer through sign-out and re-login, where the
 *                      suspension is surfaced — so the session ENDS, with
 *                      an `authNotice=standing` slug carrying the
 *                      explanation across the navigation. An arbitrary 403
 *                      is `indeterminate`, never this.
 *   indeterminate    → 429 / 5xx / offline / a 403 without that code.
 *                      Session KEPT; the original 401 propagates so the UI
 *                      shows a real error.
 *
 * A 401 on a request that carried NO token is an endpoint-specific
 * denial and never touches the session. And a protected request is never
 * retried with a token the server has already refused.
 *
 * `onlyAsShownMember` is for text a member typed: it is sent only when the
 * sign-in read for this request belongs to the member this tab shows. The
 * browser can be signed in as somebody else before this tab is told; then
 * nothing goes out and the call ends with `StaleViewerError`.
 */
export async function bccFetchAsClient<T>(
  path: string,
  options: Omit<RequestOptions, "token"> & { onlyAsShownMember?: true } = {}
): Promise<T> {
  if (typeof window === "undefined") {
    throw new Error(
      "[bcc-frontend] bccFetchAsClient called from a server context. " +
        "Use bccFetch() with an explicit token from getServerSession(authOptions) instead."
    );
  }

  // Read before the wait: the tab may be told of the new member during it.
  const shownMember = getEstablishedViewer();
  const session = await getSession();
  if (
    options.onlyAsShownMember === true &&
    session !== null &&
    shownMember !== null &&
    session.user.id !== shownMember
  ) {
    throw new StaleViewerError(path);
  }
  const sessionBearer =
    session !== null && typeof session.bccToken === "string" && session.bccToken !== ""
      ? session.bccToken
      : null;
  rememberSessionBearer(sessionBearer);
  // A replacement bearer whose session write is still in flight wins over
  // the session's: the session still holds the bearer the server has
  // just revoked (lib/auth/current-bearer).
  const sessionToken = pendingBearer() ?? sessionBearer;
  const hadSessionToken = sessionToken !== null;
  // The session JWT can outlive the BCC bearer (auth.ts blanks
  // session.bccToken once bccTokenExpiresAt is past). When that
  // happens we have a CHANCE to silently refresh the bearer via
  // /auth/refresh (Phase β.3) before the request fires — the
  // server allows REFRESH_GRACE_SECONDS of post-exp window per
  // JwtToken::decodeForRefresh.
  const sessionExpired =
    session !== null &&
    typeof session.bccTokenExpiresAt === "number" &&
    Date.now() >= session.bccTokenExpiresAt;

  // Captured BEFORE the request fires. If the boundary moves while this
  // is in flight, the response belongs to a viewer who is no longer
  // here and must not be handed back — see isStaleEpoch below.
  const epochAtDispatch = currentViewerEpoch();

  let effectiveToken = sessionToken;
  // Whether this call has already spent its one refresh attempt. Without
  // it the reactive path below fell back to `sessionToken` — the token the
  // refresh endpoint had just refused — and asked again, doubling the load
  // on a rate-limited endpoint and able to turn one 429 into two.
  let refreshAttempted = false;
  if (sessionExpired && sessionToken !== null) {
    refreshAttempted = true;
    // Pre-emptive refresh: NextAuth says the bearer is past its expiry.
    // Try to mint a fresh one BEFORE the fetch, so the SPA never sees a
    // 401 in the common case.
    const refreshed = await tryRefresh(sessionToken);
    if (refreshed.kind === "refreshed") {
      effectiveToken = refreshed.token;
    } else if (refreshed.kind === "rejected") {
      // This bearer is dead. Before ending the session, check whether the
      // session cookie has moved on (another tab refreshed): then carry on
      // with that one. Otherwise end the session once (single-flight) and
      // send the request anonymously so the caller still gets a real answer.
      const moved = await sessionBearerAfterRejectedRefresh(sessionToken, epochAtDispatch);
      if (moved !== null) {
        effectiveToken = moved;
      } else {
        void endSession("expired", { notice: "signed-out" });
        effectiveToken = null;
      }
    } else if (refreshed.kind === "standing-refused") {
      // The account is suspended. The backend refuses to refresh
      // precisely so the viewer is pushed through sign-out and re-login,
      // where the suspension is surfaced — so honour that, carrying a
      // slug that explains it after the navigation.
      void endSession("expired", { notice: "standing" });
      effectiveToken = null;
    } else {
      // indeterminate ONLY — standing-refused is handled above and ends
      // the session. The session stays; drop the token for THIS request
      // rather than retrying a protected call with a bearer the server
      // has already refused, because the endpoint's own 401/403 is the
      // honest answer to surface.
      effectiveToken = null;
    }
  }

  try {
    const result = await bccFetch<T>(path, {
      ...options,
      token: effectiveToken,
    });
    // A response to a request made with the PREVIOUS viewer's bearer
    // must not reach the caller, however late it arrives. React Query's
    // cancellation handles most of these; this is the backstop for the
    // ones that resolve before the abort lands.
    if (effectiveToken !== null && isStaleEpoch(epochAtDispatch)) {
      throw new StaleViewerError(path);
    }
    return result;
  } catch (err) {
    if (err instanceof StaleViewerError) {
      throw err;
    }
    if (!(err instanceof BccApiError) || err.status !== 401 || !hadSessionToken) {
      // Not an auth failure, or the request was anonymous to begin with.
      // An anonymous 401 is an endpoint-specific denial, never a reason
      // to tear down a session that may not even exist.
      throw err;
    }

    let lastErr: unknown = err;

    // First: was the bearer this request carried REPLACED while it was in
    // flight (a password or email change, a refresh, another tab)? Then
    // the 401 is about the old token, not the session. Retry once with
    // the newer one, and never refresh a superseded token: the server
    // would reject it and that rejection used to end the session.
    if (effectiveToken !== null) {
      // Same viewer only: supersedingBearer refuses a different account's
      // token or a moved epoch BEFORE anything is re-sent.
      const newer = await supersedingBearer(effectiveToken, epochAtDispatch);
      if (newer !== null) {
        try {
          const retried = await bccFetch<T>(path, { ...options, token: newer });
          if (isStaleEpoch(epochAtDispatch)) {
            throw new StaleViewerError(path);
          }
          return retried;
        } catch (swapErr) {
          if (!(swapErr instanceof BccApiError) || swapErr.status !== 401) {
            throw swapErr;
          }
          // The newer bearer was refused too. Classify THAT one below.
          lastErr = swapErr;
          effectiveToken = newer;
        }
      }
    }

    // Reactive 401: the server rejected a bearer NextAuth still believed
    // in. One refresh attempt, then classify.
    // At most ONE refresh per call, and that is the whole invariant: the
    // earlier form only guarded the `?? sessionToken` fallback, so after a
    // SUCCESSFUL pre-emptive refresh `effectiveToken` was the new token
    // and this refreshed a second time in the same call. With `retry: 1`
    // on queries that is up to four /auth/refresh POSTs for one read.
    // A bearer minted and then immediately refused is detected on the
    // next call instead, which takes the reactive path and gets its turn.
    const tokenToRefresh = refreshAttempted ? null : effectiveToken;
    if (tokenToRefresh !== null) {
      const refreshed = await tryRefresh(tokenToRefresh);
      if (refreshed.kind === "refreshed") {
        const retried = await bccFetch<T>(path, {
          ...options,
          token: refreshed.token,
        });
        if (isStaleEpoch(epochAtDispatch)) {
          throw new StaleViewerError(path);
        }
        return retried;
      }
      if (refreshed.kind === "rejected") {
        // The refused bearer is dead — but the session may not be: another
        // tab may have refreshed and moved the cookie on (the old token
        // dies 120 s after a refresh). Retry once with the cookie's bearer;
        // only if there is none, or it is refused too, end the session.
        const moved = await sessionBearerAfterRejectedRefresh(tokenToRefresh, epochAtDispatch);
        if (moved !== null) {
          try {
            const retried = await bccFetch<T>(path, { ...options, token: moved });
            if (isStaleEpoch(epochAtDispatch)) {
              throw new StaleViewerError(path);
            }
            return retried;
          } catch (movedErr) {
            if (!(movedErr instanceof BccApiError) || movedErr.status !== 401) {
              throw movedErr;
            }
            lastErr = movedErr;
          }
        }
        // Single-flight, so a burst of simultaneous 401s produces exactly
        // one teardown.
        void endSession("expired", { notice: "signed-out" });
      } else if (refreshed.kind === "standing-refused") {
        void endSession("expired", { notice: "standing" });
      }
      // indeterminate: session retained, and we do NOT retry with the
      // refused token. The original 401 propagates.
    }
    throw lastErr;
  }
}

/**
 * Thrown when a response arrives for a request issued by a viewer who
 * has since been torn down. Callers should discard it; React Query
 * treats it as an ordinary rejection, and the query is already gone
 * from the cache by then.
 */
export class StaleViewerError extends Error {
  public readonly path: string;
  constructor(path: string) {
    super(`[bcc] discarded a response for a previous viewer: ${path}`);
    this.name = "StaleViewerError";
    this.path = path;
  }
}

/**
 * Phase β.3 silent-refresh helper. Exchanges a (possibly-expired)
 * Bearer JWT for a fresh one via POST /bcc/v1/auth/refresh.
 *
 * On success:
 *   - Persists the new token + expiresAt into the NextAuth session via
 *     POST /api/auth/session (jwt callback trigger='update'), so the
 *     NEXT bccFetchAsClient call reads the fresh token from getSession.
 *     Session-update failure is non-fatal — the immediate retry still
 *     uses the new token; subsequent calls would just re-refresh.
 *   - Returns the new token string.
 *
 * Returns a discriminated `RefreshResult` rather than `string | null`,
 * because the caller's decision differs per failure: only a definitive
 * server rejection may end a session. Collapsing 429/5xx/offline into
 * the same `null` is what used to log people out over a flaky network.
 *
 * Uses a raw `fetch` directly (NOT bccFetch) so this can be called
 * from inside bccFetchAsClient's 401 handler without recursion risk.
 * Tolerates any response shape that has data.token + data.expires_in.
 */
export type RefreshResult =
  /** A fresh bearer. Swap to it and carry on. */
  | { kind: "refreshed"; token: string }
  /**
   * The SERVER says this bearer cannot be refreshed — past the grace
   * window, or revoked by a password change / "sign out everywhere".
   */
  | { kind: "rejected" }
  /**
   * A 403 whose body carried the VERIFIED `bcc_forbidden` code: the
   * account is no longer in good standing.
   *
   * This DOES end the session, matching the backend's documented policy —
   * it refuses the refresh so the viewer is pushed through sign-out and
   * re-login, which is where the suspension is explained. The
   * `authNotice=standing` slug carries that explanation across the
   * navigation, so ending the session no longer hides it.
   *
   * An unrecognised 403 must NOT land here; it is `indeterminate`.
   */
  | { kind: "standing-refused" }
  /**
   * We do not know. Rate limited, 5xx, offline, aborted, or a malformed
   * body. Keep the session and let the caller surface the original
   * error — a flaky network must never look like a logout.
   */
  | { kind: "indeterminate" };

/**
 * Read `error.code` out of a BCC error envelope, or null when the body is
 * missing, not JSON, or shaped differently. A body we cannot read is never
 * treated as a session-ending signal.
 */
async function errorCode(r: Response): Promise<string | null> {
  try {
    const body = (await r.json()) as { error?: { code?: unknown } } | null;
    const code = body?.error?.code;
    return typeof code === "string" ? code : null;
  } catch {
    return null;
  }
}

async function tryRefresh(currentToken: string): Promise<RefreshResult> {
  let r: Response;
  try {
    r = await fetch(`${clientEnv.BCC_API_URL}/wp-json/bcc/v1/auth/refresh`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${currentToken}`,
        Accept: "application/json",
      },
    });
  } catch {
    // Network failure / abort — no information about the token at all.
    return { kind: "indeterminate" };
  }

  if (!r.ok) {
    // Classify from the real codes POST /auth/refresh returns
    // (SessionController.php:154-192):
    //   401 bcc_unauthorized  — "Token cannot be refreshed."  → rejected
    //   403 bcc_forbidden     — "Account is not in good standing."
    //   429 bcc_rate_limited  — too many refresh attempts
    //   5xx / anything else   — server trouble
    if (r.status === 401) {
      return { kind: "rejected" };
    }
    if (r.status === 403) {
      // Only the VERIFIED standing refusal ends a session. The backend
      // documents that intent at SessionController.php:180-182:
      //
      //   "Mid-session compromise mitigation: a user flagged suspended can
      //    no longer refresh, forcing them through the canonical signOut →
      //    re-login path where the suspension is surfaced."
      //
      // An arbitrary 403 — a proxy, a WAF, a future unrelated refusal —
      // must NOT be read as a session event, so the error code is
      // required rather than the status alone.
      const code = await errorCode(r);
      if (code === "bcc_forbidden") {
        return { kind: "standing-refused" };
      }
      return { kind: "indeterminate" };
    }
    return { kind: "indeterminate" };
  }
  try {
    const body = (await r.json().catch(() => null)) as
      | { data?: { token?: unknown; expires_in?: unknown } }
      | null;
    const newToken =
      typeof body?.data?.token === "string" && body.data.token !== ""
        ? body.data.token
        : null;
    const expiresIn =
      typeof body?.data?.expires_in === "number" && body.data.expires_in > 0
        ? body.data.expires_in
        : null;
    if (newToken === null || expiresIn === null) {
      // 200 with an unusable body — server trouble, not a verdict
      // on the token. Do not end the session over it.
      return { kind: "indeterminate" };
    }

    // Persist into the NextAuth session so the next getSession() call
    // returns the fresh token instead of repeating the refresh dance.
    // The write itself (csrf + `data:` wrapper) lives in
    // lib/auth/session-update, shared with the password-change flow.
    //
    // Failure here is non-fatal FOR A REFRESH: the immediate retry still
    // works because the caller holds the fresh token, and the cost is one
    // extra refresh round-trip on the next call. The password-change
    // caller treats the same failure very differently — see that flow.
    // One retry: since a refresh retires the old token after a short
    // overlap, a session write that fails leaves a reload holding a token
    // that will soon be refused.
    if (!(await updateSessionBearer({ token: newToken, expiresIn }))) {
      await updateSessionBearer({ token: newToken, expiresIn });
    }

    return { kind: "refreshed", token: newToken };
  } catch {
    return { kind: "indeterminate" };
  }
}

/**
 * Shared auth-failure classifier for the OTHER client in this app
 * (`bcc-trust-client`), so the two cannot drift apart on the one decision
 * that matters: when a 401 ends a session.
 *
 * Returns a fresh bearer to retry with, or `null` meaning "do not retry".
 * A `null` does NOT imply the session ended — only a definitive server
 * rejection does that, and this function has already handled it.
 */
export async function resolveAuthFailure(
  token: string,
): Promise<string | null> {
  const epoch = currentViewerEpoch();
  const refreshed = await tryRefresh(token);
  if (refreshed.kind === "refreshed") {
    return refreshed.token;
  }
  if (refreshed.kind === "rejected") {
    // As in bccFetchAsClient: the cookie may already hold a newer bearer.
    const moved = await sessionBearerAfterRejectedRefresh(token, epoch);
    if (moved !== null) {
      return moved;
    }
    void endSession("expired", { notice: "signed-out" });
  } else if (refreshed.kind === "standing-refused") {
    void endSession("expired", { notice: "standing" });
  }
  // indeterminate: session retained on purpose. Either way the caller
  // must not reuse the refused token.
  return null;
}

// =====================================================================
// Server-side session-aware wrappers
// =====================================================================
// Mirror of bccFetchAsClient for SSR pages and route handlers. The base
// `bccFetch` already accepts an explicit `token`, but every SSR page
// would otherwise re-derive `session?.bccToken ?? null` itself — these
// helpers centralize that read so the bearer-extraction lives in one
// place (and is the seam where server-side refresh-on-401 will land
// when a real consumer needs it).
//
// `import type { Session }` is type-only and erased at build time —
// no next-auth runtime gets pulled into the client bundle.
//
// bcc-trust-client.ts does not yet have a server twin; add
// `bccTrustFetchWithSession` mirroring this shape when the first SSR
// caller of /bcc-trust/v1 appears.
// =====================================================================

// =====================================================================
// bcc-search variant (shape-tolerant)
// =====================================================================
// bcc-search endpoints (e.g. /bcc/v1/search/users, /bcc/v1/search/groups,
// /bcc/v1/search?trending=1) were BUILT to return raw shapes like
// `{ results, meta }` plus legacy WP error bodies — but WIRE REALITY is
// that bcc-trust's Envelope has wrapped every /bcc/v1/* response since
// 2026-05 (success → { data, _meta }, errors → { error: { code,
// message, status } }). This helper reading the raw shape only meant
// every consumer (the /search verticals + both trending surfaces)
// silently rendered empty — fixed 2026-08-05 by making it
// SHAPE-TOLERANT: it unwraps the envelope when present and passes raw
// bodies through, so it keeps working if the server-side wrapping ever
// changes. Contract §4.9's "raw shape" notes are corrected to match.
//
// Behaviour parity with bccFetchAsClient:
//   - Same Bearer-attach (token sent so viewer-aware ranking signals
//     keep working when the user is signed in; the endpoints are public
//     so anon callers also succeed).
//   - Same credentials:'omit' (cross-origin chain).
//   - Same BccApiError contract — code-first, never err.message — so
//     UI error handling per `project_phase_gamma_complete` doesn't fork.
//
// NOT included (deliberately):
//   - Silent JWT refresh on 401 (bcc-search endpoints are public; a 401
//     here would mean an unrelated proxy/WAF failure, not an expired
//     bearer, so retry-then-signOut is the wrong response).
//
// Follow-up option: with the envelope now acknowledged, this helper
// could collapse into bccFetch semantics minus the refresh path.
// =====================================================================
export async function bccSearchFetchAsClient<T>(
  path: string,
  options: Omit<RequestOptions, "token" | "body" | "method"> = {}
): Promise<T> {
  if (typeof window === "undefined") {
    throw new Error(
      "[bcc-frontend] bccSearchFetchAsClient called from a server context. " +
        "bcc-search endpoints are public; SSR pages can use bccFetch with token:null instead."
    );
  }

  const session = await getSession();
  const token =
    session !== null &&
    typeof session.bccToken === "string" &&
    session.bccToken !== ""
      ? session.bccToken
      : null;

  const url = buildUrl(path);
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...options.headers,
  };
  if (token !== null) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const init: RequestInit = {
    method: "GET",
    headers,
    credentials: "omit",
  };
  if (options.signal !== undefined) {
    init.signal = options.signal;
  }

  const response = await fetch(url, init);

  // Phase 4c: correlation id (see bccFetch) — carried on bcc-search errors too.
  const requestId = response.headers.get("X-Request-Id");

  if (response.status === 204) {
    return undefined as T;
  }

  let parsed: unknown;
  try {
    parsed = await response.json();
  } catch {
    throw new BccApiError(
      "bcc_invalid_response",
      `Non-JSON response from ${path} (${response.status})`,
      response.status,
      null,
      requestId
    );
  }

  if (!response.ok) {
    // Wire reality: the Envelope maps bcc-search's legacy WP errors to
    // { error: { code, message, status, data? } } — surface the REAL
    // code (bcc_rate_limited, bcc_upstream_unavailable, …) so §1.4.2
    // retryability semantics work again.
    if (isErrorEnvelope(parsed)) {
      throw new BccApiError(
        parsed.error.code,
        parsed.error.message,
        parsed.error.status,
        parsed,
        requestId
      );
    }
    // Tolerance: raw legacy WP error { code, message, data: { status } }
    // — survives any future server-side envelope exemption.
    const legacy = isLegacyWpError(parsed) ? parsed : null;
    throw new BccApiError(
      legacy !== null ? legacy.code : "bcc_search_unavailable",
      legacy !== null
        ? legacy.message
        : `bcc-search ${response.status} on ${path}`,
      response.status,
      null,
      requestId
    );
  }

  // Success: accept BOTH shapes.
  //   Enveloped (wire reality):  { data: { results, … }, _meta }
  //   Raw (as originally built): { results, … }
  // Unambiguous — no bcc-search raw payload has a top-level `data` key.
  if (isSuccessEnvelope<T>(parsed)) {
    return parsed.data;
  }
  return parsed as T;
}

function isLegacyWpError(
  value: unknown
): value is { code: string; message: string; data: { status: number } } {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  if (typeof v["code"] !== "string") return false;
  if (typeof v["message"] !== "string") return false;
  const data = v["data"];
  if (typeof data !== "object" || data === null) return false;
  return typeof (data as Record<string, unknown>)["status"] === "number";
}

/**
 * Extract the BCC bearer token from a server-fetched NextAuth session.
 *
 * Returns null when the session is null, lacks bccToken, or carries an
 * empty/non-string value. Pages that feed an endpoint wrapper (e.g.
 * getCardEntity(slug, token)) use this instead of inlining
 * `session?.bccToken ?? null` at every call site.
 */
export function tokenFromSession(session: Session | null): string | null {
  if (session === null) return null;
  const t: unknown = session.bccToken;
  return typeof t === "string" && t !== "" ? t : null;
}

/**
 * Session-aware fetch for SSR pages and route handlers. Server mirror
 * of bccFetchAsClient: takes a session fetched via
 * getServerSession(authOptions), extracts the bearer, and forwards to
 * bccFetch.
 *
 * Use this for one-off direct fetches from Server Components. Endpoint
 * wrappers under lib/api/*-endpoints.ts keep their `token: string|null`
 * parameter so the same wrapper works from both client and server
 * callers — those wrappers should be reached via tokenFromSession.
 *
 * Server-side silent refresh is NOT performed. Server Components cannot
 * write back to the NextAuth session cookie cleanly, so an expired
 * bearer surfaces as `bcc_unauthorized` from the endpoint and the page
 * handles it like any other auth-required failure (notFound / redirect).
 */
export async function bccFetchWithSession<T>(
  session: Session | null,
  path: string,
  options: Omit<RequestOptions, "token"> = {}
): Promise<T> {
  return bccFetch<T>(path, { ...options, token: tokenFromSession(session) });
}
