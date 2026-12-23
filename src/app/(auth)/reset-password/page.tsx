"use client";

/**
 * Reset password page.
 *
 * Reads `key` and `login` from the URL — both were emailed to the user
 * via /auth/forgot-password. POSTs to /auth/reset-password with the
 * pair plus the chosen new password. The pair is a credential: it is read
 * once, kept in memory only, and removed from the address bar on arrival,
 * so a reload needs the emailed link again. (next.config.ts also sends this
 * route no CSP report address, and an origin-only Referer.) On success, loads
 * /login?authNotice=password-reset in place of this page: the (auth)
 * layout's AuthRedirectNotice says the password was reset, then scrubs the
 * param (B-09; the old `?reset=1` promised that banner but nothing read it).
 *
 * Error contract:
 *   - bcc_invalid_reset_token → link expired or already used
 *   - bcc_weak_password       → < 8 chars, shown on the password field
 *   - bcc_rate_limited        → 10/hour attempt cap tripped
 *   - bcc_password_breached   → a leaked password (F-294), shown on the
 *                               password field; the key is not consumed,
 *                               so the same link takes another password
 *   - network failure         → "Couldn't reach BCC …" (B-09)
 *   - missing key/login in URL → "Invalid reset link"
 *
 * Focus (UI audit B-09): after a failure, focus goes to the field the
 * error is about (the new password, or the confirmation that doesn't
 * match), or to the error itself.
 */

import type { Route } from "next";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type FormEvent, useEffect, useState, Suspense } from "react";

import { AuthCard } from "@/components/auth/AuthCard";
import { PasswordStrengthMeter } from "@/components/auth/PasswordStrengthMeter";
import { useFocusRequest } from "@/hooks/useFocusRequest";
import { confirmPasswordReset } from "@/lib/api/auth-endpoints";
import { authErrorCode, NETWORK_ERROR_CODE, NETWORK_ERROR_COPY } from "@/lib/auth/form-errors";
import { PASSWORD_BREACHED_CODE, PASSWORD_BREACHED_COPY } from "@/lib/auth/password-policy";

const MIN_PASSWORD_LENGTH = 8;

const ERROR_COPY: Record<string, string> = {
  bcc_invalid_reset_token: "This reset link is expired or invalid. Request a new one.",
  bcc_weak_password:       `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
  bcc_rate_limited:        "Too many attempts. Try again later.",
  bcc_invalid_request:     "Missing required fields.",
  [NETWORK_ERROR_CODE]:    NETWORK_ERROR_COPY,
};

const ERROR_ID = "reset-error";

/** Which field the form-level error is about, if one. */
type ErrorField = "password" | "confirm" | null;

/**
 * Remove the reset pair from the address bar, without a navigation or a new
 * history entry. Other params stay.
 */
function scrubResetLinkFromUrl(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has("key") && !url.searchParams.has("login")) return;
  url.searchParams.delete("key");
  url.searchParams.delete("login");
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  // Read once: useSearchParams follows history.replaceState, so after the
  // scrub below it no longer has the pair.
  const [{ key, login }] = useState(() => ({
    key:   searchParams.get("key")   ?? "",
    login: searchParams.get("login") ?? "",
  }));
  useEffect(scrubResetLinkFromUrl, []);

  const [password, setPassword]   = useState("");
  const [confirm,  setConfirm]    = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** A refusal of the password alone (F-294), shown on its field. */
  const [passwordError, setPasswordError] = useState<string | null>(null);
  /** The field the form-level error is about: marked invalid and described by it (B-09). */
  const [errorField, setErrorField] = useState<ErrorField>(null);
  const focusAfterRender = useFocusRequest();

  const linkValid = key !== "" && login !== "";

  function fail(message: string, field: ErrorField) {
    setError(message);
    setErrorField(field);
    focusAfterRender(field ?? ERROR_ID);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPasswordError(null);
    setErrorField(null);

    if (password !== confirm) {
      fail("Passwords don't match.", "confirm");
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      fail(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`, "password");
      return;
    }

    setSubmitting(true);
    try {
      await confirmPasswordReset(key, login, password);
      // A document load, not router.replace: /login shares the (auth)
      // layout, which stays mounted across a client navigation, and its
      // AuthRedirectNotice reads the slug only when it mounts. Replace, so
      // Back doesn't return to a used reset link (as force-signout does
      // for its notices).
      window.location.replace("/login?authNotice=password-reset");
    } catch (err) {
      const code = authErrorCode(err);
      if (code === PASSWORD_BREACHED_CODE) {
        setPasswordError(PASSWORD_BREACHED_COPY);
        focusAfterRender("password");
      } else {
        fail(ERROR_COPY[code] ?? "Something went wrong. Try again.", code === "bcc_weak_password" ? "password" : null);
      }
      setSubmitting(false);
    }
  }

  /** aria-describedby for a field: its own refusal and/or the form error about it. */
  const describedBy = (field: "password" | "confirm"): string | undefined => {
    const ids = [
      field === "password" && passwordError !== null ? "password-error" : null,
      errorField === field ? ERROR_ID : null,
    ].filter((x): x is string => x !== null);
    return ids.length > 0 ? ids.join(" ") : undefined;
  };

  if (!linkValid) {
    return (
      <AuthCard
        heading="Invalid reset link"
        subheading="This link is missing required info — it may have been truncated by your email client."
        footer={<Link href={"/forgot-password" as Route}>Request a new reset link</Link>}
      >
        <p className="bcc-auth-error" role="alert">
          Open the link directly from the email, or request a new one below.
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      heading="Set a new password"
      subheading="Pick a strong password you don't use anywhere else."
      footer={<Link href={"/login" as Route}>Back to sign in</Link>}
    >
      <form
        onSubmit={(e) => { void handleSubmit(e); }}
        style={{ display: "flex", flexDirection: "column", gap: "12px" }}
      >
        <div className="bcc-auth-field">
          <label className="bcc-auth-label" htmlFor="password">New password</label>
          <input
            id="password"
            type="password"
            required
            minLength={MIN_PASSWORD_LENGTH}
            autoComplete="new-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setPasswordError(null);
              if (errorField === "password") setErrorField(null);
            }}
            aria-invalid={passwordError !== null || errorField === "password" || undefined}
            aria-describedby={describedBy("password")}
            className="bcc-auth-input"
          />
          <PasswordStrengthMeter password={password} />
          {passwordError !== null && (
            <span id="password-error" role="alert" className="bcc-auth-hint bcc-auth-hint--error">
              {passwordError}
            </span>
          )}
        </div>

        <div className="bcc-auth-field">
          <label className="bcc-auth-label" htmlFor="confirm">Confirm new password</label>
          <input
            id="confirm"
            type="password"
            required
            minLength={MIN_PASSWORD_LENGTH}
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value);
              if (errorField === "confirm") setErrorField(null);
            }}
            aria-invalid={errorField === "confirm" || undefined}
            aria-describedby={describedBy("confirm")}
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
          {submitting ? "Saving…" : "Set new password"}
        </button>
      </form>
    </AuthCard>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordContent />
    </Suspense>
  );
}
