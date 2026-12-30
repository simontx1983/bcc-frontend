"use client";

/**
 * SecureAccountStep — "Secure your account" (F-332). Fully skippable.
 *
 * Shown by the wizard ONLY when GET /wallets says the account has no
 * confirmed email (`recovery.has_recovery_email === false`). The wizard owns
 * that decision; this component just renders the step. Two kinds of member
 * get here: one who signs in with a wallet, and one who signs in with a
 * provider (X, or any other that confirmed no email) and typed an address
 * at sign-up that still waits for its code.
 *
 * Three shapes:
 *
 *  1. A code is already on its way. The sign-up took an email, the server
 *     mailed a 6-digit code to it, and the sign-up left the address in
 *     sessionStorage (lib/onboarding/pending-recovery-email). We verify that
 *     code via POST /auth/verify-email — no wallet signature needed.
 *
 *  2. The same, but this tab does not know the address (the provider member
 *     came back later, or on another device). Nothing the server tells us
 *     holds it, so the same form asks for it, as /verify-email does.
 *
 *  3. A wallet member with no email yet. The SAME wallet-signed
 *     recovery-email form settings uses (components/settings/RecoveryEmail),
 *     open from the start, rather than a second copy of the signing flow —
 *     gated on the server's `recovery.available_at` / `available_reason`
 *     when those are present. Nothing opens the wallet until the member
 *     presses the form's own button.
 *
 * "Skip for now" is always available and writes nothing. Continue appears
 * once the server (or a verified code) confirms the email: until then the
 * form's own button ("Verify", "Send code") is the main one, and no
 * greyed-out Continue stands under it. When the server says an email cannot
 * be added right now, "Skip for now" is the step's one main button instead.
 */

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { useEffect, useRef, useState } from "react";

import {
  RECOVERY_EMAIL_SESSION_LOST,
  SessionWriteFailedNotice,
} from "@/components/auth/SessionWriteFailedNotice";
import { LandingReveal } from "@/components/landing/LandingReveal";
import { StepFooter } from "@/components/onboarding/StepFooter";
import { RecoveryEmailForm, recoveryChainOptions } from "@/components/settings/RecoveryEmail";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { FIELD_INPUT_CLASS } from "@/components/ui/field-classes";
import { useRest } from "@/hooks/useRest";
import { useViewerScope } from "@/hooks/useViewerScope";
import { MY_WALLETS_QUERY_KEY, useMyWallets } from "@/hooks/useWallets";
import { resendVerification, verifyEmail } from "@/lib/api/auth-endpoints";
import { humanizeCode, isCode, retryAfterSeconds } from "@/lib/api/errors";
import type { LinkedWallet, VerifyEmailResponse } from "@/lib/api/types";
import { codeMailLimitCopy, codeTriesLimitCopy, resendInLabel } from "@/lib/auth/code-copy";
import { currentViewerEpoch, isStaleEpoch } from "@/lib/auth/session-boundary";
import { updateSessionBearer } from "@/lib/auth/session-update";
import { formatAbsoluteDateTime } from "@/lib/format";
import {
  clearPendingRecoveryEmail,
  readPendingRecoveryEmail,
} from "@/lib/onboarding/pending-recovery-email";
import {
  recoveryAvailability,
  type RecoveryAvailability,
} from "@/lib/onboarding/recovery-availability";
import { readSignupProvider, type SignupProvider } from "@/lib/onboarding/signup-provider";

const RESEND_COOLDOWN_SECONDS = 60;

/** Buttons and inputs on this step meet the 44px primary-action target. */
const TAP_TARGET = { minHeight: "44px" } as const;

/** The account a provider member signs in with, as the step's sentence names it. */
const PROVIDER_ACCOUNT: Record<SignupProvider, string> = {
  twitter: "X account",
  github: "GitHub account",
  google: "Google account",
};

const WRONG_CODE = "That code didn't match or has expired. Check the email or resend.";

function humanizeVerifyError(err: unknown): string {
  return humanizeCode(
    err,
    {
      bcc_invalid_otp: WRONG_CODE,
      // Five wrong codes spend the code (F-294): only a new one can work.
      bcc_otp_exhausted: "Too many attempts. Request a new code.",
      bcc_rate_limited: codeTriesLimitCopy(err),
    },
    "Couldn't verify the code. Try again.",
  );
}

