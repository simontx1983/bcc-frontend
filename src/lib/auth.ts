/**
 * NextAuth options — session bridging for BCC bearer tokens.
 *
 * Architecture:
 *   1. The login form calls bcc-trust /auth/login from the browser (and
 *      /auth/2fa/verify when required), then signIn("bcc-verified", …)
 *      with the minted token. Wallet login uses the "wallet" provider,
 *      which calls /auth/wallet-login server-side.
 *   2. The provider's authorize() builds the session user
 *   3. On success, return User { id, handle, bccToken }
 *   4. On non-2xx, throw Error("bcc_*") so signIn(...).error carries
 *      the specific code (NextAuth surfaces error.message verbatim
 *      when redirect:false). UI in login/page.tsx maps codes → copy.
 *   5. Returned User feeds the jwt callback → stored in the
 *      NextAuth-signed session JWT (separate from the BCC token).
 *   6. session callback exposes session.user + session.bccToken to
 *      every component via useSession().
 *
 * Why two JWTs (NextAuth session JWT + BCC bearer JWT)?
 *   The NextAuth session JWT is HttpOnly cookie-based, signed with
 *   NEXTAUTH_SECRET, and used to track *who is logged in to this app*.
 *   The BCC bearer JWT is what the WordPress backend accepts via
 *   `Authorization: Bearer`, signed with `wp_salt('auth')`. Storing
 *   the BCC token *inside* the NextAuth session keeps it out of
 *   localStorage (XSS-safer) and lets useSession() expose it.
 *
 * The authOptions object is exported separately so server components
 * (e.g. /onboarding) can do:
 *   const session = await getServerSession(authOptions);
 * without dragging the route handler into their bundle.
 */

import { createHmac, randomBytes } from "node:crypto";

import type { NextAuthOptions, SignInStanding } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import TwitterProvider from "next-auth/providers/twitter";
import { cookies } from "next/headers";

import { analyticsIdFor } from "@/lib/analytics/analytics-id";
import { appOrigin } from "@/lib/app-origin";
import { githubSignInConfigured, githubSignInProvider } from "@/lib/auth/github-signin";
import {
  bearerFailsConsistencyCheck,
  readBearerConsistencyClaims,
  readBearerTimes,
} from "@/lib/auth/bearer-claims";
import {
  PROVIDER_TOKEN_COOKIE,
  PROVIDER_TOKEN_COOKIE_MAX_AGE_S,
  PROVIDER_TOKEN_COOKIE_PATH,
  providerHandoffCookieValue,
  type ProviderHandoff,
} from "@/lib/auth/provider-token-handoff";
import { askOnceMore, gotNoAnswer } from "@/lib/auth/no-answer";
import { SIGN_IN_NO_ANSWER, SIGN_IN_TOO_MANY } from "@/lib/auth/sign-in-errors";
import { clientEnv, serverEnv } from "@/lib/env";
import { isCode } from "@/lib/api/errors";
import { BccApiError, type ApiSuccess, type AuthTokenResponse } from "@/lib/api/types";
import type { OAuthHandleRequiredResponse } from "@/lib/api/auth-endpoints";

