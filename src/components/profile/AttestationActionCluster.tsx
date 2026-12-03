"use client";

/**
 * AttestationActionCluster — the three primary Layer-1 actions per
 * §J.6: Vouch / Back / Report. The load-bearing interaction
 * surface for the Trust Attestation Layer.
 *
 * Vouch + Backing toggle cast / revoke based on
 * `viewer_attestation`. Report is the SOLE negative action here — it
 * opens the moderation modal (POST /report-user) on person surfaces.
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
 *     surface the unlock path as an inline subtitle, not a tooltip.
 *   - #8: the action label IS the explanation. The cluster does NOT
 *     add subtitles, hover copy, or onboarding hints — those would
 *     violate the heuristic. The only secondary copy is the inline
 *     unlock_hint on disabled buttons.
 *
 * §N7 visibility rule: every gated action renders disabled with
 * inline unlock_hint UNLESS it's structurally impossible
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

import dynamic from "next/dynamic";
import { useEffect, useId, useRef, useState } from "react";

import { SlotHoldersPicker } from "@/components/profile/SlotHoldersPicker";
import { BUTTON_GATED, BUTTON_LOCKED } from "@/components/ui/button-roles";
import { DisabledReason } from "@/components/ui/DisabledReason";

// Code-split — the report dialog only mounts behind the REPORT click,
// so its chunk stays out of the profile bundle until then.
const ReportMemberModal = dynamic(
  () =>
    import("@/components/profile/ReportMemberModal").then(
      (m) => m.ReportMemberModal
    ),
  { ssr: false }
);
import {
  useCastAttestation,
  useRevokeAttestation,
} from "@/hooks/useAttestations";
import { humanizeCode } from "@/lib/api/errors";
import { ATTESTATION_COPY, formatBackLabel } from "@/lib/copy/trust-layer";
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
  /**
   * Server-resolved permissions per §J.6 / §N7. Undefined → backend
   * hasn't shipped this gate yet, action is hidden. Defined →
   * renders enabled when allowed, disabled with inline unlock_hint
   * when not. Explicit `| undefined` per the project's
   * `exactOptionalPropertyTypes` tsconfig setting.
   */
  canVouch?: ActionPermission | undefined;
  canStandBehind?: ActionPermission | undefined;
  canReport?: ActionPermission | undefined;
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
  /** Latest error in the picker flow (revoke OR retry-cast). */
  pickerError: BccApiError | null;
}

