"use client";

/**
 * AttestationActionCluster — the two primary Layer-1 actions per
 * §J.6: Vouch / Back. The load-bearing interaction surface for the
 * Trust Attestation Layer.
 *
 * Vouch + Backing toggle cast / revoke based on
 * `viewer_attestation`. Taking a vouch back asks first (project owner,
 * 2026-12-27; REVOKE_VOUCH_COPY). It is always possible, also for a member
 * whose standing no longer lets them give one: the server asks for no
 * standing to take one's own vouch or backing back.
 * No report here: a member is reported from the menu beside their name
 * (MemberMoreActions), and there is no way yet to report a page.
 * Vote-disputes are a separate, owner-only mechanism that lives in the
 * DisputeCallout (gated on can_open_dispute) on page surfaces, not in
 * this cluster. (The dead can_dispute "attestation cast" button — which
 * had no attestation kind and never wired an onClick — was retired
 * 2026-07-08.)
 *
 * Anti-complexity heuristics (§J.7) — enforced:
 *   - #4: one action per primitive. No settings panel. No
 *     overloaded buttons.
 *   - #5: show what's scarce, hide what's abundant. Vouch has no
 *     counter. Backing always shows allocation when known.
 *   - #7: negative signals visible BUT calibrated. Disabled states
 *     surface the unlock path as a visible note, not a tooltip.
 *   - #8: the action label IS the explanation. The cluster does NOT
 *     add subtitles, hover copy, or onboarding hints — those would
 *     violate the heuristic. The only secondary copy is the inline
 *     unlock_hint on disabled buttons.
 *
 * Both are part of the header's one row of buttons, at its size and
 * lettering (project owner, 2026-12-17). Their notes sit under the whole row
 * (DetailLayout, HEADER_ACTIONS), tied to their button by
 * `aria-describedby`; when the server gives two buttons the same reason, it
 * is said once, for both.
 *
 * §N7 visibility rule: every gated action renders disabled with
 * a visible unlock_hint UNLESS it's structurally impossible
 * (`allowed: false, unlock_hint: null`), in which case it's hidden.
 *
 * §J.4.1 synthesis invisibility: no math surfaces. The Backing
 * allocation indicator ("2 OF 5") is intentional-scarcity surfacing
 * per heuristic #5 — not synthesis math. No weights, multipliers,
 * decay curves, or caps appear anywhere in the rendered output.
 *
 * Mutation-error handling: per the §γ error-contract rule, the
 * cluster branches on `err.code`, never on `err.message`. The
 * server-authoritative aspirational copy for tier-gate failures
 * arrives in `err.data.unlock_hint` for `bcc_attestation_ineligible`;
 * we render it verbatim (already in the right tone). For everything
 * else we use `humanizeCode` with a small per-code map.
 *
 * Optimistic UI: NOT used. Reasons:
 *   - Cast is idempotent; double-click is structurally safe.
 *   - Revoke is idempotent; toggle UI rolls back cleanly on error
 *     because we never mutate local state until the server confirms.
 *   - The mutation latency is sub-200ms; the pending-state class on
 *     the button is sufficient feedback.
 */

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";

import { SlotHoldersPicker } from "@/components/profile/SlotHoldersPicker";
import { BUTTON_GATED, BUTTON_LOCKED, BUTTON_SIZE } from "@/components/ui/button-roles";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DisabledReason } from "@/components/ui/DisabledReason";

import {
  useCastAttestation,
  useRevokeAttestation,
} from "@/hooks/useAttestations";
import { humanizeCode } from "@/lib/api/errors";
import { ATTESTATION_COPY, formatBackLabel, REVOKE_VOUCH_COPY } from "@/lib/copy/trust-layer";
import type {
  AttestationKind,
  AttestationCastRequest,
  AttestationTargetKind,
  BandwidthExhaustedData,
  BccApiError,
  SlotHolder,
  ViewerAttestation,
} from "@/lib/api/types";

