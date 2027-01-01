"use client";

/**
 * ClaimFlow — §N8 four-step guided modal for claiming a validator
 * page by signing a challenge with the operator wallet.
 *
 * Per §N8: friction here is *good* — slow the user down before a
 * high-stakes action. The four steps are explicit screens, never
 * collapsed into one dense form:
 *
 *   1. Explanation — plain English ("Are you the operator?")
 *   2. Wallet connect — Keplr prompt for the chain
 *   3. Signature — server-issued challenge, signed via signArbitrary
 *   4. Confirmation — success state with "What's next" links
 *
 * Each step is its own panel. Errors at any step keep the user on
 * the same step (no silent skip-back) so they can retry.
 *
 * Chain support is decided by what the BACKEND can prove about
 * validator operator authority, not by which wallets exist. Since F-552
 * the server says so per page (claim_target.claimable, contract F-515)
 * and the flow renders its answer; there is no client allowlist. Today:
 *
 *   cosmos   ✅ the operator account and the `…valoper…` address are the
 *               same 20 bytes under a different bech32 HRP.
 *   polkadot ✅ `operator_address` is the validator's STASH account, an
 *               account the operator holds and can sign with.
 *   solana   ✅ the withdraw authority of the validator's vote account,
 *               read from the chain at the claim. The IDENTITY key never
 *               counts. Many operators keep the withdraw authority offline,
 *               so every text that names it also names the way by hand.
 *   evm      ⛔ no EVM validator pages exist — EvmFetcher returns no
 *               validators by design, so there is nothing to claim.
 *
 * ⚠ Provider work goes through `lib/wallet/dispatch.ts`, the shared
 * chainType → adapter layer. We use `connectWallet`, then the shared
 * `signLinkChallenge` + `linkOrConfirmOwnWallet` (lib/wallet/linkFlow),
 * rather than the one-call `runLinkFlow`, because this surface keeps the §N8
 * FOUR-STEP machine (connect and sign are separate screens, on purpose —
 * friction before a high-stakes action). `runLinkFlow` is a one-call
 * composition of the same dispatch layer for the Settings form; please do
 * not "simplify" this into it and collapse the step machine.
 *
 * Cache invalidation on success: the parent <EntityProfile> route is
 * a server component. We call `router.refresh()` so the next paint
 * re-fetches the card view-model with `is_claimed: true` and the
 * unclaimed callout disappears.
 */

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";

import { captureAnalyticsEvent } from "@/lib/analytics/posthog";
import { ACCOUNT_SUSPENDED_COPY, humanizeCode, isAccountSuspended, isCode, tryAgain } from "@/lib/api/errors";
import { claimPage } from "@/lib/api/pages-endpoints";
import { type BccApiError, type CardClaimTarget } from "@/lib/api/types";
import { findWalletChain, type WalletChainType } from "@/lib/wallet/chain-catalog";
import { ByHandLink } from "@/components/claim/ByHandLink";
import { LearnMoreAboutClaiming } from "@/components/claim/LearnMoreAboutClaiming";
import { claimabilityOf, NO_WALLET_FOR_CHAIN_COPY, UNCLAIMABLE_FALLBACK_COPY } from "@/components/claim/claimability";
import {
  connectWallet,
  humanizeWalletProviderError,
  walletInstallUrl,
  type WalletConnection,
} from "@/lib/wallet/dispatch";
import { linkOrConfirmOwnWallet, signLinkChallenge } from "@/lib/wallet/linkFlow";
import { OpenInWalletApp } from "@/components/wallet/OpenInWalletApp";
import { Dialog } from "@/components/ui/Dialog";
import { MY_PAGES_QUERY_KEY } from "@/hooks/my-pages-query-key";
import { refreshAfterWalletChange } from "@/hooks/refresh-after-wallet-change";
import { MY_WALLETS_QUERY_KEY } from "@/hooks/useWallets";

/**
 * The wallet an operator actually opens, per chain. Used in copy only —
 * the provider itself is resolved by dispatch.ts. `null` (chain not in
 * the catalog, or not claimable) gets a neutral label so no screen
 * promises a wallet that cannot complete the flow.
 */
function walletNameFor(chainType: WalletChainType | null): string {
  switch (chainType) {
    case "cosmos":
      return "Keplr";
    case "polkadot":
      return "Polkadot.js, Talisman or SubWallet";
    case "evm":
      return "MetaMask";
    case "solana":
      return "Phantom";
    default:
      return "your wallet";
  }
}

/** A wallet that has not answered by now is treated as a failed request. */
const WALLET_TIMEOUT_MS = 90_000;
/** In flight this long (any request), the step offers CLOSE ANYWAY. */
const CLOSE_ANYWAY_AFTER_MS = 30_000;

class WalletTimeoutError extends Error {
  constructor() {
    super("wallet request timed out");
    this.name = "WalletTimeoutError";
  }
}

/**
 * Race a wallet call against WALLET_TIMEOUT_MS. Some extensions leave a
 * request queued when their popup is dismissed instead of rejecting it, so
 * the promise never settles. The losing promise is abandoned: whatever it
 * resolves to later is never awaited, so nothing follows from it.
 */
