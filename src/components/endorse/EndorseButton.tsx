"use client";

/**
 * §V1.5 EndorseButton — sibling to ReviewCallout / DisputeCallout on
 * entity profile pages.
 *
 * State machine (server-driven per §A2 — gates resolved into a
 * Permission shape inside CardViewService::resolvePagePermissions):
 *
 *   anonymous              → "VOUCH" disabled, sign-in tooltip
 *   has endorsed           → "REMOVE VOUCH" enabled, confirm-and-revoke
 *                            (gate intentionally NOT re-checked here —
 *                            removing your own work is always allowed)
 *   can endorse            → "VOUCH" enabled, click-to-confirm-and-post
 *   gated (quest/age/etc.) → "VOUCH" disabled, server-rendered hint
 *
 * Endorsements carry no body in V1 — the click is the whole interaction.
 * (Adding a reason field is a V2 concern; the backend already accepts
 * one but we keep the surface minimal.)
 *
 * After a successful endorse/revoke we invalidate the card query root
 * + call router.refresh() so the EntityProfile server component picks
 * up the fresh `viewer_has_endorsed` and `endorsements` count.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";

import { DisabledReason } from "@/components/ui/DisabledReason";
import { useSignInLink } from "@/lib/auth/sign-in-link";

import { useEndorsePage, useRevokeEndorsement } from "@/hooks/useEndorse";
import { humanizeCode } from "@/lib/api/errors";

interface EndorseButtonProps {
  pageId: number;
  pageName: string;
  /** card.permissions.can_endorse.allowed */
  canEndorse: boolean;
  /** card.endorse_unlock_hint — null when allowed. */
  unlockHint: string | null;
  /** card.viewer_has_endorsed */
  hasEndorsed: boolean;
  /** Whether anybody is signed in. */
  viewerAuthed: boolean;
}

