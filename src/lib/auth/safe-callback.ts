import type { Route } from "next";

/**
 * Returns `raw` as a typed internal Route only if it is a safe same-origin
 * path: a single leading "/", not protocol-relative ("//"), and free of
 * backslashes or whitespace (which browsers can fold into "/"). Otherwise
 * null.
 *
 * This is the frontend mirror of the backend FrontendRedirect::validateReturnTo
 * posture — it exists so a `?callbackUrl=https://evil` (or `//evil`) query
 * param cannot bounce a freshly-authenticated user off-origin (open redirect
 * → credential phishing). Callers fall back to their normal post-login route
 * when this returns null.
 */
export function safeCallbackPath(raw: string | null | undefined): Route | null {
  if (typeof raw !== "string" || raw === "") return null;
  // Single leading slash, second char not "/" or "\", no whitespace/backslash anywhere.
  if (!/^\/(?![/\\])[^\s\\]*$/.test(raw)) return null;
  return raw as Route;
}

/** The sign-in page and its second step: no place to return to after signing in. */
const SIGN_IN_PAGE = /^\/login(?:[/?#]|$)/;

/**
 * The same for the sign-in page's own address, where NextAuth writes the
 * page to return to with our origin in front: `https://<us>/halls` instead
 * of `/halls`. An address on exactly `origin` is cut down to its path; any
 * other origin gives null. The path still has to pass `safeCallbackPath`,
 * and it never leads back to the sign-in page itself.
 */
export function safeCallbackPathOn(origin: string, raw: string | null | undefined): Route | null {
  const path = safeCallbackPath(pathOn(origin, raw));
  return path === null || SIGN_IN_PAGE.test(path) ? null : path;
}

function pathOn(origin: string, raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  if (!/^https?:/i.test(raw)) return raw;
  try {
    const url = new URL(raw);
    return url.origin === origin ? `${url.pathname}${url.search}${url.hash}` : null;
  } catch {
    return null;
  }
}