/** The characters WordPress keeps in front of the "@" (sanitize_email). */
const EMAIL_LOCAL_PART = /^[a-zA-Z0-9!#$%&'*+/=?^_`{|}~.-]+$/;
/** One part of the domain, between the dots. Hyphens at its ends are checked apart. */
const EMAIL_DOMAIN_PART = /^[a-zA-Z0-9-]+$/;

/**
 * Is this a plain email address: one that WordPress's `sanitize_email()`
 * leaves exactly as it is? Nothing is trimmed or converted here: an address
 * passes as it stands, or it doesn't pass.
 */
function isPlainEmail(email: string): boolean {
  const at = email.indexOf("@");
  if (email.length < 6 || !EMAIL_LOCAL_PART.test(email.slice(0, Math.max(at, 0)))) return false;
  const domainParts = email.slice(at + 1).split(".");
  return (
    domainParts.length >= 2 &&
    domainParts.every((part) => EMAIL_DOMAIN_PART.test(part) && !part.startsWith("-") && !part.endsWith("-"))
  );
}

/**
 * The email an OAuth sign-in may forward to the BCC bridge, or "".
 *
 * The backend links accounts BY EMAIL (OAuthController: provider-id
 * lookup, then an email-match fallback) and treats any email it receives
 * at /auth/oauth as provider-verified when it creates the account in
 * oauth-complete. So an address the provider has not verified must never
 * reach it. Deny by default:
 *   - Google and GitHub: only when the profile says `email_verified: true`
 *     (GitHub sets it only for an address that is both primary and verified,
 *     lib/auth/github-signin.ts);
 *   - only a plain address (isPlainEmail), and the same one in the provider's
 *     profile. Capitals may differ: NextAuth hands `email` over in lower case;
 *   - every other provider (X returns no email): "", whatever the profile says.
 * An empty email is X's existing path: no email match, and
 * /signup/complete-profile collects a typed address that goes through
 * email verification.
 */
export function verifiedOAuthEmail(
  provider: string,
  email: string | null | undefined,
  profile: unknown,
): string {
  if ((provider !== "google" && provider !== "github") || typeof email !== "string" || email === "") return "";
  if (typeof profile !== "object" || profile === null) return "";
  const confirmed = profile as { email?: unknown; email_verified?: unknown };
  if (confirmed.email_verified !== true || typeof confirmed.email !== "string") return "";
  if (!isPlainEmail(email) || !isPlainEmail(confirmed.email)) return "";
  return confirmed.email.toLowerCase() === email.toLowerCase() ? email : "";
}

/**
 * The email fields of an /auth/oauth bridge body.
 *
 * `email_verified: true` (a JSON boolean) is present exactly when
 * {@link verifiedOAuthEmail} let a Google or GitHub address through, and omitted
 * otherwise, so the backend can require a positive assertion rather
 * than inferring "verified" from the email being present. Today's
 * backend ignores the key, and the signature covers the raw body as
 * sent, so adding it changes nothing until the backend reads it.
 */
export function oauthBridgeEmail(
  provider: string,
  email: string | null | undefined,
  profile: unknown,
): { email: string; email_verified?: true } {
  const verified = verifiedOAuthEmail(provider, email, profile);
  return verified === "" ? { email: "" } : { email: verified, email_verified: true };
}

/** What a credentials sign-in puts on the session. */
interface SignedInUser {
  id: string;
  handle: string;
  bccToken: string;
  bccTokenExpiresAt: number;
  inGoodStanding: boolean;
  canModerate?: boolean;
  suspended?: boolean;
  termsPending?: true;
}

/**
 * The session fields of a server answer whose identity was checked: an auth
 * response, or GET /auth/session.
 *
 * The flags are display only; the server decides on every request.
 * `in_good_standing` defaults to false, so a backend without the field
 * shows nothing. The other two stay ABSENT, not false, when the answer has
 * no boolean (bcc-trust #876; contract v1.136, F-582). `terms_pending` is
 * sent only while the question is open, so absent means nothing to ask.
 */
function signedInUser(
  data: { user_id: number; handle: string; in_good_standing?: unknown; can_moderate?: unknown; suspended?: unknown; terms_pending?: unknown },
  bccToken: string,
  bccTokenExpiresAt: number,
): SignedInUser {
  return {
    id: String(data.user_id),
    handle: data.handle,
    bccToken,
    bccTokenExpiresAt,
    inGoodStanding: data.in_good_standing === true,
    ...(typeof data.can_moderate === "boolean" ? { canModerate: data.can_moderate } : {}),
    ...(typeof data.suspended === "boolean" ? { suspended: data.suspended } : {}),
    ...(data.terms_pending === true ? { termsPending: true as const } : {}),
  };
}

/** GET /auth/session's `data`: the identity checked, the rest as it came. */
interface BccSessionData {
  user_id: number;
  handle: string;
  /** Unix seconds: the token's own `exp`. */
  expires_at?: unknown;
  in_good_standing?: unknown;
  can_moderate?: unknown;
  suspended?: unknown;
  terms_pending?: unknown;
}

/**
 * Ask the server whose session a BCC token is.
 *
 * `GET /auth/session` validates the presented bearer (signature, version,
 * revocation, expiry) and answers with the CURRENT handle and standing, so
 * it is right straight after a rename, when the token's own claim is not.
 * Throws the server's `bcc_*` code, `bcc_network_error` or
 * `bcc_invalid_envelope`.
 */
async function readBccSession(bccToken: string, timeoutMs: number): Promise<BccSessionData> {
  let response: Response;
  try {
    response = await fetch(`${clientEnv.BCC_API_URL}/wp-json/bcc/v1/auth/session`, {
      method: "GET",
      headers: { Accept: "application/json", Authorization: `Bearer ${bccToken}` },
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new Error("bcc_network_error");
  }

  const parsed = (await response.json().catch(() => null)) as
    | { data?: Partial<BccSessionData> | null; error?: { code?: unknown } }
    | null;
  if (!response.ok) {
    const code = parsed?.error?.code;
    throw new Error(typeof code === "string" && code !== "" ? code : "bcc_unknown");
  }

  const data = parsed?.data;
  const userId = data?.user_id;
  const handle = data?.handle;
  if (typeof userId !== "number" || !Number.isInteger(userId) || userId <= 0 || typeof handle !== "string" || handle === "") {
    throw new Error("bcc_invalid_envelope");
  }
  return { ...data, user_id: userId, handle };
}

/**
 * F-333 / F-582: the account's CURRENT handle and standing for a session
 * token. `suspended` is included only when it is a boolean. Returns null on
 * any failure; the caller then keeps what it had.
 */
async function fetchCurrentSession(
  bccToken: string,
): Promise<{ userId: string; handle: string; suspended?: boolean; termsPending: boolean } | null> {
  try {
    const { user_id, handle, suspended, terms_pending } = await readBccSession(bccToken, 5_000);
    return {
      userId: String(user_id),
      handle,
      ...(typeof suspended === "boolean" ? { suspended } : {}),
      termsPending: terms_pending === true,
    };
  } catch {
    return null;
  }
}

/**
 * The "bcc-verified" sign-in: the session for a token the server just
 * minted, built from the server's answer alone.
 *
 * Throws on any failure, so there is either a whole session or none. That
 * includes an expiry that is missing or already past: it would be a session
 * that names the member but can't make a request.
 */
export async function resolveBccSession(token: string): Promise<SignedInUser> {
  // Longer than a background re-read: the step before it (a code, a link)
  // is spent, so giving up early costs the member a new one.
  const data = await readBccSession(token, 10_000);
  const expiresAt = data.expires_at;
  if (typeof expiresAt !== "number" || !Number.isInteger(expiresAt) || expiresAt * 1000 <= Date.now()) {
    throw new Error("bcc_invalid_envelope");
  }
  return signedInUser(data, token, expiresAt * 1000);
}

/**
 * Shared POST handler for the credentials providers.
 *
 * Both the email and wallet providers POST a JSON body to a bcc-trust
 * `/auth/*` route that returns the same envelope-wrapped
 * AuthTokenResponse on success. Network/transport failure throws
 * `bcc_network_error`; non-2xx responses throw the server's
 * `error.code` verbatim (so the UI can map specific copy per code);
 * shape failures throw `bcc_invalid_envelope`. NextAuth surfaces the
 * thrown message back to the page as `signIn(...).error`.
 */
async function callBccAuth(
  url: string,
  body: Record<string, unknown>
): Promise<SignedInUser> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("bcc_network_error");
  }

  const parsed = (await response.json().catch(() => null)) as
    | ApiSuccess<AuthTokenResponse>
    | { error?: { code?: string } }
    | null;

  if (!response.ok) {
    // Pass the server's actual error.code through verbatim so the UI
    // can map specific copy (bcc_rate_limited ≠ bcc_invalid_credentials,
    // bcc_wallet_not_linked ≠ bcc_signature_invalid, etc.). Fallback is
    // "bcc_unknown" — NOT a guessed-specific code — because pretending
    // we know what failed when we don't is worse than admitting we don't.
    const code =
      parsed && "error" in parsed && parsed.error?.code
        ? parsed.error.code
        : "bcc_unknown";
    throw new Error(code);
  }

  if (
    !parsed ||
    !("data" in parsed) ||
    typeof parsed.data.token !== "string" ||
    typeof parsed.data.user_id !== "number" ||
    typeof parsed.data.handle !== "string" ||
    typeof parsed.data.expires_in !== "number"
  ) {
    throw new Error("bcc_invalid_envelope");
  }

  return signedInUser(parsed.data, parsed.data.token, Date.now() + parsed.data.expires_in * 1000);
}

/**
 * Where a new OAuth member goes to pick a handle. The URL carries neither
 * the provider token nor the email address: handOffToCompleteProfile()
 * puts what the page needs in a cookie.
 *
 * `provider` is for the `signup_completed` analytics method: a provider
 * name, never an identifier, and the page validates it against a closed
 * set.
 */
export function completeProfileUrl(provider: string): string {
  return provider === "google" || provider === "twitter" || provider === "github"
    ? `/signup/complete-profile?provider=${provider}`
    : "/signup/complete-profile";
}

/**
 * Hand the provider token, and whether to ask for an email, to
 * /signup/complete-profile in a short-lived cookie that only that path
 * receives (lib/auth/provider-token-handoff.ts says why not the URL).
 *
 * Called from the signIn callback, which runs inside NextAuth's App Router
 * route handler: Next merges a cookie set there into the handler's
 * response, so it arrives on the same 302 as the redirect. Secure exactly
 * when this app is served over https, as NextAuth's own cookies are (local
 * dev runs on http://localhost).
 */
export async function handOffToCompleteProfile(handoff: ProviderHandoff): Promise<void> {
  (await cookies()).set(PROVIDER_TOKEN_COOKIE, providerHandoffCookieValue(handoff), {
    path:     PROVIDER_TOKEN_COOKIE_PATH,
    maxAge:   PROVIDER_TOKEN_COOKIE_MAX_AGE_S,
    sameSite: "lax",
    secure:   appOrigin().startsWith("https://"),
    httpOnly: false,
  });
}

interface OauthBridgeBody {
  provider: string;
  provider_id: string;
  email: string;
  email_verified?: true;
}

/**
 * Ask /auth/oauth, and once more when nobody answered. Asking twice is
 * harmless: each try is signed anew, and answers with a fresh sign-in or a
 * fresh sign-up token.
 */
function callBccOauth(body: OauthBridgeBody): Promise<AuthTokenResponse | OAuthHandleRequiredResponse> {
  return askOnceMore(() => askBccOauth(body));
}

/**
 * The answer the `signIn` callback got, for the `jwt` callback of the same
 * request: one sign-in, one question.
 *
 * The key is the `account` object NextAuth makes for that request and hands
 * to both. Another request has another object, even for the same person, so
 * it can't find this answer. The answer stays in this server's memory, and
 * goes with the request. Not written onto `account` itself: NextAuth passes
 * that one on to its logger.
 */
const oauthAnswers = new WeakMap<object, AuthTokenResponse>();

/**
 * Taken once. Without an answer there is nothing to make a session of, and
 * one without a token would sign the member out again at once: NextAuth takes
 * the throw to the sign-in page (`?error=Callback`) and sets no session.
 */
function takeOauthAnswer(account: object): AuthTokenResponse {
  const answer = oauthAnswers.get(account);
  oauthAnswers.delete(account);
  if (answer === undefined) throw new Error("bcc_oauth_answer_missing");
  return answer;
}

/**
 * Where a sign-in goes that /auth/oauth didn't let through. `false` is
 * NextAuth's "Access denied". When the account was never looked at, the page
 * says that instead. Only one of two fixed words travels in the URL.
 */
function refusedSignIn(err: unknown): false | string {
  if (gotNoAnswer(err)) return `/auth-error?error=${SIGN_IN_NO_ANSWER}`;
  if (isCode(err, "bcc_rate_limited")) return `/auth-error?error=${SIGN_IN_TOO_MANY}`;
  return false;
}

/** As long as the GitHub sign-in waits for GitHub (lib/auth/github-signin). */
const OAUTH_ANSWER_TIMEOUT_MS = 8_000;

/**
 * POST /auth/oauth — look up or provision a BCC user for an OAuth sign-in.
 * One try; `callBccOauth` above is what the callbacks use.
 *
 * Throws what `fetch` throws when the connection fails or the time is up
 * (a DOMException, which `askOnceMore` doesn't try again), else a BccApiError.
 *
 * Called from the `signIn` callback. Returns AuthTokenResponse for existing
 * users or OAuthHandleRequiredResponse for new users.
 *
 * The provider's own name for the person is not sent: a member's name here
 * is the one they type at sign-up, or their handle.
 *
 * Server-side only; uses the WP REST base URL directly (no session cookie).
 */
async function askBccOauth(body: OauthBridgeBody): Promise<AuthTokenResponse | OAuthHandleRequiredResponse> {
  // Signed server-to-server request. /auth/oauth trusts the OAuth identity
  // we assert (after NextAuth verified the provider token), so we prove we
  // hold BCC_OAUTH_BRIDGE_SECRET by SIGNING the request rather than sending
  // it — the secret never crosses the wire (a TLS-terminating proxy or a
  // request log can't capture a replayable bearer value). The timestamp +
  // single-use nonce bound replay. The signature covers the EXACT raw body
  // bytes we send. Server-side only (NextAuth callback). Backend:
  // OAuthController::oauthBridgeGate.
  const rawBody = JSON.stringify(body);
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const nonce = randomBytes(16).toString("hex");
  const signature = createHmac("sha256", serverEnv.BCC_OAUTH_BRIDGE_SECRET)
    .update(`${timestamp}\n${nonce}\n${rawBody}`)
    .digest("hex");

  const response = await fetch(
    `${clientEnv.BCC_API_URL}/wp-json/bcc/v1/auth/oauth`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-Bcc-Oauth-Timestamp": timestamp,
        "X-Bcc-Oauth-Nonce": nonce,
        "X-Bcc-Oauth-Signature": signature,
      },
      body: rawBody,
      // A server that hangs must not keep the visitor until the host gives up.
      signal: AbortSignal.timeout(OAUTH_ANSWER_TIMEOUT_MS),
    }
  );

  const parsed = (await response.json().catch((err: unknown) => {
    if (err instanceof DOMException) throw err; // the time is up
    return null;
  })) as
    | ApiSuccess<AuthTokenResponse | OAuthHandleRequiredResponse>
    | { error?: { code?: string } }
    | null;

  if (!response.ok) {
    const code =
      parsed && "error" in parsed && parsed.error?.code
        ? parsed.error.code
        : "bcc_unexpected_status";
    throw new BccApiError(code, "OAuth bridge refused", response.status, null);
  }

  if (!parsed || !("data" in parsed)) {
    throw new BccApiError("bcc_invalid_envelope", "OAuth bridge answer unreadable", response.status, null);
  }

  return parsed.data;
}

