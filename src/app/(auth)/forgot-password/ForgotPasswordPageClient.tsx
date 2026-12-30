"use client";

/**
 * Forgot password page.
 *
 * Submits the email to /wp-json/bcc/v1/auth/forgot-password. The
 * backend always responds ok=true regardless of whether the email
 * matches an account (anti-enumeration); only real matches actually
 * dispatch a reset email. UI shows the same "check your inbox"
 * confirmation either way.
 *
 * Errors a caller can see:
 *   - bcc_rate_limited  → "Too many requests, try again later"
 *   - network failure   → "Couldn't reach BCC …" (B-09)
 *   - anything else     → "Something went wrong, try again"
 *
 * Focus (UI audit B-09): the submit button is disabled while the request
 * runs, so the browser moves focus to <body>. After a failure it goes to
 * the error; after a send, to the "Check your inbox" panel that replaced
 * the form.
 *
 * `signedIn`: a member who is signed in sets a password here, often their
 * first. The answer about the address stays the same for everybody.
 */

import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useState } from "react";

import { AuthCard } from "@/components/auth/AuthCard";
import { RECOVERY_EMAIL_SETTINGS_HREF } from "@/components/settings/RecoveryEmailNudge";
import { useFocusRequest } from "@/hooks/useFocusRequest";
import { requestPasswordReset } from "@/lib/api/auth-endpoints";
import { authErrorCode, NETWORK_ERROR_CODE, NETWORK_ERROR_COPY } from "@/lib/auth/form-errors";

const ERROR_ID = "forgot-error";
const SENT_ID = "forgot-sent";

export function ForgotPasswordPageClient({ signedIn }: { signedIn: boolean }) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const focusAfterRender = useFocusRequest();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await requestPasswordReset(email);
      setSent(true);
      focusAfterRender(SENT_ID);
    } catch (err) {
      const code = authErrorCode(err);
      if (code === "bcc_rate_limited") {
        setError("Too many password-reset requests. Try again later.");
      } else if (code === NETWORK_ERROR_CODE) {
        setError(NETWORK_ERROR_COPY);
      } else {
        setError("Something went wrong. Please try again.");
      }
      focusAfterRender(ERROR_ID);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCard
      heading={signedIn ? "Set a password" : "Reset password"}
      {...(!sent && {
        subheading: signedIn
          ? "Enter your account's email address and we'll send you a link."
          : "Enter your email and we'll send you a reset link.",
      })}
      footer={
        signedIn ? (
          <Link href={RECOVERY_EMAIL_SETTINGS_HREF}>Back to settings</Link>
        ) : (
          <Link href="/login">Back to sign in</Link>
        )
      }
    >
      {sent ? (
        /* ── Success state ── */
        <div id={SENT_ID} tabIndex={-1} className="bcc-auth-success">
          <div className="bcc-auth-success-icon">
            <CheckCircle2 size={20} strokeWidth={2.2} aria-hidden />
          </div>
          <p className="bcc-auth-success-title">Check your inbox</p>
          <p className="bcc-auth-success-body">
            If an account exists for <strong>{email}</strong>, you&apos;ll receive a password reset link shortly.
          </p>
          {signedIn && (
            <p className="bcc-auth-success-body">
              When you set the password, you&apos;ll be signed out on every device. Then sign in with your email and the new password.
            </p>
          )}
        </div>
      ) : (
        /* ── Form state ── */
        <form
          onSubmit={(e) => { void handleSubmit(e); }}
          style={{ display: "flex", flexDirection: "column", gap: "12px" }}
        >
          <div className="bcc-auth-field">
            <label className="bcc-auth-label" htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="bcc-auth-input"
            />
          </div>

          {error !== null && (
            <p id={ERROR_ID} role="alert" tabIndex={-1} className="bcc-auth-error">{error}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="bcc-auth-submit"
          >
            {submitting ? "Sending…" : "Send reset link"}
          </button>
        </form>
      )}
    </AuthCard>
  );
}