/**
 * Structural subset of permission entries compatible with both
 * `CardPermissionEntry` (entity cards) and `MemberPermission`
 * (operator profiles). Both expose `{ allowed, unlock_hint }`; the
 * cluster doesn't need `reason_code` for rendering.
 */
interface ActionPermission {
  allowed: boolean;
  unlock_hint: string | null;
}

export interface AttestationActionClusterProps {
  /**
   * The target this cluster acts on. Required to dispatch the §4.20
   * §J.2 / §J.3 mutations. Optional during Phase 1 rollout — when
   * absent the cluster degrades to read-only (no click handlers
   * attach). Once all parent surfaces ship the prop the optional is
   * dropped.
   */
  targetKind?: AttestationTargetKind | undefined;
  targetId?: number | undefined;
  /** The page's or member's name, for the question before a vouch is removed. */
  targetName: string;
  /**
   * Server-resolved permissions per §J.6 / §N7. Undefined → backend
   * hasn't shipped this gate yet, action is hidden. Defined →
   * renders enabled when allowed, disabled with inline unlock_hint
   * when not. Explicit `| undefined` per the project's
   * `exactOptionalPropertyTypes` tsconfig setting.
   */
  canVouch?: ActionPermission | undefined;
  canStandBehind?: ActionPermission | undefined;
  /**
   * Has the viewer already cast an attestation on this target?
   * Drives the cast-state copy ("VOUCHED" / "BACKING")
   * AND the click-to-revoke branch.
   */
  viewerAttestation?: ViewerAttestation | undefined;
  /**
   * Backing allocation per §J.6: rendered as "N OF M".
   * Optional during Phase 1 rollout; absent → renders plain
   * `BACK` without the allocation indicator.
   */
  standBehindSlotsUsed?: number | undefined;
  standBehindSlotsTotal?: number | undefined;
  /**
   * Legacy fallback during the §J.11 "endorse collapses into vouch"
   * migration. When `viewer_attestation.vouch` isn't yet shipped
   * from backend, fall back to this for the cast-state of Vouch.
   * Removed when migration completes.
   */
  viewerHasEndorsed?: boolean | undefined;
}

/** One's own vouch or backing can always be taken back. */
const TAKE_BACK: ActionPermission = { allowed: true, unlock_hint: null };

interface PickerState {
  open: boolean;
  holders: SlotHolder[];
  slotsTotal: number;
  /** The cast request that triggered the bandwidth-exhausted error. */
  pendingCast: AttestationCastRequest | null;
  /** Holder id currently being released (revoke leg, then retry-cast leg). */
  releasingId: number | null;
  /** True during the retry-cast leg after a successful release. */
  retryingCast: boolean;
  /** A failed release, or the limit still reached after one. */
  pickerError: BccApiError | null;
  /** The row `pickerError` belongs to; null when that row is gone. */
  errorHolderId: number | null;
  /** Released, but the new backing failed: only that is still to do. */
  released: { holderId: number; message: string } | null;
}

/** The release worked, the new backing didn't. A reason or "Try again." follows. */
const RELEASED_NOT_BACKED = "Released, but your new backing wasn't saved.";

const INITIAL_PICKER: PickerState = {
  open: false,
  holders: [],
  slotsTotal: 0,
  pendingCast: null,
  releasingId: null,
  retryingCast: false,
  pickerError: null,
  errorHolderId: null,
  released: null,
};

