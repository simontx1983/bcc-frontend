/**
 * Fetch helper for the bcc-trust/v1 namespace.
 *
 * Differs from `bccFetch` (the standard bcc/v1 client) in the success-
 * envelope shape: bcc-trust/v1 returns `{success: true, data: {...}}`,
 * while bcc/v1 returns `{data, _meta}`. The two envelopes evolved
 * separately and weren't reconciled — code that talks to /bcc-trust/v1
 * routes uses this helper, code that talks to /bcc/v1 uses bccFetch.
 * A REFUSAL has the same shape in both: `{error: {code, message, status,
 * data?}, _meta}`. The server puts every error of this namespace in it.
 *
 * Auth: bearer JWT from the active NextAuth session. 401s on a
 * previously-valid bearer auto-clear the NextAuth session so the next
 * call goes anonymous instead of looping with a dead token.
 *
 * Consumers:
 *   - lib/api/oauth-endpoints.ts (X / GitHub OAuth)
 *   - lib/api/fingerprint-endpoints.ts (device fingerprint reporter)
 *   - future consumers as the bcc-trust/v1 surface grows
 */

import { getSession } from "next-auth/react";

import { isErrorEnvelope, isLegacyWpError, resolveAuthFailure } from "@/lib/api/client";
import {
  pendingBearer,
  rememberSessionBearer,
  supersedingBearer,
} from "@/lib/auth/current-bearer";
import { currentViewerEpoch, isStaleEpoch } from "@/lib/auth/session-boundary";

import { clientEnv } from "@/lib/env";
import { BccApiError } from "@/lib/api/types";

interface BccTrustSuccessEnvelope<T> {
  success: true;
  data: T;
}

export interface BccTrustFetchOptions {
  method?: "GET" | "POST" | "DELETE" | undefined;
  body?: unknown;
  signal?: AbortSignal | undefined;
}

export async function bccTrustFetch<T>(
  path: string,
  options: BccTrustFetchOptions = {},
): Promise<T> {
  return bccTrustFetchOnce<T>(path, options, null);
}

