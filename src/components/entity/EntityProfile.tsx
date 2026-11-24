/**
 * EntityProfile — detail surface for validator / project / creator
 * entities. Matches the /u/[handle] shape exactly so the platform reads
 * as one product:
 *
 *   Announcements (validator pages: the bar, and the operator's button)
 *   FileRail   (FLOOR // {KIND} · @handle  …  FILE NNNN // OPEN)
 *   <h1>       (stencil clamp 1.75rem–4.5rem, card.name)
 *              @handle kicker in safety orange
 *   PageHero   (card on left, actions cluster on right, StatsStrip below)
 *   EntityTabs (Backing · Activity · On-chain · Chains)
 *
 * Tabs replace the old linear section stack (backing → stats → on-chain →
 * chains → stream). StatsStrip lives in the hero's `belowHero` slot,
 * mirroring how /u/[handle] surfaces CountsStrip there.
 *
 * Reuses the §L5 Card view-model the rest of the app speaks. No new
 * data shape; same fields the legacy two-column hero consumed.
 *
 * What's deferred (Phase 4 polish):
 *   - "Wanted" poster overlay for unclaimed validator pages (server
 *     view-model split already exists; the UI variant is the pending
 *     piece)
 *   - Reviews tab + per-page reviews list (deferred)
 */

import { CardFactory } from "@/components/cards/CardFactory";
import { ShareButton } from "@/components/common/ShareButton";
import { ChainTabs } from "@/components/entity/ChainTabs";
import { ClaimCallout } from "@/components/claim/ClaimCallout";
import { DisputeCallout } from "@/components/disputes/DisputeCallout";
import { EndorseButton } from "@/components/endorse/EndorseButton";
import { AnnouncementsPanel } from "@/components/announcements/AnnouncementsPanel";
import { AnnouncementsTopSection } from "@/components/announcements/AnnouncementsTopSection";
import { EntityTabs } from "@/components/entity/EntityTabs";
import { CardReviewsPanel } from "@/components/entity/panels/CardReviewsPanel";
import { CardWatchersPanel } from "@/components/entity/panels/CardWatchersPanel";
import { DelegatorGroupPanel } from "@/components/entity/panels/DelegatorGroupPanel";
import { PageStreamPanel } from "@/components/entity/panels/PageStreamPanel";
import { LockedStreamPanel } from "@/components/entity/LockedStreamPanel";
import { ValidatorTeamSection } from "@/components/entity/ValidatorTeamSection";
import { FileRail } from "@/components/layout/FileRail";
import { PageHero } from "@/components/layout/PageHero";
import { MessageValidatorButton } from "@/components/messages/MessageValidatorButton";
import { AttestationActionCluster } from "@/components/profile/AttestationActionCluster";
import { AttestationRoster } from "@/components/profile/AttestationRoster";
import { ReputationSummaryPanel } from "@/components/profile/ReputationSummaryPanel";
import { ReviewCallout } from "@/components/review/ReviewCallout";
import { OwnerVerificationBadge } from "@/components/ui/OwnerVerificationBadge";
import type { RosterSeed } from "@/hooks/useAttestationRoster";
import type {
  AttestationTargetKind,
  Card,
  CardKind,
  EntityCardKind,
  OnchainSignals,
} from "@/lib/api/types";
import { isAllowed, unlockHint } from "@/lib/permissions";
import { ATTESTATION_COPY } from "@/lib/copy/trust-layer";
import { isNeverClaimedValidator } from "@/lib/validators/messaging";

/**
 * Map the FE's CardKind to the §J entity tab namespace
 * (`{kind}_card`) used by the new /entities/{kind}/{id}/{tab}
 * endpoints. Returns null for `member` since those cards don't
 * render through EntityProfile.
 */
function cardKindToEntityCardKind(kind: CardKind): EntityCardKind | null {
  switch (kind) {
    case "validator": return "validator_card";
    case "project":   return "project_card";
    case "creator":   return "creator_card";
    case "member":
    default:          return null;
  }
}