export function AttestationActionCluster(props: AttestationActionClusterProps) {
  const hasVouched =
    props.viewerAttestation?.vouch != null
      ? true
      : props.viewerHasEndorsed ?? false;
  const isStandingBehind = props.viewerAttestation?.stand_behind != null;

  const targetKind = props.targetKind;
  const targetId = props.targetId;
  const canMutate =
    targetKind !== undefined && targetId !== undefined && targetId > 0;

  const [errorText, setErrorText] = useState<string | null>(null);
  // The vouch the question is about. Kept by its id: the page can be read
  // again without that vouch before the answer to its removal is here.
  const [askedVouchId, setAskedVouchId] = useState<number | null>(null);
  // Its own line, so a Back that fails meanwhile is not shown in the question.
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const [picker, setPicker] = useState<PickerState>(INITIAL_PICKER);
  const noteId = useId();

  // The pages that hold this cluster are server-rendered, so
  // `viewer_attestation` only changes when the page is read again. Until the
  // refreshed page is there the button stays busy; without the refresh it
  // fell back to VOUCH, as if nothing had been saved.
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const [refreshingKind, setRefreshingKind] = useState<AttestationKind | null>(null);
  const refreshPage = (kind: AttestationKind | null) => {
    setRefreshingKind(kind);
    startRefresh(() => router.refresh());
  };

  // Ref-flag the picker-driven release + retry-cast flow so the
  // global mutation onError handlers don't double-handle errors
  // that the picker's try/catch is already surfacing. Read on the
  // same tick as the callback fires; never persists across renders.
  const inPickerFlow = useRef(false);

  const castMutation = useCastAttestation({
    onSuccess: (_data, request) => {
      refreshPage(request.kind);
      if (inPickerFlow.current) {
        // Retry-cast succeeded inside picker — close the dialog
        // quietly. The refreshed page carries the new state.
        inPickerFlow.current = false;
        setPicker(INITIAL_PICKER);
        setErrorText(null);
        return;
      }
      setErrorText(null);
    },
    onError: (err, request) => {
      if (inPickerFlow.current) {
        // mutateAsync's catch block in handleReleaseAndRetry handles
        // this — don't double-surface.
        return;
      }
      // Backing hit the §J.1 bandwidth ceiling — open the
      // picker instead of surfacing the raw error inline. The
      // server's slot_holders[] payload feeds the dialog directly.
      const isBandwidthExhausted =
        err.code === "bcc_attestation_bandwidth_exhausted" &&
        request.kind === "stand_behind";
      if (isBandwidthExhausted) {
        const data = parseBandwidthExhaustedData(err.data);
        if (data !== null) {
          setPicker({
            open: true,
            holders: data.slot_holders,
            slotsTotal: data.slots_total,
            pendingCast: request,
            releasingId: null,
            retryingCast: false,
            pickerError: null,
            errorHolderId: null,
            released: null,
          });
          setErrorText(null);
          return;
        }
      }
      setErrorText(
        humanizeAttestationError(err, {
          pageTargetCast: targetKind !== undefined && targetKind !== "user_profile",
          kind: request.kind,
        }),
      );
    },
  });
  const kindOf = (attestationId: number | undefined): AttestationKind | undefined =>
    attestationId === undefined
      ? undefined
      : attestationId === props.viewerAttestation?.stand_behind?.id
        ? "stand_behind"
        : attestationId === props.viewerAttestation?.vouch?.id
          ? "vouch"
          : undefined;
  const revokeMutation = useRevokeAttestation({
    onSuccess: (_data, attestationId) => {
      if (!inPickerFlow.current) {
        setErrorText(null);
        if (attestationId === askedVouchId) closeQuestion();
        refreshPage(kindOf(attestationId) ?? null);
      }
    },
    onError: (err, attestationId) => {
      if (inPickerFlow.current) {
        return;
      }
      const kind = kindOf(attestationId);
      const reason = humanizeAttestationError(err, { pageTargetCast: false, kind });
      // A vouch is removed from its question, which stays open and says why.
      if (attestationId === askedVouchId) setRevokeError(reason);
      else setErrorText(reason);
    },
  });

  const handleReleaseAndRetry = async (holderId: number) => {
    if (picker.pendingCast === null || inPickerFlow.current) {
      return;
    }
    setPicker((s) => ({
      ...s,
      releasingId: holderId,
      retryingCast: false,
      pickerError: null,
      errorHolderId: null,
    }));
    inPickerFlow.current = true;
    try {
      await revokeMutation.mutateAsync(holderId);
    } catch (err) {
      inPickerFlow.current = false;
      setPicker((s) => ({
        ...s,
        releasingId: null,
        pickerError: err as BccApiError,
        errorHolderId: holderId,
      }));
      return;
    }
    await castIntoFreePlace(holderId);
  };

  // The second half on its own: a release that worked is never sent again.
  const castIntoFreePlace = async (holderId: number) => {
    const pendingCast = picker.pendingCast;
    if (pendingCast === null) {
      return;
    }
    inPickerFlow.current = true;
    setPicker((s) => ({ ...s, releasingId: holderId, retryingCast: true, released: null }));
    try {
      await castMutation.mutateAsync(pendingCast);
      // castMutation.onSuccess closes the picker.
    } catch (caught) {
      const err = caught as BccApiError;
      inPickerFlow.current = false;
      if (err.code === "bcc_attestation_bandwidth_exhausted") {
        // The free place was taken meanwhile (another tab): choose again.
        const data = parseBandwidthExhaustedData(err.data);
        setPicker((s) => ({
          ...s,
          holders: data?.slot_holders ?? s.holders.filter((h) => h.id !== holderId),
          slotsTotal: data?.slots_total ?? s.slotsTotal,
          releasingId: null,
          retryingCast: false,
          pickerError: err,
          errorHolderId: null,
        }));
        return;
      }
      const reason = humanizeAttestationError(err, {
        pageTargetCast: targetKind !== undefined && targetKind !== "user_profile",
        kind: "stand_behind",
        fallback: "Try again.",
      });
      setPicker((s) => ({
        ...s,
        releasingId: null,
        retryingCast: false,
        released: { holderId, message: `${RELEASED_NOT_BACKED} ${reason}` },
      }));
    }
  };

  const handleDismissPicker = () => {
    inPickerFlow.current = false;
    setPicker(INITIAL_PICKER);
  };

  const vouchId = props.viewerAttestation?.vouch?.id ?? null;
  const backingId = props.viewerAttestation?.stand_behind?.id ?? null;

  const closeQuestion = () => {
    setAskedVouchId(null);
    setRevokeError(null);
  };
  const confirmRevoke = () => {
    // Gone meanwhile (taken back in another tab, and the page read again).
    if (vouchId === null || vouchId !== askedVouchId) return closeQuestion();
    setRevokeError(null);
    revokeMutation.mutate(vouchId);
  };

  const handleVouchClick = () => {
    if (!canMutate || !targetKind || !targetId) return;
    setErrorText(null);
    if (vouchId !== null) {
      // Only asks. Nothing is sent until the question is answered.
      setAskedVouchId(vouchId);
      return;
    }
    castMutation.mutate({
      kind: "vouch",
      target_kind: targetKind,
      target_id: targetId,
    });
  };

  const handleStandBehindClick = () => {
    if (!canMutate || !targetKind || !targetId) return;
    setErrorText(null);
    if (backingId !== null) {
      revokeMutation.mutate(backingId);
      return;
    }
    castMutation.mutate({
      kind: "stand_behind",
      target_kind: targetKind,
      target_id: targetId,
    });
  };

  // §N7: cluster renders nothing when all permissions are absent.
  // During Phase 1 backend rollout this means the cluster doesn't
  // appear yet — it surfaces as gates ship in Week 2.
  const hasAnyPermission =
    props.canVouch !== undefined || props.canStandBehind !== undefined;
  if (!hasAnyPermission) {
    return null;
  }

  // Backing cast pending = vouch button stays interactive (they
  // are independent kinds); same for revoke. Each tracks its own
  // kind by looking at the mutation variables.
  const isRevoking = (id: number | null) =>
    id !== null && revokeMutation.isPending && revokeMutation.variables === id;
  const isVouchPending =
    (castMutation.isPending && castMutation.variables?.kind === "vouch") ||
    isRevoking(vouchId) ||
    (refreshing && refreshingKind === "vouch");
  const isStandBehindPending =
    (castMutation.isPending &&
      castMutation.variables?.kind === "stand_behind") ||
    (revokeMutation.isPending &&
      revokeMutation.variables ===
        props.viewerAttestation?.stand_behind?.id) ||
    (refreshing && refreshingKind === "stand_behind");

  const actions: ClusterAction[] = [];
  if (props.canVouch !== undefined) {
    actions.push({
      key: "vouch",
      name: "Vouch",
      label: isVouchPending
        ? hasVouched
          ? "REVOKING…"
          : "VOUCHING…"
        : hasVouched
          ? "VOUCHED"
          : "VOUCH",
      description: "Trust signal. Not a like.",
      permission: vouchId !== null ? TAKE_BACK : props.canVouch,
      isCast: hasVouched,
      tone: "positive",
      onClick: canMutate ? handleVouchClick : undefined,
      isPending: isVouchPending,
    });
  }
  if (props.canStandBehind !== undefined) {
    actions.push({
      key: "back",
      name: "Back",
      label: isStandBehindPending
        ? isStandingBehind
          ? "REVOKING…"
          : ATTESTATION_COPY.backing_pending
        : isStandingBehind
          ? ATTESTATION_COPY.backing_active
          : formatBackLabel(props.standBehindSlotsUsed, props.standBehindSlotsTotal),
      description: "Strongest conviction. Not a follow.",
      permission: backingId !== null ? TAKE_BACK : props.canStandBehind,
      isCast: isStandingBehind,
      tone: "conviction",
      onClick: canMutate ? handleStandBehindClick : undefined,
      isPending: isStandBehindPending,
    });
  }
  // §N7 structural-deny: allowed=false AND unlock_hint=null → hidden, not
  // rendered as disabled. Covers self-attest etc.
  const shown = actions.filter((a) => a.permission.allowed || a.permission.unlock_hint !== null);

  // Each note once, and the buttons it belongs to. A hint is the server's
  // sentence; a working button's caption needs its button's name in front,
  // because under the row it no longer sits beneath it.
  const notes: ClusterNote[] = [];
  const noteIdFor = new Map<string, string>();
  for (const action of shown) {
    const hint = action.permission.allowed ? null : action.permission.unlock_hint;
    const usable = action.permission.allowed && action.onClick !== undefined;
    if (hint === null && !usable) continue;
    const name = hint === null ? action.name : null;
    const text = hint ?? action.description;
    let note = notes.find((n) => n.name === name && n.text === text);
    if (note === undefined) {
      note = { id: `${noteId}-${action.key}`, name, text };
      notes.push(note);
    }
    noteIdFor.set(action.key, note.id);
  }

  return (
    // `contents`: the buttons and the notes are items of the header's row,
    // while the group keeps its name. In reading order VOUCH → BACK, one
    // size and one lettering with Share, Watch and Message.
    <section aria-label="Vouch and back" className="contents">
      {shown.map((action) => (
        <ActionButton key={action.key} action={action} describedBy={noteIdFor.get(action.key)} />
      ))}

      {notes.map((note) => (
        <DisabledReason key={note.id} id={note.id}>
          {note.name !== null && (
            <>
              {/* Said by its button already; kept out of the description. */}
              <span className="text-bcc-text" aria-hidden="true">
                {note.name}
              </span>{" "}
            </>
          )}
          {note.text}
        </DisabledReason>
      ))}

      {errorText !== null && (
        <p
          role="alert"
          className="bcc-mono text-[11px] leading-snug tracking-[0.06em] text-bcc-text-error"
        >
          {errorText}
        </p>
      )}

      {askedVouchId !== null && (
        <ConfirmDialog
          title={REVOKE_VOUCH_COPY.title}
          body={REVOKE_VOUCH_COPY.body(props.targetName, targetKind === "user_profile" ? "their" : "its")}
          confirmLabel={REVOKE_VOUCH_COPY.confirm}
          cancelLabel={REVOKE_VOUCH_COPY.cancel}
          retryLabel={REVOKE_VOUCH_COPY.retry}
          errorMessage={revokeError}
          pending={isRevoking(askedVouchId)}
          onConfirm={confirmRevoke}
          onCancel={closeQuestion}
        />
      )}

      <SlotHoldersPicker
        open={picker.open}
        holders={picker.holders}
        slotsTotal={picker.slotsTotal}
        releasingHolderId={picker.releasingId}
        retryingCast={picker.retryingCast}
        error={picker.pickerError}
        errorHolderId={picker.errorHolderId}
        released={picker.released}
        onRelease={handleReleaseAndRetry}
        onRetryCast={() =>
          picker.released !== null && !inPickerFlow.current
            ? castIntoFreePlace(picker.released.holderId)
            : undefined
        }
        onDismiss={handleDismissPicker}
      />
    </section>
  );
}

