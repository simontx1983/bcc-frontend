"use client";

/**
 * OAuth complete-profile page — /signup/complete-profile
 *
 * Entry point: NextAuth's signIn callback redirects here after an OAuth
 * sign-in where no matching BCC account was found, with ?provider=<p>
 * (lib/auth.ts completeProfileUrl). The provider token and whether to ask
 * for an email (the provider supplied none — always the case for Twitter)
 * are NOT in the URL: they arrive in a short-lived cookie scoped to this
 * path (lib/auth/provider-token-handoff.ts). The address itself never
 * reaches the browser.
 *
 * Flow:
 *   1. User picks a handle (and optionally edits their display name).
 *      If the provider didn't supply an email, also collects one here —
 *      it's required so the account is recoverable and gets a welcome
 *      email.
 *   2. POST /auth/oauth-complete (provider_token + handle [+ email]) → JWT.
 *   3. signIn("bcc-verified", JWT fields) → NextAuth session.
 *   4. When an email was collected, hand it to onboarding's "Secure your
 *      account" step, which asks for the code the server mailed to it. In
 *      this tab's storage, never in the URL.
 *   5. Hand over the page they came from, for when onboarding finishes.
 *   6. router.replace("/onboarding").
 *
 * The provider_token is short-lived (15 min). On expiry, show an error
 * with a link back to /login so they can restart the OAuth flow. It is
 * read once at mount, held in memory, and the cookie is deleted right
 * away. The token is read in the browser, so the server render shows a
 * brief "reading" card until mount — never a "Session expired" flash.
 *
 * Validation errors (handle taken / invalid, email taken / invalid) leave
 * the provider_token intact on the backend so the user can correct and
 * retry in place.
 */

import type { Route } from "next";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, Suspense, useEffect, useRef, useState } from "react";

import { AgeConfirmation, useAgeConfirmation } from "@/components/auth/AgeConfirmation";
import { AuthCard } from "@/components/auth/AuthCard";
import { noteSignupCompleted, signupMethodForProvider } from "@/lib/analytics/posthog";
import { oauthComplete } from "@/lib/api/auth-endpoints";
import { BccApiError } from "@/lib/api/types";
import { suspendedCredential } from "@/lib/auth/auth-flags";
import { canModerateCredential } from "@/lib/auth/can-moderate";
import { checkHandleLocal, formatHandleHint } from "@/lib/auth/handleValidation";
import { newAccountScope } from "@/lib/auth/new-account-scope";
import { signInHref } from "@/lib/auth/sign-in-link";
import { type ProviderHandoff, takeProviderHandoffCookie } from "@/lib/auth/provider-token-handoff";
import { writePendingRecoveryEmail } from "@/lib/onboarding/pending-recovery-email";
import { readSignupReturnTo, writeOnboardingReturnTo } from "@/lib/onboarding/return-to";
import { asSignupProvider, writeSignupProvider } from "@/lib/onboarding/signup-provider";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ERROR_COPY: Record<string, string> = {
  bcc_invalid_oauth_token: "Your sign-in session expired. Please start again.",
  bcc_invalid_handle:      "Handle must be 3–20 chars, lowercase letters, digits, or hyphens.",
  bcc_handle_reserved:     "That handle is reserved. Pick another.",
  bcc_invalid_email:       "Please enter a valid email address.",
  bcc_conflict:            "That handle or email is already taken. Try a different one.",
  bcc_rate_limited:        "Too many attempts. Wait a moment.",
  // F-294 (bcc-trust #711): another submit with this token is still being
  // processed. Nothing was created and the token is intact; resubmitting
  // the same form is always safe (a retry after success signs in as that
  // account), so the form stays as it is.
  bcc_unavailable:         "We're still finishing your sign-up. Try again in a moment.",
  bcc_unknown:             "Something went wrong. Please try again.",
};

/** No usable handoff: the page shows the expired card. */
const NO_HANDOFF: ProviderHandoff = { pt: "", collectEmail: false };

/**
 * The line under the email field. X never sends an address, so only X reads
 * the sentence that says so. Every other provider, and a missing or unknown
 * `?provider=`, reads the plain one: a Google or GitHub member lands here
 * when their address is not verified, which is not "X doesn't share it".
 */
const EMAIL_HINT_X =
  "X doesn't share your email with us — we need one so you can recover your account and get updates.";
const EMAIL_HINT_DEFAULT = "We need your email so you can recover your account and get updates.";