/**
 * Map the FE's CardKind to the §4.20 §J target_kind taxonomy for
 * attestation mutations. The "member" CardKind is not a Card target
 * (operator profiles use the user_profile branch in /u/[handle]), so
 * we return null for it — the caller-side guard in the cluster
 * (canMutate) skips the click handler when targetKind is undefined.
 */
function cardKindToAttestationTargetKind(
  kind: CardKind,
): AttestationTargetKind | undefined {
  switch (kind) {
    case "validator":
      return "validator_card";
    case "project":
      return "project_card";
    case "creator":
      return "creator_card";
    case "member":
    default:
      return undefined;
  }
}

export interface EntityProfileProps {
  card: Card;
  /**
   * Per-kind subtitle copy used in the FileRail kicker (e.g.
   * "VALIDATOR", "PROJECT", "CREATOR"). Each entity-route shell passes
   * the right one — keeps the shared component honest about what it
   * doesn't know.
   */
  kindLabel: string;
  /**
   * §N10 empty-state copy for the Activity tab when the page is
   * claimed-but-quiet. Per kind the messaging is slightly different.
   * The page IS claimed whenever this shows, so the copy must never
   * talk about the operator claiming it. Used only when card.is_claimed.
   */
  streamEmptyState: { title: string; body: string };
  /**
   * Whether the current viewer has a session. Drives the §N7 visible-
   * but-disabled state on the §N8 Claim CTA — server component reads
   * the session and passes a bool across the RSC boundary.
   */
  viewerAuthed: boolean;
  /**
   * Anonymous server-rendered first page of the attestation roster, seeded
   * into React Query so the Backing tab — the landing tab — renders real
   * rows instead of its empty state during the client round-trip.
   *
   * ANONYMOUS VIEWERS ONLY. The read is token-less so the 60s Data-Cache
   * entry is shared, and the route hands it only to viewers who are
   * themselves anonymous, so no one is served a cache-shared payload in
   * place of their own. Authed viewers keep the client fetch. Omitted
   * entirely → the roster behaves exactly as it did before.
   */
  rosterSeed?: RosterSeed | undefined;
}

