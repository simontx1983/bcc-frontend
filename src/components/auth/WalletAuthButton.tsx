"use client";

/**
 * WalletAuthButton — wallet-as-credential entry point for /login + /signup.
 *
 * Two modes, one component:
 *
 *   - mode="login"  → connect → public nonce → sign → signIn("wallet").
 *                     On `bcc_wallet_not_linked`, fires `onWalletNotLinked`
 *                     so the parent can route the user to /signup with
 *                     the wallet pre-attached.
 *
 *   - mode="signup" → connect → public nonce #1 → sign #1 → POST
 *                     /auth/wallet-signup. Then a *fresh* nonce + sign
 *                     (provider prompt #2) feeds signIn("wallet") to
 *                     bridge the JWT into a NextAuth session cookie.
 *                     Two prompts because each nonce is one-shot — the
 *                     signup signature is consumed server-side and
 *                     can't be reused to mint a session.
 *
 * F-252: the two prompts are said up front and numbered while they run
 * ("Step 1 of 2" / "Step 2 of 2"). If anything fails AFTER the account
 * exists (the second nonce, the second prompt, or the sign-in), the
 * control does not show a sign-up failure and does not sign up again
 * (that would answer "already linked"): it says the account was created
 * and offers to finish signing in with the same wallet, which re-runs
 * only step 2.
 *
 * All three providers are supported (MetaMask / Phantom / Keplr) via
 * the shared dispatch helper in lib/wallet/dispatch.ts. The two-prompt
 * UX cost is identical regardless of provider.
 */

import { CheckCircle2, ChevronDown } from "lucide-react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import {
  getPublicWalletNonce,
  walletSignup,
} from "@/lib/api/auth-endpoints";
import { useWalletChainGroups } from "@/hooks/useWalletChainGroups";
import { BccApiError } from "@/lib/api/types";
import {
  groupedWalletChains,
  findWalletChain,
  resolveWalletChainSlug,
  type WalletChainType,
} from "@/lib/wallet/chain-catalog";
import {
  accountChoice,
  connectWallet,
  humanizeWalletProviderError,
  signWalletChallenge,
  walletHintFor,
  walletInstallUrl,
  type WalletConnection,
} from "@/lib/wallet/dispatch";
import { AGREEMENT_MISSING_CODE, AGREEMENT_MISSING_COPY } from "@/lib/auth/signup-agreement";
import { AccountPicker } from "@/components/wallet/AccountPicker";
import { OpenInWalletApp } from "@/components/wallet/OpenInWalletApp";

// ─────────────────────────────────────────────────────────────────────
// Chain options — full catalog of providers BCC has signing flows for
// (EVM via MetaMask, Solana via Phantom, Cosmos via Keplr). The
// grouped layout renders <optgroup>s in the dropdown so the user can
// see provider context at a glance.
// ─────────────────────────────────────────────────────────────────────

const DEFAULT_SLUG = groupedWalletChains()[0]?.options[0]?.slug ?? "ethereum";

// Stable error-code → user copy mapping. §γ: anything unmapped falls
// through to generic copy, never the server's raw err.message.
const ERROR_COPY: Record<string, string> = {
  bcc_invalid_request:        "Wallet request was malformed. Try again.",
  bcc_signature_invalid:      "Wallet signature didn't verify. Try again.",
  bcc_wallet_not_linked:      "No account is linked to this wallet.",
  bcc_wallet_already_linked:  "This wallet is already linked to another account.",
  bcc_invalid_handle:         "Pick a valid handle first (3–20 chars, lowercase + digits + hyphens).",
  bcc_handle_reserved:        "That handle is reserved.",
  bcc_conflict:               "That handle is already taken.",
  [AGREEMENT_MISSING_CODE]:   AGREEMENT_MISSING_COPY,
  bcc_invalid_state:          "Account is missing a handle. Contact support.",
  bcc_rate_limited:           "Too many wallet attempts. Try again in a minute.",
  bcc_network_error:          "Couldn't reach the server. Check your connection.",
  bcc_unknown:                "Wallet sign-in failed. Try again.",
  CredentialsSignin:          "Wallet sign-in failed. Try again.",
};

/** What a wallet sign-up says before and during its two prompts (F-252). */
export const WALLET_SIGNUP_STEP_COPY = {
  before: "Signing up takes two wallet signatures: the first creates your account, the second signs you in.",
  step1:  "Step 1 of 2: sign to create your account.",
  step2:  "Step 2 of 2: sign once more to sign in. Your account is already created.",
} as const;

