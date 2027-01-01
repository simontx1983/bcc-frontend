"use client";

/**
 * §V1.5 — linked wallets list + link/unlink.
 *
 * Lives on /settings/identity beside the OAuth Connections section.
 *
 * Link path (added 2026-04-30, alongside wallet-as-credential auth):
 * a "Link wallet" form sits at the top of the section so users can
 * attach additional wallets without going through the §N8 claim flow.
 * The §N8 claim flow on validator/creator profiles still works — both
 * paths land in /auth/wallet-link the same way.
 *
 * Empty state: explains where wallets come from + reminds the user
 * the link form above is the easiest way to add one.
 *
 * Unlink confirmation: "Unlink" first checks which pages rest on the wallet
 * (unlink-question.ts), then opens a confirm dialog that says so.
 * The mutation is idempotent on the server, so a stale row in the UI
 * after an unlink-from-another-tab is self-healing on the next refetch.
 */

import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { useEffect, useRef, useState } from "react";

import { captureAnalyticsEvent } from "@/lib/analytics/posthog";
import { LINK_WALLET_ID, RECOVERY_EMAIL_ID } from "@/components/settings/profile/account-card-parts";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { useCopyConfirm } from "@/hooks/useCopyConfirm";
import { useWalletChainGroups } from "@/hooks/useWalletChainGroups";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

import { refreshAfterWalletChange } from "@/hooks/refresh-after-wallet-change";
import { MY_WALLETS_QUERY_KEY, useMyWallets, useUnlinkWallet } from "@/hooks/useWallets";
import { linkWallet } from "@/lib/api/auth-endpoints";
import { humanizeCode } from "@/lib/api/errors";
import type { LinkedWallet } from "@/lib/api/types";
import { sessionSuspended } from "@/lib/auth/auth-flags";
import { formatShortDate } from "@/lib/format";
import { recoveryAvailability } from "@/lib/onboarding/recovery-availability";
import { findWalletChain, groupedWalletChains, resolveWalletChainSlug } from "@/lib/wallet/chain-catalog";
import {
  accountChoice,
  connectWallet,
  walletHintFor,
  walletInstallUrl,
  type WalletConnection,
} from "@/lib/wallet/dispatch";
import { humanizeLinkError, signLinkChallenge } from "@/lib/wallet/linkFlow";
import type { WalletChainType } from "@/lib/wallet/chain-catalog";
import { AccountPicker } from "@/components/wallet/AccountPicker";
import { OpenInWalletApp } from "@/components/wallet/OpenInWalletApp";
import { CollectionStancePanel } from "@/components/onchain/CollectionStancePanel";
import {
  SessionWriteFailedNotice,
  UNLINK_SESSION_UNCERTAIN,
} from "@/components/auth/SessionWriteFailedNotice";
// Recovery-email banner + form moved to their own module (F-332) so
// onboarding can reuse the form.
import { RecoveryEmailPanel } from "@/components/settings/RecoveryEmail";
import { RefreshHoldingsControl } from "@/components/settings/RefreshHoldingsControl";
import { checkEndingPages, unlinkQuestion, type EndingPages } from "@/components/settings/unlink-question";
import { BUTTON_ROLE } from "@/components/ui/button-roles";