/**
 * Defensive runtime narrowing for the §J.2
 * `bcc_attestation_bandwidth_exhausted` `error.data` payload.
 * The contract guarantees the shape, but typed error envelopes
 * carry `Record<string, unknown> | null` — we validate the
 * minimum we need (slot_holders array + slot counts) before
 * trusting it. Returns null when the shape is wrong; the cluster
 * falls back to the inline error path in that case.
 */
function parseBandwidthExhaustedData(
  data: Record<string, unknown> | null,
): BandwidthExhaustedData | null {
  if (data === null || typeof data !== "object") {
    return null;
  }
  const holdersRaw = data["slot_holders"];
  if (!Array.isArray(holdersRaw)) {
    return null;
  }
  const slotsTotal = typeof data["slots_total"] === "number"
    ? data["slots_total"]
    : 0;
  const slotsUsed = typeof data["slots_used"] === "number"
    ? data["slots_used"]
    : 0;
  return {
    slot_holders: holdersRaw as SlotHolder[],
    slots_total: slotsTotal,
    slots_used: slotsUsed,
  };
}

type ActionTone = "positive" | "conviction";

interface ClusterAction {
  key: "vouch" | "back";
  /** The action's own word, put before its caption under the row. */
  name: string;
  label: string;
  /** What the action means, shown while it can be used. Reminds operators
   *  that this surface is about TRUST, not "liking". */
  description: string;
  permission: ActionPermission;
  isCast: boolean;
  tone: ActionTone;
  onClick: (() => void) | undefined;
  isPending: boolean;
}

