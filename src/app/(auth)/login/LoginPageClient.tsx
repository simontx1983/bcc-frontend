"use client";

/**
 * Login page — email/handle + password → 2FA challenge → JWT → NextAuth
 * session.
 *
 * The identifier/password form calls /auth/login directly (not via
 * NextAuth's credentials provider). The backend accepts either an email
 * address or a handle on the same field (shape-detected server-side) —
 * one input, no client-side switch. On success the backend always returns
 * a 2FA challenge; we redirect to /login/two-factor which completes the
 * flow and bridges into NextAuth via the "bcc-verified" provider.
 *
 * Wallet login still goes through NextAuth's wallet provider unchanged.
 *
 * Redirect: after full sign-in, replace() to the `callbackUrl` query param
 * (if present) or /onboarding. This URL is threaded through the 2FA page.
 *
 * An already-authenticated visitor never reaches this component — page.tsx
 * (the server wrapper) redirects to / first.
 */

import { Eye, EyeOff } from "lucide-react";
import type { Route } from "next";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState, Suspense } from "react";

import { AuthCard, AuthDivider, SSOButton } from "@/components/auth/AuthCard";
import { TurnstileWidget } from "@/components/auth/TurnstileWidget";
import { WalletAuthButton } from "@/components/auth/WalletAuthButton";
import { WalletSignupPrompt } from "@/components/auth/WalletSignupPrompt";
import { useFocusRequest } from "@/hooks/useFocusRequest";
import { useRest } from "@/hooks/useRest";
import { loginWithIdentifier, resendVerification } from "@/lib/api/auth-endpoints";
import { retryAfterSeconds, tryAgain } from "@/lib/api/errors";
import { BccApiError, type AuthTokenResponse } from "@/lib/api/types";
import { suspendedCredential } from "@/lib/auth/auth-flags";
import { canModerateCredential } from "@/lib/auth/can-moderate";
import { resendInLabel } from "@/lib/auth/code-copy";
import { authErrorCode, NETWORK_ERROR_CODE, NETWORK_ERROR_COPY } from "@/lib/auth/form-errors";
import { loginCaptchaChallenge, type LoginCaptchaChallenge } from "@/lib/auth/login-captcha";
import { stashPendingVerificationEmail } from "@/lib/auth/pending-verification-email";
import { safeCallbackPath, safeCallbackPathOn } from "@/lib/auth/safe-callback";
import { signInErrorCopy } from "@/lib/auth/sign-in-errors";
import { signUpHref } from "@/lib/auth/sign-in-link";
import { rememberInTab, rememberSignupReturnTo, writeOnboardingReturnTo } from "@/lib/onboarding/return-to";
import { stashChallengeToken } from "@/lib/auth/two-factor-challenge";

const ERROR_COPY: Record<string, string> = {
  bcc_invalid_credentials:  "Invalid email/handle or password.",
  bcc_invalid_request:      "Email/handle and password are required.",
  bcc_invalid_state:        "This account is missing a handle. Contact support.",
  bcc_unknown:              "Sign-in failed. Try again, or contact support if the issue persists.",
  // Email verification gate — set by /auth/login when _bcc_email_verified = '0'.
  bcc_email_not_verified:   "Please verify your email address before signing in.",
  // A step-up this client can't render (unknown provider, no site key).
  bcc_captcha_required:     "Sign-in needs an extra check we can't show right now. Wait a few minutes, then try again.",
  // UI audit B-09: the request never reached the server.
  [NETWORK_ERROR_CODE]:     NETWORK_ERROR_COPY,
};

/** The error message's id: the fields it is about point at it, and focus can land on it. */
const ERROR_ID = "login-error";

/**
 * F-378: an unverified sign-in by HANDLE can ask for a new verification
 * email (POST /auth/resend-verification takes `identifier`, contract
 * v1.175). The success line points at the emailed LINK: it works on its
 * own, while the 6-digit code would still need the address at
 * /verify-email. It stays hedged like /verify-email's ("if"), since the
 * endpoint answers the same whether or not anything was sent.
 */