function humanizeResendError(err: unknown): string {
  return humanizeCode(
    err,
    {
      bcc_rate_limited: codeMailLimitCopy(err),
      // The server refused the address itself (only a typed one can be).
      bcc_invalid_request: "Enter a valid email address.",
    },
    "Couldn't send a new code. Try again.",
  );
}

export function SecureAccountStep({
  handle,
  onBack,
  onDone,
}: {
  handle: string;
  onBack: () => void;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const wallets = useMyWallets();
  const scope = useViewerScope();

  // `undefined` = not read yet. sessionStorage is read after mount, never
  // during render, so the server-rendered HTML and the first client render
  // agree (the step can be the entry screen via a ?step=secure deep link).
  // Read under the viewer's own scope (F-332 review M2): an email another
  // member's signup left behind is never shown, or resent to. Re-read on a
  // scope change; while the scope is unknown, nothing is read.
  const [pendingEmail, setPendingEmail] = useState<string | null | undefined>(undefined);
  // Which provider this member signed up with, when it left an email to
  // confirm. Null: a wallet sign-up, or this browser does not know.
  const [provider, setProvider] = useState<SignupProvider | null>(null);
  useEffect(() => {
    setPendingEmail(scope === null ? undefined : readPendingRecoveryEmail(scope));
    setProvider(readSignupProvider(scope));
  }, [scope]);

  const [codeVerified, setCodeVerified] = useState(false);
  // The verify answered with a fresh bearer that could not be stored: the
  // old one retires soon (#662), so the member must be told to sign in
  // again — the same notice RecoveryEmailForm shows.
  const [sessionLost, setSessionLost] = useState(false);

  const recovery = wallets.data?.recovery;
  // The server is the authority on "secured": a code verified here, or the
  // settings form's own success (which invalidates /wallets), both land as
  // has_recovery_email === true.
  const secured = codeVerified || recovery?.has_recovery_email === true;

  function finishVerified(sessionWriteFailed: boolean) {
    clearPendingRecoveryEmail(scope);
    setCodeVerified(true);
    setSessionLost(sessionWriteFailed);
    void queryClient.invalidateQueries({ queryKey: MY_WALLETS_QUERY_KEY });
    void queryClient.invalidateQueries({ queryKey: ["user"] });
  }

  function useDifferentEmail() {
    clearPendingRecoveryEmail(scope);
    setPendingEmail(null);
  }

  // F-294 (bcc-trust #717): another account took the pending address
  // before it was verified, and the server dropped it. The code form is
  // now a dead end (a resend answers ok and mails nothing), so drop the
  // hand-off and move to the add-an-email path, saying why.
  const [emailTaken, setEmailTaken] = useState(false);
  function pendingEmailTaken() {
    clearPendingRecoveryEmail(scope);
    setPendingEmail(null);
    setEmailTaken(true);
  }

  // Skipping drops the hand-off: the member chose not to use it now, and
  // the address should not sit in storage for the rest of the tab.
  //
  // Not on the second click of a double click: on a wide screen "Skip for
  // now" appears where the welcome screen's "Let's go" was just pressed.
  function skip(event: React.MouseEvent<HTMLButtonElement>) {
    if (event.detail > 1) return;
    clearPendingRecoveryEmail(scope);
    onDone();
  }

  // The typed-address form reached an account that is verified already. It
  // may be this one (the email's link, in another tab) or another of the
  // member's, so the server is asked about THIS account.
  async function confirmedOnServer(): Promise<boolean> {
    const fresh = await wallets.refetch();
    return fresh.data?.recovery?.has_recovery_email === true;
  }

  const verifiedWallets = wallets.data?.items.filter((w) => w.verified) ?? [];

  // Evaluated at render with the current clock (F-332 review H2), never a
  // clock captured at mount.
  const availability = recoveryAvailability(recovery, Date.now());

  // No wallet to sign in with and no confirmed email: the account came from
  // a provider, and the address typed at sign-up still waits for its code.
  const noWallet = recovery?.verified_wallet_count === 0;
  const signsInWithProvider = provider !== null || noWallet;
  // For such a member that address is the one way to a confirmed email. The
  // wallet form could not help: it needs a wallet the server accepts now.
  const typedAddressOnly =
    noWallet ||
    (provider !== null && (recovery === undefined || availability.kind !== "open"));

  // What the step asks for once everything is known. An open form stays open
  // (F-332 review H2): a /wallets refetch that now reads "not open" must not
  // unmount what the member is in the middle of.
  const [walletFormShown, setWalletFormShown] = useState(false);
  const addWithWallet =
    !secured && !wallets.isPending && pendingEmail === null && !typedAddressOnly;
  if (addWithWallet && availability.kind === "open" && !walletFormShown) {
    setWalletFormShown(true);
  }
  const walletFormOpen = addWithWallet && (walletFormShown || availability.kind === "open");
  const canSign = recoveryChainOptions(verifiedWallets).length > 0;
  const nothingToDoNow = addWithWallet && (!walletFormOpen || !canSign);

  // Nothing is said about how the member signs in until that is known.
  const introKnown = pendingEmail !== undefined && (provider !== null || recovery !== undefined);

  return (
    <section className="bcc-onb-step">
      <LandingReveal as="p" className="bcc-onb-eyebrow">
        Account recovery
      </LandingReveal>
      <LandingReveal>
        <h1 className="bcc-onb-disp">Secure your account</h1>
        <p className="bcc-onb-note">You&rsquo;re @{handle}</p>
        {introKnown && (
          <p className="bcc-onb-lede">
            {signsInWithProvider
              ? `Confirm your email so you can get back in if you ever lose access to your ${provider === null ? "account" : PROVIDER_ACCOUNT[provider]}.`
              : "Your wallet is how you sign in. Add a recovery email so you can get back in if you ever lose access to it."}
          </p>
        )}
      </LandingReveal>

      <div className="bcc-onb-panel" style={{ marginTop: "clamp(24px, 4vw, 40px)" }}>
        {emailTaken && !secured && (
          <p role="alert" className="bcc-onb-err" style={{ marginTop: 0 }}>
            That email is already in use on another account, so it wasn&rsquo;t added.
            You can add a different one.
          </p>
        )}
        {secured ? (
          <>
          <p role="status" className="bcc-onb-note" style={{ marginTop: 0, color: "var(--verified)" }}>
            Recovery email confirmed. You can continue.
          </p>
          {sessionLost && <SessionWriteFailedNotice message={RECOVERY_EMAIL_SESSION_LOST} />}
          </>
        ) : wallets.isPending ? (
          // Before anything is asked for: the email may be confirmed already.
          <p className="bcc-onb-note" style={{ marginTop: 0 }}>Checking your account…</p>
        ) : pendingEmail === undefined ? null : pendingEmail !== null || typedAddressOnly ? (
          <PendingCodeForm
            email={pendingEmail}
            onVerified={finishVerified}
            {...(typedAddressOnly ? {} : { onUseDifferentEmail: useDifferentEmail })}
            onEmailTaken={pendingEmailTaken}
            confirmedOnServer={confirmedOnServer}
          />
        ) : (
          <AddRecoveryEmail
            availability={availability}
            formOpen={walletFormOpen}
            canSign={canSign}
            verifiedWallets={verifiedWallets}
            // Read again, the account shows as `secured` and Continue opens.
            onAlreadyHasEmail={() => void confirmedOnServer()}
          />
        )}
      </div>

      <StepFooter
        back={
          <button type="button" className="bcc-onb-link" onClick={onBack}>
            ← Back
          </button>
        }
        skip={
          nothingToDoNow ? undefined : (
            <button type="button" className="bcc-onb-link" onClick={skip}>
              Skip for now
            </button>
          )
        }
      >
        {nothingToDoNow ? (
          <button type="button" className="bcc-onb-btn bcc-onb-btn-primary" onClick={skip}>
            Skip for now
          </button>
        ) : secured ? (
          <button type="button" className="bcc-onb-btn bcc-onb-btn-primary" onClick={onDone}>
            Continue
          </button>
        ) : null}
      </StepFooter>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Shapes 1 and 2 — the code mailed at signup
// ─────────────────────────────────────────────────────────────────────

function PendingCodeForm({
  email,
  onVerified,
  onUseDifferentEmail,
  onEmailTaken,
  confirmedOnServer,
}: {
  /** The address the code went to; null when this tab does not know it. */
  email: string | null;
  /** `true` when the verify's fresh bearer could not be stored. */
  onVerified: (sessionWriteFailed: boolean) => void;
  /** Omitted when there is no other way to add an address. */
  onUseDifferentEmail?: () => void;
  /** The verify answered `bcc_conflict` 409: another account has the address. */
  onEmailTaken: () => void;
  /** Ask the server whether THIS account has a confirmed email now. */
  confirmedOnServer: () => Promise<boolean>;
}) {
  const askForEmail = email === null;
  const [typedEmail, setTypedEmail] = useState("");
  const emailInput = useRef<HTMLInputElement>(null);
  const address = email ?? typedEmail.trim();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const rest = useRest();
  // Synchronous double-activation guard; `isPending` is state and lags a
  // fast second tap by a render.
  const resendInFlight = useRef(false);

  // F-332 review H1. verify-email looks the account up BY EMAIL and answers
  // with THAT account's bearer. If the session changed while the request
  // was out (a sign-out and someone else's sign-in in another tab), writing
  // that bearer would put one member's token into another's session. The
  // token is adopted only when it names the member signed in NOW and the
  // session boundary has not moved since Verify was pressed. A ref, so the
  // async handler reads the latest session, not the render it started in.
  const { data: session } = useSession();
  const sessionUserId = session?.user?.id ?? null;
  const sessionUserIdRef = useRef<string | null>(sessionUserId);
  useEffect(() => {
    sessionUserIdRef.current = sessionUserId;
  }, [sessionUserId]);

  const verify = useMutation<
    VerifyEmailResponse,
    Error,
    { email: string; code: string; epochAtDispatch: number }
  >({
    mutationFn: ({ email: to, code: value }) => verifyEmail({ email: to, code: value }),
    onSuccess: async (resp, { epochAtDispatch }) => {
      setError(null);
      // The verify call can hand back a fresh bearer. Store it only for the
      // member it names (see the ref above); otherwise DROP it: no session
      // write and no "session lost" notice, because this is not that
      // member's session. The email is verified server-side either way, and
      // a failed write must never fail the step.
      const currentId = sessionUserIdRef.current;
      // A typed address can be another account of theirs. Its code says
      // nothing about this one, so nothing here is confirmed.
      if (askForEmail && String(resp.user_id) !== currentId) {
        setError(WRONG_CODE);
        return;
      }
      const sameViewer =
        currentId !== null &&
        String(resp.user_id) === currentId &&
        !isStaleEpoch(epochAtDispatch);
      let sessionWriteFailed = false;
      if (sameViewer && typeof resp.token === "string" && resp.token !== "") {
        sessionWriteFailed = !(await updateSessionBearer({
          token: resp.token,
          expiresIn: resp.expires_in,
        }));
      }
      onVerified(sessionWriteFailed);
    },
    onError: async (err) => {
      // Verified already (another tab, or a double submit) is the outcome
      // the member wanted. A typed address may be another account's, so the
      // server says whether it is this one.
      if (isCode(err, "bcc_already_verified")) {
        if (askForEmail && !(await confirmedOnServer())) {
          setError(WRONG_CODE);
          return;
        }
        setError(null);
        onVerified(false);
        return;
      }
      // Keyed on the code: bcc_already_verified (above) is a 409 too.
      if (!askForEmail && isCode(err, "bcc_conflict")) {
        setError(null);
        onEmailTaken();
        return;
      }
      setError(humanizeVerifyError(err));
    },
  });

  const resend = useMutation<void, Error, string>({
    mutationFn: (to) => resendVerification(to),
    onSuccess: () => {
      setCode("");
      // The server never says whether a typed address is known.
      setResendNotice(
        askForEmail
          ? "If an account exists for that address, a new code is on its way."
          : "A new code is on its way.",
      );
      // Cooldown only on a real send — a failure must not lock retry out.
      rest.start(RESEND_COOLDOWN_SECONDS);
    },
    onError: (err) => {
      // A refusal by the limit rests the button too: a press counts.
      rest.start(retryAfterSeconds(err));
      setError(humanizeResendError(err));
    },
    onSettled: () => {
      resendInFlight.current = false;
    },
  });

  function submit() {
    setResendNotice(null);
    if (code.length !== 6) {
      setError("Enter the 6-digit code from the email.");
      return;
    }
    setError(null);
    verify.mutate({ email: address, code, epochAtDispatch: currentViewerEpoch() });
  }

  function handleResend() {
    if (rest.secondsLeft > 0 || resend.isPending || resendInFlight.current) return;
    // A typed address is checked by the browser (type="email") first.
    if (emailInput.current?.reportValidity() === false) return;
    resendInFlight.current = true;
    setError(null);
    setResendNotice(null);
    resend.mutate(address);
  }

  const busy = verify.isPending;
  const resendLabel = resend.isPending
    ? "Sending…"
    : rest.secondsLeft > 0
      ? resendInLabel(rest.secondsLeft)
      : "Resend code";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      style={{ display: "flex", flexDirection: "column", gap: "14px" }}
    >
      <p className="bcc-onb-lede" style={{ marginTop: 0, fontSize: "1rem" }}>
        {askForEmail ? (
          "Enter the email you signed up with and the 6-digit code we sent. No code? Resend one below."
        ) : (
          <>
            We sent a 6-digit code to <b>{email}</b>.
          </>
        )}
      </p>

      {askForEmail && (
        <div className="max-w-[26rem]">
          <label className="bcc-onb-field-label" htmlFor="onb-recovery-address">
            Email
          </label>
          <input
            ref={emailInput}
            id="onb-recovery-address"
            type="email"
            required
            value={typedEmail}
            onChange={(e) => {
              setTypedEmail(e.target.value);
              // The rest was about the address before.
              rest.end();
            }}
            autoComplete="email"
            placeholder="you@example.com"
            disabled={busy}
            className={FIELD_INPUT_CLASS}
          />
        </div>
      )}

      <div>
        <label className="bcc-onb-field-label" htmlFor="onb-recovery-code">
          Verification code
        </label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}>
          <input
            id="onb-recovery-code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            placeholder="000000"
            disabled={busy}
            style={TAP_TARGET}
            className="bcc-mono w-[10rem] rounded-bcc-md border border-bcc-input-border bg-bcc-input-bg px-3 tracking-[0.3em] text-bcc-text outline-none focus:border-bcc-accent focus:ring-1 focus:ring-bcc-accent disabled:opacity-50"
          />
          <button type="submit" className={BUTTON_ROLE.primary} disabled={busy}>
            {busy ? "Verifying…" : "Verify"}
          </button>
        </div>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
        <button
          type="button"
          className="bcc-onb-mini-btn"
          style={TAP_TARGET}
          onClick={handleResend}
          disabled={busy || resend.isPending || rest.secondsLeft > 0}
        >
          {resendLabel}
        </button>
        {onUseDifferentEmail !== undefined && (
          <button
            type="button"
            className="bcc-onb-mini-btn"
            style={TAP_TARGET}
            onClick={onUseDifferentEmail}
            disabled={busy}
          >
            Use a different email
          </button>
        )}
      </div>

      {resendNotice !== null && (
        <p role="status" className="bcc-onb-note" style={{ marginTop: 0 }}>
          {resendNotice}
        </p>
      )}
      {error !== null && (
        <p role="alert" className="bcc-onb-err">
          {error}
        </p>
      )}
    </form>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Shape 3 — a wallet member, no email yet: the settings recovery-email form
// ─────────────────────────────────────────────────────────────────────

function AddRecoveryEmail({
  availability,
  formOpen,
  canSign,
  verifiedWallets,
  onAlreadyHasEmail,
}: {
  availability: RecoveryAvailability;
  formOpen: boolean;
  /** One of the wallets is on a chain the form can sign with. */
  canSign: boolean;
  verifiedWallets: LinkedWallet[];
  onAlreadyHasEmail: () => void;
}) {
  // Availability is the server's call (bcc-trust #658); the mapping lives
  // in lib/onboarding/recovery-availability.
  if (!formOpen) {
    return (
      <p className="bcc-onb-lede" style={{ marginTop: 0, fontSize: "1rem" }}>
        {availability.kind === "later" ? (
          <>
            You can add a recovery email from {formatAbsoluteDateTime(availability.at)}.
            You&rsquo;ll find it in Settings → Account.
          </>
        ) : (
          <>
            Adding a recovery email needs a recently signed-in wallet. Sign out and
            back in with your wallet, then add it in Settings → Account.
          </>
        )}
      </p>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      {canSign && (
        <p className="bcc-onb-lede" style={{ marginTop: 0, fontSize: "1rem" }}>
          You&rsquo;ll sign a message with your wallet, then enter a 6-digit code
          we email you.
        </p>
      )}
      <RecoveryEmailForm verifiedWallets={verifiedWallets} onAlreadyHasEmail={onAlreadyHasEmail} />
    </div>
  );
}
