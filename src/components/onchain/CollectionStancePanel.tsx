"use client";

/**
 * CollectionStancePanel — "your collections, your call."
 *
 * Rendered after a wallet links and as an onboarding step. One row per
 * collection the viewer's wallets hold, with a state-dependent button
 * pair (three states, two buttons — the positive slot changes):
 *
 *   live     → [Join this community]  + [Report as spam]
 *   waitlist → [Join the waitlist]    + [Report as spam]
 *
 * Why this exists: passive holdings are forgeable (airdrop spam), so
 * community demand is measured by these EXPLICIT declarations instead.
 * The waitlist count ranks the operator's verification queue; enough
 * spam reports hide a collection from everyone.
 *
 * The join button drives the EXISTING gate-checked holder-group join;
 * stances go through /me/collection-stances. Both toggles are
 * retractable — a stance is the user's testimony, not a commitment.
 */

import { useState } from "react";

import { FallbackImg } from "@/components/ui/FallbackImg";
import { useJoinHolderGroupMutation } from "@/hooks/useHolderGroups";
import {
  useClearCollectionStance,
  useCollectionStancePanel,
  useSetCollectionStance,
} from "@/hooks/useCollectionStances";
import { humanizeCode, isPermissionDenial } from "@/lib/api/errors";
import type { CollectionStancePanelItem } from "@/lib/api/types";
import { COMMUNITY_NOT_SET_UP } from "@/lib/copy/community-join";

import { NOT_YET_ACTIVE_LABEL } from "./NotYetActiveBadge";

interface CollectionStancePanelProps {
  /**
   * Compact skips the header (host surface provides its own — e.g. the
   * onboarding step title).
   */
  compact?: boolean;
}

export function CollectionStancePanel({ compact = false }: CollectionStancePanelProps) {
  const panel = useCollectionStancePanel();

  if (panel.isPending) {
    return <p className="bcc-mono text-bcc-text-secondary">Reading your collections…</p>;
  }

  const failure = panel.isError ? (
    <p role="alert" className="bcc-mono text-bcc-text-error">
      {/* §γ — copy keyed on err.code; never render err.message. */}
      {humanizeCode(
        panel.error,
        {
          bcc_unauthorized: "Sign in to see your collections.",
          bcc_rate_limited: "Loading too fast — give it a moment and try again.",
        },
        "Couldn't read your collections. Try again in a moment.",
      )}
    </p>
  ) : null;

  // Only a first-load failure, or a REFRESH the server refused, may
  // replace the rows. Every join and stance change invalidates this query,
  // so a blanket `isError` meant one failed refetch erased the list the
  // member was working through.
  if (panel.isLoadingError || (panel.isRefetchError && isPermissionDenial(panel.error))) {
    return failure;
  }

  const items = panel.data.items;
  const holdingsStatus = panel.data.holdings_status;

  // An empty list is a claim about the member's wallets; a failed refresh
  // does not support it, so only the failure renders.
  if (items.length === 0 && panel.isRefetchError) {
    return failure;
  }

  // An empty list is only a fact about the member's wallets when the server
  // says every source finished. Before `holdings_status` existed this branch
  // rendered "No collections detected" for an unreadable provider too —
  // telling someone they own nothing because we could not look.
  //
  // `undefined` keeps the legacy wording on purpose: it means an older
  // backend is still deployed, so either deployment order is safe.
  if (items.length === 0) {
    if (holdingsStatus === "unavailable") {
      return (
        <p className="font-serif italic text-bcc-text-secondary">
          Collection holdings are temporarily unavailable. Please try again later.
        </p>
      );
    }

    if (holdingsStatus === "partial") {
      return (
        <p className="font-serif italic text-bcc-text-secondary">
          We found no collections, but we can&rsquo;t see everything in your linked wallets yet. If
          you hold an NFT with a community here, try joining from the community&rsquo;s own page. We
          check your linked wallets again there.
        </p>
      );
    }

    return (
      <p className="font-serif italic text-bcc-text-secondary">
        {holdingsStatus === "complete"
          ? "No verified collections were detected in your linked wallets."
          : "No collections detected in your linked wallets yet."}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* A failed REFRESH keeps the rows; the notice sits above them. */}
      {failure}

      {/* Positive rows are always shown, even when a source failed: what is
          here was proven. The notice says only that the list may be short —
          never which wallet, which chain, or what went wrong. */}
      {holdingsStatus === "partial" && (
        <p role="status" className="font-serif italic text-bcc-text-secondary">
          This list may be incomplete. We can&rsquo;t see everything in your linked wallets yet.
        </p>
      )}

      {!compact && (
        <header>
          <p className="bcc-mono text-bcc-text-safety">YOUR COLLECTIONS //</p>
          <p className="mt-1 max-w-prose font-serif text-bcc-text-secondary">
            These came from your linked wallets. Join the communities that
            are live, raise your hand for the ones that aren&rsquo;t, and
            flag anything that was airdropped junk.
          </p>
        </header>
      )}

      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={`${item.chain_id}|${item.contract_address}`}>
            <StanceRow item={item} />
          </li>
        ))}
      </ul>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// StanceRow — one collection: art, name, state-dependent button pair.
// ─────────────────────────────────────────────────────────────────────