const RESEND_BY_HANDLE_COPY = {
  idle:        "Resend verification email",
  sending:     "Sending…",
  sent:        "Email sent",
  success:     "If this account is waiting on verification, a new email is on its way. Open the link in it to verify, then sign in.",
  failed:      "Couldn't send a new email just now. Check your connection and try again.",
} as const;

/** After a real send, the button rests this long (as on verify-email). */
const RESEND_COOLDOWN_SECONDS = 60;

/** The captcha step-up (v1.161) — copy keyed on what just happened. */
const CAPTCHA_COPY = {
  needed:  "Complete the check below, then press Sign in again.",
  retry:   "That check expired or didn't go through. Complete it again, then press Sign in.",
  pending: "Complete the check below first.",
} as const;

/**
 * NextAuth's client reads `error` from this page's address after a wallet
 * sign-in, and takes an old one for a new failure. Other params stay.
 */
function removeErrorFromUrl(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has("error")) return;
  url.searchParams.delete("error");
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}

/** `githubEnabled`: the server found both GitHub settings (lib/auth/github-signin). */
function LoginPageContent({ githubEnabled }: { githubEnabled: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl");
  // Only ever follow a same-origin internal path — blocks open-redirect phishing.
  // After a failed Google, X or GitHub sign-in NextAuth writes it as a full
  // address on our origin, which the server doesn't know: only the link to
  // sign-up is drawn there, and gets that page once the page runs.
  const safeCallback = typeof window === "undefined"
    ? safeCallbackPath(callbackUrl)
    : safeCallbackPathOn(window.location.origin, callbackUrl);
  const [signUpTarget, setSignUpTarget] = useState(() => safeCallbackPath(callbackUrl));
  useEffect(() => setSignUpTarget(safeCallback), [safeCallback]);

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  /** F-264: a synchronous latch, so one sign-in runs at a time. */
  const inFlightRef = useRef(false);
  const [showPassword, setShowPassword] = useState(false);
  /**
   * NextAuth returns here with `?error=<Code>` when a sign-in with Google, X
   * or GitHub was cancelled or failed. Read once, because the effect below
   * takes the code out of the address. The next sign-in clears the reason.
   */
  const [providerReason] = useState<string | null>(() => {
    const code = searchParams.get("error");
    return code ? signInErrorCopy(code).subheading : null;
  });
  const [error, setError] = useState<string | null>(providerReason);
  const [submitting, setSubmitting] = useState(false);
  const [walletSignupOpen, setWalletSignupOpen] = useState(false);
  // F-263 (M22): the chain the visitor just tried, so the sign-up prompt
  // starts on it instead of the default.
  const [walletSignupChain, setWalletSignupChain] = useState<string | null>(null);
  /** Set to the email address when the server blocks login with bcc_email_not_verified.
   * Only set when `identifier` itself was an email — if the user typed a
   * handle instead, we don't have their address to hand /verify-email, so
   * the shortcut link is omitted (the generic error still shows). The link
   * hands it over in sessionStorage, never the URL
   * (lib/auth/pending-verification-email). */
  const [notVerifiedEmail, setNotVerifiedEmail] = useState<string | null>(null);
  /** F-378: the handle, when the blocked sign-in used one (no address to hand over). */
  const [notVerifiedHandle, setNotVerifiedHandle] = useState<string | null>(null);
  /**
   * The captcha step-up (lib/auth/login-captcha). `captcha` is set once the
   * server answers bcc_captcha_required and stays for the page's life;
   * `captchaToken` is the widget's single-use token, spent by any submit.
   */
  const [captcha, setCaptcha] = useState<LoginCaptchaChallenge | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  /**
   * UI audit B-09: the refusal names the email/handle and password pair, so
   * both fields are marked invalid and described by the error until the
   * next submit. Typing in either one clears it.
   */
  const [credentialsRefused, setCredentialsRefused] = useState(false);
  /**
   * The submit button is disabled while the request runs, so the browser has
   * moved focus to <body> by the time an error shows. After a failure, focus
   * goes to the first field the error is about, or to the error itself.
   */
  const focusAfterRender = useFocusRequest();
  // Arriving with a failed sign-in: the reason sits below the buttons, out
  // of view on a phone, so it gets focus like every other error here.
  useEffect(() => {
    if (providerReason !== null) focusAfterRender(ERROR_ID);
  }, [providerReason, focusAfterRender]);
  useEffect(removeErrorFromUrl, []);
  /** Another way of signing in was started: the old reason goes, the form's own errors stay. */
  function clearProviderReason(): void {
    setError((shown) => (shown === providerReason ? null : shown));
  }
  /** With Google, X or GitHub, which may turn out to be a sign-up: that one keeps the page too. */
  function startWithProvider(): void {
    clearProviderReason();
    rememberSignupReturnTo(safeCallback);
  }

  function targetAfterLogin(): Route {
    // Returning sign-in lands on the Floor, not /onboarding. The wizard is
    // reached only right after signup (verify-email → complete-profile →
    // /onboarding). Sending returning users to /onboarding made the page's
    // server gate ("already onboarded? → /") flash the wizard before
    // bouncing them home. A same-origin callbackUrl still wins when present.
    return safeCallback ?? "/";
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // F-264: one sign-in at a time. `submitting` disables the button only
    // after a re-render, so two submits in the same frame (a double-click,
    // or Enter and a click) both got this far; the ref is set at once.
    if (inFlightRef.current) return;
    setError(null);
    setNotVerifiedEmail(null);
    setNotVerifiedHandle(null);
    setCredentialsRefused(false);
    if (captcha !== null && captchaToken === null) {
      setError(CAPTCHA_COPY.pending);
      focusAfterRender(ERROR_ID);
      return;
    }
    inFlightRef.current = true;
    setSubmitting(true);
    const sentToken = captchaToken;
    // Set when this attempt hands off to another page (the 2FA step, or the
    // signed-in target). The form then stays locked: re-enabling it while
    // the page is leaving let a second sign-in start. Every other ending —
    // a refusal, a network error, an unexpected throw — releases it below.
    let navigating = false;

    try {
      const resp = await loginWithIdentifier(identifier, password, sentToken ?? undefined);

      if ("status" in resp && resp.status === "2fa_required") {
        // The challenge token goes through sessionStorage, never the URL
        // (history, Referer and access logs) — see lib/auth/two-factor-challenge.
        stashChallengeToken(resp.challenge_token);
        const params = new URLSearchParams();
        if (safeCallback !== null) {
          params.set("callbackUrl", safeCallback);
        }
        const qs = params.toString();
        router.replace(`/login/two-factor${qs === "" ? "" : `?${qs}`}` as Route);
        navigating = true;
        return;
      }

      // Fallback: backend returned a JWT directly (future: 2FA disabled).
      const jwtResp = resp as AuthTokenResponse;
      const result = await signIn("bcc-verified", {
        user_id:          String(jwtResp.user_id),
        handle:           jwtResp.handle,
        token:            jwtResp.token,
        expires_in:       String(jwtResp.expires_in),
        in_good_standing: String(jwtResp.in_good_standing),
        ...canModerateCredential(jwtResp),
        ...suspendedCredential(jwtResp),
        redirect:         false,
      });
      if (result?.ok) {
        router.replace(targetAfterLogin());
        navigating = true;
      } else {
        setError("Sign-in failed. Try again.");
        focusAfterRender(ERROR_ID);
      }
    } catch (err) {
      // A token is single-use: whatever the answer, it is spent. Reset the
      // widget for a fresh one.
      if (sentToken !== null) {
        setCaptchaToken(null);
        setCaptchaReset((n) => n + 1);
      }
      const challenge = loginCaptchaChallenge(err);
      if (challenge !== null) {
        setCaptcha(challenge);
        setError(sentToken !== null ? CAPTCHA_COPY.retry : CAPTCHA_COPY.needed);
        focusAfterRender(ERROR_ID);
        return;
      }
      // §γ — an unrenderable step-up falls to ERROR_COPY like any code.
      const code = authErrorCode(err);
      setError(
        code === "bcc_rate_limited"
          ? `Too many sign-in attempts. ${tryAgain(err, "Try again")}.`
          : (ERROR_COPY[code] ?? "Sign-in failed. Try again."),
      );
      if (code === "bcc_invalid_credentials") {
        setCredentialsRefused(true);
        focusAfterRender("identifier");
      } else {
        focusAfterRender(ERROR_ID);
      }
      if (code === "bcc_email_not_verified") {
        // Confirming the email signs them in, on another page.
        if (safeCallback !== null) rememberInTab(safeCallback);
        // An address has something before its "@"; "@anvil" is a handle
        // (the resend endpoint ignores one leading "@").
        const typed = identifier.trim();
        if (typed.indexOf("@") > 0) {
          setNotVerifiedEmail(typed);
        } else if (typed !== "") {
          setNotVerifiedHandle(typed);
        }
      }
    } finally {
      if (!navigating) {
        inFlightRef.current = false;
        setSubmitting(false);
      }
    }
  }

  return (
    <>
      <AuthCard
        heading="Welcome back"
        subheading="Sign in to your account to continue."
        footer={
          <>
            New to BCC?{" "}
            <Link href={signUpHref(signUpTarget)}>Create an account</Link>
          </>
        }
      >
        {/* SSO — returning login lands on the Floor; new SSO users still
            reach onboarding via complete-profile's own redirect, and get to
            the page they came from when it finishes. */}
        <SSOButton provider="google"  mode="login" callbackUrl={safeCallback ?? "/"} onStart={startWithProvider} />
        <SSOButton provider="twitter" mode="login" callbackUrl={safeCallback ?? "/"} onStart={startWithProvider} />
        {githubEnabled && (
          <SSOButton provider="github" mode="login" callbackUrl={safeCallback ?? "/"} onStart={startWithProvider} />
        )}

        <AuthDivider />

        {/* Email + password form */}
        <form
          onSubmit={(e) => { void handleSubmit(e); }}
          style={{ display: "flex", flexDirection: "column", gap: "12px" }}
        >
          <div className="bcc-auth-field">
            <label className="bcc-auth-label" htmlFor="identifier">Email or handle</label>
            <input
              id="identifier"
              type="text"
              required
              autoComplete="username"
              placeholder="you@example.com or handle"
              value={identifier}
              onChange={(e) => {
                setIdentifier(e.target.value);
                setCredentialsRefused(false);
              }}
              aria-invalid={credentialsRefused || undefined}
              aria-describedby={credentialsRefused ? ERROR_ID : undefined}
              className="bcc-auth-input"
            />
          </div>

          <div className="bcc-auth-field">
            <label className="bcc-auth-label" htmlFor="password">Password</label>
            <div className="bcc-auth-input-wrap">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                placeholder="········"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setCredentialsRefused(false);
                }}
                aria-invalid={credentialsRefused || undefined}
                aria-describedby={credentialsRefused ? ERROR_ID : undefined}
                className="bcc-auth-input bcc-auth-input--has-icon"
              />
              <button
                type="button"
                className="bcc-auth-input-icon"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff size={16} strokeWidth={2} aria-hidden />
                ) : (
                  <Eye size={16} strokeWidth={2} aria-hidden />
                )}
              </button>
            </div>
            <div className="bcc-auth-forgot">
              <Link href="/forgot-password">Forgot password?</Link>
            </div>
          </div>

          {/* The captcha step-up: mounted only after the server asks. */}
          {captcha !== null && (
            <div className="bcc-auth-field" role="group" aria-label="Verification check">
              <TurnstileWidget
                siteKey={captcha.siteKey}
                resetSignal={captchaReset}
                onToken={(token) => {
                  setCaptchaToken(token);
                  setError((current) => (current === CAPTCHA_COPY.pending ? null : current));
                }}
                onExpire={() => setCaptchaToken(null)}
                onFail={() => setCaptchaToken(null)}
              />
            </div>
          )}

          {error !== null && (
            <p id={ERROR_ID} role="alert" tabIndex={-1} className="bcc-auth-error">{error}</p>
          )}

          {notVerifiedEmail !== null && (
            <p className="bcc-auth-hint">
              <Link
                href="/verify-email"
                onClick={() => { stashPendingVerificationEmail(notVerifiedEmail); }}
              >
                Verify your email →
              </Link>
            </p>
          )}

          {notVerifiedHandle !== null && <ResendByHandle handle={notVerifiedHandle} />}

          <button
            type="submit"
            disabled={submitting}
            className="bcc-auth-submit"
          >
            {submitting ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <AuthDivider />

        {/* Wallet */}
        <WalletAuthButton
          mode="login"
          onStart={clearProviderReason}
          onSuccess={() => { router.replace(targetAfterLogin()); }}
          onWalletNotLinked={(chainSlug) => {
            setWalletSignupChain(chainSlug);
            setWalletSignupOpen(true);
          }}
        />
      </AuthCard>

      {walletSignupOpen && (
        <WalletSignupPrompt
          {...(walletSignupChain !== null ? { initialChainSlug: walletSignupChain } : {})}
          onSuccess={(scope) => {
            setWalletSignupOpen(false);
            // F-332: a brand-new wallet account goes through onboarding,
            // same as /signup's wallet path — not to the Floor or the
            // callbackUrl. The wizard's "Secure your account" step is
            // where a wallet-only member adds a recovery email.
            // A new account goes through onboarding (F-332), and the deep
            // link it came from is kept for when onboarding finishes.
            // Keyed to the new account (the modal read its session).
            writeOnboardingReturnTo(safeCallback, scope);
            router.replace("/onboarding");
          }}
          onDismiss={() => { setWalletSignupOpen(false); }}
        />
      )}
    </>
  );
}

