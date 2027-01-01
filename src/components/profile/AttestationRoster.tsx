"use client";

/**
 * AttestationRoster — §J.6 attestation roster surface. THE primary
 * content of an entity card per the constitution: "who has vouched,
 * who is backing." Evidence of backing — NOT a leaderboard,
 * NOT a prestige wall.
 *
 * Slice D status (2026-05-13): READ live. Endpoint
 * (`GET /entities/:target_kind/:target_id/attestations`) shipped end-
 * to-end; the component renders real roster rows. V1 baselines on
 * every row (`is_dormant: false`, `reliability_standing:
 * "newly_active"`, `badges: []`) are contract-stable — Slice E
 * activates the real values without breaking this surface.
 *
 * Design constraints (Phillip's note: the roster should feel like
 * EVIDENCE of backing, not a leaderboard / prestige wall):
 *
 *   - **Equal row treatment regardless of attestor standing.**
 *     Highly-Reliable attestor rows have the same visual weight
 *     as Newly-Active attestor rows. The Reliability Standing
 *     badge is a small inline marker, not a row-level styling
 *     treatment. No "VIP row" or "highlighted top tier" treatment.
 *   - **No reputation_score on rows.** The contract carries it but
 *     surfacing per-attestor scores on the roster would tier
 *     attestors visually and create caste hierarchy. We render
 *     identity + standing badge + date + (optional) note. That's
 *     enough to read who backed and when.
 *   - **No badge saturation.** Per row, only the Reliability
 *     Standing badge surfaces (one of three positive states).
 *     Other attestor badges (e.g. `early_read`) are NOT surfaced on
 *     roster rows — the `is_pre_consensus_pick` per-row marker
 *     already captures the relevant signal for that attestation.
 *   - **Pre-consensus marker is subtle, not celebratory.** A small
 *     phosphor-tinted "EARLY READ" mark next to the row, not a
 *     glowing badge.
 *   - **Dormancy dimming.** §J.1 long-term graph health: when
 *     `attestor.is_dormant`, the row opacity reduces and an
 *     "INACTIVE" marker appears. Subtle, not punishing — the
 *     attestation still counts; it just signals to the reader that
 *     the attestor isn't currently active on the platform.
 *   - **Revoked rows hidden behind toggle.** Per §J.7 edge-case
 *     heuristic: revocations are NOT hidden from the record. The
 *     toggle preserves "no hiding the past" while keeping the
 *     active roster clean by default.
 *
 * §A2 server-rendering: every piece of attestor data comes from
 * the server-supplied view-model. The kind label ("VOUCHED" /
 * "BACKED") and date formatting are presentation only.
 *
 * §J.4.1 synthesis invisibility: weights (`weight_at_time`,
 * `decayed_weight`) are server-side only and do NOT appear in this
 * component's API shape. The roster receives a server-sorted order
 * and renders it; the FE never sees or surfaces the underlying
 * weights.
 *
 * §J.3.2 asymmetric display: only positive Reliability Standing
 * badges render. Attestors without a public standing badge render
 * without one — never with a negative-standing marker.
 *
 * Empty-state copy is load-bearing per risk-assessment §2.9 — the
 * primary mitigation for the "no vouch = bad" interpretation drift
 * is the editorial copy on profiles/cards with zero attestations.
 * Heuristic #9 elevated to risk-mitigation status.
 */

import { Suspense, use } from "react";

import { Avatar } from "@/components/identity/Avatar";
import {
  ENDORSEMENTS_LOAD_FAILED_COPY,
  ENDORSEMENTS_UNAVAILABLE_COPY,
} from "@/components/profile/EndorsementsGivenView";
import {
  ProfilePrivateNotice,
  ProfileReadFailure,
  type PrivateNoticeCopy,
} from "@/components/profile/ProfilePrivateNotice";
import { RELIABILITY_LABEL } from "@/components/reliability/ReliabilityStandingBadge";
import { PanelTitle } from "@/components/ui/PanelParts";
import { SeedFailOpen } from "@/components/ui/SeedFailOpen";
import { PROFILE_ROSTER_PARAMS } from "@/lib/api/attestations-endpoints";
import { humanizeCode, isProfilePrivate } from "@/lib/api/errors";
import type { RosterSeed } from "@/hooks/useAttestationRoster";
import { useAttestationRoster } from "@/hooks/useAttestationRoster";
import type {
  AttestationRosterItem,
  AttestationTargetKind,
} from "@/lib/api/types";
import { ATTESTATION_COPY } from "@/lib/copy/trust-layer";
import { formatRelativeTime } from "@/lib/format";

/**
 * v1.168 (bcc-trust #720): a member's received vouches answer to their
 * profile. One the viewer may not open answers 403 `bcc_forbidden` +
 * `profile_private` — shown as the calm private state, never as the empty
 * invitation (which would claim nobody has vouched). Page targets never
 * send it.
 */
const VOUCHES_HIDDEN_COPY: PrivateNoticeCopy = {
  heading: "Vouches are hidden.",
  detail: "This member keeps their profile out of view, and who vouches for them with it.",
};