function withWalletTimeout<T>(promise: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new WalletTimeoutError()), WALLET_TIMEOUT_MS);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

const WALLET_TIMEOUT_COPY = "Your wallet didn't respond. Check its window, then try again.";

interface ClaimFlowProps {
  pageId: number;
  pageName: string;
  /** The signed-in member, whose account will run the page. */
  viewerHandle?: string | null;
  /** Server-resolved entity_type + entity_id + chain_slug. */
  target: CardClaimTarget;
  /**
   * `claim`: an unclaimed page. `prove`: the page's owner, linked by staff or
   * proven by the node key, adds the wallet proof. From then on the page
   * depends on that wallet.
   */
  purpose?: ClaimPurpose;
  onClose: () => void;
}

/** Why the window is open: see `ClaimFlowProps.purpose`. */
type ClaimPurpose = "claim" | "prove";

type ByHandLead = "Or" | "If it keeps happening,";

type Step =
  | { kind: "explanation" }
  | { kind: "connect"; pending: boolean; error: string | null; installUrl?: string | null }
  | {
      kind: "signature";
      connection: WalletConnection;
      chainType: WalletChainType;
      pending: boolean;
      error: string | null;
      /**
       * What the error allows next. `retry`: signing again can work.
       * `other-wallet`: the server refused THIS address as the operator,
       * so re-signing with it can only fail again (and spends the claim
       * rate limit) — the way forward is a different wallet or account.
       * `final`: nothing in this flow can succeed (page already claimed).
       */
      next: "retry" | "other-wallet" | "final";
      /** Opens the sentence that offers the way by hand after the error; null: no offer. */
      byHandLead?: ByHandLead | null;
    }
  | { kind: "confirmation" };