/** A line under the row. `name` is null on a server hint, which names its own action. */
interface ClusterNote {
  id: string;
  name: string | null;
  text: string;
}

function ActionButton({
  action: { label, permission, isCast, tone, onClick, isPending },
  describedBy,
}: {
  action: ClusterAction;
  /** The note under the row that belongs to this button. */
  describedBy: string | undefined;
}) {
  // Cast confirmation flash — when isCast flips from false → true the
  // button briefly pulses. (It is an opacity pulse, not a colour one; the
  // comment used to say "pulses phosphor", which was never true and is
  // doubly wrong now that the cast state is verified.) The label flip
  // alone is a quiet
  // change; the pulse gives the cast moment a confirmation beat so the
  // user feels "yes, that landed." Respects prefers-reduced-motion via
  // the global motion-gate in globals.css.
  const prevIsCast = useRef(isCast);
  const [flashing, setFlashing] = useState(false);
  useEffect(() => {
    if (!prevIsCast.current && isCast) {
      setFlashing(true);
      const t = window.setTimeout(() => setFlashing(false), 600);
      prevIsCast.current = isCast;
      return () => window.clearTimeout(t);
    }
    prevIsCast.current = isCast;
    return undefined;
  }, [isCast]);

  const isEnabled = permission.allowed && onClick !== undefined && !isPending;
  // Locked (not allowed, or nothing to do) takes the gated look. Busy (a
  // request in flight) keeps its tone and dims with BUTTON_LOCKED, as
  // BUTTON_GATED's docblock says: a gated look there flashed "locked" at a
  // viewer who had just pressed it.
  const isLocked = !permission.allowed || onClick === undefined;
  const className = `${buttonClassFor(tone, isCast, isLocked)}${isPending && !isLocked ? ` ${BUTTON_LOCKED}` : ""}`;

  // VOUCH is the page's most likely visitor action when permitted —
  // surface a quiet rail-dot prefix on the label to nudge attention
  // without shouting. Drops once the viewer has cast (no need to
  // re-suggest what they just did) or when the button is disabled.
  const showPrimaryNudge =
    tone === "positive" && isEnabled && !isCast;

  const flashClass = flashing
    ? "motion-safe:animate-pulse motion-safe:[animation-duration:600ms]"
    : "";

  return (
    <button
      type="button"
      disabled={!isEnabled}
      aria-disabled={!isEnabled}
      aria-busy={isPending}
      aria-describedby={describedBy}
      onClick={onClick}
      className={`${className} ${flashClass}`}
    >
      {showPrimaryNudge && (
        // mr-0: `.bcc-btn`'s 8px gap already spaces it from the label;
        // the dot's own 8px margin doubled it.
        <span
          aria-hidden
          className="bcc-rail-dot mr-0"
          style={{ background: "var(--safety)" }}
        />
      )}
      {label}
    </button>
  );
}