/**
 * F-358: may `candidate` replace this session's bearer through the jwt
 * `update` seam? Only if its claims name THIS session's user, and — when the
 * current bearer is readable — it is not older than the current one (a lower
 * token version was minted before a revocation the current one carries).
 *
 * The claims are read without signature verification (bearer-claims): this
 * can only REFUSE, never establish anything. An unreadable or claimless
 * candidate, or a session with no user id, is refused.
 */
function bearerMayReplaceSessionBearer(candidate: string, sessionUserId: unknown, current: unknown): boolean {
  const claims = readBearerConsistencyClaims(candidate);
  if (claims === null) {
    return false;
  }
  const userId =
    typeof sessionUserId === "string" || typeof sessionUserId === "number" ? String(sessionUserId) : "";
  if (userId === "" || claims.subject !== userId) {
    return false;
  }
  if (readBearerConsistencyClaims(current) !== null && bearerFailsConsistencyCheck(candidate, current)) {
    return false;
  }
  return true;
}

/** How long after its end the server still renews a token (JwtToken::REFRESH_GRACE_SECONDS). */
const RENEWAL_GRACE_MS = 24 * 60 * 60 * 1000;
/** A token this old is renewed in the background, so an active member never reaches its end. */
const RENEW_AFTER_MS = 24 * 60 * 60 * 1000;