export function EntityProfile({
  card,
  kindLabel,
  streamEmptyState,
  viewerAuthed,
  rosterSeed,
}: EntityProfileProps) {
  const targetKind     = cardKindToAttestationTargetKind(card.card_kind);
  const entityCardKind = cardKindToEntityCardKind(card.card_kind);

  return (
    <main className="pb-24">
      {/* ── Announcements — the very top of the page, above everything
          else in it. Gated on the same capability block as the tab: absent
          → renders nothing and fetches nothing. */}
      {card.announcements != null && (
        <AnnouncementsTopSection
          pageId={card.id}
          capabilities={card.announcements.capabilities}
          hasAny={card.announcements.has_any ?? false}
        />
      )}

      {/* ── FileRail ────────────────────────────────────────────────
          Mirrors /u/[handle]: FLOOR // KIND  AT-HANDLE on the left,
          FILE NNNN // STATUS on the right. Status reads "OPEN" for
          claimed entities, "UNCLAIMED" for unclaimed ones — the same word
          the card ribbon and ClaimCallout use. */}
      <FileRail
        kind={kindLabel}
        subject={card.handle !== "" ? `@${card.handle.toUpperCase()}` : ""}
        fileNumber={String(card.id).padStart(4, "0")}
        status={card.is_claimed === false ? "UNCLAIMED" : "OPEN"}
      />

      {/* ── §J page title — large stencil display name above the hero.
          Same vocabulary as /u/[handle]: the trading-card primitive
          carries identity inside its nameplate strip, but a 12px line
          inside a 316px tile isn't a page title. The big name here
          answers "whose page am I on?" without making the viewer
          parse the card. ────────────────────────────────────────── */}
      <header className="mx-auto mt-12 max-w-[1440px] px-4 sm:px-7">
        {/* Title row — stencil display name on the left, Share on the
            right. Entity pages are PUBLIC, so Share is visible to every
            viewer (no gate), mirroring /u/[handle]. The share path is the
            server-supplied entity route (`card.links.self` → "/v/:slug"
            etc.) read verbatim per §A2 — no client-side kind→path map. */}
        <div className="flex items-start justify-between gap-4">
          <h1
            className="bcc-stencil text-bcc-text leading-[0.92]"
            style={{ fontSize: "clamp(1.75rem, 5.5vw, 4.5rem)", wordBreak: "break-word" }}
          >
            {card.name}
          </h1>
          <div className="shrink-0 pt-1">
            <ShareButton
              path={card.links.self}
              title={card.name}
              ariaLabel={`Share ${card.name}`}
            />
          </div>
        </div>
        {card.handle !== "" && (
          <p
            className="bcc-mono mt-3 text-bcc-text-safety"
            style={{ fontSize: "11px", letterSpacing: "0.18em" }}
          >
            @{card.handle}
          </p>
        )}
        {/* How the owner was verified: server copy, verbatim. Absent → nothing. */}
        <OwnerVerificationBadge verification={card.owner_verification} />
      </header>

      {/* ── HERO — unified PageHero shape ───────────────────────────
          card slot: trading card (CardFactory at hero scale, full 316px).
          actions slot: ReputationSummaryPanel + AttestationActionCluster
                        + ClaimCallout + ReviewCallout + EndorseButton
                        + DisputeCallout (the legacy IdentityBlock stack).
          belowHero slot: StatsStrip (lives inside the dotted box, same
                          slot CountsStrip occupies on /u/[handle]). ── */}
      <section className="mt-8">
        <PageHero
          card={
            <div
              className="bcc-stage-reveal"
              style={{ ["--stagger" as string]: "0ms" }}
            >
              {/* The hero card is the claimer's natural edit surface for
                  the page image: it's the single largest render of the
                  crest, the page they "own," and it mirrors how a member
                  edits their own avatar on /u/[handle]. `can_edit_image`
                  is `{allowed:true}` only for the verified claimer, so
                  feed/directory cards (which never pass canEditAvatar)
                  stay read-only. */}
              <CardFactory
                card={card}
                canEditAvatar={isAllowed(card.permissions, "can_edit_image")}
              />
            </div>
          }
          actions={
            <div
              className="bcc-stage-reveal flex flex-col gap-3"
              style={{ ["--stagger" as string]: "120ms" }}
            >
              {/* §J.6 reputation-first panel — same component /u/[handle]'s
                  inline reputation cell uses, just sourced from card data. */}
              <ReputationSummaryPanel
                reputationScore={card.reputation_score ?? card.trust_score}
                reliabilityStanding={card.reliability_standing}
                reputationTier={card.reputation_tier}
                tierLabel={card.reputation_tier_label ?? "Neutral"}
                rankLabel={card.rank_label ?? ""}
                isInGoodStanding={card.is_in_good_standing}
                flags={card.flags}
                divergenceState={card.negative_signals?.divergence_state}
                underReview={card.negative_signals?.under_review}
                reputationVolatile={card.negative_signals?.volatile}
                unresolvedClaimsCount={card.negative_signals?.unresolved_claims_count}
              />

              {/* Social proof headline — server pre-renders the line. */}
              {card.social_proof?.headline !== undefined &&
                card.social_proof.headline !== null && (
                  <p className="bcc-mono text-sm text-bcc-text-secondary">
                    {card.social_proof.headline}
                  </p>
                )}

              {/* Never-claimed validator (messaging.destination "queue",
                  NOT is_claimed): no operator behind the page, so Vouch,
                  Back and Report are not offered. Watch and the Message
                  CTA below stay. */}
              {!isNeverClaimedValidator(card) && (
                <AttestationActionCluster
                  targetKind={targetKind}
                  targetId={card.id}
                  canVouch={card.permissions.can_vouch}
                  canStandBehind={card.permissions.can_stand_behind}
                  canReport={card.permissions.can_report}
                  viewerAttestation={card.viewer_attestation}
                  viewerHasEndorsed={card.viewer_has_endorsed}
                />
              )}

              {/* Validator surfaces only — project/creator pages have no
                  operator-inbox / unclaimed-queue routing behind them.
                  Visibility past this kind check is entirely the
                  server's call (messaging.destination + can_message);
                  we deliberately do NOT consult card.is_claimed here. */}
              {card.card_kind === "validator" && (
                <MessageValidatorButton
                  pageId={card.id}
                  permissions={card.permissions}
                  messaging={card.messaging}
                />
              )}

              {card.is_claimed === false && card.claim_target !== null && (
                <ClaimCallout
                  pageId={card.id}
                  pageName={card.name}
                  target={card.claim_target}
                  viewerAuthed={viewerAuthed}
                  canClaim={card.permissions.can_claim}
                />
              )}

              <ReviewCallout
                target={{ kind: "entity", pageId: card.id }}
                pageName={card.name}
                canReview={isAllowed(card.permissions, "can_review")}
                unlockHint={unlockHint(card.permissions, "can_review")}
                hasReviewed={card.viewer_has_reviewed}
                viewerAuthed={viewerAuthed}
              />

              <EndorseButton
                pageId={card.id}
                pageName={card.name}
                canEndorse={isAllowed(card.permissions, "can_endorse")}
                unlockHint={card.endorse_unlock_hint}
                hasEndorsed={card.viewer_has_endorsed}
                viewerAuthed={viewerAuthed}
              />

              <DisputeCallout
                pageId={card.id}
                pageName={card.name}
                // can_open_dispute is the owner-only vote-dispute gate —
                // the sole dispute entry point. (The dead can_dispute
                // "attestation cast" gate, which once wrongly drove this
                // callout, was retired.)
                canDispute={isAllowed(card.permissions, "can_open_dispute")}
              />
            </div>
          }
          belowHero={card.stats.length > 0 ? (
            <div>
              <div className="mb-3 flex items-center gap-3">
                <span className="bcc-mono text-bcc-text-secondary">FILE 04</span>
                <span className="bcc-mono text-bcc-text-safety">{"//"} STATS</span>
              </div>
              <StatsStrip stats={card.stats} />
            </div>
          ) : null}
        />
      </section>

      {/* ── Team — the server's public rows only; absent or empty
          renders nothing. ───────────────────────────────────────── */}
      <ValidatorTeamSection team={card.team} />

      {/* ── Delegator group — validator pages only; an absent block
          renders nothing. Above the tabs so a delegator can find it. ─ */}
      {card.delegator_group != null && (
        <DelegatorGroupPanel
          pageId={card.id}
          pageName={card.name}
          block={card.delegator_group}
        />
      )}

      {/* ── EntityTabs — replaces the old linear section stack ────── */}
      <section className="mx-auto mt-16 max-w-[1440px] px-4 sm:px-7">
        <EntityTabs
          backingPanel={
            <AttestationRoster
              targetKind={targetKind}
              targetId={card.id}
              emptyState={{
                // A never-claimed validator can't be vouched for, so the
                // empty state must not invite it.
                body: isNeverClaimedValidator(card)
                  ? ATTESTATION_COPY.unclaimed_validator_backing_empty
                  : "No attestations on file yet. Be the first to vouch.",
              }}
              seed={rosterSeed}
            />
          }
          reviewsPanel={
            entityCardKind !== null ? (
              <CardReviewsPanel
                kind={entityCardKind}
                cardId={card.id}
                cardName={card.name}
              />
            ) : null
          }
          /* §4.32 — the capability block IS the gate. Absent (every
             backend shipping today) → null → the tab does not render and
             nothing fetches. Never gated on a client flag or on whether
             the viewer looks like an owner. */
          announcementsPanel={
            card.announcements != null ? (
              <AnnouncementsPanel
                pageId={card.id}
                validatorName={card.name}
                capabilities={card.announcements.capabilities}
              />
            ) : null
          }
          /* `page_stream` is the gate for reading the page feed, the same way
             `announcements` is for its surfaces: validator pages only, and
             absent on a backend without the route, where asking would 404. */
          activityPanel={
            card.page_stream != null ? (
              <PageStreamPanel
                pageId={card.id}
                pageName={card.name}
                canPost={card.page_stream.can_post}
                unclaimed={card.is_claimed === false}
                emptyState={streamEmptyState}
              />
            ) : card.is_claimed === false ? (
              <LockedStreamPanel pageName={card.name} />
            ) : (
              <div className="bcc-panel mx-auto max-w-2xl p-8 text-center">
                <h2 className="bcc-stencil text-2xl text-bcc-text">
                  {streamEmptyState.title}
                </h2>
                <p className="mt-2 font-serif text-bcc-text-secondary">
                  {streamEmptyState.body}
                </p>
              </div>
            )
          }
          watchersPanel={
            entityCardKind !== null ? (
              <CardWatchersPanel
                kind={entityCardKind}
                cardId={card.id}
                cardName={card.name}
                isClaimed={card.is_claimed === true}
              />
            ) : null
          }
          onchainPanel={
            card.onchain_signals !== null && card.onchain_signals !== undefined
              ? <OnchainSignalsBlock signals={card.onchain_signals} />
              : null
          }
          chainsPanel={
            card.chains !== null ? <ChainTabs chains={card.chains} /> : null
          }
        />
      </section>
    </main>
  );
}