// The shared size (button-roles): 44px, 13px label, the roles' lettering and
// padding, as Share, Watch and Message beside them. The tones below add only
// colour and edge.
const BASE_BUTTON_CLASS = BUTTON_SIZE;

/** `.bcc-btn` sets `border: none`; the tones' 1px edge needs its style set too. */
const SOLID_EDGE = "border-solid";

function buttonClassFor(
  tone: ActionTone,
  isCast: boolean,
  isDisabled: boolean,
): string {
  if (isDisabled) {
    // Locked: visible but disabled (§N7), with the unlock_hint under the row
    // carrying the path forward. The shared gated look (button-roles):
    // readable secondary text and a grey fill and solid edge that say "locked", not
    // "empty", at the size the button has when it unlocks. It was muted
    // text on the faint app border, which a signed-out visitor read as
    // three empty grey boxes (credibility audit 2026-12-03, #4). The
    // coordinator's call on 2026-12-03 lifts this control out of E3's
    // "disabled controls stay muted".
    return `${BASE_BUTTON_CLASS} ${BUTTON_GATED}`;
  }
  const base = `${BASE_BUTTON_CLASS} ${SOLID_EDGE}`;
  if (isCast) {
    // Already cast — action remains enabled (the click revokes).
    // Verified border + verified label signal completion: the attestation
    // now exists, which is a verified fact rather than a "live" one.
    //
    // No verified fill behind that label. A verified tint under verified text
    // lifts the background toward the text and costs ~0.9 of contrast — on a
    // dark card it lands at 4.16:1. The hover feedback is a neutral surface
    // wash, which changes the background without closing that gap: the
    // RAISED surface (4.72:1 in dark), as `.bcc-btn-vouch-on:hover` uses.
    // `--bcc-surface-hover` measured 4.44:1 under verified text.
    return `${base} border border-verified/60 text-verified hover:bg-bcc-surface-raised`;
  }
  switch (tone) {
    case "conviction":
      // Backing — strongest visual weight per heuristic #5, BUT
      // (Sprint 4 cohesion subtraction) without the safety-orange
      // tint. The crypto-native subconscious-reading audit flagged
      // safety-orange + "N OF M" allocation as pattern-matching to
      // staking / locked-capital UX. The intentional-scarcity
      // surfacing stays via the N OF M label; the financial visual
      // is what was screaming.
      //
      // The border was `phosphor/70`, borrowing a colour that now means
      // something specific elsewhere. Its accompanying text is neutral
      // (`text-bcc-text`), so the border follows that same token: weight
      // comes from a full-strength neutral edge, not from a hue. NOTE the
      // absence of an alpha modifier — `bcc-text` is declared as a bare
      // `var()`, so `border-bcc-text/70` would emit no rule at all.
      //
      // This stays distinct from the cast state above, which is verified
      // border + verified tint + verified text.
      return `${base} border border-bcc-text text-bcc-text hover:border-bcc-text hover:shadow-[inset_0_0_0_1px_var(--bcc-text)]`;
    case "positive":
    default:
      // Vouch — primary positive action. Always available to
      // eligible viewers.
      return `${base} border border-bcc-border-strong text-bcc-text hover:border-bcc-text hover:shadow-[inset_0_0_0_1px_var(--bcc-text)]`;
  }
}