/**
 * A wallet sign-up whose account exists but whose sign-in did not finish.
 * Holds what step 2 needs to run again with the same wallet.
 */
interface UnfinishedSignup {
  chainSlug: string;
  chainType: WalletChainType;
  connection: WalletConnection;
  /** Why signing in did not finish, in the same copy as any wallet error. */
  reason: string;
  /**
   * New on every failure, so the notice is announced again (and focus
   * returns to the retry button) even when the reason is the same.
   */
  seq: number;
}

export interface WalletAuthButtonProps {
  mode: "login" | "signup";
  /** Required when mode="signup" — server validates per §B6 too. */
  handle?: string;
  /** Optional display name for signup. */
  displayName?: string;
  /** Optional email at signup. Server falls back to a placeholder when blank. */
  email?: string;
  /**
   * Required when mode="signup": whether the visitor ticked the sign-up box
   * (components/auth/SignupAgreement), asked each time the button is pressed.
   * Anything but true stops before the wallet is asked; the box says why.
   */
  confirmAgreement?: () => boolean;
  /** Parent can disable the whole control while its own form state is invalid/submitting. */
  disabled?: boolean;
  /**
   * Runs once the attempt actually starts — chain and handle passed local
   * checks, before the wallet is asked to connect (e.g. an analytics event).
   * Runs again, with `accountPicked` true, when the member goes on with an
   * account picked from a wallet that has several.
   */
  onStart?: (accountPicked: boolean) => void;
  /** Called after the NextAuth session is established. Parent typically router.replace()s. */
  onSuccess: () => void;
  /**
   * mode="login" only: fires when /auth/wallet-login returns
   * bcc_wallet_not_linked, with the chain the visitor had picked, so the
   * sign-up that follows can start on it (F-263 M22).
   */
  onWalletNotLinked?: (chainSlug: string) => void;
  /**
   * The chain the picker starts on. Ignored unless it is a supported
   * chain. /login's sign-up prompt passes the chain the visitor just
   * tried, rather than starting over at the default.
   */
  initialChainSlug?: string;
}