interface AttestationRosterProps {
  /**
   * Roster rows from `GET /entities/.../attestations`. Server-side
   * sorted (typically by decayed_weight desc per §J.4). When
   * provided, overrides the hook fetch — the component renders
   * this array verbatim (the SSR + admin-preview path).
   */
  items?: AttestationRosterItem[] | undefined;
  /**
   * §J.4 target taxonomy. When `items` is not explicitly provided,
   * the component self-fetches via `useAttestationRoster` using
   * these two props.
   */
  targetKind?: AttestationTargetKind | undefined;
  targetId?: number | undefined;
  /**
   * Empty-state copy — varies by target_kind. Per heuristic #9
   * and risk-assessment §2.9, the empty state is an invitation,
   * not a void. The page passes target-specific copy.
   */
  emptyState: { body: string };
  /**
   * The visitors' copy of the first page, seeded into React Query so a
   * crawler sees real rows instead of the empty state. A signed-in member
   * gets one only through `member-roster-seed`.
   */
  seed?: RosterSeed | undefined;
}

/** A seed the page waited for, or a promise it did not wait for. */
export type StreamedRosterSeed = RosterSeed | Promise<RosterSeed | undefined>;

/**
 * The roster from a seed that may still be on its way: the usual loading box
 * until it arrives. A seed that resolves to nothing or rejects leaves the
 * roster reading in the browser, as with no seed.
 */
export function StreamedAttestationRoster({
  seed,
  ...roster
}: Omit<AttestationRosterProps, "items" | "seed"> & { seed?: StreamedRosterSeed | undefined }) {
  return (
    <SeedFailOpen fallback={<AttestationRoster {...roster} />}>
      <Suspense fallback={<EmptyState />}>
        <ArrivedRoster {...roster} seed={seed} />
      </Suspense>
    </SeedFailOpen>
  );
}

function ArrivedRoster({
  seed,
  ...roster
}: Omit<AttestationRosterProps, "items" | "seed"> & { seed: StreamedRosterSeed | undefined }) {
  return <AttestationRoster {...roster} seed={seed !== undefined && "then" in seed ? use(seed) : seed} />;
}