export function EndorseButton({
  pageId,
  pageName,
  canEndorse,
  unlockHint,
  hasEndorsed,
  viewerAuthed,
}: EndorseButtonProps) {
  const router = useRouter();
  // Sign in and come back to this page — path AND query (F-321).
  const signIn = useSignInLink();
  // Above every early return (rules of hooks): ties the locked VOUCH to
  // its visible reason line (F-321).
  const reasonId = useId();
  const [errorText, setErrorText] = useState<string | null>(null);

  const endorse = useEndorsePage({
    onSuccess: () => {
      setErrorText(null);
      router.refresh();
    },
    onError: (err) => setErrorText(humanizeError(err)),
  });

  const revoke = useRevokeEndorsement({
    onSuccess: () => {
      setErrorText(null);
      router.refresh();
    },
    onError: (err) => setErrorText(humanizeError(err)),
  });

  const handleEndorse = () => {
    if (!viewerAuthed || !canEndorse) return;
    setErrorText(null);
    endorse.mutate({ page_id: pageId, context: "general" });
  };

  const handleRevoke = () => {
    if (!viewerAuthed) return;
    const ok = window.confirm(
      `Remove your vouch for ${pageName}? This drops the trust bonus you contributed.`,
    );
    if (!ok) return;
    setErrorText(null);
    revoke.mutate({ page_id: pageId, context: "general" });
  };

  // ── Authed + already endorsed → REMOVE VOUCH ────────────────────────
  if (viewerAuthed && hasEndorsed) {
    const removing = revoke.isPending;
    return (
      <>
        <button
          type="button"
          onClick={handleRevoke}
          disabled={removing}
          aria-disabled={removing}
          title={`Remove your vouch for ${pageName}.`}
          className={
            "bcc-stencil mt-4 inline-flex min-h-[44px] w-fit items-center rounded-sm px-4 text-[11px] tracking-[0.2em] transition " +
            (removing
              ? "cursor-wait bg-bcc-surface-active text-bcc-text-muted"
              : "ring-1 ring-cardstock-edge bg-cardstock text-ink hover:bg-cardstock-deep")
          }
          style={
            !removing
              ? { boxShadow: "inset 0 -3px 0 var(--verified)" }
              : undefined
          }
        >
          {removing ? "REMOVING…" : "REMOVE VOUCH"}
        </button>
        {errorText !== null && (
          <p role="alert" className="bcc-mono mt-2 text-[11px] text-bcc-text-error">
            {errorText}
          </p>
        )}
      </>
    );
  }

  // ── Default → VOUCH (enabled or visible-disabled with hint) ────────
  const enabled = viewerAuthed && canEndorse;
  const tooltip = !viewerAuthed
    ? "Sign in to vouch."
    : !canEndorse
      ? unlockHint ?? `You can't vouch for ${pageName} right now.`
      : `Vouch for ${pageName}. Adds to their trust score.`;

  const pending = endorse.isPending;
  // F-321: the reason a locked VOUCH is unavailable is a visible line under
  // it (a title tooltip never shows on touch). Signed out, it links to
  // sign-in and back.
  const locked = !enabled && !pending;

  return (
    <>
      <button
        type="button"
        onClick={handleEndorse}
        disabled={!enabled || pending}
        aria-disabled={!enabled || pending}
        aria-describedby={locked ? reasonId : undefined}
        title={tooltip}
        className={
          "bcc-stencil mt-4 inline-flex min-h-[44px] w-fit items-center rounded-sm px-4 text-[11px] tracking-[0.2em] transition " +
          (enabled && !pending
            ? "bg-cardstock text-ink ring-1 ring-cardstock-edge hover:bg-cardstock-deep"
            // Pending ("VOUCHING…"): the button just clicked keeps its look,
            // with a wait cursor; it is busy, not locked.
            : pending
              ? "cursor-wait bg-cardstock text-ink ring-1 ring-cardstock-edge"
              // Locked: the same readable, dashed "locked" button as the
              // attestation cluster (credibility audit 2026-12-03, #4). It was
              // muted text on a grey fill, which read as an empty square.
              : "cursor-not-allowed border border-dashed border-bcc-border-strong text-bcc-text-secondary")
        }
        style={
          enabled
            ? { boxShadow: "inset 0 -3px 0 var(--verified)" }
            : undefined
        }
      >
        {pending ? "VOUCHING…" : "VOUCH"}
      </button>
      {locked && (
        <DisabledReason id={reasonId}>
          {!viewerAuthed ? (
            <>
              <Link
                href={signIn.href}
                onClick={signIn.onClick}
                className="underline underline-offset-2"
              >
                Sign in
              </Link>{" "}
              to vouch.
            </>
          ) : (
            tooltip
          )}
        </DisabledReason>
      )}
      {errorText !== null && (
        <p role="alert" className="bcc-mono mt-2 text-[11px] text-bcc-text-error">
          {errorText}
        </p>
      )}
    </>
  );
}

function humanizeError(err: unknown): string {
  // Phase γ doctrine: the canonical UX path for eligibility errors is
  // the server-supplied `permissions.can_endorse.allowed` + `unlock_hint`
  // gate (resolved by CardViewService::resolvePagePermissions). When the
  // gate says allowed=true and a 4xx still comes back, that's a race
  // condition — these copy strings are the race fallback only.
  //
  // Codes map to TrustRestController::endorse() / ::revoke_endorsement()
  // (contract v1.20+, §1.4.6). The server's `err.message` is never
  // user-visible via `humanizeCode` — including for soft gates where
  // the server-supplied `data.unlock_hint` is the authoritative copy
  // surfaced via the EndorseButton's `unlockHint` prop instead.
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in first.",
      bcc_invalid_request: "We couldn't vouch for this page right now.",
      // cadence-pressure-guard:allow — unlock-requirement explanation on a denied action, not a schedule nudge
      bcc_permission_denied: "You haven't unlocked vouching yet.",
      bcc_forbidden: "You can't vouch for this page.",
      bcc_endorse_self: "You can't vouch for your own page.",
      bcc_fraud_locked: "Your account is temporarily restricted from vouching.",
      bcc_conflict: "You've already vouched for this page. Refresh to see.",
      bcc_not_found: "That vouch no longer exists. Refresh to see.",
      bcc_rate_limited: "Too many vouches just now. Wait a moment.",
    },
    "Couldn't vouch. Try again.",
  );
}
