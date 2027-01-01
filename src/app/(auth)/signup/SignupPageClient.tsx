"use client";

/**
 * Signup page — email + password + handle → /auth/signup → /verify-email.
 *
 * On success: POST /auth/signup returns {ok, email}. No JWT is minted —
 * the user must verify their email before they can log in. We redirect
 * them to /verify-email to complete the flow, with the address in
 * sessionStorage, never the URL (lib/auth/pending-verification-email).
 *
 * Handle validation: client-side regex gives instant feedback.
 * Server is authoritative — catches "already taken" via bcc_conflict.
 *
 * An already-authenticated visitor never reaches this component — page.tsx
 * (the server wrapper) redirects to / first.
 */

import { Eye, EyeOff } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useRef, useState } from "react";

import { AgeConfirmation, useAgeConfirmation } from "@/components/auth/AgeConfirmation";
import { AuthCard, AuthDivider, SSOButton } from "@/components/auth/AuthCard";
import { PasswordStrengthMeter } from "@/components/auth/PasswordStrengthMeter";
import { WalletAuthButton } from "@/components/auth/WalletAuthButton";
import { useFocusRequest } from "@/hooks/useFocusRequest";
import { captureAnalyticsEvent, noteSignupCompleted } from "@/lib/analytics/posthog";
import { signup } from "@/lib/api/auth-endpoints";
import { tryAgain } from "@/lib/api/errors";
import { authErrorCode, NETWORK_ERROR_CODE, NETWORK_ERROR_COPY } from "@/lib/auth/form-errors";
import { checkHandleLocal, formatHandleHint } from "@/lib/auth/handleValidation";
import {
  isPasswordLongEnough,
  PASSWORD_BREACHED_CODE,
  PASSWORD_BREACHED_COPY,
  PASSWORD_MIN_LENGTH,
  PASSWORD_TOO_SHORT_COPY,
} from "@/lib/auth/password-policy";
import { newAccountScope } from "@/lib/auth/new-account-scope";
import { stashPendingVerificationEmail } from "@/lib/auth/pending-verification-email";
import { signInHref } from "@/lib/auth/sign-in-link";
import { writePendingRecoveryEmail } from "@/lib/onboarding/pending-recovery-email";
import { keepForEmailLink, rememberSignupReturnTo, writeOnboardingReturnTo } from "@/lib/onboarding/return-to";

const ERROR_COPY: Record<string, string> = {
  bcc_invalid_handle:  "Handle must be 3–20 chars, lowercase letters, digits, or hyphens, with no leading, trailing, or consecutive hyphens.",
  bcc_handle_reserved: "That handle is reserved.",
  bcc_conflict:        "That handle or email is already taken.",
  bcc_internal_error:  "Server error. Try again.",
  bcc_unknown:         "Sign-up failed. Try again, or contact support if the issue persists.",
  // UI audit B-09: the request never reached the server.
  [NETWORK_ERROR_CODE]: NETWORK_ERROR_COPY,
};

/**
 * What the wallet path treats as a malformed email (F-263 M23). The
 * browser's own type="email" check, plus a dot in the domain: the browser
 * accepts "a@b", but the server's address check (WordPress is_email)
 * rejects it, and the sign-up would fail after the wallet was asked.
 */
function isMalformedEmail(input: HTMLInputElement): boolean {
  const value = input.value.trim();
  if (value === "") return false;
  if (input.validity.typeMismatch) return true;
  const domain = value.slice(value.lastIndexOf("@") + 1);
  return !domain.includes(".");
}

/** The email's own messages, on its field. */
const EMAIL_INCOMPLETE_COPY = "Enter a full email address, like you@example.com.";
const EMAIL_REFUSED_COPY = "We can't use that email address. Check it, or enter a different one.";

/** Why the wallet button is held: shown above it, and read out on leaving the email field. */
const WALLET_EMAIL_HOLD_COPY = "Fix the email above, or clear it, to sign up with a wallet.";

/** Refusals about the handle alone: shown on the handle field, not in the form-level message. */
const HANDLE_CODES = new Set(["bcc_invalid_handle", "bcc_handle_reserved"]);

/** The form-level error message's id. */
const ERROR_ID = "signup-error";