// ─────────────────────────────────────────────────────────────────────
// StatsStrip — compact server-formatted stats grid. Same data as the
// CardFactory back face, surfaced at hero scale so the user doesn't
// have to flip the card. Lives inside the PageHero dotted-border box
// (belowHero slot) so it reads as "header stats" not "page section."
// ─────────────────────────────────────────────────────────────────────

/**
 * Column classes for the stats strip, as static strings so Tailwind
 * generates them. Below sm the strip is at most two across: four stats in
 * one row clipped their labels at 375px ("FOLLOW…", testnet UX audit S2).
 * From sm up it is one row of up to six, as before.
 */
const STATS_BASE_COLS = ["grid-cols-1", "grid-cols-2"] as const;
const STATS_SM_COLS = [
  "sm:grid-cols-1",
  "sm:grid-cols-2",
  "sm:grid-cols-3",
  "sm:grid-cols-4",
  "sm:grid-cols-5",
  "sm:grid-cols-6",
] as const;

export function statsStripColumns(count: number): string {
  const n = Math.max(1, Math.min(count, 6));
  return `${STATS_BASE_COLS[Math.min(n, 2) - 1]} ${STATS_SM_COLS[n - 1]}`;
}

/**
 * Below sm, an odd count (3, 5) left one tinted empty cell beside the last
 * stat in the two-across grid; the last stat spans both columns instead.
 * From sm up it is one row, so no span.
 */