/**
 * Branch on error.code per the §γ error-contract rule. For the tier-
 * gate error, the server supplies the aspirational unlock_hint
 * verbatim in error.data.unlock_hint — emit it instead of the
 * code-map fallback so the FE stays single-source-of-truth for tone.
 *
 * `pageTargetCast`: a CAST against a page target (validator / project /
 * creator) that 404s means the page has no claimed operator to attest
 * to, so `bcc_not_found` gets the unclaimed-page line. Revokes and member
 * targets keep "We couldn't find that vouch." — there the missing thing
 * really is the attestation row.
 *
 * `kind` picks the words (F-264): this one map serves VOUCH and BACK, so a
 * Back failure says "back" / "backing" (ATTESTATION_COPY's noun) and a
 * Vouch failure says "vouch" (F-579's word). Unknown kind → "vouch", the
 * genus term (the Vouches tab lists both). "attestation" stays in code
 * names only.
 */
const ATTESTATION_WORDS: Record<
  AttestationKind,
  { noun: string; plural: string; verb: string; verbFor: string; gerund: string }
> = {
  vouch: { noun: "vouch", plural: "vouches", verb: "vouch", verbFor: "vouch for", gerund: "vouching" },
  stand_behind: {
    noun: ATTESTATION_COPY.backing_noun.toLowerCase(),
    plural: `${ATTESTATION_COPY.backing_noun.toLowerCase()}s`,
    verb: "back",
    verbFor: "back",
    gerund: ATTESTATION_COPY.backing_noun.toLowerCase(),
  },
};

