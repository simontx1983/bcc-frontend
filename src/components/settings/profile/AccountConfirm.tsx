"use client";

/**
 * AccountConfirm — how the email / password / delete forms ask the member
 * to prove it's them (F-253, contract v1.130).
 *
 * `recovery.has_password` (GET /wallets) picks the confirmation:
 *   - `true` or `null` (or unknown): the current-password field, as before.
 *     An account that may have a password can never confirm with a wallet
 *     (the server refuses it: a stolen session can link its own wallet).
 *   - `false` (a wallet or OAuth signup that never set a password): a
 *     signature from one of the member's verified wallets, made at submit
 *     time over a challenge bound to this change (lib/wallet/confirmFlow).
 *   - `false` with no verified wallet: nothing can confirm here, so point
 *     at forgot-password, which sets a real password (D2). An address that
 *     isn't confirmed yet comes first: "Confirm your email", same page. And
 *     without any address, a wallet: the server takes one that was verified
 *     two days ago, before the current sign-in.
 */

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import type { Route } from "next";
import { useState } from "react";

import { CONFIRM_EMAIL_ID, LINK_WALLET_ID } from "@/components/settings/profile/account-card-parts";
import { useOwnEmailState } from "@/hooks/useAccount";
import { MY_WALLETS_QUERY_KEY, useMyWallets } from "@/hooks/useWallets";
import type { AccountCredential } from "@/lib/api/account-endpoints";
import { ACCOUNT_SUSPENDED_COPY, accountHoldCopy, isAccountSuspended } from "@/lib/api/errors";
import { BccApiError, type LinkedWallet } from "@/lib/api/types";
import { formatAbsoluteDateTime } from "@/lib/format";
import {
  signAccountConfirmation,
  UnsupportedConfirmWalletError,
  WrongWalletError,
  type ConfirmPurpose,
} from "@/lib/wallet/confirmFlow";
import { humanizeWalletProviderError } from "@/lib/wallet/dispatch";

export type ConfirmMode = "password" | "wallet" | "no-wallet";

/**
 * What a member without a password can do first: get a link by email that sets
 * one, confirm the address (its card is on the page then), or, without a
 * wallet and an address, link a wallet. (For a suspended member, who may link
 * none, the server answers neither read.) Null when it isn't known. With a verified wallet only
 * "confirm-email" matters: signing in by email works after that.
 */
export type NextStep = "email-link" | "confirm-email" | "link-wallet" | null;

export function useAccountConfirm(purpose: ConfirmPurpose) {
  const queryClient = useQueryClient();
  const wallets = useMyWallets();
  const emailState = useOwnEmailState();
  const verified = (wallets.data?.items ?? []).filter((w) => w.verified && w.wallet_type === "user");
  const recovery = wallets.data?.recovery;
  const hasPassword = recovery?.has_password;

  // Unknown — still loading, a failed read, or an older backend — means the
  // password field, exactly as the contract treats `has_password: null`.
  // Only a definite `false` switches to the wallet path. The server
  // enforces the rule either way and answers 422 naming the credential it
  // wants.
  const mode: ConfirmMode =
    hasPassword === false ? (verified.length > 0 ? "wallet" : "no-wallet") : "password";

  // The server says whether a reset mail reaches the account
  // (`has_recovery_email`). Nothing is offered that it wouldn't answer.
  const nextStep: NextStep =
    recovery?.has_recovery_email === true
      ? "email-link"
      : emailState === "unconfirmed"
        ? "confirm-email"
        : emailState === "none" && mode === "no-wallet"
          ? "link-wallet"
          : null;

  const [password, setPassword] = useState("");
  const [walletId, setWalletId] = useState<number | null>(null);
  const [signing, setSigning] = useState(false);
  const selected: LinkedWallet | null =
    verified.find((w) => w.id === walletId) ?? verified[0] ?? null;

  const ready = mode === "password" ? password !== "" : mode === "wallet" ? selected !== null : false;

  /** Build the credential for one submit. In wallet mode this asks the wallet to sign. */
  async function credential(): Promise<AccountCredential> {
    if (mode === "password") return { current_password: password };
    if (mode !== "wallet" || selected === null) throw new Error("no_credential");
    setSigning(true);
    try {
      return await signAccountConfirmation(purpose, selected);
    } finally {
      setSigning(false);
    }
  }

  return {
    mode,
    nextStep,
    recovery,
    password,
    setPassword,
    wallets: verified,
    selected,
    selectWallet: setWalletId,
    signing,
    ready,
    credential,
    /** Forget the typed password (on success / cancel). */
    clear: () => setPassword(""),
    /**
     * Re-read `has_password`. Called after a wallet-path refusal that may
     * mean the account now HAS a password (set on another tab or device):
     * the form then switches to the password field by itself.
     */
    refresh: () => void queryClient.invalidateQueries({ queryKey: MY_WALLETS_QUERY_KEY }),
  };
}

export type AccountConfirm = ReturnType<typeof useAccountConfirm>;

const shortAddress = (a: string) => (a.length > 14 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a);

/** They live in lib/api/errors; re-exported for existing callers. */
export { ACCOUNT_SUSPENDED_COPY, isAccountSuspended };

