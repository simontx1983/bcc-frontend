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
 *                            (the house ConfirmDialog, REVOKE_VOUCH_COPY;
 *                            never the browser's window.confirm)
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

import { BUTTON_GATED } from "@/components/ui/button-roles";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DisabledReason } from "@/components/ui/DisabledReason";
import { useSignInLink } from "@/lib/auth/sign-in-link";

import { useEndorsePage, useRevokeEndorsement } from "@/hooks/useEndorse";
import { humanizeCode } from "@/lib/api/errors";

/**
 * What removing a vouch asks, in the app's own dialog. It was a
 * `window.confirm`: unstyled, unable to name its buttons. The body is the
 * old sentence's content (the trust bonus is dropped), now saying it as a
 * fact. The dialog stays open on a failed removal, with the mapped error
 * and a retry label (ConfirmDialog).
 */
export const REVOKE_VOUCH_COPY = {
  title: "Remove your vouch?",
  body: (pageName: string) =>
    `Your vouch for ${pageName} will be removed and will stop counting toward its trust.`,
  confirm: "Remove vouch",
  cancel: "Keep vouch",
  retry: "Try again",
} as const;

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
  const [confirmingRevoke, setConfirmingRevoke] = useState(false);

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
      setConfirmingRevoke(false);
      router.refresh();
    },
    onError: (err) => setErrorText(humanizeError(err)),
  });

  const handleEndorse = () => {
    if (!viewerAuthed || !canEndorse) return;
    setErrorText(null);
    endorse.mutate({ page_id: pageId, context: "general" });
  };

  // The button only asks. Nothing is sent until the dialog's confirm.
  const handleRevoke = () => {
    if (!viewerAuthed || revoke.isPending) return;
    setErrorText(null);
    setConfirmingRevoke(true);
  };

  const confirmRevoke = () => {
    if (!viewerAuthed) return;
    setErrorText(null);
    revoke.mutate({ page_id: pageId, context: "general" });
  };

  const cancelRevoke = () => {
    setConfirmingRevoke(false);
    setErrorText(null);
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
          // The vouch pair's cast state (.bcc-btn-vouch-on: verified label
          // and edge on a neutral plate). While removing, `.bcc-btn:disabled`
          // dims it like every busy button.
          className="bcc-btn bcc-btn-vouch-on mt-4 min-h-[44px] w-fit px-5 tracking-[0.2em]"
        >
          {removing ? "REMOVING…" : "REMOVE VOUCH"}
        </button>
        {/* While the dialog is open it shows the failure itself; a second
            alert behind it would be read twice. */}
        {errorText !== null && !confirmingRevoke && (
          <p role="alert" className="bcc-mono mt-2 text-[11px] text-bcc-text-error">
            {errorText}
          </p>
        )}
        {confirmingRevoke && (
          <ConfirmDialog
            title={REVOKE_VOUCH_COPY.title}
            body={REVOKE_VOUCH_COPY.body(pageName)}
            confirmLabel={REVOKE_VOUCH_COPY.confirm}
            cancelLabel={REVOKE_VOUCH_COPY.cancel}
            retryLabel={REVOKE_VOUCH_COPY.retry}
            errorMessage={errorText}
            pending={removing}
            onConfirm={confirmRevoke}
            onCancel={cancelRevoke}
          />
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
          "bcc-btn mt-4 min-h-[44px] w-fit px-5 tracking-[0.2em] " +
          // Enabled, or pending ("VOUCHING…"): the vouch pair's neutral
          // state (.bcc-btn-vouch). Pending is busy, not locked: the button
          // just clicked keeps its plate, dimmed by `.bcc-btn:disabled` like
          // every busy button. It was a cream cardstock slab with a verified
          // bar, off the button system and verified before any vouch.
          (enabled || pending
            ? "bcc-btn-vouch"
            // Locked: the shared gated look, as on the attestation cluster
            // (credibility audit 2026-12-03, #4). It was muted text on a
            // grey fill, which read as an empty square.
            : BUTTON_GATED)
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