/**
 * How this sign-in stands now. Decided here, on every session read, so a
 * browser with a wrong clock cannot end or stretch anybody's sign-in.
 *
 * The times come from the token itself where they can be read, else from
 * what was stored at sign-in. A token whose life is short is renewed at
 * half of it.
 */
function signInStanding(bearer: unknown, storedEnd: unknown, now: number): SignInStanding {
  if (typeof bearer !== "string" || bearer === "") return "over";
  const times = readBearerTimes(bearer);
  const endsAt = times?.endsAt ?? (typeof storedEnd === "number" ? storedEnd : null);
  if (endsAt === null) return "over";
  if (now >= endsAt + RENEWAL_GRACE_MS) return "over";
  if (now >= endsAt) return "renew-now";
  const renewAt =
    times === null
      ? endsAt - RENEW_AFTER_MS
      : times.madeAt + Math.min(RENEW_AFTER_MS, (times.endsAt - times.madeAt) / 2);
  return now >= renewAt ? "renew-soon" : "live";
}

export const authOptions: NextAuthOptions = {
  // JWT-strategy sessions — required for headless deploys where the
  // Next.js host doesn't share cookies with the WP origin.
  session: {
    strategy: "jwt",
  },

  // Custom sign-in / error pages live under app/login and app/auth-error
  // (we redirect unauthed access to /login from server components; NextAuth
  // redirects rejected sign-ins — most commonly AccessDenied from the
  // signIn callback below — to /auth-error).
  pages: {
    signIn: "/login",
    error: "/auth-error",
  },

  providers: [
    GoogleProvider({
      clientId:     process.env["GOOGLE_CLIENT_ID"]     ?? "",
      clientSecret: process.env["GOOGLE_CLIENT_SECRET"] ?? "",
      authorization: { params: { prompt: "select_account" } },
    }),

    TwitterProvider({
      clientId:     process.env["TWITTER_CLIENT_ID"]     ?? "",
      clientSecret: process.env["TWITTER_CLIENT_SECRET"] ?? "",
      version: "2.0",
      // next-auth's built-in provider hardcodes twitter.com/api.twitter.com,
      // but X's session cookies live on x.com — authorizing against
      // twitter.com can't see an existing x.com login, so it shows a fresh
      // login screen and then loops back to it after auth completes.
      // (Deep-merged with the provider defaults, so scope/params are kept.)
      authorization: { url: "https://x.com/i/oauth2/authorize" },
      token: { url: "https://api.x.com/2/oauth2/token" },
      userinfo: { url: "https://api.x.com/2/users/me" },
    }),

    // GitHub exists only when both settings are present (a preview
    // deployment has neither), and the sign-in and sign-up pages test the
    // same thing before they show the button. The provider's userinfo step
    // keeps only a primary, verified address: lib/auth/github-signin.ts.
    ...(githubSignInConfigured()
      ? [
          githubSignInProvider(
            process.env["GITHUB_CLIENT_ID"] ?? "",
            process.env["GITHUB_CLIENT_SECRET"] ?? "",
          ),
        ]
      : []),

    // No email/password "credentials" provider (F-132). Login posts to
    // /auth/login from the browser and finishes through "bcc-verified".
    // The old provider was unused by the UI but its callback stayed
    // reachable, letting anyone drive /auth/login from the server's IP:
    // a brute-force path that skipped the per-client throttle.

    // Post-verification bridge: signs in with a BCC token the browser just
    // got from /auth/login, /auth/2fa/verify, /auth/verify-email or
    // /auth/oauth-complete.
    //
    // ONLY the token is read. Who it belongs to, its expiry and the display
    // flags come from GET /auth/session. A page from an earlier deployment
    // may still send them; they are ignored.
    Credentials({
      id: "bcc-verified",
      name: "BCC Verified",
      credentials: {
        token: { label: "Token", type: "text" },
      },
      async authorize(credentials) {
        const token = credentials?.token ?? "";
        if (token === "") {
          throw new Error("bcc_invalid_request");
        }
        return await resolveBccSession(token);
      },
    }),

    // Wallet credentials provider — wallet IS the credential.
    // /auth/wallet-login on the backend verifies the signed challenge
    // anonymously and returns the same AuthTokenResponse shape as the
    // email provider, so the session-bridging path doesn't care which
    // route minted the JWT. The actual nonce + sign happens client-side
    // in <WalletAuthButton> before signIn("wallet", …) is called.
    //
    // The `extra` field is JSON-stringified at the call site because
    // NextAuth Credentials values are typed as strings — we re-parse
    // here. An empty string means no extra fields, not an error.
    Credentials({
      id: "wallet",
      name: "wallet",
      credentials: {
        wallet_address: { label: "Wallet Address", type: "text" },
        signature:      { label: "Signature",      type: "text" },
        extra:          { label: "Extra (JSON)",   type: "text" },
      },
      async authorize(credentials) {
        const walletAddress = credentials?.wallet_address?.trim() ?? "";
        const signature     = credentials?.signature ?? "";
        const extraRaw      = credentials?.extra ?? "";

        if (walletAddress === "" || signature === "") {
          throw new Error("bcc_invalid_request");
        }

        let extra: Record<string, unknown> = {};
        if (extraRaw !== "") {
          try {
            const parsed: unknown = JSON.parse(extraRaw);
            if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
              extra = parsed as Record<string, unknown>;
            }
          } catch {
            throw new Error("bcc_invalid_request");
          }
        }

        return await callBccAuth(`${clientEnv.BCC_API_URL}/wp-json/bcc/v1/auth/wallet-login`, {
          wallet_address: walletAddress,
          signature,
          extra,
        });
      },
    }),
  ],

  callbacks: {
    /**
     * OAuth gate — runs after a successful Google/Twitter/GitHub redirect.
     *
     * For credentials providers this is a no-op (authorize() is the
     * gate there). For OAuth, we call /auth/oauth:
     *   - Existing BCC user → return true, and keep the answer for the jwt
     *     callback, which makes the session of it.
     *   - New user → return the /signup/complete-profile URL so NextAuth
     *     redirects there and we collect a handle before creating the account.
     *   - Refused → return false ("Access denied").
     *   - Nobody answered, or too many tries → /auth-error with a fixed
     *     word, because the account was never looked at (refusedSignIn).
     */
    async signIn({ account, user, profile }) {
      if (account?.type !== "oauth") return true;

      let result: Awaited<ReturnType<typeof callBccOauth>>;
      try {
        result = await callBccOauth({
          provider:     account.provider,
          provider_id:  account.providerAccountId,
          ...oauthBridgeEmail(account.provider, user.email, profile),
        });
      } catch (err) {
        return refusedSignIn(err);
      }

      try {
        if ("status" in result && result.status === "handle_required") {
          // If the cookie cannot be set, sign-in fails (catch below)
          // rather than putting the token in the URL. The page asks for
          // an email only when the provider gave none (X never does); the
          // address itself stays on the backend's token.
          await handOffToCompleteProfile({
            pt:           result.provider_token,
            collectEmail: result.email === "",
          });
          return completeProfileUrl(account.provider);
        }

        if ("token" in result && result.token) oauthAnswers.set(account, result);
        return true;
      } catch {
        return false;
      }
    },

    async jwt({ token, user, account, trigger, session }) {
      // OAuth first sign-in — the BCC JWT is in the signIn callback's answer.
      // `account` is only non-null on the very first call after sign-in.
      if (account?.type === "oauth" && user) {
        const result = takeOauthAnswer(account);
        token.id              = String(result.user_id);
        token.handle          = result.handle;
        token.bccToken        = result.token;
        token.bccTokenExpiresAt = Date.now() + result.expires_in * 1000;
        token.inGoodStanding  = result.in_good_standing;
        const canModerate: unknown = result.can_moderate;
        if (typeof canModerate === "boolean") token.canModerate = canModerate;
        const suspended: unknown = result.suspended;
        if (typeof suspended === "boolean") token.suspended = suspended;
        const termsPending: unknown = result.terms_pending;
        if (termsPending === true) token.termsPending = true;
        return token;
      }

      // First-call for credentials providers — copy User fields onto JWT.
      if (user) {
        token.id = user.id;
        token.handle = user.handle;
        token.bccToken = user.bccToken;
        token.bccTokenExpiresAt = user.bccTokenExpiresAt;
        token.inGoodStanding = user.inGoodStanding;
        if (typeof user.canModerate === "boolean") token.canModerate = user.canModerate;
        else delete token.canModerate;
        if (typeof user.suspended === "boolean") token.suspended = user.suspended;
        else delete token.suspended;
        if (user.termsPending === true) token.termsPending = true;
        else delete token.termsPending;
      }

      // Phase β.3 silent-refresh hook. When the SPA's
      // `bccFetchAsClient::tryRefresh` POSTs to /api/auth/session
      // after a successful /auth/refresh round-trip, NextAuth invokes
      // this callback with trigger='update' and the POST body in
      // `session`. We accept ONLY the fields we expect (bccToken +
      // bccTokenExpiresAt) and IGNORE anything else — a compromised
      // page cannot use this seam to forge identity (id / handle /
      // inGoodStanding / canModerate stay at their current values).
      if (trigger === "update" && session !== null && typeof session === "object") {
        const next = session as {
          bccToken?: unknown;
          bccTokenExpiresAt?: unknown;
          refreshHandle?: unknown;
          refreshStanding?: unknown;
        };
        // F-358: a replacement bearer is adopted only when it belongs to
        // THIS session's user — a second layer behind the client's
        // subject + epoch guard (lib/auth/current-bearer), so a token for
        // another account can never be swapped into this session through
        // this seam. Its expiry travels with it: a refused token's expiry
        // is refused too.
        if (
          typeof next.bccToken === "string" &&
          next.bccToken !== "" &&
          bearerMayReplaceSessionBearer(next.bccToken, token.id, token.bccToken)
        ) {
          token.bccToken = next.bccToken;
          // The token's own end, before the browser's reckoning of it: the
          // browser's clock may be wrong.
          const endsAt = readBearerTimes(next.bccToken)?.endsAt ?? next.bccTokenExpiresAt;
          if (typeof endsAt === "number") {
            token.bccTokenExpiresAt = endsAt;
          }
        }
        // F-333: after a handle change the session keeps the old handle
        // (written only at sign-in). The client may ASK for a refresh, but
        // never says what the handle is: the value comes from the server,
        // read with this session's own token, and is adopted only when it
        // belongs to this session's user. A client-supplied `handle` is
        // still ignored, so this seam cannot forge identity.
        // An ended token is only ever renewed, never used for a read.
        const standing = signInStanding(token.bccToken, token.bccTokenExpiresAt, Date.now());
        const usable = standing === "live" || standing === "renew-soon";
        if (next.refreshHandle === true && usable) {
          const current = await fetchCurrentSession(token.bccToken);
          if (current !== null && current.userId === String(token.id)) {
            token.handle = current.handle;
          }
        }
        // F-582: the client may likewise ASK for the standing to be re-read
        // (after a refresh, or for a session from before the field). The
        // value comes from GET /auth/session with this session's own token,
        // adopted only for this session's user; a client-supplied
        // `suspended` is ignored. A failed read changes nothing, so an
        // unknown standing stays unknown (no notice).
        if (next.refreshStanding === true && usable) {
          const current = await fetchCurrentSession(token.bccToken);
          if (current !== null && current.userId === String(token.id)) {
            if (current.suspended !== undefined) token.suspended = current.suspended;
            if (current.termsPending) token.termsPending = true;
            else delete token.termsPending;
          }
        }
      }

      // Past the renewal window nothing can use the token any more, so the
      // cookie stops carrying it. NOT at its end: it is what the renewal is
      // made with. The `session` callback below keeps an ended token out of
      // `bccToken`, which is what every ordinary read uses.
      if (signInStanding(token.bccToken, token.bccTokenExpiresAt, Date.now()) === "over") {
        token.bccToken = "";
      }

      return token;
    },

    async session({ session, token }) {
      // Project the JWT fields onto the session shape useSession() exposes.
      session.user = {
        ...session.user,
        id: token.id,
        handle: token.handle,
        inGoodStanding: token.inGoodStanding,
        // Display only; absent stays absent (the Admin group hides).
        ...(typeof token.canModerate === "boolean" ? { canModerate: token.canModerate } : {}),
        // Display only: the suspension notice. Absent means unknown.
        ...(typeof token.suspended === "boolean" ? { suspended: token.suspended } : {}),
        // Display only: the one open question (TermsQuestion).
        ...(token.termsPending === true ? { termsPending: true as const } : {}),
        // Keyed, server-computed analytics pseudonym; null (no identify)
        // when ANALYTICS_ID_SECRET is unset.
        analyticsId: typeof token.id === "string" ? analyticsIdFor(token.id) : null,
      };
      const standing = signInStanding(token.bccToken, token.bccTokenExpiresAt, Date.now());
      session.bccSignIn = standing;
      session.bccToken = standing === "live" || standing === "renew-soon" ? token.bccToken : "";
      if (standing === "renew-now") session.bccEndedToken = token.bccToken;
      session.bccTokenExpiresAt = token.bccTokenExpiresAt;
      return session;
    },
  },
};
