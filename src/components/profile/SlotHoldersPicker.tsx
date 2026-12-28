"use client";

/**
 * SlotHoldersPicker — §J.1 Backing bandwidth picker.
 *
 * Surfaces only when a stand_behind cast returns
 * `bcc_attestation_bandwidth_exhausted` (409). Renders the operator's
 * currently-active stand_behind commitments and offers a per-row
 * Release affordance.
 *
 * Emotional frame (locked by Phillip's slot-holders directive):
 *
 *   "Which of these commitments still reflects my assessment?"
 *
 *   — NOT —
 *
 *   "Which slot should I free up?"
 *
 * Concretely this means:
 *
 *   - **Reflective dialog tone.** Title is "Backing" — not
 *     "Allocation," "Slots," or any portfolio-language framing. The
 *     body intro names the action as judgment ("if your assessment
 *     has changed"), not optimization ("free a slot for a better
 *     pick").
 *   - **Quiet row treatment.** Each row carries only: target link
 *     + label, relative-time the commitment was cast, optional
 *     context note. NO score, NO badges, NO reliability standing,
 *     NO ranking chrome. The point is the operator's own
 *     reflection, not comparison between targets.
 *   - **Calm "Release" affordance.** "Release" reads softer than
 *     "Revoke" — frames the action as letting-go rather than
 *     destruction. Button uses the neutral utility tone, not a
 *     destructive-red treatment. No confirmation dialog — revoke
 *     is reversible via re-cast at any time (the constitution
 *     §J.3 explicitly says revocation has zero reputation-score
 *     impact on the attestor).
 *   - **No prestige anxiety.** Copy never mentions "your tier,"
 *     "slot count," or numeric thresholds. The header says
 *     "Backing," not "X of N slots used."
 *
 * Mutation choreography:
 *
 *   1. Cluster hits bandwidth_exhausted; picker opens with the
 *      server's slot_holders[] + remembers the original cast request.
 *   2. User clicks Release on row X.
 *   3. revokeAttestation(X) fires. Row dims while pending; error
 *      surfaces inline below the row on failure, and every row can be
 *      used again.
 *   4. On revoke success the cluster fires the original cast (now with
 *      a free slot). Loading copy switches to a quiet "Adding…" state
 *      on the row. If it fails, the row says that the release worked
 *      and the backing didn't, and its button sends only the cast.
 *   5. On success the picker dismisses. The cluster refreshes the page,
 *      which carries the new state — no toast, no celebration.
 *
 * Shell: the shared `Dialog` primitive, which supplies the portal,
 * z-[550] layering, focus trap, focus return, scroll lock and
 * ESC-to-close. The dismiss guard below is the only local behavior —
 * everything else is deliberately not reimplemented here.
 *
 * @see SLOT_HOLDERS_PICKER_INVARIANTS in docs/trust-attestation-layer.md
 */

import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { Dialog } from "@/components/ui/Dialog";
import { humanizeCode } from "@/lib/api/errors";
import type { BccApiError, SlotHolder } from "@/lib/api/types";
import { formatRelativeTime } from "@/lib/format";

export interface SlotHoldersPickerProps {
  open: boolean;
  /** Bounded ≤ 10 by §J.1; server-ordered oldest-first. */
  holders: SlotHolder[];
  /**
   * Total slots the operator has. Surfaced only as quiet context
   * in the dialog body — never as a "score" or numeric badge.
   */
  slotsTotal: number;
  /** Called when the user clicks Release on a row. */
  onRelease: (holderId: number) => Promise<void> | void;
  /**
   * Set true while a release + retry is in flight. Disables the
   * other Release buttons + dims the chosen row.
   */
  releasingHolderId: number | null;
  /**
   * Set true while the cast retry (post-release) is in flight.
   * Distinguishes the visual state from a release that's still
   * mid-revoke vs the second-leg cast.
   */
  retryingCast: boolean;
  /**
   * A release that failed (nothing changed), or a limit still reached after
   * one. Shown below the row `errorHolderId`, or above the list when that
   * row is gone (null).
   */
  error: BccApiError | null;
  errorHolderId: number | null;
  /**
   * The release worked, but the new backing didn't: the row says both, and
   * its button now only sends the new backing (`onRetryCast`). The other
   * rows are held, because a place is already free.
   */
  released: { holderId: number; message: string } | null;
  onRetryCast: () => Promise<void> | void;
  onDismiss: () => void;
}

