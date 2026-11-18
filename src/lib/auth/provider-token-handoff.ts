/**
 * How a new OAuth member's provider token gets from NextAuth's callback to
 * /signup/complete-profile.
 *
 * The token is a credential (POST /auth/oauth-complete exchanges it for an
 * account). It travels in a short-lived cookie that only the
 * complete-profile path receives, never in the URL. A URL is recorded in
 * the browser's History list, can be copied or shared, and, as a query,
 * reaches request logs; a cookie does none of these.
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

/**
 * Read the provider token cookie and delete it. Returns "" when there is
 * none (or it is unreadable). Browser only.
 *
 * Next writes the value with encodeURIComponent, so it is decoded here.
 * The longest path is listed first, so the first match is the one
 * lib/auth.ts set for this page.
 */
export function takeProviderTokenCookie(): string {
  const prefix = `${PROVIDER_TOKEN_COOKIE}=`;
  const raw = document.cookie
    .split(/;\s*/)
    .find((pair) => pair.startsWith(prefix));
  if (raw === undefined) return "";
  document.cookie =
    `${PROVIDER_TOKEN_COOKIE}=; Path=${PROVIDER_TOKEN_COOKIE_PATH}; Max-Age=0; SameSite=Lax` +
    (window.location.protocol === "https:" ? "; Secure" : "");
  try {
    return decodeURIComponent(raw.slice(prefix.length));
  } catch {
    return "";
  }
}
