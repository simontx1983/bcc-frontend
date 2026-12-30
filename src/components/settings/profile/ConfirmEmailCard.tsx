"use client";

/**
 * ConfirmEmailCard — "Confirm your email", on Settings → Account.
 *
 * Shown ONLY when the server says the address on the account was never
 * confirmed (`email_confirmed === false` on the address read). Such a member
 * gets no account notices. Nothing renders for `true`, `null` (no usable
 * address), a failed read, or while the read loads.
 *
 * The code step is inline here, never a trip to /verify-email: that page
 * signs a visitor in again, counts a sign-up and starts onboarding, all
 * wrong for a member who is already in. The code goes out through the same
 * resend route and is checked by the same verify route; the verify response
 * carries a replacement bearer (every earlier one is revoked), swapped into
 * the session by `useConfirmOwnEmail`.
 *
 * Errors are keyed on the code, never the server's message text.
 */

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";

import { BUTTON_ROLE } from "@/components/ui/button-roles";
import {
  CODE_LENGTH,
  CONFIRM_EMAIL_ID,
  Field,
  fieldClass,
  textButtonClass,
} from "@/components/settings/profile/account-card-parts";
import {
  ACCOUNT_EMAIL_QUERY_KEY,
  useConfirmOwnEmail,
  useSendEmailConfirmCode,
} from "@/hooks/useAccount";
import { MY_WALLETS_QUERY_KEY } from "@/hooks/useWallets";
import { humanizeCode, isCode } from "@/lib/api/errors";
import { endSession } from "@/lib/auth/session-boundary";

const RESEND_COOLDOWN_SECONDS = 60;

const SEND_RATE_LIMITED = "Too many code requests. Wait a few minutes, then try again.";
const SEND_FAILED = "Couldn't send a code just now. Check your connection and try again.";

const VERIFY_COPY: Record<string, string> = {
  bcc_invalid_otp: "Incorrect or expired code. Check the email and try again.",
  bcc_otp_exhausted: "Too many attempts. Request a new code.",
  bcc_rate_limited: "Too many attempts. Wait a moment and try again.",
  bcc_conflict:
    "Another account has this email now, so it can't be confirmed here. Change it below.",
};
const VERIFY_FAILED = "Verification failed. Try again.";

const ALREADY_CONFIRMED_CODE = "bcc_already_verified";

type Done = "confirmed" | "already" | "session-lost";

interface ConfirmEmailCardProps {
  currentEmail: string;
  /** `email_confirmed` from the address read; undefined until it answers. */
  confirmed: boolean | null | undefined;
}