function humanizeAttestationError(
  err: BccApiError,
  {
    pageTargetCast,
    kind,
    fallback,
  }: { pageTargetCast: boolean; kind?: AttestationKind | undefined; fallback?: string } = {
    pageTargetCast: false,
  },
): string {
  const w = ATTESTATION_WORDS[kind ?? "vouch"];
  if (err.code === "bcc_attestation_ineligible") {
    const data = err.data;
    if (data !== null && typeof data === "object" && !Array.isArray(data)) {
      const hint = (data as Record<string, unknown>)["unlock_hint"];
      if (typeof hint === "string" && hint !== "") {
        return hint;
      }
    }
  }
  return humanizeCode(
    err,
    {
      bcc_unauthorized: `Sign in to ${w.verb}.`,
      bcc_rate_limited: "Too many actions just now. Wait a moment.",
      bcc_invalid_request: `We couldn't record that ${w.noun}.`,
      bcc_attestation_self: `You can't ${w.verbFor} yourself.`,
      bcc_attestation_bandwidth_exhausted:
        "You're at your Backing limit. Revoke one to free a slot.",
      bcc_attestation_fraud_blocked:
        `Your account is temporarily restricted from ${w.gerund}.`,
      bcc_attestation_revoked: `That ${w.noun} was already revoked.`,
      bcc_not_found: pageTargetCast
        ? ATTESTATION_COPY.unclaimed_page_target
        : `We couldn't find that ${w.noun}.`,
      bcc_forbidden: `You can only change your own ${w.plural}.`,
    },
    fallback ?? `Couldn't update your ${w.noun}. Try again.`,
  );
}