function StanceRow({ item }: { item: CollectionStancePanelItem }) {
  const [error, setError] = useState<string | null>(null);
  const [joined, setJoined] = useState(false);

  const join = useJoinHolderGroupMutation({
    onSuccess: () => setJoined(true),
  });
  const setStance = useSetCollectionStance();
  const clearStance = useClearCollectionStance();

  const identity = {
    chain_id: item.chain_id,
    contract_address: item.contract_address,
  };
  const busy = join.isPending || setStance.isPending || clearStance.isPending;
  const onWaitlist = item.viewer_stance === "waitlist";
  const flaggedSpam = item.viewer_stance === "spam";
  const displayName = (item.name ?? "").trim() || shortContract(item.contract_address);

  const run = (action: () => Promise<unknown>): void => {
    setError(null);
    void action().catch((err: unknown) => setError(humanizeStanceError(err)));
  };

  return (
    <div
      className="flex items-center gap-3 rounded-md border bg-bcc-surface-raised px-3 py-2"
      style={{
        borderColor: flaggedSpam ? "rgb(var(--bcc-flag-rgb) / 0.5)" : "var(--bcc-border)",
        opacity: flaggedSpam ? 0.75 : 1,
      }}
    >
      <div
        className="h-12 w-12 shrink-0 overflow-hidden bg-bcc-surface-hover"
        aria-hidden
      >
        {/* F-165: gateway → ipfs.io fallback → empty tile. */}
        <FallbackImg
          src={item.image_url}
          fallbackSrc={item.image_fallback_url}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
          style={flaggedSpam ? { filter: "saturate(0.3)" } : undefined}
        />
      </div>

      <div className="min-w-0 flex-1">
        <p className="bcc-stencil truncate text-bcc-text" style={{ fontSize: "14px" }}>
          {displayName}
        </p>
        <p
          className="bcc-mono text-bcc-text-secondary"
          style={{ fontSize: "9px", letterSpacing: "0.16em" }}
        >
          {item.state === "live"
            ? "COMMUNITY LIVE"
            : item.waitlist_count > 0
              ? `${item.waitlist_count} ON THE WAITLIST`
              : // Same words as the NFT picker's badge, one source.
                NOT_YET_ACTIVE_LABEL.toUpperCase()}
        </p>
        {error !== null && (
          <p role="alert" className="bcc-mono mt-1 text-bcc-text-error" style={{ fontSize: "10px" }}>
            {error}
          </p>
        )}
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1">
        {item.state === "live" && item.group_id !== null ? (
          joined ? (
            <span
              className="bcc-stencil px-3 py-1.5 text-[11px] tracking-[0.16em]"
              /* text-inverse, not fixed cardstock: the green is theme-scoped,
                 so the foreground has to flip with it. Cardstock is a
                 fixed-cream token and held this at 2.74:1 in both themes. */
              style={{ background: "var(--verified)", color: "var(--bcc-text-inverse)" }}
            >
              ✓ JOINED
            </span>
          ) : (
            <button
              type="button"
              onClick={() => run(() => join.mutateAsync(item.group_id as number))}
              disabled={busy || flaggedSpam}
              className="bcc-btn bcc-btn-outline bcc-btn-sm"
            >
              {join.isPending ? "JOINING…" : "JOIN THIS COMMUNITY →"}
            </button>
          )
        ) : (
          <button
            type="button"
            aria-pressed={onWaitlist}
            onClick={() =>
              run(() =>
                onWaitlist
                  ? clearStance.mutateAsync(identity)
                  : setStance.mutateAsync({ ...identity, stance: "waitlist" }),
              )
            }
            disabled={busy || flaggedSpam}
            className={`bcc-btn bcc-btn-sm ${onWaitlist ? "bcc-btn-primary" : "bcc-btn-outline"}`}
          >
            {setStance.isPending || clearStance.isPending
              ? "SAVING…"
              : onWaitlist
                ? "✓ ON THE WAITLIST"
                : "JOIN THE WAITLIST"}
          </button>
        )}

        <button
          type="button"
          aria-pressed={flaggedSpam}
          onClick={() =>
            run(() =>
              flaggedSpam
                ? clearStance.mutateAsync(identity)
                : setStance.mutateAsync({ ...identity, stance: "spam" }),
            )
          }
          disabled={busy}
          className="bcc-mono text-[10px] tracking-[0.14em] underline-offset-2 transition hover:underline disabled:opacity-50 motion-reduce:transition-none"
          style={{ color: flaggedSpam ? "var(--bcc-flag)" : "var(--bcc-text-secondary)" }}
        >
          {flaggedSpam ? "⚑ REPORTED AS SPAM — UNDO" : "REPORT AS SPAM"}
        </button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────

function shortContract(contract: string): string {
  return contract.length > 16
    ? `${contract.slice(0, 10)}…${contract.slice(-4)}`
    : contract;
}

function humanizeStanceError(err: unknown): string {
  // Phase γ doctrine — branch on err.code only.
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in to make this call.",
      bcc_nft_not_owned: "Your linked wallets don't hold this collection anymore.",
      bcc_unavailable: "Couldn't verify your holdings right now. Try again shortly.",
      bcc_rate_limited: "Easy on the clicks — give it a beat and try again.",
      bcc_permission_denied: "You can't join this community right now.",
      bcc_gate_not_configured: COMMUNITY_NOT_SET_UP,
    },
    "Couldn't save that. Try again.",
  );
}