interface SignupPageClientProps {
  /** The server found both GitHub settings (lib/auth/github-signin). */
  githubEnabled?: boolean;
  /** Where the visitor came from: onboarding ends there. Checked by the page (safeCallbackPath). */
  returnTo?: Route | null;
}

export function SignupPageClient({ githubEnabled = false, returnTo = null }: SignupPageClientProps) {
  const router = useRouter();

  const [email, setEmail]             = useState("");
  /** See isMalformedEmail: holds the wallet button (F-263 M23). */
  const [emailMalformed, setEmailMalformed] = useState(false);
  /**
   * WALLET_EMAIL_HOLD_COPY, read out once on leaving the field: the visible
   * line changes far below it, and Tab skips the held button. Not on every
   * keystroke, like handleAnnouncement.
   */
  const [emailAnnouncement, setEmailAnnouncement] = useState("");
  /**
   * The email the wallet sign-up was sent with. Signing in is a second step
   * that can be retried later, and the field can be edited in between; the
   * code went to this address, whatever the field says by then.
   */
  const walletSignupEmail = useRef("");
  const [password, setPassword]       = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [handle, setHandle]           = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError]             = useState<string | null>(null);
  /** A refusal of the email alone, shown on its field. */
  const [emailError, setEmailError] = useState<string | null>(null);
  /** A refusal of the password alone (F-294), shown on its field. */
  const [passwordError, setPasswordError] = useState<string | null>(null);
  /** The server's refusal of the handle alone, shown on its field (B-09). */
  const [handleError, setHandleError] = useState<string | null>(null);
  /**
   * "That handle or email is already taken": the server doesn't say which,
   * so both fields are marked invalid and described by the message (B-09).
   */
  const [conflict, setConflict] = useState(false);
  /**
   * The handle rule, read out once when the visitor leaves the field with a
   * handle that breaks it. The visible hint under the field still updates
   * as they type, but it is no longer a live region, which made a screen
   * reader repeat it on every keystroke (B-09).
   */
  const [handleAnnouncement, setHandleAnnouncement] = useState("");
  const [submitting, setSubmitting]   = useState(false);
  const focusAfterRender = useFocusRequest();
  const age = useAgeConfirmation();

  const handleErrorKind = checkHandleLocal(handle);
  const handleValid     = handleErrorKind === null;
  const handleHint      = formatHandleHint(handle, handleErrorKind);
  /** The local rule is broken (as the visitor types), or the server refused the handle. */
  const handleInvalid   = (!handleValid && handle.length > 0) || handleError !== null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setEmailError(null);
    setPasswordError(null);
    setHandleError(null);
    setConflict(false);
    // The browser accepts "you@example"; the server doesn't.
    if (emailMalformed) {
      setEmailError(EMAIL_INCOMPLETE_COPY);
      focusAfterRender("email");
      return;
    }
    // The browser counts spaces at the start and end, the server doesn't.
    if (!isPasswordLongEnough(password)) {
      setPasswordError(PASSWORD_TOO_SHORT_COPY);
      focusAfterRender("password");
      return;
    }
    // The button stays enabled (B-09): a disabled one couldn't say why. A
    // handle the browser's own checks let through (required, 3–20) but the
    // local rule refuses is caught here, before the request and its event.
    if (!handleValid) {
      setHandleAnnouncement("");
      focusAfterRender("handle");
      return;
    }
    if (!age.confirmOrAsk()) return;
    setSubmitting(true);
    captureAnalyticsEvent("signup_started", { method: "password" });

    const trimmedEmail = email.trim();
    try {
      const trimmedDisplayName = displayName.trim();
      await signup({
        email:   trimmedEmail,
        password,
        handle:  handle.trim().toLowerCase(),
        ...(trimmedDisplayName !== "" ? { display_name: trimmedDisplayName } : {}),
      });
    } catch (err) {
      setSubmitting(false);
      const code = authErrorCode(err);
      if (code === PASSWORD_BREACHED_CODE) {
        setPasswordError(PASSWORD_BREACHED_COPY);
        focusAfterRender("password");
      } else if (code === "bcc_invalid_request") {
        // The form has checked everything else this code can mean.
        setEmailError(EMAIL_REFUSED_COPY);
        focusAfterRender("email");
      } else if (HANDLE_CODES.has(code)) {
        setHandleError(ERROR_COPY[code] ?? null);
        focusAfterRender("handle");
      } else {
        // §γ — unmapped codes fall back to generic copy, never err.message.
        setError(
          code === "bcc_rate_limited"
            ? `Too many sign-ups right now. ${tryAgain(err, "Try again")}.`
            : (ERROR_COPY[code] ?? "Sign-up failed. Try again."),
        );
        if (code === "bcc_conflict") {
          setConflict(true);
          focusAfterRender("email");
        } else {
          focusAfterRender(ERROR_ID);
        }
      }
      return;
    }

    stashPendingVerificationEmail(trimmedEmail);
    rememberSignupReturnTo(returnTo);
    await keepForEmailLink(returnTo, handle);
    setSubmitting(false);
    router.replace("/verify-email");
  }

  function startWithProvider(method: "google" | "x" | "github"): void {
    captureAnalyticsEvent("signup_started", { method });
    rememberSignupReturnTo(returnTo);
  }
  // Only a member who has an account already goes straight to it.
  const providerTarget = returnTo ?? "/onboarding";

  return (
    <AuthCard
      heading="Join the floor"
      subheading="Pick a handle. It's how everyone will see you."
      footer={
        <>
          Already on the floor?{" "}
          <Link href={signInHref(returnTo)}>Sign in</Link>
        </>
      }
    >
      {/* SSO — disabled until Phillip wires OAuth */}
      <SSOButton
        provider="google"
        mode="signup"
        callbackUrl={providerTarget}
        onStart={() => startWithProvider("google")}
      />
      <SSOButton
        provider="twitter"
        mode="signup"
        callbackUrl={providerTarget}
        onStart={() => startWithProvider("x")}
      />
      {githubEnabled && (
        <SSOButton
          provider="github"
          mode="signup"
          callbackUrl={providerTarget}
          onStart={() => startWithProvider("github")}
        />
      )}

      <AuthDivider />

      {/* Email / password / handle form */}
      <form
        onSubmit={(e) => { void handleSubmit(e); }}
        style={{ display: "flex", flexDirection: "column", gap: "12px" }}
      >
        <div className="bcc-auth-field">
          <label className="bcc-auth-label" htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setEmailMalformed(isMalformedEmail(e.target));
              setEmailAnnouncement("");
              setEmailError(null);
              setConflict(false);
            }}
            onBlur={() => { setEmailAnnouncement(emailMalformed ? WALLET_EMAIL_HOLD_COPY : ""); }}
            aria-invalid={emailError !== null || conflict || undefined}
            aria-describedby={emailError !== null ? "email-error" : conflict ? ERROR_ID : undefined}
            className="bcc-auth-input"
          />
          {emailError !== null && (
            <span id="email-error" role="alert" className="bcc-auth-hint bcc-auth-hint--error">
              {emailError}
            </span>
          )}
          <span role="status" className="sr-only">{emailAnnouncement}</span>
        </div>

        <div className="bcc-auth-field">
          <label className="bcc-auth-label" htmlFor="password">Password</label>
          <div className="bcc-auth-input-wrap">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              required
              minLength={PASSWORD_MIN_LENGTH}
              autoComplete="new-password"
              placeholder="········"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setPasswordError(null);
              }}
              // `|| undefined`, not `false`: an explicit aria-invalid="false"
              // overrode the browser's own invalid state for a too-short
              // password (B-09).
              aria-invalid={passwordError !== null || undefined}
              aria-describedby={passwordError !== null ? "password-error password-rule" : "password-rule"}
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
          <span id="password-rule" className="bcc-auth-hint">8+ characters</span>
          <PasswordStrengthMeter password={password} />
          {passwordError !== null && (
            <span id="password-error" role="alert" className="bcc-auth-hint bcc-auth-hint--error">
              {passwordError}
            </span>
          )}
        </div>

        <div className="bcc-auth-field">
          <label className="bcc-auth-label" htmlFor="handle">Handle</label>
          <div className="bcc-auth-handle-wrap">
            <span className="bcc-auth-handle-prefix">@</span>
            <input
              id="handle"
              type="text"
              required
              minLength={3}
              maxLength={20}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="your-handle"
              value={handle}
              onChange={(e) => {
                setHandle(e.target.value.toLowerCase());
                setHandleError(null);
                setConflict(false);
                setHandleAnnouncement("");
              }}
              onBlur={() => {
                setHandleAnnouncement(!handleValid && handle.length > 0 ? handleHint : "");
              }}
              aria-invalid={handleInvalid || conflict || undefined}
              aria-describedby={
                handleError !== null ? "handle-error handle-hint" : conflict ? `${ERROR_ID} handle-hint` : "handle-hint"
              }
              className="bcc-auth-input bcc-auth-handle-input"
            />
          </div>
          {/* The rule, or what breaks it. A description of the field, not a
              live region (B-09): the sr-only status below says it once, on
              leaving the field. */}
          <span
            id="handle-hint"
            className={`bcc-auth-hint ${!handleValid && handle.length > 0 ? "bcc-auth-hint--error" : ""}`}
          >
            {handleHint}
          </span>
          {handleError !== null && (
            <span id="handle-error" className="bcc-auth-hint bcc-auth-hint--error">
              {handleError}
            </span>
          )}
          <span role="status" className="sr-only">{handleAnnouncement}</span>
        </div>

        <div className="bcc-auth-field">
          <label className="bcc-auth-label" htmlFor="displayName">
            Display name <span className="bcc-auth-label-optional">(optional)</span>
          </label>
          <input
            id="displayName"
            type="text"
            maxLength={60}
            autoComplete="name"
            placeholder="How you want to appear"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="bcc-auth-input"
          />
        </div>

        {/* For this form and the wallet below. Google, X and GitHub ask on
            /signup/complete-profile, where their account is created. */}
        <AgeConfirmation {...age.box} />

        {error !== null && (
          <p id={ERROR_ID} role="alert" tabIndex={-1} className="bcc-auth-error">{error}</p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="bcc-auth-submit"
        >
          {submitting ? "Creating account…" : "Create account"}
        </button>
      </form>

      {/* Wallet signup */}
      <AuthDivider />

      <div className="bcc-auth-field">
        {/* F-263 (M23): an email typed above used to be dropped by the
            wallet path without a word. It now goes with the sign-up, and
            onboarding's "Secure your account" step picks it up (the
            server mails a code to it), as /login's wallet prompt does.
            A malformed one holds the wallet button rather than failing
            the sign-up on the server. */}
        <p className="bcc-auth-hint" style={{ marginBottom: "8px" }}>
          {emailMalformed
            ? WALLET_EMAIL_HOLD_COPY
            : "Pick a handle above, then sign up with a wallet instead of a password. An email typed above becomes your recovery email once you confirm it."}
        </p>
        <WalletAuthButton
          mode="signup"
          mayStart={age.confirmOrAsk}
          handle={handle}
          {...(displayName.trim() !== "" ? { displayName } : {})}
          {...(email.trim() !== "" ? { email: email.trim() } : {})}
          disabled={!handleValid || submitting || emailMalformed}
          onStart={() => {
            walletSignupEmail.current = email.trim();
            captureAnalyticsEvent("signup_started", { method: "wallet" });
          }}
          onSuccess={() => {
            // The account now exists. /signup is allowed, but the event
            // is owed to the next pageview like every other method.
            noteSignupCompleted("wallet");
            const sentEmail = walletSignupEmail.current;
            void (async () => {
              // Keyed to the NEW account, read from its session; only on
              // success, since a failed sign-up mailed nothing.
              if (sentEmail !== "" || returnTo !== null) {
                const scope = await newAccountScope();
                if (sentEmail !== "") writePendingRecoveryEmail(sentEmail, scope);
                writeOnboardingReturnTo(returnTo, scope);
              }
              router.replace("/onboarding");
            })();
          }}
        />
      </div>

      {/* Signup disclosure. Completing signup by any method fires
          bcc_user_signup, which grants consent to the automated device
          checks the backend uses for multi-account / bot detection
          (DeviceFingerprinter::hasConsent). Keep this factual + neutral —
          no cadence-pressure nudge language. */}
      <p
        className="bcc-auth-hint"
        style={{ marginTop: "16px", fontSize: "11px", lineHeight: 1.5 }}
      >
        By creating an account, you agree to our{" "}
        <Link href="/terms">Terms of Service</Link> and{" "}
        <Link href="/privacy">Privacy Policy</Link>, including automated
        fraud-prevention device checks (see our{" "}
        <Link href="/cookies">Cookie Policy</Link>) that help keep the floor
        free of fake and automated accounts.
      </p>
    </AuthCard>
  );
}