export function LoginPageClient({ githubEnabled = false }: { githubEnabled?: boolean }) {
  return (
    <Suspense>
      <LoginPageContent githubEnabled={githubEnabled} />
    </Suspense>
  );
}

/**
 * F-378: "Resend verification email" for a sign-in blocked as unverified
 * when the visitor typed a handle. Mounted fresh by each such refusal (a
 * new submit unmounts it), so its state never leaks between attempts.
 *
 * The status line is in the DOM, empty, from the first render and filled
 * after the request settles, so a screen reader announces it (#328).
 */
function ResendByHandle({ handle }: { handle: string }) {
  const [sending, setSending] = useState(false);
  const rest = useRest();
  /** The last press sent an email: the resting button says so. */
  const [sent, setSent] = useState(false);
  const [notice, setNotice] = useState("");
  /** Synchronous duplicate guard: `sending` disables only after a render. */
  const inFlight = useRef(false);

  async function resend() {
    if (inFlight.current || rest.secondsLeft > 0) return;
    inFlight.current = true;
    setSending(true);
    setNotice("");
    try {
      await resendVerification({ identifier: handle });
      setNotice(RESEND_BY_HANDLE_COPY.success);
      setSent(true);
      rest.start(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      // §γ — copy keyed on err.code, never err.message.
      const code = err instanceof BccApiError ? err.code : "";
      setSent(false);
      // A refusal by the limit rests the button too: a press counts. Any
      // other failure can be tried again at once.
      rest.start(retryAfterSeconds(err));
      setNotice(
        code === "bcc_rate_limited"
          ? `We can't send another email yet. Check your spam folder, or ${tryAgain(err)}.`
          : RESEND_BY_HANDLE_COPY.failed,
      );
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  }

  return (
    <div style={{ marginTop: "8px" }}>
      <button
        type="button"
        onClick={() => { void resend(); }}
        disabled={sending || rest.secondsLeft > 0}
        className="bcc-auth-submit bcc-auth-submit--outline min-h-[44px]"
        style={{ fontSize: "14px" }}
      >
        {sending
          ? RESEND_BY_HANDLE_COPY.sending
          : rest.secondsLeft === 0
            ? RESEND_BY_HANDLE_COPY.idle
            : sent
              ? RESEND_BY_HANDLE_COPY.sent
              : resendInLabel(rest.secondsLeft)}
      </button>
      <p role="status" aria-live="polite" className="bcc-auth-hint" style={{ marginTop: "8px" }}>
        {notice}
      </p>
    </div>
  );
}
