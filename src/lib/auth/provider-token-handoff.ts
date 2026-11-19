/**
 * How NextAuth's callback hands a new OAuth member over to
 * /signup/complete-profile.
 *
 * The provider token is a credential (POST /auth/oauth-complete exchanges
 * it for an account), and the provider's email address is personal data.
 * Neither goes in the URL. A URL is recorded in the browser's History list,
 * can be copied or shared, and, as a query, reaches request logs and
 * Referers. A cookie does none of these.
 *
 * The cookie carries the token and one yes/no: whether the page must ask
 * for an email address, because the provider supplied none (X never does).
 * It never carries the address. oauth-complete uses the address the backend
 * stored on the token, and reads a typed one only when that is empty.
 *
 * lib/auth.ts sets the cookie on the callback's 302. The page reads it
 * once at mount and deletes it right away. It is readable by script, not
 * HttpOnly, because the page sends the token from the browser, exactly as
 * it always has. The Path keeps it off every other request, and Max-Age
 * only needs to cover the redirect and one page load. The backend token
 * itself expires after 15 minutes either way.
 *
 * Client-safe: nothing here imports server code.
 */

export const PROVIDER_TOKEN_COOKIE = "bcc_oauth_pt";
export const PROVIDER_TOKEN_COOKIE_PATH = "/signup/complete-profile";
/** Seconds. Long enough for the redirect and a slow page load, no longer. */
export const PROVIDER_TOKEN_COOKIE_MAX_AGE_S = 300;

/** What the callback hands the page. Never the email address itself. */
export interface ProviderHandoff {
  /** The provider token for POST /auth/oauth-complete. */
  pt: string;
  /** True when the provider supplied no email, so the page must ask for one. */
  collectEmail: boolean;
}

/** The cookie's value, as lib/auth.ts writes it. Next URI-encodes it. */
export function providerHandoffCookieValue(handoff: ProviderHandoff): string {
  return JSON.stringify({ pt: handoff.pt, collect_email: handoff.collectEmail });
}

/**
 * Read the handoff cookie and delete it. Browser only.
 *
 * Returns null when there is none, or when it is not exactly what
 * lib/auth.ts writes (fail closed: the page then has no token and shows
 * "Session expired"). The longest path is listed first, so the first match
 * is the one lib/auth.ts set for this page.
 */
export function takeProviderHandoffCookie(): ProviderHandoff | null {
  const prefix = `${PROVIDER_TOKEN_COOKIE}=`;
  const raw = document.cookie
    .split(/;\s*/)
    .find((pair) => pair.startsWith(prefix));
  if (raw === undefined) return null;
  document.cookie =
    `${PROVIDER_TOKEN_COOKIE}=; Path=${PROVIDER_TOKEN_COOKIE_PATH}; Max-Age=0; SameSite=Lax` +
    (window.location.protocol === "https:" ? "; Secure" : "");
  return parseProviderHandoff(raw.slice(prefix.length));
}

function parseProviderHandoff(encoded: string): ProviderHandoff | null {
  let value: unknown;
  try {
    value = JSON.parse(decodeURIComponent(encoded));
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null) return null;
  const { pt, collect_email: collectEmail } = value as Record<string, unknown>;
  if (typeof pt !== "string" || pt === "" || typeof collectEmail !== "boolean") return null;
  return { pt, collectEmail };
}