/** A wallet-path refusal that may mean the account now has a password. */
export function isWalletRefusal(err: unknown, mode: ConfirmMode): boolean {
  return (
    mode === "wallet" &&
    err instanceof BccApiError &&
    err.code === "bcc_forbidden" &&
    accountHoldCopy(err) === null
  );
}

/**
 * Wallet-path errors, by code (§γ — never the server message). Returns
 * null for anything not specific to the wallet path, so the form's own
 * humanizer handles it.
 */
export function humanizeConfirmError(err: unknown, mode: ConfirmMode): string | null {
  const held = accountHoldCopy(err);
  if (held !== null) return held;
  if (err instanceof WrongWalletError) {
    return `Your wallet is on a different account. Switch it to ${shortAddress(err.expected)} and try again.`;
  }
  if (err instanceof UnsupportedConfirmWalletError) {
    return "This wallet can't be used to confirm here. Pick another one.";
  }
  const provider = humanizeWalletProviderError(err);
  if (provider !== null) return provider;
  if (mode !== "wallet" || !(err instanceof BccApiError)) return null;

  if (err.code === "bcc_forbidden") {
    const data = err.data;
    const at =
      data !== null && typeof data === "object" && !Array.isArray(data)
        ? (data as Record<string, unknown>)["usable_at"]
        : undefined;
    if (typeof at === "string" && at !== "") {
      return `This wallet was verified recently. You can use it to confirm from ${formatAbsoluteDateTime(at)}.`;
    }
    // Two refusals share this code with no data: the account now HAS a
    // password (set elsewhere), or the wallet was verified after this
    // sign-in. Telling them apart would mean reading the server message
    // (§γ), so the line covers both — and the caller re-reads
    // has_password, which switches the form to the password field in the
    // first case.
    return "This wallet can't confirm this. If you've just set a password, use it instead. If you linked this wallet after signing in, sign out, sign back in, and try again.";
  }
  if (err.code === "bcc_signature_invalid") return "The wallet signature didn't check out. Try again.";
  if (err.code === "bcc_invalid_request" && err.status === 400) {
    // v1.130: a 400 covers an expired or mismatched challenge AND a wallet
    // that is not linked or not verified, or an unknown chain.
    return "That confirmation didn't go through. Check the wallet is linked and verified on your account, then try again to sign a new one.";
  }
  if (err.code === "bcc_unavailable") return "We couldn't confirm this right now. Try again in a moment.";
  return null;
}

export function AccountConfirmField({
  confirm,
  disabled,
  describedBy,
  inputClassName,
}: {
  confirm: AccountConfirm;
  disabled: boolean;
  describedBy?: string | undefined;
  inputClassName: string;
}) {
  if (confirm.mode === "password") {
    return (
      <label className="flex flex-col gap-1">
        <span className="bcc-mono text-[10px] tracking-[0.16em] text-bcc-text-secondary">CURRENT PASSWORD</span>
        <input
          type="password"
          value={confirm.password}
          onChange={(e) => confirm.setPassword(e.target.value)}
          disabled={disabled}
          aria-describedby={describedBy}
          autoComplete="current-password"
          required
          className={inputClassName}
        />
      </label>
    );
  }

  if (confirm.mode === "no-wallet") {
    return (
      <p role="note" className="bcc-mono text-[11px] text-bcc-text-secondary">
        Your account has no password and no verified wallet to confirm with.
        {confirm.nextStep === "link-wallet" && (
          <>
            {" "}
            <a href={`#${LINK_WALLET_ID}`} className="text-bcc-text underline">
              Link a wallet
            </a>{" "}
            first. You can use it to confirm two days later, after signing in again.
          </>
        )}
        {confirm.nextStep === "confirm-email" && (
          <>
            {" "}
            <a href={`#${CONFIRM_EMAIL_ID}`} className="text-bcc-text underline">
              Confirm your email
            </a>{" "}
            first, then set a password and come back.
          </>
        )}
        {confirm.nextStep === "email-link" && (
          <>
            {" "}
            <Link href={"/forgot-password" as Route} className="text-bcc-text underline">
              Set a password
            </Link>{" "}
            first, then come back.
          </>
        )}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      {confirm.wallets.length > 1 ? (
        <label className="flex flex-col gap-1">
          <span className="bcc-mono text-[10px] tracking-[0.16em] text-bcc-text-secondary">CONFIRM WITH</span>
          <select
            value={confirm.selected?.id ?? ""}
            onChange={(e) => confirm.selectWallet(Number(e.target.value))}
            disabled={disabled}
            aria-describedby={describedBy}
            className={inputClassName}
          >
            {confirm.wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {`${w.chain_name} · ${shortAddress(w.wallet_address)}`}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p className="bcc-mono text-[11px] text-bcc-text">
          {`Confirm with ${confirm.selected?.chain_name ?? "your wallet"} · ${shortAddress(confirm.selected?.wallet_address ?? "")}`}
        </p>
      )}
      <p className="bcc-mono text-[10px] text-bcc-text-secondary">
        Your account has no password, so you confirm with a signature from your wallet. It will ask you to sign
        when you continue.
      </p>
    </div>
  );
}