const INITIAL_PICKER: PickerState = {
  open: false,
  holders: [],
  slotsTotal: 0,
  pendingCast: null,
  releasingId: null,
  retryingCast: false,
  pickerError: null,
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

  // REPORT wires to POST /report-user, which targets a MEMBER. Only
  // user_profile surfaces can report (the endpoint takes a
  // reported_user_id); on entity-card surfaces the REPORT scaffold stays
  // un-clickable — there is no entity-report endpoint.
  const canReportMember = canMutate && targetKind === "user_profile";

  const [errorText, setErrorText] = useState<string | null>(null);
  const [picker, setPicker] = useState<PickerState>(INITIAL_PICKER);
  const [reportOpen, setReportOpen] = useState(false);

  // Ref-flag the picker-driven release + retry-cast flow so the
  // global mutation onError handlers don't double-handle errors
  // that the picker's try/catch is already surfacing. Read on the
  // same tick as the callback fires; never persists across renders.
  const inPickerFlow = useRef(false);

  const castMutation = useCastAttestation({
    onSuccess: () => {
      if (inPickerFlow.current) {
        // Retry-cast succeeded inside picker — close the dialog
        // quietly. The cluster's own viewer_attestation prop will
        // re-flow via the broad invalidate that useCastAttestation
        // already triggers on `status === "created"`.
        inPickerFlow.current = false;
        setPicker(INITIAL_PICKER);
        setErrorText(null);
        return;
      }
      setErrorText(null);
    },
    onError: (err) => {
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
        castMutation.variables?.kind === "stand_behind";
      if (isBandwidthExhausted) {
        const data = parseBandwidthExhaustedData(err.data);
        const pending = castMutation.variables ?? null;
        if (data !== null && pending !== null) {
          setPicker({
            open: true,
            holders: data.slot_holders,
            slotsTotal: data.slots_total,
            pendingCast: pending,
            releasingId: null,
            retryingCast: false,
            pickerError: null,
          });
          setErrorText(null);
          return;
        }
      }
      setErrorText(
        humanizeAttestationError(err, {
          pageTargetCast: targetKind !== undefined && targetKind !== "user_profile",
          kind: castMutation.variables?.kind,
        }),
      );
    },
  });
  const revokeMutation = useRevokeAttestation({
    onSuccess: () => {
      if (!inPickerFlow.current) {
        setErrorText(null);
      }
    },
    onError: (err) => {
      if (inPickerFlow.current) {
        return;
      }
      const revokedId = revokeMutation.variables;
      const kind: AttestationKind | undefined =
        revokedId !== undefined && revokedId === props.viewerAttestation?.stand_behind?.id
          ? "stand_behind"
          : revokedId !== undefined && revokedId === props.viewerAttestation?.vouch?.id
            ? "vouch"
            : undefined;
      setErrorText(humanizeAttestationError(err, { pageTargetCast: false, kind }));
    },
  });

  const handleReleaseAndRetry = async (holderId: number) => {
    if (picker.pendingCast === null) {
      return;
    }
    const pendingCast = picker.pendingCast;
    setPicker((s) => ({
      ...s,
      releasingId: holderId,
      retryingCast: false,
      pickerError: null,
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
      }));
      return;
    }
    setPicker((s) => ({ ...s, retryingCast: true }));
    try {
      await castMutation.mutateAsync(pendingCast);
      // castMutation.onSuccess closes the picker.
    } catch (err) {
      inPickerFlow.current = false;
      setPicker((s) => ({
        ...s,
        retryingCast: false,
        pickerError: err as BccApiError,
      }));
    }
  };

  const handleDismissPicker = () => {
    inPickerFlow.current = false;
    setPicker(INITIAL_PICKER);
  };

  const handleVouchClick = () => {
    if (!canMutate || !targetKind || !targetId) return;
    setErrorText(null);
    if (hasVouched && props.viewerAttestation?.vouch?.id != null) {
      revokeMutation.mutate(props.viewerAttestation.vouch.id);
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
    if (isStandingBehind && props.viewerAttestation?.stand_behind?.id != null) {
      revokeMutation.mutate(props.viewerAttestation.stand_behind.id);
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
    props.canVouch !== undefined ||
    props.canStandBehind !== undefined ||
    props.canReport !== undefined;
  if (!hasAnyPermission) {
    return null;
  }

  // Backing cast pending = vouch button stays interactive (they
  // are independent kinds); same for revoke. Each tracks its own
  // kind by looking at the mutation variables.
  const isVouchPending =
    (castMutation.isPending && castMutation.variables?.kind === "vouch") ||
    (revokeMutation.isPending &&
      revokeMutation.variables === props.viewerAttestation?.vouch?.id);
  const isStandBehindPending =
    (castMutation.isPending &&
      castMutation.variables?.kind === "stand_behind") ||
    (revokeMutation.isPending &&
      revokeMutation.variables ===
        props.viewerAttestation?.stand_behind?.id);

  return (
    <section
      aria-label="Vouch, back and report"
      className="grid grid-cols-1 justify-items-start gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"
    >
      {/* §J trust-not-adversarial weighting (per 2026-05-13 UX review):
          VOUCH + BACK occupy the 2fr left column at peer prominence;
          REPORT occupies the 1fr right column at quieter weight. The visual
          hierarchy reads "trust signals are the headline, the moderation
          path is the quiet right channel." Mobile collapses to a single
          column with reading order: VOUCH → BACK → REPORT — the
          trust buttons stack above the moderation action so the hierarchy
          survives the reflow.
          VOUCH and BACK share one wrapper in the left column: placed by DOM
          order alone, BACK fell into the narrow right column and REPORT
          wrapped under VOUCH (member header review, 2026-12-03). */}
      {(props.canVouch !== undefined || props.canStandBehind !== undefined) && (
        <div className="flex w-full flex-col gap-2">
          {props.canVouch !== undefined && (
            <ActionButton
              label={
                isVouchPending
                  ? hasVouched
                    ? "REVOKING…"
                    : "VOUCHING…"
                  : hasVouched
                    ? "VOUCHED"
                    : "VOUCH"
              }
              description="Trust signal. Not a like."
              permission={props.canVouch}
              isCast={hasVouched}
              tone="positive"
              size="primary"
              onClick={canMutate ? handleVouchClick : undefined}
              isPending={isVouchPending}
            />
          )}

          {props.canStandBehind !== undefined && (
            <ActionButton
              label={
                isStandBehindPending
                  ? isStandingBehind
                    ? "REVOKING…"
                    : ATTESTATION_COPY.backing_pending
                  : isStandingBehind
                    ? ATTESTATION_COPY.backing_active
                    : formatBackLabel(
                        props.standBehindSlotsUsed,
                        props.standBehindSlotsTotal,
                      )
              }
              description="Strongest conviction. Not a follow."
              permission={props.canStandBehind}
              isCast={isStandingBehind}
              tone="conviction"
              size="primary"
              onClick={canMutate ? handleStandBehindClick : undefined}
              isPending={isStandBehindPending}
            />
          )}
        </div>
      )}

      {props.canReport !== undefined && (
        <ActionButton
          label="REPORT"
          description="Moderation flag. Not disagreement."
          permission={props.canReport}
          isCast={false}
          tone="utility"
          size="secondary"
          onClick={canReportMember ? () => setReportOpen(true) : undefined}
          isPending={false}
        />
      )}

      {errorText !== null && (
        <p
          role="alert"
          className="bcc-mono pl-1 text-[11px] tracking-[0.14em] text-bcc-text-error"
        >
          {errorText}
        </p>
      )}

      <SlotHoldersPicker
        open={picker.open}
        holders={picker.holders}
        slotsTotal={picker.slotsTotal}
        releasingHolderId={picker.releasingId}
        retryingCast={picker.retryingCast}
        error={picker.pickerError}
        onRelease={handleReleaseAndRetry}
        onDismiss={handleDismissPicker}
      />

      {reportOpen && targetId !== undefined && (
        <ReportMemberModal
          reportedUserId={targetId}
          onClose={() => setReportOpen(false)}
        />
      )}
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

type ActionTone = "positive" | "conviction" | "utility";

type ActionSize = "primary" | "secondary";

function ActionButton({
  label,
  description,
  permission,
  isCast,
  tone,
  size,
  onClick,
  isPending,
}: {
  label: string;
  /** Action-intent copy rendered as a visible 2-line mono caption
   *  beneath the button. Reminds operators that this surface is about
   *  TRUST, not "liking" — short tight copy ("Trust signal. Not a like.")
   *  reads in the brutalist voice without requiring hover. */
  description?: string;
  permission: ActionPermission;
  isCast: boolean;
  tone: ActionTone;
  /** "primary" → larger padding + label; "secondary" → quieter weight.
   *  Drives the visual hierarchy between trust signals (vouch / stand
   *  behind) and adversarial paths (dispute / report) per the §J review. */
  size: ActionSize;
  onClick?: (() => void) | undefined;
  isPending: boolean;
}) {
  // Cast confirmation flash — when isCast flips from false → true the
  // button briefly pulses. (It is an opacity pulse, not a colour one; the
  // comment used to say "pulses phosphor", which was never true and is
  // doubly wrong now that the cast state is verified.) The label flip
  // alone is a quiet
  // change; the pulse gives the cast moment a confirmation beat so the
  // user feels "yes, that landed." Respects prefers-reduced-motion via
  // the global motion-gate in globals.css.
  //
  // Hooks run before the §N7 structural-deny early return so React's
  // rules-of-hooks ordering invariant holds across renders.
  const prevIsCast = useRef(isCast);
  // Ties the locked button to its visible reason for assistive tech.
  const reasonId = useId();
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

  // §N7 structural-deny: allowed=false AND unlock_hint=null →
  // hidden, not rendered as disabled. Covers self-attest etc.
  const isStructuralDeny =
    !permission.allowed && permission.unlock_hint === null;
  if (isStructuralDeny) {
    return null;
  }

  const isEnabled = permission.allowed && onClick !== undefined && !isPending;
  // Locked (not allowed, or nothing to do) takes the gated look. Busy (a
  // request in flight) keeps its tone and dims with BUTTON_LOCKED, as
  // BUTTON_GATED's docblock says: a gated look there flashed "locked" at a
  // viewer who had just pressed it.
  const isLocked = !permission.allowed || onClick === undefined;
  const className = `${buttonClassFor(tone, isCast, isLocked, size)}${isPending && !isLocked ? ` ${BUTTON_LOCKED}` : ""}`;

  // Description renders ONLY when the button is enabled — on disabled
  // states the unlock_hint is the operator-actionable copy, and stacking
  // two mono lines under each button doubled the caption density without
  // adding signal (per the 2026-05-13 UX review).
  const showDescription =
    isEnabled && description !== undefined && description !== "";
  const showUnlockHint =
    !permission.allowed && permission.unlock_hint !== null;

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
    <div className="flex w-full max-w-[320px] flex-col gap-1">
      <button
        type="button"
        disabled={!isEnabled}
        aria-disabled={!isEnabled}
        aria-busy={isPending}
        aria-describedby={showUnlockHint ? reasonId : undefined}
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
      {showDescription && (
        <p
          className="bcc-mono pl-1 leading-snug text-bcc-text-secondary"
          style={{ fontSize: "10px", letterSpacing: "0.14em" }}
        >
          {description}
        </p>
      )}
      {showUnlockHint && (
        // Guidance, not a warning: the shared visible reason (F-321), linked
        // to the button by aria-describedby. Was a hand-styled safety-orange
        // line that read as an error (credibility audit 2026-12-03, #4).
        <DisabledReason id={reasonId}>{permission.unlock_hint}</DisabledReason>
      )}
    </div>
  );
}

// The shared button (UI audit A9 phase 1b): `.bcc-btn`'s corners, stencil
// label and motion, like the Hall controls, Message and the claim CTA
// beside it, filling its grid column. It was a square mono box with its own
// hover (a safety-orange offset shadow and a letter-spacing pop), so the
// cluster read as a different system from every other button on the page.
// Every size is a 44px box (B-10).
const BASE_BUTTON_CLASS = "bcc-btn min-h-[44px] w-full tracking-[0.2em]";

/** Size drives padding + label-size weight per the §J trust-not-adversarial
 *  hierarchy: "primary" tones (vouch / back) take `.bcc-btn`'s 13px label,
 *  as the roles do; "secondary" tones (report) stay quieter at 11px and sit
 *  in the right column of the 2fr/1fr grid. */
const SIZE_CLASS: Record<ActionSize, string> = {
  primary: "px-5",
  secondary: "px-4 text-[11px]",
};

/** `.bcc-btn` sets `border: none`; the tones' 1px edge needs its style set too. */
const SOLID_EDGE = "border-solid";

function buttonClassFor(
  tone: ActionTone,
  isCast: boolean,
  isDisabled: boolean,
  size: ActionSize,
): string {
  const sizeClass = SIZE_CLASS[size];
  if (isDisabled) {
    // Locked: visible but disabled (§N7), with the unlock_hint below
    // carrying the path forward. The shared gated look (button-roles):
    // readable secondary text and a dashed edge that says "locked", not
    // "empty", at the size the button has when it unlocks. It was muted
    // text on the faint app border, which a signed-out visitor read as
    // three empty grey boxes (credibility audit 2026-12-03, #4). The
    // coordinator's call on 2026-12-03 lifts this control out of E3's
    // "disabled controls stay muted".
    return `${BASE_BUTTON_CLASS} ${sizeClass} ${BUTTON_GATED}`;
  }
  const base = `${BASE_BUTTON_CLASS} ${sizeClass} ${SOLID_EDGE}`;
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
      return `${base} border border-bcc-text bg-bcc-surface-hover text-bcc-text hover:bg-bcc-surface-active`;
    case "utility":
      // Report — least prominent. Functional moderation surface,
      // not a primary trust signal.
      return `${base} border border-bcc-border text-bcc-text-secondary hover:bg-bcc-surface-hover`;
    case "positive":
    default:
      // Vouch — primary positive action. Always available to
      // eligible viewers.
      return `${base} border border-bcc-border bg-bcc-surface-hover text-bcc-text hover:bg-bcc-surface-active`;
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
  { pageTargetCast, kind }: { pageTargetCast: boolean; kind?: AttestationKind | undefined } = {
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
    `Couldn't update your ${w.noun}. Try again.`,
  );
}