async function bccTrustFetchOnce<T>(
  path: string,
  options: BccTrustFetchOptions,
  /**
   * On the one retry after the bearer was swapped mid-flight: the exact
   * bearer `supersedingBearer` approved (same viewer, not older). It is
   * sent as-is; the session is NOT re-read, so a second swap or an
   * account switch in another tab cannot change who the retry acts as.
   */
  retryWith: { token: string; epoch: number } | null,
): Promise<T> {
  const swapRetried = retryWith !== null;
  if (typeof window === "undefined") {
    // No server twin exists yet — the /bcc-trust/v1 namespace has zero
    // SSR consumers today. When the first one appears, add
    // `bccTrustFetchWithSession(session, path, options)` mirroring
    // `bccFetchWithSession` in lib/api/client.ts: extract the bearer
    // from the passed session via the existing tokenFromSession helper,
    // then run the same trust-envelope parse as below without touching
    // next-auth/react.
    throw new Error(
      "[bcc-frontend] bccTrustFetch is client-only. SSR callers: add bccTrustFetchWithSession (mirrors bccFetchWithSession in client.ts).",
    );
  }

  // Captured before dispatch: a swap-retry must never cross a viewer
  // boundary (sign-out / account switch in another tab).
  const epochAtDispatch = retryWith?.epoch ?? currentViewerEpoch();
  const session = await getSession();
  const sessionBearer =
    typeof session?.bccToken === "string" && session.bccToken !== "" ? session.bccToken : null;
  rememberSessionBearer(sessionBearer);
  // A replacement bearer whose session write is still in flight wins:
  // the session still holds the revoked one (lib/auth/current-bearer).
  const token = pendingBearer() ?? sessionBearer;

  // Mirror bccFetchAsClient's stale-token handling. This used to call
  // signOut() outright whenever NextAuth believed the bearer was past
  // its expiry — ignoring the backend's 24h refresh grace, so a viewer
  // mid-session was logged out for a token the server would still have
  // renewed. Now the refresh endpoint decides, via the shared
  // classifier, and only a definitive rejection ends the session.
  const sessionExpired =
    !swapRetried &&
    session !== null &&
    typeof session.bccTokenExpiresAt === "number" &&
    Date.now() >= session.bccTokenExpiresAt;
  if (retryWith !== null && isStaleEpoch(retryWith.epoch)) {
    // The viewer changed between the approval and this re-send.
    throw new BccApiError("bcc_unauthorized", `Viewer changed before retrying ${path}`, 401, null);
  }
  let effectiveToken = retryWith !== null ? retryWith.token : token;
  if (sessionExpired && token !== null && token !== "") {
    effectiveToken = await resolveAuthFailure(token);
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (effectiveToken !== null && effectiveToken !== "") {
    headers["Authorization"] = `Bearer ${effectiveToken}`;
  }
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const url = `${clientEnv.BCC_API_URL}/wp-json/bcc-trust/v1${path}`;

  const requestInit: RequestInit = {
    method: options.method ?? "GET",
    headers,
    // "omit" is load-bearing — identical to client.ts. Sending cookies
    // re-opens three empirically observed production failures on the
    // Vercel→Hostinger/LiteSpeed chain (2026-05-21): a stale wp-admin
    // cookie fires WP cookie-auth before BearerAuth → silent 401; the
    // cookie splits the cache bucket; and the extra header weight can
    // push Authorization over LiteSpeed's HTTP/2 header budget. Bearer
    // JWT is the only credential this API uses.
    credentials: "omit",
  };
  if (options.body !== undefined) {
    requestInit.body = JSON.stringify(options.body);
  }
  if (options.signal !== undefined) {
    requestInit.signal = options.signal;
  }

  const response = await fetch(url, requestInit);

  let parsed: unknown;
  try {
    parsed = await response.json();
  } catch {
    throw new BccApiError(
      "bcc_invalid_response",
      `Non-JSON response from ${path} (${response.status})`,
      response.status,
      null,
    );
  }

  if (!response.ok) {
    // A 401 on a request that carried a bearer is not proof the session
    // is over: it may be an endpoint-specific denial, a rate limit, or a
    // transient server fault. Ask the refresh endpoint and let the shared
    // classifier decide; it ends the session only on a definitive
    // rejection, and never hands back the refused token.
    if (response.status === 401 && effectiveToken !== null && effectiveToken !== "") {
      // The bearer may have been REPLACED while this was in flight; then
      // the 401 is about the old token, not the session. Retry once with
      // the newer one rather than refreshing a superseded token, which the
      // server rejects and which used to end the session.
      if (!swapRetried) {
        const newer = await supersedingBearer(effectiveToken, epochAtDispatch);
        if (newer !== null) {
          return bccTrustFetchOnce<T>(path, options, { token: newer, epoch: epochAtDispatch });
        }
      }
      await resolveAuthFailure(effectiveToken);
    }
    if (isErrorEnvelope(parsed)) {
      throw new BccApiError(parsed.error.code, parsed.error.message, response.status, parsed);
    }
    // Tolerance, as for bcc-search: WordPress's own flat error, or JSON from
    // something that isn't our API.
    const legacy = isLegacyWpError(parsed) ? parsed : null;
    throw new BccApiError(
      legacy?.code ?? "bcc_unexpected_status",
      legacy?.message ?? `Unexpected ${response.status} from ${path}`,
      response.status,
      null,
    );
  }

  if (!isTrustEnvelope<T>(parsed)) {
    throw new BccApiError(
      "bcc_invalid_envelope",
      `Response from ${path} did not match the bcc-trust envelope shape`,
      response.status,
      null,
    );
  }
  return parsed.data;
}

function isTrustEnvelope<T>(value: unknown): value is BccTrustSuccessEnvelope<T> {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return v["success"] === true && "data" in v;
}