export function ClaimFlow({ pageId, pageName, viewerHandle = null, target, purpose = "claim", onClose }: ClaimFlowProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<Step>({ kind: "explanation" });
  // Something reached the server that changes what the page or account
  // shows (a wallet was linked, the page was claimed, or the page turned
  // out to be claimed already). Closing then refreshes the server-rendered
  // page — not only from the confirmation step.
  const landedRef = useRef(false);
  // That refresh also takes the claim button off the page: the page is
  // claimed, or can't be claimed by this account or at all.
  const buttonGoesRef = useRef(false);

  // Per-attempt cancel token. Every connect/sign run takes a number; closing
  // the modal, unmounting it, or starting a new run moves the counter on,
  // and a run checks it after every await. A superseded run stops where it
  // is: it never sends the link or the claim, records no analytics and
  // sets no state. Without this, CLOSE ANYWAY (or a RETRY) left the old
  // run alive, and approving in the still-open wallet later linked and
  // claimed out of sight, after the page had already refreshed.
  const runRef = useRef(0);
  useEffect(
    () => () => {
      runRef.current += 1;
    },
    [],
  );
  const pending = (step.kind === "connect" || step.kind === "signature") && step.pending;

  // The close-hold must not be a trap. Wallet calls are raced against
  // WALLET_TIMEOUT_MS (below), and if anything is still in flight after
  // CLOSE_ANYWAY_AFTER_MS the step offers CLOSE ANYWAY — an extension
  // that leaves a request queued instead of rejecting (a dismissed
  // polkadot-js signRaw) or a stalled request would otherwise hold the
  // modal open until a reload.
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    if (!pending) {
      setStuck(false);
      return;
    }
    const timer = setTimeout(() => setStuck(true), CLOSE_ANYWAY_AFTER_MS);
    return () => clearTimeout(timer);
  }, [pending]);

  // Each step replaces the focused button with a new screen. Move focus to
  // the new step's heading so keyboard and screen-reader users land on —
  // and hear — the new step instead of falling back to <body>, where Tab
  // would escape behind the modal.
  const bodyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    bodyRef.current?.querySelector<HTMLElement>("h3")?.focus();
  }, [step.kind]);

  // An error inside a step swaps the focused (now disabled) button for a
  // different one — RETRY, USE A DIFFERENT WALLET or CLOSE — which drops
  // focus to <body>. Put it on the step's primary action instead; the
  // error itself is announced by its role=alert line.
  const stepError = step.kind === "connect" || step.kind === "signature" ? step.error : null;
  useEffect(() => {
    if (stepError === null) return;
    bodyRef.current?.querySelector<HTMLElement>("[data-claim-primary]")?.focus();
  }, [stepError]);

  // ── Step 2: Connect the chain's wallet ─────────────────────────────
  const chainType = findWalletChain(target.chain_slug)?.chainType ?? null;
  // The server's answer (F-552); a chain with no wallet of ours can't be
  // claimed from here either.
  const claimability = claimabilityOf(target);
  const claimable = chainType !== null && claimability.claimable;

  const handleConnect = async () => {
    // The attempt starts when the operator commits to it. The chain slug
    // is the only property: no page, entity or wallet identifiers.
    const run = ++runRef.current;
    // An owner's extra proof isn't a claim, so it isn't counted as one.
    if (purpose === "claim") captureAnalyticsEvent("claim_started", { chain: target.chain_slug });
    if (!claimable) {
      setStep({
        kind: "connect",
        pending: false,
        // The server's reason when it says no; otherwise the chain is
        // claimable but we have no wallet for it.
        error: !claimability.claimable
          ? (claimability.hint ?? UNCLAIMABLE_FALLBACK_COPY)
          : NO_WALLET_FOR_CHAIN_COPY,
      });
      return;
    }
    setStep({ kind: "connect", pending: true, error: null });
    try {
      // The shared wallet layer (lib/wallet/dispatch), not a parallel
      // provider path: §11, and the signed bundle it produces is what the
      // backend verifier reads.
      const connection = await withWalletTimeout(connectWallet(target.chain_slug, chainType));
      if (run !== runRef.current) return;
      setStep({ kind: "signature", connection, chainType, pending: false, error: null, next: "retry" });
    } catch (err) {
      if (run !== runRef.current) return;
      setStep({
        kind: "connect",
        pending: false,
        error: humanizeWalletError(err),
        // F-316 M-cl2: "not installed" comes with where to get the wallet.
        installUrl: walletInstallUrl(err),
      });
    }
  };

  // ── Step 3: Sign challenge → link wallet → claim page ──────────────
  const handleSign = async (
    connection: WalletConnection,
    signChainType: WalletChainType,
  ) => {
    const run = ++runRef.current;
    setStep({ kind: "signature", connection, chainType: signChainType, pending: true, error: null, next: "retry" });
    // Which call failed decides the copy: a link error and a claim error
    // are different problems with different fixes.
    let phase: "link" | "claim" = "link";
    try {
      // 3a–3c. Nonce → signature → link, via the shared flow. The bundle
      // carries the chain's `extra` (e.g. Cosmos {pub_key, chain_id}),
      // which is the only place the verifier reads the key from.
      // Raced: a wallet that never answers lands on the error state with a
      // retry. signLinkChallenge is the nonce and the wallet signature only
      // (the link POST is linkOrConfirmOwnWallet, below), so a timed-out or
      // closed run has sent nothing that changes the account.
      const linked = await withWalletTimeout(
        signLinkChallenge(target.chain_slug, signChainType, connection),
      );
      if (run !== runRef.current) return;
      // A wallet already linked to THIS account (a re-run, or a retry after
      // the link succeeded and the claim failed) is not an error. A wallet
      // linked to ANOTHER account surfaces as bcc_conflict here.
      await linkOrConfirmOwnWallet(target.chain_slug, linked);
      // The wallet is on the account now, whatever the claim does next:
      // refresh the wallet list and what is built from the wallets (as
      // useLinkWalletMutation does). Done even for a run that
      // was closed meanwhile — the link landed, so the cache should say so.
      landedRef.current = true;
      void queryClient.invalidateQueries({ queryKey: MY_WALLETS_QUERY_KEY });
      refreshAfterWalletChange(queryClient);
      // Closed or superseded while linking: never go on to claim.
      if (run !== runRef.current) return;

      // 3d. Claim the page now that the wallet is verified.
      phase = "claim";
      const { status } = await claimPage({
        id:          pageId,
        entity_type: target.entity_type,
        entity_id:   target.entity_id,
      });
      // The menu's "Validator teams" and the page's own-words block read this
      // list. Also for a run closed meanwhile: the claim landed.
      void queryClient.invalidateQueries({ queryKey: MY_PAGES_QUERY_KEY });
      if (run !== runRef.current) return;

      // An owner whose wallet doesn't match keeps the page as it is: the
      // server answers `already_verified`, not an error.
      if (purpose === "prove" && status === "already_verified") {
        setStep({
          kind: "signature",
          connection,
          chainType: signChainType,
          pending: false,
          error: notTheOwnerWallet(signChainType),
          next: "other-wallet",
        });
        return;
      }

      buttonGoesRef.current = true;
      if (purpose === "claim") captureAnalyticsEvent("claim_completed", { chain: target.chain_slug });
      setStep({ kind: "confirmation" });
    } catch (err) {
      if (run !== runRef.current) return;
      const next = phase === "claim" ? claimStepNext(err) : linkStepNext(err);
      // Already claimed: the server state differs from what the page shows.
      if (next === "final") landedRef.current = true;
      if (phase === "claim" || isAccountSuspended(err)) buttonGoesRef.current = claimButtonGoes(err);
      setStep({
        kind: "signature",
        connection,
        chainType: signChainType,
        pending: false,
        error:
          phase === "link"
            ? humanizeLinkStepError(err, purpose)
            : humanizeClaimStepError(err, claimability.hint, signChainType, purpose),
        next,
        // An owner has the page already, so there is nothing to link by hand.
        byHandLead: phase === "claim" && purpose === "claim" ? claimByHandLead(err, next) : null,
      });
    }
  };

  const handleClose = () => {
    // Held while a request is in flight, unless it has been in flight long
    // enough to offer CLOSE ANYWAY. Closing cancels the running attempt
    // (runRef): whatever the wallet answers afterwards, nothing more is
    // sent. A request already on the wire may still land, so closing while
    // pending refreshes too.
    if (pending && !stuck) return;
    runRef.current += 1;
    if (step.kind === "confirmation" || landedRef.current || pending) {
      router.refresh();
    }
    onClose();
    if (buttonGoesRef.current) {
      // The window gives the focus back to the claim button first, so this
      // comes in a new task.
      setTimeout(() => document.getElementById("main")?.focus({ preventScroll: true }), 0);
    }
  };

  return (
    <Dialog
      title={purpose === "prove" ? "Prove this page with your wallet" : "Claim this validator"}
      onClose={handleClose}
      closeDisabled={pending && !stuck}
      panelClassName="max-w-lg"
    >
      <div ref={bodyRef}>
      {step.kind === "explanation" && (
        <ExplanationStep
          purpose={purpose}
          pageName={pageName}
          viewerHandle={viewerHandle}
          chainSlug={target.chain_slug}
          chainType={chainType}
          onContinue={() => { void handleConnect(); }}
          onCancel={handleClose}
        />
      )}

      {step.kind === "connect" && (
        <ConnectStep
          purpose={purpose}
          chainSlug={target.chain_slug}
          walletName={claimable ? walletNameFor(chainType) : "your wallet"}
          chainType={chainType}
          claimable={claimable}
          pending={step.pending}
          stuck={stuck}
          error={step.error}
          installUrl={step.installUrl ?? null}
          onRetry={() => { void handleConnect(); }}
          onCancel={handleClose}
        />
      )}

      {step.kind === "signature" && (
        <SignatureStep
          purpose={purpose}
          pageName={pageName}
          walletName={walletNameFor(step.chainType)}
          connection={step.connection}
          pending={step.pending}
          stuck={stuck}
          error={step.error}
          next={step.next}
          chainType={step.chainType}
          byHandLead={step.byHandLead ?? null}
          onPickAccount={(address) => {
            setStep({ ...step, connection: { ...step.connection, address }, error: null });
          }}
          onSign={() => { void handleSign(step.connection, step.chainType); }}
          onUseOtherWallet={() => { void handleConnect(); }}
          onCancel={handleClose}
        />
      )}

      {step.kind === "confirmation" && (
        <ConfirmationStep purpose={purpose} pageName={pageName} viewerHandle={viewerHandle} onClose={handleClose} />
      )}
      </div>
    </Dialog>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Step 1 — Explanation
// ─────────────────────────────────────────────────────────────────────

function ExplanationStep({
  purpose,
  pageName,
  viewerHandle,
  chainSlug,
  chainType,
  onContinue,
  onCancel,
}: {
  purpose: ClaimPurpose;
  pageName: string;
  viewerHandle: string | null;
  chainSlug: string;
  chainType: WalletChainType | null;
  onContinue: () => void;
  onCancel: () => void;
}) {
  return (
    <>
      <h3 tabIndex={-1} className="bcc-stencil pr-12 text-2xl text-bcc-text outline-none">
        {purpose === "prove"
          ? `Do you hold the wallet of ${pageName}?`
          : `Are you the operator of ${pageName}?`}
      </h3>
      <p className="mt-3 font-serif text-bcc-text-secondary">
        {purpose === "prove" ? (
          <>
            Sign one free message with the validator&apos;s own wallet. After that,
            the badge on the page changes to &quot;Wallet Verified&quot;.{" "}
            <YourAccount handle={viewerHandle} capital /> runs the page as before.
          </>
        ) : (
          <>
            You prove that you hold this validator&apos;s key by signing one free
            message. After that, <YourAccount handle={viewerHandle} /> runs the page.
            The page and your account stay two separate things.
          </>
        )}
      </p>
      {purpose === "claim" && chainType === "solana" && (
        <p className="mt-3 font-serif text-bcc-text-secondary">
          On Solana, that key is the withdraw authority of your vote account.
          The identity key doesn&apos;t count. If you keep the withdraw authority
          offline, leave it there: <ByHandLink>our team can link the page by hand</ByHandLink>.
        </p>
      )}
      {purpose === "prove" && chainType === "solana" && (
        <p className="mt-3 font-serif text-bcc-text-secondary">
          On Solana, that wallet is the withdraw authority of your vote account.
          The identity key doesn&apos;t count. If you keep the withdraw authority
          offline, leave it there: you don&apos;t need this proof to run your page.
        </p>
      )}
      {purpose === "claim" && <LearnMoreAboutClaiming newTab />}
      <p className="bcc-mono mt-2 text-[11px] text-bcc-text-secondary">
        Chain: {chainSlug.toUpperCase()} · Signature only — no transaction, no fees.
      </p>
      <ButtonRow>
        <SecondaryButton onClick={onCancel}>CANCEL</SecondaryButton>
        <PrimaryButton onClick={onContinue}>{purpose === "prove" ? "CONTINUE →" : "I AM THE OPERATOR →"}</PrimaryButton>
      </ButtonRow>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Step 2 — Connect wallet
// ─────────────────────────────────────────────────────────────────────

function ConnectStep({
  purpose,
  chainSlug,
  walletName,
  chainType,
  claimable,
  pending,
  stuck,
  error,
  installUrl,
  onRetry,
  onCancel,
}: {
  purpose: ClaimPurpose;
  chainSlug: string;
  walletName: string;
  /** For the phone's "Open in wallet app" step; null = no wallet for the chain. */
  chainType: WalletChainType | null;
  claimable: boolean;
  pending: boolean;
  stuck: boolean;
  error: string | null;
  /** Where to get the wallet, when the error was "not installed". */
  installUrl: string | null;
  onRetry: () => void;
  onCancel: () => void;
}) {
  // ⛔ An unsupported chain gets the explanation and a way out — never a
  // retry button, which could only fail again for the same reason.
  if (!claimable) {
    return (
      <>
        <h3 tabIndex={-1} className="bcc-stencil pr-12 text-2xl text-bcc-text outline-none">
          Claiming isn&apos;t available here
        </h3>
        {error !== null && <ErrorLine message={error} />}
        <ButtonRow>
          <SecondaryButton onClick={onCancel}>CLOSE</SecondaryButton>
        </ButtonRow>
      </>
    );
  }

  return (
    <>
      <h3 tabIndex={-1} className="bcc-stencil pr-12 text-2xl text-bcc-text outline-none">Connect your wallet</h3>
      <p className="mt-3 font-serif text-bcc-text-secondary">
        Open {walletName} and approve the connection request for{" "}
        <span className="bcc-mono text-bcc-text">{chainSlug.toUpperCase()}</span>.
        We&apos;ll read your wallet&apos;s public address. Signing in the next step
        adds this wallet to your BCC account — you can remove it in Settings → Wallets.
      </p>
      {error !== null && <ErrorLine message={error} />}
      {installUrl !== null && (
        <a
          href={installUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="bcc-mono mt-2 inline-flex min-h-[44px] items-center gap-1 text-[11px] tracking-[0.12em] text-bcc-text underline underline-offset-2"
        >
          Get {walletName} <span aria-hidden>↗</span>
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      )}
      {/* On a phone there is no extension to install: open this page in
          the wallet app's own browser instead. */}
      {installUrl !== null && chainType !== null && <OpenInWalletApp chainType={chainType} />}
      {pending && stuck && <StuckNote purpose={purpose} walletName={walletName} />}
      <ButtonRow>
        <SecondaryButton onClick={onCancel} disabled={pending && !stuck}>
          {pending && stuck ? "CLOSE ANYWAY" : "CANCEL"}
        </SecondaryButton>
        <PrimaryButton onClick={onRetry} disabled={pending}>
          {pending ? "CONNECTING…" : error !== null ? "RETRY" : "CONNECT WALLET"}
        </PrimaryButton>
      </ButtonRow>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Step 3 — Sign challenge
// ─────────────────────────────────────────────────────────────────────

function SignatureStep({
  purpose,
  pageName,
  walletName,
  connection,
  pending,
  stuck,
  error,
  next,
  chainType,
  byHandLead,
  onPickAccount,
  onSign,
  onUseOtherWallet,
  onCancel,
}: {
  purpose: ClaimPurpose;
  pageName: string;
  walletName: string;
  connection: WalletConnection;
  pending: boolean;
  stuck: boolean;
  error: string | null;
  next: "retry" | "other-wallet" | "final";
  chainType: WalletChainType;
  byHandLead: ByHandLead | null;
  onPickAccount: (address: string) => void;
  onSign: () => void;
  onUseOtherWallet: () => void;
  onCancel: () => void;
}) {
  const outcome = purpose === "prove" ? "the badge changes to \"Wallet Verified\"" : "your account runs the page";
  return (
    <>
      <h3 tabIndex={-1} className="bcc-stencil pr-12 text-2xl text-bcc-text outline-none">Sign the challenge</h3>
      <p className="mt-3 font-serif text-bcc-text-secondary">
        {walletName} will pop up with a plain-English message. Signing it
        proves you control{" "}
        <span className="bcc-mono break-all text-bcc-text">{connection.address}</span>.{" "}
        {chainType === "solana" ? (
          <>
            We check on the chain whether this address is the withdraw authority
            of {pageName}&apos;s vote account. If it is, {outcome}.
          </>
        ) : (
          <>
            We match this address against {pageName}&apos;s on-chain operator key —
            if they match, {outcome}.
          </>
        )}
      </p>
      {connection.accounts !== undefined && connection.accounts.length > 1 && (
        <AccountPicker
          accounts={connection.accounts}
          selected={connection.address}
          disabled={pending}
          onPick={onPickAccount}
        />
      )}
      <p className="bcc-mono mt-4 text-[11px] text-bcc-text-secondary">
        Signing is free. No transaction is broadcast.
      </p>
      {error !== null && (
        <ErrorLine message={error}>
          {byHandLead !== null && (
            <>
              {" "}
              {byHandLead} <ByHandLink>ask our team to link the page by hand</ByHandLink>.
            </>
          )}
        </ErrorLine>
      )}
      {pending && stuck && <StuckNote purpose={purpose} walletName={walletName} />}
      <ButtonRow>
        {error !== null && next === "final" ? (
          // Nothing in this flow can succeed now; a retry would only fail
          // again and spend the claim rate limit.
          <PrimaryButton onClick={onCancel}>CLOSE</PrimaryButton>
        ) : error !== null && next === "other-wallet" ? (
          // The server refused THIS address. Re-signing with it can only
          // fail again, so the way forward is another wallet or account.
          <>
            <SecondaryButton onClick={onCancel}>CANCEL</SecondaryButton>
            <PrimaryButton onClick={onUseOtherWallet}>USE A DIFFERENT WALLET</PrimaryButton>
          </>
        ) : (
          <>
            <SecondaryButton onClick={onCancel} disabled={pending && !stuck}>
              {pending && stuck ? "CLOSE ANYWAY" : "CANCEL"}
            </SecondaryButton>
            <PrimaryButton onClick={onSign} disabled={pending}>
              {pending ? "SIGNING…" : error !== null ? "RETRY SIGNATURE" : "SIGN MESSAGE"}
            </PrimaryButton>
          </>
        )}
      </ButtonRow>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Step 4 — Confirmation
// ─────────────────────────────────────────────────────────────────────

function ConfirmationStep({
  purpose,
  pageName,
  viewerHandle,
  onClose,
}: {
  purpose: ClaimPurpose;
  pageName: string;
  viewerHandle: string | null;
  onClose: () => void;
}) {
  if (purpose === "prove") {
    return (
      <div role="status">
        <p className="bcc-mono text-[10px] tracking-[0.24em]" style={{ color: "var(--verified)" }}>
          ✓ VERIFIED
        </p>
        <h3 tabIndex={-1} className="bcc-stencil mt-2 break-words pr-12 text-2xl text-bcc-text outline-none sm:text-3xl">
          {pageName} is proven with your wallet.
        </h3>
        <p className="mt-3 font-serif text-bcc-text-secondary">
          The badge on the page now says &quot;Wallet Verified&quot;. Keep this
          wallet on your account: the page depends on it now.
        </p>
        <ButtonRow>
          <PrimaryButton onClick={onClose}>BACK TO THE PAGE</PrimaryButton>
        </ButtonRow>
      </div>
    );
  }
  return (
    // role=status: the success is announced, not only the errors.
    <div role="status">
      <p
        className="bcc-mono text-[10px] tracking-[0.24em]"
        style={{ color: "var(--verified)" }}
      >
        ✓ VERIFIED
      </p>
      <h3 tabIndex={-1} className="bcc-stencil mt-2 break-words pr-12 text-2xl text-bcc-text outline-none sm:text-3xl">
        {pageName} is claimed.
      </h3>
      <p className="mt-3 font-serif text-bcc-text-secondary">
        <YourAccount handle={viewerHandle} capital /> runs this page now. You can
        describe the validator in your own words and post announcements.
      </p>
      <p className="bcc-mono mt-4 text-[11px] text-bcc-text-secondary">
        What&apos;s next:
      </p>
      <ul className="mt-2 space-y-1.5 font-serif text-bcc-text-secondary">
        {/* F-320 (UX Low): the profile line was a handle that was always
            null (so it never showed) printed as a path, not a link. /u/me
            resolves to the viewer's own profile; the announcement line
            says where, instead of reading like a dead link. */}
        <li>· Post your first announcement from this page.</li>
        <li>
          ·{" "}
          <Link href="/u/me" className="text-bcc-text underline underline-offset-2">
            Visit your profile
          </Link>
        </li>
      </ul>
      <ButtonRow>
        <PrimaryButton onClick={onClose}>BACK TO THE PAGE</PrimaryButton>
      </ButtonRow>
    </div>
  );
}

/** "your member account @mara", or without the name when it isn't known. */
function YourAccount({ handle, capital = false }: { handle: string | null; capital?: boolean }) {
  return (
    <>
      {capital ? "Your" : "your"} member account
      {handle !== null && (
        <>
          {" "}
          <strong className="font-semibold text-bcc-text">@{handle}</strong>
        </>
      )}
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Buttons
// ─────────────────────────────────────────────────────────────────────

function ButtonRow({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
      {children}
    </div>
  );
}

function PrimaryButton({
  onClick,
  disabled = false,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-disabled={disabled}
      data-claim-primary=""
      className={
        "bcc-stencil rounded-bcc-md px-5 py-2.5 text-[12px] tracking-[0.2em] transition inline-flex min-h-[44px] items-center justify-center " +
        (disabled
          ? "cursor-not-allowed bg-bcc-surface-active text-bcc-text-muted"
          : "bg-ink text-cardstock hover:bg-blueprint")
      }
    >
      {children}
    </button>
  );
}

function SecondaryButton({
  onClick,
  disabled = false,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="bcc-mono rounded-bcc-md px-4 py-2 text-[10px] tracking-[0.18em] text-bcc-text-secondary hover:text-bcc-text disabled:cursor-not-allowed disabled:opacity-50 inline-flex min-h-[44px] items-center justify-center"
    >
      {children}
    </button>
  );
}

/**
 * Polkadot wallets expose every account at once, and a validator claim
 * must be signed by the STASH account — which is often not the first
 * (that used to be the only one ever used, so an operator whose stash
 * wasn't first could never claim). Shown only when there is a choice.
 */
function AccountPicker({
  accounts,
  selected,
  disabled,
  onPick,
}: {
  accounts: ReadonlyArray<{ address: string; name: string | null }>;
  selected: string;
  disabled: boolean;
  onPick: (address: string) => void;
}) {
  return (
    <fieldset className="mt-4" disabled={disabled}>
      <legend className="bcc-mono text-[11px] text-bcc-text-secondary">
        Your wallet has {accounts.length} accounts. Pick the validator&apos;s stash account:
      </legend>
      <div className="mt-2 flex max-h-56 flex-col gap-1 overflow-y-auto">
        {accounts.map((a) => (
          <label
            key={a.address}
            className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-bcc-md border border-bcc-border px-3 py-2 has-[:checked]:border-bcc-accent"
          >
            <input
              type="radio"
              name="claim-signer-account"
              value={a.address}
              checked={a.address === selected}
              onChange={() => onPick(a.address)}
            />
            <span className="min-w-0">
              {a.name !== null && a.name !== "" && (
                <span className="block font-serif text-[14px] text-bcc-text">{a.name}</span>
              )}
              <span className="bcc-mono block break-all text-[11px] text-bcc-text-secondary">
                {a.address}
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function StuckNote({ purpose, walletName }: { purpose: ClaimPurpose; walletName: string }) {
  return (
    <p role="status" className="bcc-mono mt-3 text-[11px] text-bcc-text-secondary">
      Still waiting on {walletName}. Check its window. If you close this, approving
      in your wallet afterwards{" "}
      {purpose === "prove" ? "links and changes nothing — start again." : "links and claims nothing — start the claim again."}
    </p>
  );
}

function ErrorLine({ message, children }: { message: string; children?: React.ReactNode }) {
  return (
    <p role="alert" className="bcc-mono mt-3 text-[11px] text-bcc-text-error">
      {message}
      {children}
    </p>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Error humanizers
// ─────────────────────────────────────────────────────────────────────

/** Connect step: provider problems (wallet missing, chain unknown, user cancel). */
function humanizeWalletError(err: unknown): string {
  if (err instanceof WalletTimeoutError) return WALLET_TIMEOUT_COPY;
  // dispatch.ts owns the per-provider copy (Keplr / MetaMask / Phantom /
  // Polkadot unavailable, user cancel, unsupported chain).
  return humanizeWalletProviderError(err) ?? "Couldn't reach your wallet. Try again.";
}

/** Nonce, signature and wallet link: proving you hold this wallet. */
function humanizeLinkStepError(err: unknown, purpose: ClaimPurpose): string {
  if (err instanceof WalletTimeoutError) return WALLET_TIMEOUT_COPY;
  const provider = humanizeWalletProviderError(err);
  if (provider !== null) return provider;
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in first.",
      // POST /auth/wallet-link answers a failed signature with 403
      // bcc_forbidden; bcc_signature_invalid is the login/signup code,
      // kept in case the route ever aligns.
      bcc_forbidden: "The wallet signature didn't verify. Try signing again.",
      bcc_signature_invalid: "The wallet signature didn't verify. Try signing again.",
      // Only reached when the wallet is NOT on this account's own list
      // (linkOrConfirmOwnWallet checked), so the wording can be definite.
      bcc_conflict:
        purpose === "prove"
          ? "This wallet is linked to a different BCC account, so it can't prove this page for you."
          : "This wallet is linked to a different BCC account. Sign in with that account to claim.",
      bcc_wallet_unverified:
        "This wallet is already on your account but isn't verified yet. Check it in Settings → Wallets.",
      bcc_invalid_request: "The signing request expired. Try signing again.",
      bcc_rate_limited: "Too many attempts — wait a minute and retry.",
    },
    "Couldn't verify the wallet. Try again.",
  );
}

/**
 * What a claim-step failure allows next. A refused address (bcc_forbidden:
 * not the operator) needs a different wallet; an already-claimed page
 * (bcc_conflict) cannot be claimed in this flow at all. Everything else
 * is worth another attempt.
 */
function claimStepNext(err: unknown): "retry" | "other-wallet" | "final" {
  const code = (err as { code?: unknown } | null)?.code;
  // The claim route refuses several different things with bcc_forbidden
  // and tells them apart with data.reason (F-303). Only "not_operator"
  // is fixed by another wallet; a suspended account, an entity not bound
  // to this page, and an NFT holder who isn't the creator are final.
  // Until the route sends a reason, a bare bcc_forbidden is the
  // not-the-operator case.
  if (code === "bcc_forbidden") {
    const reason = forbiddenReason(err);
    return reason === null || reason === "not_operator" ? "other-wallet" : "final";
  }
  if (code === "bcc_conflict") return "final";
  return "retry";
}

/** Solana only: the vote account couldn't be read. Nothing is wrong with the wallet. */
function isChainCheckUnavailable(err: unknown): boolean {
  return isCode(err, "bcc_unavailable") && (err as BccApiError).data?.["reason"] === "verification_unavailable";
}

/** Our team can link the page when the wallet isn't the operator's, or when the check keeps failing. */
function claimByHandLead(err: unknown, next: "retry" | "other-wallet" | "final"): ByHandLead | null {
  if (next === "other-wallet") return "Or";
  return isChainCheckUnavailable(err) ? "If it keeps happening," : null;
}

/** The refusals after which the refreshed page has no claim button. */
function claimButtonGoes(err: unknown): boolean {
  const code = (err as { code?: unknown } | null)?.code;
  if (code === "bcc_conflict") return true;
  const reason = code === "bcc_forbidden" ? forbiddenReason(err) : null;
  return reason === "suspended" || reason === "not_claimable";
}

/**
 * A link-step failure that a re-sign cannot fix. bcc_conflict here means
 * the wallet is on ANOTHER account (linkOrConfirmOwnWallet already turned
 * this account's own wallet into a success), so the way forward is a
 * different wallet, not RETRY SIGNATURE. A suspended account is refused
 * with any wallet.
 */
function linkStepNext(err: unknown): "retry" | "other-wallet" | "final" {
  if (isAccountSuspended(err)) return "final";
  const code = (err as { code?: unknown } | null)?.code;
  return code === "bcc_conflict" ? "other-wallet" : "retry";
}

/**
 * The claim route's bcc_forbidden reasons (F-303). `not_claimable` (F-515)
 * is FINAL: BCC can't prove an operator on this chain at all, so no wallet
 * or retry helps; its copy is the card's unclaimable_hint, verbatim.
 */
type ForbiddenReason = "suspended" | "entity_not_bound" | "not_operator" | "holder_not_owner" | "not_claimable";

function forbiddenReason(err: unknown): ForbiddenReason | null {
  if (isAccountSuspended(err)) return "suspended";
  const reason = (err as { data?: Record<string, unknown> | null } | null)?.data?.["reason"];
  return reason === "suspended" ||
    reason === "entity_not_bound" ||
    reason === "not_operator" ||
    reason === "holder_not_owner" ||
    reason === "not_claimable"
    ? reason
    : null;
}

const FORBIDDEN_REASON_COPY: Record<Exclude<ForbiddenReason, "not_operator" | "not_claimable">, string> = {
  suspended: ACCOUNT_SUSPENDED_COPY,
  entity_not_bound: "This page isn't set up to be claimed this way. Refresh the page and try again.",
  holder_not_owner:
    "Holding an NFT from this collection doesn't make you its creator. Only the creator's wallet can claim this page.",
};

/** The owner's wallet proof, when no wallet on the account matches. */
function notTheOwnerWallet(chainType: WalletChainType): string {
  return chainType === "solana"
    ? "This wallet isn't the withdraw authority of this validator's vote account, so the badge stays as it is. Connect the wallet that is."
    : "This wallet doesn't match the validator's operator address, so the badge stays as it is. Switch to the validator's own wallet, then connect again.";
}

/** Claim: the wallet is verified; this is about the page itself. */
function humanizeClaimStepError(err: unknown, unclaimableHint: string | null, chainType: WalletChainType, purpose: ClaimPurpose): string {
  const reason = forbiddenReason(err);
  if (reason === "not_claimable") {
    // The card's own hint, never the error's message text (§γ).
    return unclaimableHint ?? UNCLAIMABLE_FALLBACK_COPY;
  }
  if (reason !== null && reason !== "not_operator") {
    return FORBIDDEN_REASON_COPY[reason];
  }
  if (isChainCheckUnavailable(err)) {
    return "We couldn't check this on the chain right now. Try again in a few minutes.";
  }
  const failed = purpose === "prove" ? "Couldn't finish the proof. Try again." : "Couldn't complete the claim. Try again.";
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in first.",
      bcc_precondition_failed: "Connect a wallet before claiming this page.",
      bcc_forbidden:
        chainType === "solana"
          ? "This wallet isn't the withdraw authority of this validator's vote account. Connect the wallet that is."
          : "This wallet doesn't match the validator's operator address. Switch to the operator account in your wallet, then connect again.",
      bcc_conflict: "This page has already been claimed by another account.",
      bcc_rate_limited: `Too many attempts. ${tryAgain(err, "Try again")}.`,
      bcc_not_found: "Page not found. Refresh and try again.",
      bcc_invalid_request: failed,
    },
    failed,
  );
}