export function ConfirmEmailCard({ currentEmail, confirmed }: ConfirmEmailCardProps) {
  const uid = useId();
  const helpId = `${uid}-confirm-help`;
  const queryClient = useQueryClient();
  const [step, setStep] = useState<"intro" | "code">("intro");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [done, setDone] = useState<Done | null>(null);
  const resending = useRef(false);
  // `canConfirm` is derived during render, so two clicks in one commit both
  // pass it; this fences the second.
  const inFlight = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((n) => n - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const send = useSendEmailConfirmCode({
    onSuccess: () => {
      setError(null);
      setCode("");
      setStep("code");
      setNotice(resending.current ? `A new code is on its way to ${currentEmail}.` : null);
      setCooldown(RESEND_COOLDOWN_SECONDS);
    },
    onError: (err) => {
      setNotice(null);
      setError(humanizeCode(err, { bcc_rate_limited: SEND_RATE_LIMITED }, SEND_FAILED));
    },
  });

  const verify = useConfirmOwnEmail({
    onSuccess: (outcome) => {
      setError(null);
      setNotice(null);
      setCode("");
      setDone(outcome.sessionRestored ? "confirmed" : "session-lost");
    },
    onError: (err) => {
      setNotice(null);
      if (isCode(err, ALREADY_CONFIRMED_CODE)) {
        setDone("already");
        void queryClient.invalidateQueries({ queryKey: ACCOUNT_EMAIL_QUERY_KEY });
        void queryClient.invalidateQueries({ queryKey: MY_WALLETS_QUERY_KEY });
        return;
      }
      setError(humanizeCode(err, VERIFY_COPY, VERIFY_FAILED));
    },
    onSettled: () => {
      inFlight.current = false;
    },
  });

  const busy = send.isPending || verify.isPending;
  const canConfirm = code.length === CODE_LENGTH && !busy;

  function sendCode(isResend: boolean) {
    if (busy || (isResend && cooldown > 0)) return;
    resending.current = isResend;
    setError(null);
    send.mutate(currentEmail);
  }

  // A finished confirmation stays on screen after the refetch flips the
  // field to true, so it is checked before the visibility test below.
  if (done === "session-lost") {
    return (
      <section className="bcc-panel p-5">
        <h3 className="bcc-stencil text-lg text-bcc-text">Email confirmed</h3>
        <p role="status" className="bcc-mono mt-2 text-[11px] text-bcc-text-secondary">
          Your email is confirmed. We couldn&apos;t keep this device signed in, so
          you&apos;ll need to sign in again.
        </p>
        <button
          type="button"
          onClick={() => {
            void endSession("user", { callbackUrl: "/login" });
          }}
          className="bcc-auth-submit mt-4 inline-flex min-h-[44px] items-center justify-center"
        >
          Sign in again
        </button>
      </section>
    );
  }
  if (done !== null) {
    return (
      <section className="bcc-panel p-5">
        <h3 className="bcc-stencil text-lg text-bcc-text">Email confirmed</h3>
        <p role="status" className="bcc-mono mt-2 text-[11px] text-bcc-success">
          {done === "already"
            ? "This email is already confirmed."
            : `Your email is confirmed. Notices about changes to your account will go to ${currentEmail}.`}
        </p>
      </section>
    );
  }

  if (confirmed !== false || currentEmail === "") return null;

  if (step === "code") {
    return (
      <section id={CONFIRM_EMAIL_ID} tabIndex={-1} className="bcc-panel scroll-mt-24 p-5">
        <h3 className="bcc-stencil text-lg text-bcc-text">Confirm your email</h3>
        <p id={helpId} className="font-serif mt-1 text-[13px] text-bcc-text-secondary">
          We sent a 6-digit code to {currentEmail}. Enter it below to confirm.
        </p>
        <form
          className="mt-3 flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!canConfirm || inFlight.current) return;
            inFlight.current = true;
            setError(null);
            setNotice(null);
            verify.mutate({ email: currentEmail, code });
          }}
        >
          <Field label="6-digit code">
            <input
              value={code}
              onChange={(e) =>
                setCode(e.target.value.replace(/[^0-9]/g, "").slice(0, CODE_LENGTH))
              }
              disabled={busy}
              aria-describedby={helpId}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="000000"
              required
              className={`${fieldClass} bcc-mono tracking-[0.3em]`}
            />
          </Field>
          <p className="bcc-mono text-[10px] text-bcc-text-secondary">
            Confirming signs you out on your other devices.
          </p>
          {error !== null && (
            <p role="alert" className="bcc-mono text-[11px] text-bcc-text-error">
              {error}
            </p>
          )}
          {notice !== null && (
            <p role="status" className="bcc-mono text-[11px] text-bcc-text-secondary">
              {notice}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => sendCode(true)}
              disabled={busy || cooldown > 0}
              className={textButtonClass}
            >
              {send.isPending
                ? "Sending…"
                : cooldown > 0
                  ? `Resend in ${String(cooldown)}s`
                  : "Resend code"}
            </button>
            <button type="submit" disabled={!canConfirm} className={BUTTON_ROLE.primary}>
              {verify.isPending ? "Confirming…" : "Confirm email"}
            </button>
          </div>
        </form>
      </section>
    );
  }

  return (
    <section id={CONFIRM_EMAIL_ID} tabIndex={-1} className="bcc-panel scroll-mt-24 p-5">
      <h3 className="bcc-stencil text-lg text-bcc-text">Confirm your email</h3>
      <p id={helpId} className="font-serif mt-1 text-[13px] text-bcc-text-secondary">
        Your email address isn&apos;t confirmed yet, so we don&apos;t send you notices about
        changes to your account, such as a new password or a new way to sign in. Confirming
        takes a 6-digit code.
      </p>
      <p className="bcc-mono mt-2 text-[10px] text-bcc-text-secondary">
        We&apos;ll send the code to {currentEmail}.
      </p>
      {error !== null && (
        <p role="alert" className="bcc-mono mt-2 text-[11px] text-bcc-text-error">
          {error}
        </p>
      )}
      <div className="mt-4">
        <button
          type="button"
          onClick={() => sendCode(false)}
          disabled={busy}
          aria-describedby={helpId}
          className={BUTTON_ROLE.secondary}
        >
          {send.isPending ? "Sending…" : "Send code"}
        </button>
      </div>
    </section>
  );
}