export function statsCellSpan(count: number, index: number): string {
  const n = Math.min(count, 6);
  return n >= 3 && n % 2 === 1 && index === n - 1 ? "col-span-2 sm:col-span-1" : "";
}

function StatsStrip({ stats }: { stats: Card["stats"] }) {
  return (
    <div
      className={`bcc-panel grid gap-px overflow-hidden ${statsStripColumns(stats.length)}`}
      style={{ background: "rgb(var(--ink-rgb) / 0.08)" }}
    >
      {stats.map((stat, i) => (
        <div
          key={stat.key}
          className={`flex flex-col items-start gap-1 bg-cardstock px-4 py-4 ${statsCellSpan(stats.length, i)}`}
        >
          <span className="bcc-mono text-[10px] tracking-[0.18em] text-ink-soft">
            {stat.label.toUpperCase()}
          </span>
          <span className="bcc-stencil text-2xl text-ink">{stat.value}</span>
        </div>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// OnchainSignalsBlock — table-shaped breakdown of the validator's
// on-chain data (status, uptime, commission, voting rank, stake,
// delegators, last refresh). Same shape as the legacy linear-section
// version; lives in the On-chain tab now.
//
// Each cell self-hides when its value is null so a partially-enriched
// validator doesn't render "—%" placeholders that look like missing UI.
// ─────────────────────────────────────────────────────────────────────

function OnchainSignalsBlock({ signals }: { signals: OnchainSignals }) {
  const cells: Array<{ label: string; value: string }> = [];

  cells.push({ label: "Status", value: formatStatus(signals.status) });

  if (signals.uptime_30d !== null) {
    cells.push({
      label: "Uptime · 30d",
      value: `${(signals.uptime_30d * 100).toFixed(2)}%`,
    });
  }
  if (signals.commission_rate !== null) {
    cells.push({
      label: "Commission",
      value: `${(signals.commission_rate * 100).toFixed(2)}%`,
    });
  }
  if (signals.voting_power_rank !== null) {
    cells.push({
      label: "Voting Rank",
      value: `#${signals.voting_power_rank}`,
    });
  }
  if (signals.total_stake !== null) {
    cells.push({
      label: "Total Stake",
      value: formatStake(signals.total_stake),
    });
  }
  if (signals.self_stake !== null) {
    cells.push({
      label: "Self Stake",
      value: formatStake(signals.self_stake),
    });
  }
  if (signals.delegator_count !== null) {
    cells.push({
      label: "Delegators",
      value: signals.delegator_count.toLocaleString(),
    });
  }
  if (signals.jailed_count !== null && signals.jailed_count > 0) {
    cells.push({
      label: "Jailed Events",
      value: signals.jailed_count.toLocaleString(),
    });
  }

  return (
    <>
      <div
        className="bcc-panel grid gap-px overflow-hidden"
        style={{
          gridTemplateColumns: `repeat(${Math.min(cells.length, 4)}, minmax(0,1fr))`,
          background: "rgb(var(--ink-rgb) / 0.08)",
        }}
      >
        {cells.map((cell) => (
          <div
            key={cell.label}
            className="flex flex-col items-start gap-1 bg-cardstock px-4 py-4"
          >
            <span className="bcc-mono text-[10px] tracking-[0.18em] text-ink-soft">
              {cell.label.toUpperCase()}
            </span>
            <span className="bcc-stencil text-xl text-ink">{cell.value}</span>
          </div>
        ))}
      </div>
      {signals.last_fetched_at !== null && (
        <p className="bcc-mono mt-3 text-[10px] tracking-[0.18em] text-bcc-text-secondary">
          LAST SYNCED · {formatLastFetched(signals.last_fetched_at)}
        </p>
      )}
    </>
  );
}

function formatStatus(status: OnchainSignals["status"]): string {
  switch (status) {
    case "active":
      return "Active";
    case "inactive":
      return "Inactive";
    case "jailed":
      return "Jailed";
    default:
      return "Unknown";
  }
}

// Stake values arrive as strings to preserve Cosmos token precision.
// Render with thousands separators and trim trailing zeros after the
// decimal. Chain-aware token-unit formatting is V1.7; today we surface
// the raw number so operators can sanity-check what the indexer captured.
function formatStake(raw: string): string {
  const num = Number(raw);
  if (!Number.isFinite(num)) {
    return raw;
  }
  if (num >= 1_000_000) {
    return `${(num / 1_000_000).toLocaleString(undefined, {
      maximumFractionDigits: 2,
    })}M`;
  }
  if (num >= 1_000) {
    return `${(num / 1_000).toLocaleString(undefined, {
      maximumFractionDigits: 1,
    })}K`;
  }
  return num.toLocaleString(undefined, { maximumFractionDigits: 4 });
}

function formatLastFetched(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) {
    return iso;
  }
  const minutesAgo = Math.max(0, Math.floor((Date.now() - ts) / 60_000));
  if (minutesAgo < 1) {
    return "just now";
  }
  if (minutesAgo < 60) {
    return `${minutesAgo}m ago`;
  }
  const hoursAgo = Math.floor(minutesAgo / 60);
  if (hoursAgo < 24) {
    return `${hoursAgo}h ago`;
  }
  const daysAgo = Math.floor(hoursAgo / 24);
  return `${daysAgo}d ago`;
}
