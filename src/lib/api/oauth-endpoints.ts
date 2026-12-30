/**
 * §V1.5 — typed wrappers for X (Twitter) + GitHub OAuth verification.
 *
 * Backend: bcc-trust plugin's XController + GitHubController, mounted at
 * /wp-json/bcc-trust/v1/{x,github}/*. Auth: bearer JWT (the bcc-trust
 * BearerAuth filter sets current_user before permission_check fires).
 *
 * Envelope wrinkle:
 *   The bcc-trust/v1 namespace returns `{success: true, data: {...}}`,
 *   NOT the bcc/v1 `{data, _meta}` envelope. The standard `bccFetch`
 *   helper rejects responses without `_meta`, so this file uses a
 *   dedicated `bccTrustFetch` that understands the older shape.
 *
 * Return flow:
 *   Connect-init endpoints accept a `return_to` query parameter on the
 *   BCC_FRONTEND_ORIGIN allowlist. The callback redirects to the fixed
 *   `/connect/return` page (the server chooses the path), which reads a
 *   one-time ticket from the URL fragment and calls `/{x,github}/complete`
 *   with the bearer. The provider redirect carries no bearer, so nothing
 *   can be finished on the callback itself.
 *
 * Disconnect: bearer JWT alone is sufficient (the wp_verify_nonce check
 * was removed when this file landed — it was incompatible with headless
 * callers). No X-WP-Nonce header required.
 *
 * Connecting and disconnecting go out only as the member this tab shows
 * (`onlyAsShownMember`). For connecting that is the START: the server ties
 * the provider's page to the member who asked for it.
 */

import { bccTrustFetch } from "@/lib/api/bcc-trust-client";
import { CONNECT_RETURN_PATH } from "@/lib/oauth/connect-return";
import type {
  GitHubAuthUrlResponse,
  GitHubCompleteResponse,
  GitHubDisconnectResponse,
  GitHubRefreshResponse,
  GitHubStatusResponse,
  XAuthUrlResponse,
  XCompleteResponse,
  XDisconnectResponse,
  XStatusResponse,
  XVerifyShareResponse,
} from "@/lib/api/types";

/**
 * Build the `?return_to=...` query suffix. The link flows always return to
 * the fixed `/connect/return` page (CONNECT_RETURN_PATH): the page that reads
 * the one-time ticket and runs `complete`. The path is NOT a free choice any
 * more, so no caller can pick another landing page; only the origin varies
 * (it is `window.location.origin`, so the active Next.js host), and the
 * backend rejects anything outside its BCC_FRONTEND_ORIGIN allowlist. The
 * server also ignores the path and lands on the same page itself.
 */
function returnToQuery(): string {
  const target = `${window.location.origin}${CONNECT_RETURN_PATH}`;
  return `?return_to=${encodeURIComponent(target)}`;
}

// ─────────────────────────────────────────────────────────────────────
// X (Twitter)
// ─────────────────────────────────────────────────────────────────────

export function getXStatus(signal?: AbortSignal): Promise<XStatusResponse> {
  const init: { method: "GET"; signal?: AbortSignal } = { method: "GET" };
  if (signal !== undefined) init.signal = signal;
  return bccTrustFetch<XStatusResponse>("/x/status", init);
}

/**
 * Returns the X OAuth authorization URL. Caller is responsible for
 * `window.location.href = response.auth_url`. Backend persists the
 * supplied return_to under the current user, then uses it for the
 * post-callback redirect.
 */
export function getXAuthUrl(): Promise<XAuthUrlResponse> {
  return bccTrustFetch<XAuthUrlResponse>(`/x/auth${returnToQuery()}`, {
    method: "GET",
    onlyAsShownMember: true,
  });
}

/**
 * POST /x/complete. Finishes a link the callback parked: needs the bearer of
 * the member who started it AND the one-time ticket the returning browser
 * received in the URL fragment. The ticket goes in the body, never the URL.
 */
export function completeX(ticket: string): Promise<XCompleteResponse> {
  return bccTrustFetch<XCompleteResponse>("/x/complete", {
    method: "POST",
    body: { ticket },
  });
}

export function disconnectX(): Promise<XDisconnectResponse> {
  return bccTrustFetch<XDisconnectResponse>("/x/disconnect", {
    method: "POST",
    onlyAsShownMember: true,
  });
}

export function verifyXShare(): Promise<XVerifyShareResponse> {
  return bccTrustFetch<XVerifyShareResponse>("/x/verify-share", { method: "POST" });
}

// ─────────────────────────────────────────────────────────────────────
// GitHub
// ─────────────────────────────────────────────────────────────────────

export function getGitHubStatus(signal?: AbortSignal): Promise<GitHubStatusResponse> {
  const init: { method: "GET"; signal?: AbortSignal } = { method: "GET" };
  if (signal !== undefined) init.signal = signal;
  return bccTrustFetch<GitHubStatusResponse>("/github/status", init);
}

export function getGitHubAuthUrl(): Promise<GitHubAuthUrlResponse> {
  return bccTrustFetch<GitHubAuthUrlResponse>(
    `/github/auth${returnToQuery()}`,
    { method: "GET", onlyAsShownMember: true },
  );
}

/** POST /github/complete. Same contract as `completeX`. */
export function completeGitHub(ticket: string): Promise<GitHubCompleteResponse> {
  return bccTrustFetch<GitHubCompleteResponse>("/github/complete", {
    method: "POST",
    body: { ticket },
  });
}

export function disconnectGitHub(): Promise<GitHubDisconnectResponse> {
  return bccTrustFetch<GitHubDisconnectResponse>("/github/disconnect", {
    method: "POST",
    onlyAsShownMember: true,
  });
}

/**
 * POST /github/refresh. Re-fetches the connected member's GitHub stats.
 * The server answers `bcc_internal` (500) when GitHub isn't connected, so
 * callers offer this only while the status says connected.
 */
export function refreshGitHub(): Promise<GitHubRefreshResponse> {
  return bccTrustFetch<GitHubRefreshResponse>("/github/refresh", {
    method: "POST",
  });
}