/**
 * The handoff for this sign-up, taken exactly once from the cookie
 * lib/auth.ts set on the callback's redirect (deleted as it is read).
 *
 * ⚠ The cookie is REQUIRED. The hand-off is bound to the browser that
 * started the sign-in, the one the callback's redirect set the cookie in,
 * so a token in the URL is never used: it is only removed. With no cookie,
 * `pt` is "" and the page shows the expired card.
 */
function takeHandoff(): ProviderHandoff {
  const fromCookie = takeProviderHandoffCookie();
  scrubHandoffFromUrl();
  return fromCookie ?? NO_HANDOFF;
}

/**
 * Remove a provider token and the email param from the URL, without reading
 * them, and without a navigation or a new history entry. Other params stay.
 *
 * Earlier deployments put the token in the fragment (`#pt=`) and, before
 * that, the query (`?pt=`), and the provider's address in `?email=`. A link
 * or History entry from then can still arrive here. It gets the expired
 * card, and the address bar no longer holds the token or the address.
 */
function scrubHandoffFromUrl(): void {
  const url = new URL(window.location.href);
  const fragment = new URLSearchParams(url.hash.replace(/^#/, ""));
  if (!fragment.has("pt") && !url.searchParams.has("pt") && !url.searchParams.has("email")) {
    return;
  }
  fragment.delete("pt");
  url.searchParams.delete("pt");
  url.searchParams.delete("email");
  const hash = fragment.toString();
  window.history.replaceState(
    null,
    "",
    `${url.pathname}${url.search}${hash === "" ? "" : `#${hash}`}`,
  );
}

function CompleteProfileContent() {
  const router       = useRouter();
  const searchParams = useSearchParams();
  // The provider token is a credential: read it once, at mount, from the
  // cookie only, and delete the cookie so nothing later can replay it. Any
  // URL copy an earlier deployment left is scrubbed, never used.
  // `undefined` until then — it is read in the browser, not the server.
  const [handoff, setHandoff] = useState<ProviderHandoff | undefined>(undefined);
  // Taken exactly once: StrictMode runs effects twice in development, and
  // the second run would find the cookie already deleted.
  const tokenTaken   = useRef(false);
  // Sign-in keeps the page they came from, too.
  const [signInPage, setSignInPage] = useState<Route>("/login");
  useEffect(() => {
    if (tokenTaken.current) return;
    tokenTaken.current = true;
    setHandoff(takeHandoff());
    setSignInPage(signInHref(readSignupReturnTo()));
  }, []);
  const pt           = handoff?.pt;
  const needsEmail   = handoff?.collectEmail === true;
  // `?provider=` is appended by the OAuth callback (lib/auth.ts).
  const signupMethod = signupMethodForProvider(searchParams.get("provider"));

  const [handle, setHandle]               = useState("");
  const [displayName, setDisplayName]     = useState("");
  const [email, setEmail]                 = useState("");
  const [error, setError]                 = useState<string | null>(null);
  const [submitting, setSubmitting]       = useState(false);
  const [signingIn, setSigningIn]         = useState(false);
  const [tokenExpired, setTokenExpired]   = useState(false);
  // The address the account was created with, and the code was mailed to.
  // Kept from the FIRST accepted submit: if only the sign-in after it
  // failed, a retry signs in to that same account, even when the field was
  // edited in between.
  const mailedTo = useRef<string | null>(null);

  const age = useAgeConfirmation();

  const handleErrorKind = checkHandleLocal(handle);
  const handleValid     = handleErrorKind === null && handle.length >= 3;
  const handleHint      = formatHandleHint(handle, handleErrorKind);
  const emailValid      = !needsEmail || EMAIL_RE.test(email.trim());

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!handleValid || !emailValid || pt === undefined || pt === "") return;
    setError(null);
    if (!age.confirmOrAsk()) return;
    setSubmitting(true);

    try {
      const jwt = await oauthComplete({
        provider_token: pt,
        handle:         handle.trim().toLowerCase(),
        ...(displayName.trim() !== "" ? { display_name: displayName.trim() } : {}),
        ...(needsEmail ? { email: email.trim() } : {}),
      });
      if (needsEmail) mailedTo.current ??= email.trim();

      setSigningIn(true);
      // Read before signing in, which clears it (lib/onboarding/return-to).
      const returnTo = readSignupReturnTo();
      const result = await signIn("bcc-verified", {
        user_id:          String(jwt.user_id),
        handle:           jwt.handle,
        token:            jwt.token,
        expires_in:       String(jwt.expires_in),
        in_good_standing: String(jwt.in_good_standing),
        ...canModerateCredential(jwt),
        ...suspendedCredential(jwt),
        redirect:         false,
      });

      if (result?.ok) {
        // The OAuth account now exists. Owed to the next allowed pageview:
        // this route's events are dropped. An existing user's OAuth
        // sign-in never reaches this page, so it never marks.
        if (signupMethod !== null) noteSignupCompleted(signupMethod);
        // The provider confirmed no email, so the typed one is waiting for
        // its code. Keyed to the new member, like the wallet sign-up's.
        if (mailedTo.current !== null || returnTo !== null) {
          const scope = await newAccountScope();
          if (mailedTo.current !== null) {
            writePendingRecoveryEmail(mailedTo.current, scope);
            writeSignupProvider(asSignupProvider(searchParams.get("provider")), scope);
          }
          writeOnboardingReturnTo(returnTo, scope);
        }
        router.replace("/onboarding" as Route);
        return;
      }

      setSigningIn(false);
      setError("Sign-in failed. Please try again.");
    } catch (err) {
      const code = err instanceof BccApiError ? err.code : "bcc_unknown";
      if (code === "bcc_invalid_oauth_token") {
        setTokenExpired(true);
      }
      setError(ERROR_COPY[code] ?? "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  // Before mount (and on the server): the token has not been read yet.
  if (pt === undefined) {
    return (
      <AuthCard heading="One last thing" subheading="Getting your sign-up ready…">
        <p
          role="status"
          className="bcc-auth-hint"
          style={{ textAlign: "center", padding: "8px 0" }}
        >
          Just a moment…
        </p>
      </AuthCard>
    );
  }

  if (tokenExpired || pt === "") {
    return (
      <AuthCard
        heading="Session expired"
        subheading="Your sign-in session timed out. Please start the sign-in process again."
      >
        {error !== null && (
          <p role="alert" className="bcc-auth-error" style={{ marginBottom: "12px" }}>
            {error}
          </p>
        )}
        <Link
          href={signInPage}
          className="bcc-auth-submit"
          style={{ textAlign: "center", textDecoration: "none", display: "block" }}
        >
          Back to sign in
        </Link>
      </AuthCard>
    );
  }

  if (signingIn) {
    return (
      <AuthCard heading="Setting up your account…" subheading="Just a moment.">
        <p className="bcc-auth-hint" style={{ textAlign: "center", padding: "8px 0" }}>
          Just a moment…
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      heading="One last thing"
      subheading="Choose your BCC handle. This is how everyone will see you on the platform."
      footer={
        <>
          Want to use a different account?{" "}
          <Link href={signInPage}>Back to sign in</Link>
        </>
      }
    >
      <form
        onSubmit={(e) => { void handleSubmit(e); }}
        style={{ display: "flex", flexDirection: "column", gap: "12px" }}
      >
        {needsEmail && (
          <div className="bcc-auth-field">
            <label className="bcc-auth-label" htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => { setEmail(e.target.value); }}
              className="bcc-auth-input"
            />
            <span className="bcc-auth-hint">
              {searchParams.get("provider") === "twitter" ? EMAIL_HINT_X : EMAIL_HINT_DEFAULT}
            </span>
          </div>
        )}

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
              autoFocus
              placeholder="your-handle"
              value={handle}
              onChange={(e) => { setHandle(e.target.value.toLowerCase()); }}
              className="bcc-auth-input bcc-auth-handle-input"
            />
          </div>
          <span
            className={`bcc-auth-hint ${!handleValid && handle.length > 0 ? "bcc-auth-hint--error" : ""}`}
            role={!handleValid && handle.length > 0 ? "alert" : undefined}
            aria-live="polite"
          >
            {handleHint}
          </span>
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
            onChange={(e) => { setDisplayName(e.target.value); }}
            className="bcc-auth-input"
          />
        </div>

        <AgeConfirmation {...age.box} />

        {error !== null && (
          <p role="alert" className="bcc-auth-error">{error}</p>
        )}

        <button
          type="submit"
          disabled={submitting || signingIn || !handleValid || !emailValid}
          className="bcc-auth-submit"
        >
          {submitting ? "Creating account…" : "Join the floor"}
        </button>
      </form>
    </AuthCard>
  );
}

export default function CompleteProfilePage() {
  return (
    <Suspense>
      <CompleteProfileContent />
    </Suspense>
  );
}