export function AttestationRoster({
  items,
  targetKind,
  targetId,
  emptyState,
  seed,
}: AttestationRosterProps) {
  // Hook fires only when items are NOT explicitly provided AND we
  // have a target. include_revoked=true so the "SHOW REVOKED" toggle
  // below has rows to reveal without a follow-up request.
  const shouldFetch = items === undefined;
  const { data, error, isLoading, retry } = useAttestationRoster(
    shouldFetch ? targetKind : undefined,
    shouldFetch ? targetId : undefined,
    PROFILE_ROSTER_PARAMS,
    seed,
  );

  // The member's profile closed to this viewer, including on a refetch of
  // rows already shown (their setting changed): stop showing the roster.
  if (shouldFetch && isProfilePrivate(error)) {
    return <ProfilePrivateNotice copy={VOUCHES_HIDDEN_COPY} />;
  }

  const effectiveItems: AttestationRosterItem[] | undefined =
    items ?? data?.items;

  // A failed read is not "no backers": with nothing to show, the failure
  // renders with a Retry, never the empty invitation, which would claim
  // nobody has vouched. Rows from an earlier read stay through a failed
  // refresh. The same rule as the Vouches-given tab (F-421).
  if (shouldFetch && error !== null && (effectiveItems?.length ?? 0) === 0) {
    return (
      <ProfileReadFailure
        error={error}
        privateCopy={VOUCHES_HIDDEN_COPY}
        message={humanizeCode(
          error,
          { bcc_unavailable: ENDORSEMENTS_UNAVAILABLE_COPY },
          ENDORSEMENTS_LOAD_FAILED_COPY,
        )}
        onRetry={retry}
      />
    );
  }

  // Until the first read answers, the empty state's box with no words: its
  // line says nobody has vouched, which isn't known yet. No spinner, so the
  // surface goes from quiet to filled without flicker.
  if (shouldFetch && isLoading) {
    return <EmptyState />;
  }

  if (effectiveItems === undefined || effectiveItems.length === 0) {
    return <EmptyState body={emptyState.body} />;
  }

  const active = effectiveItems.filter((item) => item.revoked_at === null);
  const revoked = effectiveItems.filter((item) => item.revoked_at !== null);

  // Even with rows, an "active-empty + revoked-only" surface gets the
  // empty-state treatment for the primary list. Revoked stays behind
  // the toggle — Phillip's "no hiding the past" preserved, but
  // not in the foreground when there's nothing currently active.
  if (active.length === 0 && revoked.length > 0) {
    return (
      <section aria-label="Attestation roster" className="flex flex-col">
        <EmptyState body={emptyState.body} />
        <RevokedSection revoked={revoked} />
      </section>
    );
  }

  return (
    <section aria-label="Attestation roster" className="flex flex-col">
      <ul className="flex flex-col">
        {active.map((item) => (
          <RosterRow key={item.id} item={item} />
        ))}
      </ul>
      {revoked.length > 0 && <RevokedSection revoked={revoked} />}
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Empty state — designed per heuristic #9 + risk-assessment §2.9.
// "Absence of attestation is not a negative signal" lives at the
// editorial-copy level; the page passes the right target-specific
// invitation. NEVER renders "0 attestations" or a numeric zero.
// ─────────────────────────────────────────────────────────────────────

function EmptyState({ body }: { body?: string }) {
  return (
    // The panel every other tab's empty state has (PanelParts). It was a
    // dashed box with an italic line, the one of its kind on the page.
    <article className="bcc-panel" aria-busy={body === undefined}>
      <PanelTitle>{ATTESTATION_COPY.supporters_tab}</PanelTitle>
      <p className="py-8 text-center font-serif text-bcc-text-secondary">{body ?? "\u00a0"}</p>
    </article>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Roster row — equal visual treatment regardless of attestor standing.
// No row-level styling tied to tier or reliability. The Reliability
// Standing badge is a small inline marker; nothing else creates
// visual hierarchy between rows.
// ─────────────────────────────────────────────────────────────────────

function RosterRow({ item }: { item: AttestationRosterItem }) {
  const isDormant = item.attestor.is_dormant ?? false;
  const isRevoked = item.revoked_at !== null;
  // Revoked dims more than dormant — revocation is a stronger "no
  // longer active" signal. Both stay visible (no hiding the past
  // per §J.7 edge-case heuristic). Only the picture fades: a faded name,
  // date or note is too pale to read, and INACTIVE / REVOKED say it in words.
  const pictureToneClass = isRevoked
    ? "opacity-40"
    : isDormant
      ? "opacity-50"
      : "";

  const reliabilityLabel =
    item.attestor.reliability_standing !== null
      ? RELIABILITY_LABEL[item.attestor.reliability_standing] ?? null
      : null;

  /** Same split ReliabilityStandingBadge uses — see its comment for why. */
  const isEarnedStanding =
    item.attestor.reliability_standing === "highly_reliable" ||
    item.attestor.reliability_standing === "consistent";

  const kindLabel =
    item.kind === "vouch" ? "VOUCHED" : ATTESTATION_COPY.backed_badge;

  return (
    <li
      className={`flex items-start gap-3 border-b border-bcc-border py-3 last:border-b-0`}
    >
      <Avatar
        avatarUrl={item.attestor.avatar_url}
        handle={item.attestor.handle}
        displayName={item.attestor.display_name}
        size="md"
        variant="rounded"
        className={pictureToneClass}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="bcc-mono text-bcc-text">
            @{item.attestor.handle}
          </span>
          <span className="font-serif text-bcc-text-secondary">
            {item.attestor.display_name}
          </span>
          {reliabilityLabel !== null && (
            // Asymmetric on purpose, matching ReliabilityStandingBadge: the
            // two EARNED standings read as achievements, while `newly_active`
            // is the start of the curve, not a downgrade — and not an
            // achievement. Painting all three the same colour (as the old
            // phosphor treatment did) promoted "NEWLY ACTIVE" to a status it
            // has not earned.
            <span
              className={`bcc-mono text-[10px] tracking-[0.18em] ${
                isEarnedStanding ? "text-verified" : "text-bcc-text-secondary"
              }`}
            >
              {reliabilityLabel.toUpperCase()}
            </span>
          )}
          {isDormant && (
            <span className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary">
              INACTIVE
            </span>
          )}
        </div>
        <div className="bcc-mono flex flex-wrap items-baseline gap-x-3 text-[11px] text-bcc-text-secondary">
          <span>{isRevoked ? `REVOKED · ${kindLabel}` : kindLabel}</span>
          <span>·</span>
          <time dateTime={item.created_at}>
            {formatRelativeTime(item.created_at)}
          </time>
          {item.is_pre_consensus_pick && !isRevoked && (
            <>
              <span>·</span>
              {/* An earned fact about THIS attestation — they called it before
                  consensus did. That is a verification, not a "live" state. */}
              <span className="text-verified">EARLY READ</span>
            </>
          )}
        </div>
        {item.context_note !== null && item.context_note !== "" && (
          <p className="mt-1 font-serif text-bcc-text italic">
            &ldquo;{item.context_note}&rdquo;
          </p>
        )}
      </div>
    </li>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Revoked section — hidden behind a toggle by default per §J.7
// edge-case heuristic. Preserves "no hiding the past" while keeping
// the active roster clean. Revoked rows show a dimmed picture when revealed
// — the attestation is part of the historical record, not erased.
// ─────────────────────────────────────────────────────────────────────

function RevokedSection({ revoked }: { revoked: AttestationRosterItem[] }) {
  return (
    <details className="mt-4 border-t border-dashed border-bcc-border pt-3">
      <summary className="bcc-mono cursor-pointer text-[11px] tracking-[0.18em] text-bcc-text-secondary hover:text-bcc-text">
        SHOW REVOKED ({revoked.length})
      </summary>
      <ul className="mt-2 flex flex-col">
        {revoked.map((item) => (
          <RosterRow key={item.id} item={item} />
        ))}
      </ul>
    </details>
  );
}