export function WalletsSection() {
  const { data: session } = useSession();
  const wallets = useMyWallets();
  // The question keeps the answer it opened with: a later read of the list
  // must not change its words while somebody is reading them.
  const [confirming, setConfirming] = useState<{ id: number; pages: EndingPages } | null>(null);
  // The row whose Unlink was pressed, while its pages are being checked.
  const [checkingId, setCheckingId] = useState<number | null>(null);
  // Only the last press opens the question, and none after the section left.
  const askRef = useRef(0);
  useEffect(() => () => void askRef.current++, []);
  const [errorText, setErrorText] = useState<string | null>(null);
  // The unlink worked but its replacement bearer didn't reach the session.
  const [unlinkSessionDoubt, setUnlinkSessionDoubt] = useState(false);

  // One ref per row's Unlink trigger. Cancelling the dialog must return
  // focus to the exact wallet the user opened it from, not merely "a"
  // wallet — with several rows the difference is the whole point.
  const unlinkTriggerRefs = useRef<Map<number, HTMLButtonElement | null>>(new Map());
  // Stable landing spot when the triggering row is gone (a successful
  // unlink unmounts its own button).
  const listRegionRef = useRef<HTMLDivElement | null>(null);
  const [focusAfterUnlink, setFocusAfterUnlink] = useState(false);

  // Copy feedback is owned by the SECTION, not by each row.
  //
  // With a per-row useCopyConfirm every row had its own polite region and
  // its own 1400ms timer, so copying wallet A and then wallet B inside
  // that window left TWO populated status regions saying "Address copied"
  // — a screen reader would hear the stale one alongside the new. One
  // piece of state means the previous outcome is structurally replaced
  // rather than merely expected to expire.
  const { copied, copy } = useCopyConfirm();
  const [copyOutcome, setCopyOutcome] = useState<
    { walletId: number; ok: boolean } | null
  >(null);

  // `copied` falls back to false when the shared timer lapses; drop the
  // subject with it so the region empties instead of stranding a label.
  useEffect(() => {
    if (!copied && copyOutcome?.ok === true) setCopyOutcome(null);
  }, [copied, copyOutcome]);

  async function copyAddress(walletId: number, address: string) {
    const ok = await copy(address);
    setCopyOutcome({ walletId, ok });
  }

  useEffect(() => {
    if (!focusAfterUnlink) return;
    listRegionRef.current?.focus();
    setFocusAfterUnlink(false);
  }, [focusAfterUnlink]);

  // The recovery banner's "or link another wallet" secondary action focuses
  // the existing link form's chain <select> so the user lands on the right
  // control without a separate page or duplicate form. Under reduced
  // motion the scroll jumps instead of gliding (F-426).
  const linkChainSelectRef = useRef<HTMLSelectElement | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  function focusLinkForm() {
    const el = linkChainSelectRef.current;
    if (el !== null) {
      el.scrollIntoView({ block: "center", behavior: reducedMotion ? "auto" : "smooth" });
      el.focus();
    }
  }

  const unlink = useUnlinkWallet({
    onSuccess: (outcome) => {
      captureAnalyticsEvent("wallet_unlinked");
      setUnlinkSessionDoubt(outcome.sessionRestored === false);
      setConfirming(null);
      setErrorText(null);
      // Drop any copy status: it names a wallet that is about to vanish.
      setCopyOutcome(null);
      // The row that owned the trigger has gone; hand focus to the list
      // region rather than letting it fall to <body>.
      setFocusAfterUnlink(true);
    },
    // Deliberately does NOT close the dialog: a failure keeps the user in
    // the decision they made, with the reason and a retry in place.
    onError: (err) => {
      setErrorText(humanizeUnlinkError(err));
    },
  });

  async function askToUnlink(wallet: LinkedWallet) {
    if (checkingId === wallet.id) return;
    const ask = ++askRef.current;
    setErrorText(null);
    setCheckingId(wallet.id);
    const pages = await checkEndingPages(wallet, () => wallets.refetch());
    if (askRef.current !== ask) return;
    setCheckingId(null);
    if (pages === "gone") {
      // Its row went with the fresh list, and the pressed button with it.
      setFocusAfterUnlink(true);
      return;
    }
    setConfirming({ id: wallet.id, pages });
  }

  function closeConfirm() {
    const id = confirming?.id ?? null;
    setConfirming(null);
    setErrorText(null);
    if (id !== null) unlinkTriggerRefs.current.get(id)?.focus();
  }

  const confirmingWallet =
    confirming === null
      ? undefined
      : wallets.data?.items.find((w) => w.id === confirming.id);

  const verifiedWallets =
    wallets.data?.items.filter((w) => w.verified) ?? [];
  const verifiedWalletCount =
    wallets.data?.recovery?.verified_wallet_count ?? 0;
  // A verified wallet signs for the new email: without one the banner could
  // only refuse. A suspended member may add neither an email nor a wallet.
  const showRecoveryBanner =
    wallets.data?.recovery?.has_recovery_email === false &&
    verifiedWalletCount > 0 &&
    !sessionSuspended(session);

  return (
    <div className="bcc-panel flex flex-col gap-4 p-6">
      {unlinkSessionDoubt && <SessionWriteFailedNotice message={UNLINK_SESSION_UNCERTAIN} />}
      {showRecoveryBanner && (
        <div id={RECOVERY_EMAIL_ID} tabIndex={-1} className="scroll-mt-32">
          <RecoveryEmailPanel
            verifiedWalletCount={verifiedWalletCount}
            verifiedWallets={verifiedWallets}
            onLinkAnotherWallet={focusLinkForm}
            // Render-time clock, never one captured at mount (#288 H2).
            availability={recoveryAvailability(wallets.data?.recovery, Date.now())}
          />
        </div>
      )}

      <LinkWalletForm chainSelectRef={linkChainSelectRef} />

      {wallets.isLoading ? (
        <p className="bcc-mono text-[11px] text-bcc-text-secondary/70">Checking…</p>
      ) : wallets.isError && (wallets.data?.items.length ?? 0) === 0 ? (
        /* Was a dead-end sentence telling the user to refresh the whole
           page, which would have thrown away every other unsaved form on
           this tab. The query is an ordinary useQuery, so Try again just
           re-runs it in place. A failure must never fall through to the
           empty state below. */
        <LoadFailure
          message="We couldn't load your wallets."
          onRetry={() => void wallets.refetch()}
          retryLabel="Try again"
        />
      ) : wallets.data === undefined || wallets.data.items.length === 0 ? (
        <EmptyState />
      ) : (
        <div ref={listRegionRef} tabIndex={-1} className="outline-none">
          <div className="mb-3">
            <RefreshHoldingsControl />
          </div>
          {/* A background refetch failed but we still hold rows. Keep them
              and offer a retry rather than blanking real data. */}
          {wallets.isError && (
            <div
              role="status"
              className="mb-2 flex flex-wrap items-center justify-between gap-2 border-l-2 border-safety bg-bcc-surface-hover px-3 py-2"
            >
              <span className="bcc-mono text-[10px] tracking-[0.16em] text-bcc-text-secondary">
                Couldn&apos;t refresh. Showing the wallets we last loaded.
              </span>
              <button
                type="button"
                onClick={() => void wallets.refetch()}
                className={BUTTON_ROLE.quiet}
              >
                Try again
              </button>
            </div>
          )}

          <ul className="flex flex-col gap-2">
            {wallets.data.items.map((wallet) => (
              <WalletRow
                key={wallet.id}
                wallet={wallet}
                registerTrigger={(el) => {
                  unlinkTriggerRefs.current.set(wallet.id, el);
                }}
                onCopy={() => void copyAddress(wallet.id, wallet.wallet_address)}
                checking={checkingId === wallet.id}
                onAskConfirm={() => void askToUnlink(wallet)}
              />
            ))}
          </ul>
        </div>
      )}

      {/* THE one copy announcement for the whole section. Naming the chain
          keeps the full address out of the announcement while still telling
          a screen-reader user which row acted. */}
      <p
        role="status"
        className="bcc-mono min-h-[1rem] text-[10px] text-bcc-text-secondary"
      >
        {copyOutcome === null
          ? ""
          : (() => {
              const w = wallets.data?.items.find((x) => x.id === copyOutcome.walletId);
              const label = w?.chain_name || w?.chain_slug || "Wallet";
              return copyOutcome.ok
                ? `${label} address copied`
                : `Couldn't copy the ${label} address.`;
            })()}
      </p>

      {/* Unlink confirmation. The inline row swap this replaces unmounted
          its own trigger, dropping focus to <body>, and had no trap, no
          Escape and no double-submit guard. ConfirmDialog supplies all
          four. Naming the chain rather than the address keeps the
          announcement from reading out a full wallet address. */}
      {confirming !== null && confirmingWallet !== undefined && (
        <ConfirmDialog
          title="Unlink this wallet?"
          body={unlinkQuestion(confirmingWallet.chain_name || confirmingWallet.chain_slug, confirming.pages)}
          confirmLabel="Unlink wallet"
          cancelLabel="Keep wallet"
          retryLabel="Try again"
          errorMessage={errorText}
          pending={unlink.isPending}
          onConfirm={() => {
            setErrorText(null);
            unlink.mutate(confirmingWallet.id);
          }}
          onCancel={closeConfirm}
        />
      )}

      {/* Failures raised outside the dialog (none today) still surface. */}
      {errorText !== null && confirmingWallet === undefined && (
        <p role="alert" className="bcc-mono text-[11px] text-bcc-text-error">
          {errorText}
        </p>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Link form — chain dropdown + "Link wallet" button. Three signing
// flows (EVM via MetaMask, Solana via Phantom, Cosmos via Keplr) are
// dispatched on the catalog's `chainType` for the selected chain.
//
// All three flows hit /auth/wallet-link with the same shape; only the
// `wallet_type` label and the contents of `extra` differ:
//   - EVM    → wallet_type='metamask', extra={}
//   - Solana → wallet_type='phantom',  extra={}
//   - Cosmos → wallet_type='keplr',    extra={pub_key, chain_id}
//
// The cosmos `extra` payload is mandatory — `WalletVerifier::verify`
// reads pub_key + chain_id from there for ADR-036 verification (the
// EthSignatureVerifier and SolanaSignatureVerifier ignore `extra`
// entirely; their signatures self-disclose the signer pubkey).
//
// Catalog source: lib/wallet/chain-catalog.ts. Adding a chain there
// is the only step required to surface it here.
// ─────────────────────────────────────────────────────────────────────

const DEFAULT_SLUG = groupedWalletChains()[0]?.options[0]?.slug ?? "ethereum";

interface LinkWalletFormProps {
  chainSelectRef?: React.RefObject<HTMLSelectElement | null>;
}

function LinkWalletForm({ chainSelectRef }: LinkWalletFormProps) {
  const queryClient = useQueryClient();
  // The options: the signing catalog narrowed by GET /chains, never
  // waiting on it (hooks/useWalletChainGroups.ts).
  const { data: chainGroups } = useWalletChainGroups();
  const [pickedSlug, setPickedSlug] = useState<string>(DEFAULT_SLUG);
  // A chain the server turns off after it was picked is not linked.
  const chainSlug = resolveWalletChainSlug(chainGroups, pickedSlug);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  /** The chain type whose wallet wasn't installed, for the phone step. */
  const [notInstalled, setNotInstalled] = useState<WalletChainType | null>(null);

  /** A connected wallet with several accounts; `address` is the picked one. */
  const [connected, setConnected] = useState<{ chainSlug: string; connection: WalletConnection } | null>(null);
  const choosing = connected !== null && connected.chainSlug === chainSlug ? connected.connection : null;
  const accounts = choosing !== null ? accountChoice(choosing) : null;

  const selectedChain = findWalletChain(chainSlug);

  async function run() {
    if (selectedChain === undefined) {
      setError("Pick a supported chain.");
      return;
    }
    setError(null);
    setSuccess(null);
    setNotInstalled(null);
    setPending(true);

    try {
      const { slug, chainType } = selectedChain;
      const connection = choosing ?? (await connectWallet(slug, chainType));
      if (choosing === null && accountChoice(connection) !== null) {
        // Several accounts: the member picks one, then presses again.
        setConnected({ chainSlug: slug, connection });
        return;
      }
      const linked = await signLinkChallenge(slug, chainType, connection);

      const response = await linkWallet({
        wallet_address: linked.address,
        signature:      linked.signature,
        wallet_type:    linked.walletType,
        extra:          linked.extra,
      });

      void queryClient.invalidateQueries({ queryKey: MY_WALLETS_QUERY_KEY });
      refreshAfterWalletChange(queryClient);

      setConnected(null);
      captureAnalyticsEvent("wallet_linked", { chain_slug: response.chain_slug });
      setSuccess(`Linked ${response.chain_name || response.chain_slug} wallet.`);
    } catch (err) {
      setError(humanizeLinkError(err));
      setNotInstalled(walletInstallUrl(err) !== null ? selectedChain.chainType : null);
    } finally {
      setPending(false);
    }
  }

  // Next to the chain; under the list once there are accounts to pick from.
  const linkButton = (
    <button
      type="button"
      onClick={() => {
        void run();
      }}
      disabled={pending}
      className={BUTTON_ROLE.primary}
    >
      {pending ? "Waiting for wallet…" : accounts !== null ? "Link this account" : "Link wallet"}
    </button>
  );

  return (
    <div className="flex flex-col gap-2 border border-bcc-border bg-bcc-surface-hover p-4">
      <span className="bcc-mono text-[10px] tracking-[0.24em] text-bcc-text-secondary">
        LINK NEW WALLET
      </span>

      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-[200px] flex-1 flex-col gap-1.5">
          <span className="bcc-mono text-[11px] text-bcc-text-secondary">Chain</span>
          <select
            ref={chainSelectRef}
            id={LINK_WALLET_ID}
            value={chainSlug}
            onChange={(e) => {
              setPickedSlug(e.target.value);
              setConnected(null);
            }}
            disabled={pending}
            className="scroll-mt-32 rounded-bcc-md border border-bcc-input-border bg-bcc-input-bg px-3 py-2 font-serif text-bcc-text outline-none focus:border-bcc-accent focus:ring-1 focus:ring-bcc-accent disabled:opacity-50"
          >
            {chainGroups.map((group) => (
              <optgroup key={group.chainType} label={group.label}>
                {group.options.map((opt) => (
                  <option key={opt.slug} value={opt.slug}>
                    {opt.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>

        {accounts === null && linkButton}
      </div>

      {choosing !== null && accounts !== null && (
        <>
          <AccountPicker
            accounts={accounts}
            prompt="Pick the one to link:"
            selected={choosing.address}
            disabled={pending}
            onPick={(address) => setConnected({ chainSlug, connection: { ...choosing, address } })}
            takeFocus
          />
          <div>{linkButton}</div>
        </>
      )}

      {selectedChain !== undefined && (
        <p
          className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary"
          aria-live="polite"
        >
          {walletHintFor(selectedChain.chainType)}
        </p>
      )}

      {error !== null && (
        <p role="alert" className="bcc-mono text-[11px] text-bcc-text-error">
          {error}
        </p>
      )}
      {notInstalled !== null && <OpenInWalletApp chainType={notInstalled} />}
      {success !== null && (
        // --bcc-text on this --bcc-surface-hover card: verified as text read
        // 4.44:1 there in dark. The verified hue stays in the check mark, a
        // non-text glyph (3:1 rule).
        <p className="bcc-mono text-[11px] text-bcc-text">
          <span aria-hidden style={{ color: "var(--verified)" }}>
            ✓{" "}
          </span>
          {success}
        </p>
      )}

      {/* The moment of maximum intent: the wallet just linked, its
          collections were just discovered server-side — ask the user
          which communities they actually want (and which holdings are
          airdropped junk) right here rather than hoping they find the
          affordance later. */}
      {success !== null && (
        <div className="mt-2 border-t border-dashed border-bcc-border pt-3">
          <CollectionStancePanel />
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Row
// ─────────────────────────────────────────────────────────────────────

interface WalletRowProps {
  wallet: LinkedWallet;
  /** Lets the section restore focus to THIS row's trigger after a cancel. */
  registerTrigger: (el: HTMLButtonElement | null) => void;
  /** Copy outcome is announced once, by the section. */
  onCopy: () => void;
  /** Its Unlink was pressed and the pages resting on it are being checked. */
  checking: boolean;
  onAskConfirm: () => void;
}

function WalletRow({ wallet, registerTrigger, onCopy, checking, onAskConfirm }: WalletRowProps) {
  const chainLabel = wallet.chain_name || wallet.chain_slug;
  const explorerHref =
    wallet.explorer_url !== ""
      ? `${wallet.explorer_url.replace(/\/$/, "")}/address/${wallet.wallet_address}`
      : null;

  return (
    // One line from sm up, whatever the button says: a wrapping row moved both
    // buttons below the address while Unlink said "Checking…".
    <li className="flex flex-wrap items-start justify-between gap-3 sm:flex-nowrap border border-bcc-border bg-bcc-surface-hover p-4">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="bcc-stencil text-sm uppercase text-bcc-text">
            {wallet.chain_name || wallet.chain_slug}
          </span>
          {wallet.is_primary && (
            // --bcc-text with the verified hue in the border: verified as
            // text read 4.44:1 on this --bcc-surface-hover row in dark.
            <span className="bcc-mono rounded-full border border-verified/50 px-1.5 py-0.5 text-[9px] tracking-[0.18em] text-bcc-text">
              PRIMARY
            </span>
          )}
          {!wallet.verified && (
            <span className="bcc-mono rounded-bcc-md border border-safety/50 px-1.5 py-0.5 text-[9px] tracking-[0.18em] text-bcc-text-safety">
              UNVERIFIED
            </span>
          )}
        </div>

        <code className="bcc-mono block max-w-full truncate text-[11px] text-bcc-text-secondary">
          {wallet.wallet_address}
        </code>

        <div className="bcc-mono flex flex-wrap gap-3 text-[10px] text-bcc-text-secondary">
          {wallet.created_at !== null && (
            <span>Linked {formatShortDate(wallet.created_at)}</span>
          )}
          {explorerHref !== null && (
            <a
              href={explorerHref}
              target="_blank"
              rel="noreferrer noopener"
              className="text-bcc-accent-text hover:underline"
            >
              View on explorer ↗
            </a>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {/* The visible address stays truncated so a 40+ character string
            cannot blow out a 360px row, but the clipboard gets the WHOLE
            address — a shortened address nobody can copy is its own dead
            end. The accessible name names the chain so several rows are
            distinguishable. */}
        <button
          type="button"
          onClick={onCopy}
          aria-label={`Copy ${chainLabel} wallet address`}
          className={BUTTON_ROLE.quiet}
        >
          Copy
        </button>
        <button
          type="button"
          ref={registerTrigger}
          // Never `disabled` while it checks: that would drop the focus the
          // question gives back when it closes.
          aria-busy={checking}
          onClick={onAskConfirm}
          // Quiet, with a safety-orange hover that warns before the click
          // (the owner's call, 2026-12-03): the text-safe safety token, AA
          // on the quiet hover fill in both themes.
          className={`${BUTTON_ROLE.quiet} hover:border-safety hover:text-bcc-text-safety hover:shadow-[inset_0_0_0_1px_var(--safety)]`}
        >
          {checking ? "Checking…" : "Unlink"}
        </button>
      </div>


    </li>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Empty state
// ─────────────────────────────────────────────────────────────────────

function EmptyState() {
  return (
    <div className="flex flex-col gap-2 border border-dashed border-bcc-border bg-bcc-surface-hover p-4">
      <p className="bcc-mono text-[11px] text-bcc-text-secondary">No wallets linked yet.</p>
      <p className="font-serif text-[13px] text-bcc-text-secondary">
        Pick a chain above and sign a challenge with the matching wallet
        &mdash; MetaMask for EVM chains, Phantom for Solana, Keplr for
        Cosmos. Once verified, the wallet shows up here. You can also
        link a wallet through the claim flow on a validator&apos;s page.
      </p>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────

/** Code-keyed copy for a failed unlink. Shared with the post-verification
 * "is this wallet yours?" prompt. */
export function humanizeUnlinkError(err: unknown): string {
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in first.",
      bcc_rate_limited: "Too many requests. Wait a moment and retry.",
      bcc_invalid_request: "Couldn't unlink that wallet. Refresh and try again.",
      bcc_not_found: "That wallet is no longer linked.",
      bcc_forbidden: "You can't unlink that wallet.",
      bcc_last_recovery_method:
        "This is your only verified wallet and your account has no recovery email. Add a recovery email or link another wallet first.",
    },
    "Couldn't unlink. Try again.",
  );
}