export function SlotHoldersPicker({
  open,
  holders,
  slotsTotal,
  onRelease,
  releasingHolderId,
  retryingCast,
  error,
  errorHolderId,
  released,
  onRetryCast,
  onDismiss,
}: SlotHoldersPickerProps) {
  if (!open) {
    return null;
  }

  const errorText = error !== null ? humanizeReleaseError(error) : null;

  // Dismissal is gated while a release or retry-cast is in flight, so a slow
  // network can't strand the picker mid-flow. The guard lives on `onClose`,
  // which is the single funnel for all three dismissal paths (ESC, backdrop,
  // close button) — the same pattern OpenDisputeModal uses for its in-flight
  // submit. `closeDisabled` additionally makes the state legible on the one
  // path that has a visible control, so the button doesn't look operable
  // while it is inert.
  const mutationInFlight = releasingHolderId !== null || retryingCast;

  return (
    <Dialog
      title="Backing"
      onClose={() => {
        if (!mutationInFlight) {
          onDismiss();
        }
      }}
      closeDisabled={mutationInFlight}
      panelClassName="max-w-xl"
    >
      <header className="mb-5 pr-12">
        <p className="bcc-mono text-bcc-text-secondary">BACKING //</p>
        <h3 className="bcc-stencil mt-1 text-2xl text-bcc-text">
          Your current commitments
        </h3>
        <p className="mt-3 max-w-prose font-serif text-bcc-text-secondary">
          Each row is a public commitment to that member&rsquo;s work.
          Release any that no longer reflects your current assessment to
          make room for a new one. Releasing has no reputation cost &mdash;
          changing your mind is part of staying honest.
        </p>
      </header>

      {errorText !== null && errorHolderId === null && (
        <p role="alert" className="bcc-mono text-[11px] text-bcc-text-error">
          {errorText}
        </p>
      )}

      {holders.length === 0 ? (
        <p className="bcc-mono py-6 text-center text-bcc-text-secondary">
          No active commitments to show. Try again.
        </p>
      ) : (
        <ul className="flex flex-col">
          {holders.map((holder) => (
            <HolderRow
              key={holder.id}
              holder={holder}
              isReleasing={releasingHolderId === holder.id}
              isRetryingCast={retryingCast && releasingHolderId === holder.id}
              disabled={
                (releasingHolderId !== null && releasingHolderId !== holder.id) ||
                (retryingCast && releasingHolderId !== holder.id) ||
                (released !== null && released.holderId !== holder.id)
              }
              isReleased={released?.holderId === holder.id}
              errorText={
                released?.holderId === holder.id
                  ? released.message
                  : errorText !== null && errorHolderId === holder.id
                    ? errorText
                    : null
              }
              onRelease={() =>
                void (released?.holderId === holder.id ? onRetryCast() : onRelease(holder.id))
              }
            />
          ))}
        </ul>
      )}

      {/* Slot context — quiet, factual, not a score. */}
      {slotsTotal > 0 && (
        <p className="bcc-mono mt-5 text-[11px] tracking-[0.14em] text-bcc-text-secondary">
          BACKING IS SCARCE &mdash; YOU HAVE {slotsTotal} ACTIVE SLOTS.
        </p>
      )}
    </Dialog>
  );
}

// ─────────────────────────────────────────────────────────────────────
// HolderRow — single commitment. Calm row treatment: target identity
// + when + optional note + Release. No badges, no scores, no ranking.
// ─────────────────────────────────────────────────────────────────────

function HolderRow({
  holder,
  isReleasing,
  isRetryingCast,
  isReleased,
  disabled,
  errorText,
  onRelease,
}: {
  holder: SlotHolder;
  isReleasing: boolean;
  isRetryingCast: boolean;
  isReleased: boolean;
  disabled: boolean;
  errorText: string | null;
  onRelease: () => void;
}) {
  const releasing = isReleasing && !isRetryingCast;
  const dimmed = isReleasing || disabled;

  return (
    <li
      className={`flex flex-col gap-1 border-b border-bcc-border py-4 last:border-b-0 ${
        dimmed ? "opacity-60" : ""
      }`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            {holder.target_link !== "" ? (
              <a
                href={holder.target_link}
                // Hover is an underline, not a colour swap: the resting state
                // is already `text-bcc-text`, so a neutral hover colour would
                // collapse into it, and a semantic green would imply a state
                // this link does not carry.
                className="bcc-mono min-w-0 break-words text-bcc-text hover:underline"
              >
                {holder.target_label !== ""
                  ? holder.target_label
                  : "Unnamed target"}
              </a>
            ) : (
              <span className="bcc-mono min-w-0 break-words text-bcc-text-secondary italic">
                {holder.target_label !== ""
                  ? holder.target_label
                  : "Target unavailable"}
              </span>
            )}
            <span className="bcc-mono text-[11px] tracking-[0.18em] text-bcc-text-secondary">
              SINCE&nbsp;
              <time dateTime={holder.created_at}>
                {formatRelativeTime(holder.created_at)}
              </time>
            </span>
          </div>
          {holder.context_note !== null && holder.context_note !== "" && (
            <p className="break-words font-serif italic text-bcc-text-secondary">
              &ldquo;{holder.context_note}&rdquo;
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={isReleasing ? undefined : onRelease}
          // The pressed button is only marked: switched off, it would drop
          // the keyboard focus, and a failure is answered on this button.
          disabled={disabled}
          aria-busy={isReleasing || isRetryingCast}
          aria-disabled={dimmed}
          className={`${HIT_AREA_44} bcc-mono shrink-0 rounded-bcc-md border border-bcc-border px-3 py-1 text-[11px] tracking-[0.18em] text-bcc-text-secondary transition hover:bg-bcc-surface-hover hover:text-bcc-text aria-disabled:cursor-not-allowed`}
        >
          {isRetryingCast
            ? "ADDING…"
            : releasing
              ? "RELEASING…"
              : isReleased
                ? "TRY AGAIN"
                : "RELEASE"}
        </button>
      </div>
      {errorText !== null && (
        <p role="alert" className="bcc-mono mt-1 text-[11px] text-bcc-text-error">
          {errorText}
        </p>
      )}
    </li>
  );
}

/**
 * Branch on err.code (§γ error-contract rule). Release failures, and the
 * limit still being reached after a release. A new backing that failed for
 * another reason has its own sentence (`released.message`): saying the
 * release failed would be untrue.
 */
function humanizeReleaseError(err: BccApiError): string {
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in again.",
      bcc_rate_limited: "Too many actions just now. Wait a moment.",
      bcc_not_found: "That commitment no longer exists.",
      bcc_forbidden: "Only your own commitments can be released here.",
      bcc_attestation_revoked: "That one was already released.",
      bcc_invalid_request: "We couldn’t complete that release.",
      bcc_attestation_bandwidth_exhausted:
        "Still at the limit. Pick a different commitment to release.",
    },
    "Couldn’t release that one. Try again.",
  );
}
