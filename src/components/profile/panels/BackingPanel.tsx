"use client";

/**
 * BackingPanel — §J.6 trust-graph view, two sub-tabs:
 *
 *   - RECEIVED — the AttestationRoster: who vouched for / backed this
 *     operator. The constitutional "who supports this operator" surface;
 *     the panel default.
 *   - GIVEN    — what THIS operator has endorsed. The inverse direction.
 *     Distinct read endpoint (`GET /users/:handle/endorsements`); same
 *     anti-leaderboard row treatment as the AttestationRoster (no
 *     reputation_score per row, equal visual weight, server-rendered
 *     display strings only).
 *
 * Sub-tab state is local (not URL-synced) — the trust-graph deep-link
 * lives on the parent SUPPORTERS tab (`?tab=backing`, key unchanged per
 * contract v1.56); sub-tab is a within-panel toggle.
 *
 * Empty-state copy on Received branches on reputation per the earlier
 * UX review: for high-reputation operators (score ≥ 50) the "no
 * supporters yet" phrasing contradicts visible trust data; we swap
 * to an aspirational frame inviting the viewer to be first. The Given
 * empty state is observational ("hasn't endorsed any pages yet") —
 * absence is not framed as a negative signal per §J risk-mitigation §2.9.
 *
 * A signed-out visitor's Received roster can come from the server
 * (`rosterSeed`): a promise the page started without waiting for it, read
 * here with `use()` inside the roster's own Suspense, which shows the
 * roster's usual loading box until the seed arrives (at most the deadline,
 * `SEED_DEADLINE_MS`). A seed that resolves to nothing or rejects leaves the
 * roster reading in the browser, as with no seed.
 */

import { Suspense, use, useState } from "react";

import { AttestationRoster, AttestationRosterLoading } from "@/components/profile/AttestationRoster";
import type { RosterSeed } from "@/hooks/useAttestationRoster";
import { EndorsementsGivenView } from "@/components/profile/EndorsementsGivenView";
import { SeedFailOpen } from "@/components/ui/SeedFailOpen";

type SubTab = "received" | "given";

export interface BackingPanelProps {
  /** Handle for the GIVEN sub-tab fetch (per-handle public read). */
  handle: string;
  /** Target user_id for the RECEIVED sub-tab attestation-roster fetch. */
  targetUserId: number;
  /** Reputation score (resolved on the profile) — drives the
   *  Received empty-state copy branch. */
  reputationScore: number;
  /** The viewer is this member, so the empty line speaks to them. */
  isOwner?: boolean | undefined;
  /** Anonymous SSR seed for the Received roster: a promise the page did
   *  not wait for, resolving to `undefined` when it has none. */
  rosterSeed?: Promise<RosterSeed | undefined> | undefined;
}

export function BackingPanel({
  rosterSeed,
  handle,
  targetUserId,
  reputationScore,
  isOwner = false,
}: BackingPanelProps) {
  const [sub, setSub] = useState<SubTab>("received");

  const receivedEmpty = isOwner
    ? "You have no vouches yet."
    : reputationScore >= 50
      ? "Score earned through floor activity. This member has no vouches yet — be the first."
      : "This member has no vouches yet. Their reputation will form as they participate.";

  return (
    <div className="flex flex-col">
      <SubTabStrip active={sub} onChange={setSub} />
      <div className="mt-3">
        {sub === "received" && (
          <SeedFailOpen fallback={<ReceivedRoster targetUserId={targetUserId} emptyBody={receivedEmpty} seed={undefined} />}>
            <Suspense fallback={<AttestationRosterLoading />}>
              <ReceivedRoster targetUserId={targetUserId} emptyBody={receivedEmpty} seed={rosterSeed} />
            </Suspense>
          </SeedFailOpen>
        )}
        {sub === "given" && <EndorsementsGivenView handle={handle} />}
      </div>
    </div>
  );
}

/** The Received roster, once its seed (if any) has arrived. */
function ReceivedRoster({
  targetUserId,
  emptyBody,
  seed,
}: {
  targetUserId: number;
  emptyBody: string;
  seed: BackingPanelProps["rosterSeed"];
}) {
  return (
    <AttestationRoster
      targetKind="user_profile"
      targetId={targetUserId}
      emptyState={{ body: emptyBody }}
      seed={seed !== undefined ? use(seed) : undefined}
    />
  );
}

// ─────────────────────────────────────────────────────────────────────
// SubTabStrip — the within-panel toggle. Brutalist mono labels, hi-vis
// underline on the active tab. Keyboard-accessible via standard button
// semantics; the active tab carries aria-selected so screen readers
// can announce which face of the trust graph is currently rendered.
// ─────────────────────────────────────────────────────────────────────

function SubTabStrip({
  active,
  onChange,
}: {
  active: SubTab;
  onChange: (next: SubTab) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Support direction"
      /* `flex-wrap`: two short labels, but with neither a wrap nor a scroll
         this row had no way to fail safely — at 200% text or with a longer
         translation it would simply push past the viewport and take the page
         into horizontal overflow. Wrapping is the correct strategy for a
         two-item control: no rail, no fade, and at ordinary widths the layout
         is byte-identical because there is nothing to wrap. */
      className="flex flex-wrap gap-4 border-b border-bcc-border"
    >
      <SubTabButton
        label="RECEIVED"
        isActive={active === "received"}
        onClick={() => onChange("received")}
      />
      <SubTabButton
        label="GIVEN"
        isActive={active === "given"}
        onClick={() => onChange("given")}
      />
    </div>
  );
}

function SubTabButton({
  label,
  isActive,
  onClick,
}: {
  label: string;
  isActive: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={isActive}
      onClick={onClick}
      className={`bcc-mono px-1 py-2 text-[11px] tracking-[0.2em] transition motion-reduce:transition-none ${
        isActive
          ? "text-bcc-text border-b-2 border-safety -mb-px"
          : "text-bcc-text-secondary hover:text-bcc-text"
      }`}
    >
      {label}
    </button>
  );
}