export function WalletAuthButton(props: WalletAuthButtonProps) {
  // The options: the signing catalog narrowed by GET /chains, never
  // waiting on it (hooks/useWalletChainGroups.ts).
  const { data: chainGroups } = useWalletChainGroups();
  const [pickedSlug, setPickedSlug] = useState<string>(() =>
    props.initialChainSlug !== undefined && findWalletChain(props.initialChainSlug) !== undefined
      ? props.initialChainSlug
      : DEFAULT_SLUG,
  );
  // A chain the server turns off after it was picked is not signed for.
  const chainSlug = resolveWalletChainSlug(chainGroups, pickedSlug);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The chain type whose wallet wasn't installed, for the phone step. */
  const [notInstalled, setNotInstalled] = useState<WalletChainType | null>(null);
  /** Which of a sign-up's two prompts is running; 0 when none is. */
  const [step, setStep] = useState<0 | 1 | 2>(0);
  /** Set once a sign-up created the account but signing in did not finish. */
  const [unfinished, setUnfinished] = useState<UnfinishedSignup | null>(null);
  /** A connected wallet with several accounts; `address` is the picked one. */
  const [connected, setConnected] = useState<{ chainSlug: string; connection: WalletConnection } | null>(null);
  const choosing = connected !== null && connected.chainSlug === chainSlug ? connected.connection : null;
  const accounts = choosing !== null ? accountChoice(choosing) : null;
  // One number per attempt. Leaving the page moves it on, and an attempt
  // checks it after every answer of the wallet: approving in a wallet window
  // that is still open then signs nobody in and creates no account.
  const attemptRef = useRef(0);
  useEffect(
    () => () => {
      attemptRef.current += 1;
    },
    [],
  );
  const failureSeq = useRef(0);
  const retryRef = useRef<HTMLButtonElement | null>(null);

  /** Record a failure after the account exists, as a new event. */
  function markUnfinished(signup: Omit<UnfinishedSignup, "reason" | "seq">, err: unknown) {
    failureSeq.current += 1;
    setUnfinished({ ...signup, reason: humanizeError(err), seq: failureSeq.current });
  }

  // The panel replaces the form, whose button had focus, so focus would
  // drop to <body>. A failed retry does the same: its button was disabled
  // while the wallet was asked. Each failure puts focus on the retry button.
  const unfinishedSeq = unfinished?.seq ?? 0;
  useEffect(() => {
    if (unfinishedSeq > 0) retryRef.current?.focus();
  }, [unfinishedSeq]);

  const selectedChain = findWalletChain(chainSlug);
  /** The "SIGNS WITH …" line describes the chain select (B-09). */
  const walletHintId = useId();
  const isSignup = props.mode === "signup";
  const buttonLabel =
    accounts !== null
      ? isSignup ? "Sign up with this account" : "Sign in with this account"
      : isSignup ? "Sign up with wallet" : "Sign in with wallet";

  async function run() {
    setError(null);
    setNotInstalled(null);

    if (selectedChain === undefined) {
      setError("Pick a supported chain.");
      return;
    }

    if (isSignup) {
      const handle = (props.handle ?? "").trim();
      if (handle === "") {
        setError("Pick a handle above first.");
        return;
      }
      if (props.confirmAgreement?.() !== true) return;
    }

    const chainType = selectedChain.chainType;

    const attempt = ++attemptRef.current;
    const stillHere = () => attempt === attemptRef.current;
    props.onStart?.(choosing !== null);
    setPending(true);
    // Filled in once the account exists. From then on a failure is not a
    // failed sign-up, and the button must not sign up a second time.
    // `emailSent`: only a refusal of the sign-up request can be about the
    // email; the signature request before it carries none.
    const progress: { created: Omit<UnfinishedSignup, "reason" | "seq"> | null; emailSent: boolean } = {
      created: null,
      emailSent: false,
    };
    try {
      const connection = choosing ?? (await connectWallet(chainSlug, chainType));
      if (!stillHere()) return;
      if (choosing === null && accountChoice(connection) !== null) {
        // Several accounts: the member picks one, then presses again.
        setConnected({ chainSlug, connection });
        return;
      }

      if (isSignup) {
        setStep(1);
        const signed = await fetchAndSign(chainSlug, chainType, connection);
        if (!stillHere()) return;
        progress.emailSent = (props.email ?? "").trim() !== "";
        await runSignup(connection, signed, props);
        progress.created = { chainSlug, chainType, connection };
        if (!stillHere()) return;
        setStep(2);
        if (!(await signInWithFreshSignature(chainSlug, chainType, connection, stillHere))) return;
      } else {
        const signed = await fetchAndSign(chainSlug, chainType, connection);
        if (!stillHere()) return;
        await runLogin(connection, signed, () => props.onWalletNotLinked?.(chainSlug));
      }

      props.onSuccess();
    } catch (err) {
      if (progress.created !== null) {
        markUnfinished(progress.created, err);
      } else {
        setError((progress.emailSent ? emailSignupErrorCopy(err) : null) ?? humanizeError(err));
        setNotInstalled(walletInstallUrl(err) !== null ? chainType : null);
      }
    } finally {
      setPending(false);
      setStep(0);
    }
  }

  /** Re-run step 2 only, with the wallet the account was created with. */
  async function finishSignIn(signup: UnfinishedSignup) {
    const attempt = ++attemptRef.current;
    const stillHere = () => attempt === attemptRef.current;
    setPending(true);
    setStep(2);
    try {
      if (!(await signInWithFreshSignature(signup.chainSlug, signup.chainType, signup.connection, stillHere))) return;
      props.onSuccess();
    } catch (err) {
      markUnfinished(
        { chainSlug: signup.chainSlug, chainType: signup.chainType, connection: signup.connection },
        err,
      );
    } finally {
      setPending(false);
      setStep(0);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
      {unfinished !== null ? (
        // ── The account exists; signing in did not finish ─────────
        // No chain picker and no "Sign up" button: the account is created
        // and its wallet is fixed. Not gated on props.disabled either — the
        // parent's form (the handle) no longer matters.
        <div key="unfinished" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <div className="bcc-auth-success">
            <div className="bcc-auth-success-icon">
              <CheckCircle2 size={20} strokeWidth={2.2} aria-hidden />
            </div>
            <p className="bcc-auth-success-title">Account created — sign in</p>
            <p className="bcc-auth-success-body">
              Your account is ready and this wallet is linked to it. Signing in
              didn&apos;t finish: {unfinished.reason}
            </p>
          </div>

          <button
            ref={retryRef}
            type="button"
            onClick={() => { void finishSignIn(unfinished); }}
            disabled={pending}
            className="bcc-auth-submit"
          >
            {pending ? "Waiting for wallet…" : "Sign in with wallet"}
          </button>

          {/* Mounted empty with the panel, filled while the retry runs (#328). */}
          <p
            role="status"
            className={pending ? "bcc-auth-hint" : "sr-only"}
            style={{ textAlign: "center" }}
          >
            {pending ? WALLET_SIGNUP_STEP_COPY.step2 : ""}
          </p>

          <p className="bcc-auth-hint" style={{ textAlign: "center" }}>
            You can also sign in with this wallet later from the{" "}
            <Link href="/login">sign-in page</Link>.
          </p>
        </div>
      ) : (
        <div key="form" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <div className="bcc-auth-field">
            <label className="bcc-auth-label" htmlFor="wallet-chain">Wallet chain</label>
            <div className="bcc-auth-select-wrap">
              <select
                id="wallet-chain"
                value={chainSlug}
                onChange={(e) => {
                  setPickedSlug(e.target.value);
                  setConnected(null);
                }}
                disabled={pending || props.disabled === true}
                aria-describedby={selectedChain !== undefined ? walletHintId : undefined}
                className="bcc-auth-input bcc-auth-select"
              >
                {chainGroups.map((group) => (
                  <optgroup key={group.chainType} label={group.label}>
                    {group.options.map((opt) => (
                      <option key={opt.slug} value={opt.slug}>{opt.label}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <span className="bcc-auth-select-arrow" aria-hidden="true">
                <ChevronDown size={12} strokeWidth={2.5} />
              </span>
            </div>
          </div>

          {choosing !== null && accounts !== null && (
            <AccountPicker
              accounts={accounts}
              prompt={isSignup ? "Pick the one to sign up with:" : "Pick the one to sign in with:"}
              selected={choosing.address}
              disabled={pending || props.disabled === true}
              onPick={(address) => setConnected({ chainSlug, connection: { ...choosing, address } })}
              takeFocus
            />
          )}

          <button
            type="button"
            onClick={() => { void run(); }}
            disabled={pending || props.disabled === true}
            className="bcc-auth-submit bcc-auth-submit--outline"
          >
            {pending ? "Waiting for wallet…" : buttonLabel}
          </button>

          {/* F-252: say up front that sign-up takes two signatures, and number
              them while they run, so the second prompt is never a surprise. */}
          {isSignup && (
            <p role="status" className="bcc-auth-hint" style={{ textAlign: "center" }}>
              {step === 1
                ? WALLET_SIGNUP_STEP_COPY.step1
                : step === 2
                ? WALLET_SIGNUP_STEP_COPY.step2
                : WALLET_SIGNUP_STEP_COPY.before}
            </p>
          )}

          {/* The chain select's description, read with it. It was a live
              region, so a screen reader repeated it on every page load and
              chain change (B-09). */}
          {selectedChain !== undefined && (
            <p
              id={walletHintId}
              className="bcc-mono"
              style={{ textAlign: "center", fontSize: 10, letterSpacing: "0.18em", color: "var(--bcc-text-secondary)" }}
            >
              {walletHintFor(selectedChain.chainType)}
            </p>
          )}

          {error !== null && (
            <p role="alert" className="bcc-auth-error">{error}</p>
          )}
          {notInstalled !== null && <OpenInWalletApp chainType={notInstalled} />}
        </div>
      )}

      {/* Reads out the account-created notice (the panel shows it). Mounted
          with the control and empty until then: a live region inserted
          already holding its text is often not read (#328). Assertive and
          atomic, as role="alert" would be, without adding an alert to every
          page this control sits on. Each failure's text is a fresh
          <span key={seq}> inside it (#328), so the same reason twice in a
          row is announced again rather than being an unchanged region. */}
      <p key="announce" aria-live="assertive" aria-atomic="true" className="sr-only">
        {unfinished !== null && (
          <span key={unfinished.seq}>
            {`Account created — sign in. Signing in didn't finish: ${unfinished.reason}`}
          </span>
        )}
      </p>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Internals — connect/sign + login/signup branches.
// ─────────────────────────────────────────────────────────────────────

async function fetchAndSign(
  chainSlug: string,
  chainType: WalletChainType,
  connection: WalletConnection,
) {
  const nonce = await getPublicWalletNonce({
    chain_slug:     chainSlug,
    wallet_address: connection.address,
  });

  return signWalletChallenge(chainSlug, chainType, connection, nonce.message);
}

async function runLogin(
  connection: WalletConnection,
  signed: { signature: string; extra: Record<string, string> },
  /** Sign-in mode's hand-off; a sign-up's own step 2 passes none. */
  onWalletNotLinked?: () => void,
): Promise<void> {
  const result = await signIn("wallet", {
    wallet_address: connection.address,
    signature:      signed.signature,
    extra:          JSON.stringify(signed.extra),
    redirect:       false,
  });

  if (result?.error !== undefined && result.error !== null) {
    if (result.error === "bcc_wallet_not_linked") {
      // Per Decision B(a): hand off to the parent so it can route the
      // user to /signup with the wallet pre-attached.
      onWalletNotLinked?.();
      // Throw so the parent's onSuccess does NOT fire — onWalletNotLinked
      // is the terminal callback for this branch.
      throw new BccApiError(
        "bcc_wallet_not_linked",
        ERROR_COPY["bcc_wallet_not_linked"] ?? "No account is linked to this wallet.",
        404,
        null
      );
    }
    throw new BccApiError(
      result.error,
      ERROR_COPY[result.error] ?? "Wallet sign-in failed.",
      0,
      null
    );
  }
}

/** Step 1 of a sign-up: create the account and link the wallet. Runs only with the box ticked. */
async function runSignup(
  connection: WalletConnection,
  signed: { signature: string; extra: Record<string, string> },
  props: WalletAuthButtonProps,
): Promise<void> {
  const handle = (props.handle ?? "").trim().toLowerCase();
  const displayName = (props.displayName ?? "").trim();
  const emailRaw = (props.email ?? "").trim();

  await walletSignup({
    wallet_address: connection.address,
    signature:      signed.signature,
    extra:          signed.extra,
    handle,
    age_and_terms_confirmed: true,
    ...(displayName !== "" ? { display_name: displayName } : {}),
    ...(emailRaw !== ""    ? { email: emailRaw } : {}),
  });
}

/**
 * Step 2 of a sign-up, and the whole of its retry: sign in with the wallet
 * the account was just created with.
 *
 * The signup signature was consumed server-side, so this needs a fresh
 * nonce + signature to bridge to the NextAuth session via
 * /auth/wallet-login. Two provider prompts is the honest UX cost — the
 * alternative (returning a session-bridging token from
 * /auth/wallet-signup that bypasses NextAuth) is worse.
 *
 * False when the page was left before the wallet answered: nothing is sent.
 */
async function signInWithFreshSignature(
  chainSlug: string,
  chainType: WalletChainType,
  connection: WalletConnection,
  stillHere: () => boolean,
): Promise<boolean> {
  const signed = await fetchAndSign(chainSlug, chainType, connection);
  if (!stillHere()) return false;
  await runLogin(connection, signed);
  return true;
}

/**
 * F-263 (M23): two refusals can be about the email once a sign-up sends one,
 * and in both the code alone doesn't say so. The copy names the email without
 * claiming it is the cause.
 *
 *   - bcc_invalid_request: the address (the server's is_email is stricter
 *     than the browser), or a signature request that expired.
 *   - bcc_conflict: the email or the handle is taken. Same words as the
 *     password form on /signup.
 */
const EMAIL_SIGNUP_ERROR_COPY: Record<string, string> = {
  bcc_invalid_request: "Sign-up didn't go through. Try again. If it happens again, check the email above.",
  bcc_conflict:        "That handle or email is already taken.",
};

/** The copy above, or null when the refusal is another one. */
function emailSignupErrorCopy(err: unknown): string | null {
  return err instanceof BccApiError ? (EMAIL_SIGNUP_ERROR_COPY[err.code] ?? null) : null;
}

function humanizeError(err: unknown): string {
  // Provider-side errors (Keplr / MetaMask / Phantom unavailable, user
  // cancel, unsupported chain, etc.) — dispatch.ts owns the copy.
  const provider = humanizeWalletProviderError(err);
  if (provider !== null) return provider;

  if (err instanceof BccApiError) {
    return ERROR_COPY[err.code] ?? "Wallet sign-in failed. Try again.";
  }
  if (err instanceof Error) {
    return ERROR_COPY[err.message] ?? "Wallet sign-in failed. Try again.";
  }
  return "Wallet sign-in failed. Try again.";
}
