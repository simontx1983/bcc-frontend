/**
 * EntityProfile — the validator / project / creator page, on the ONE shared
 * detail layout (Site Structure A §12, hero option B, Phillip 2026-11-25):
 *
 *   FileRail        FLOOR // {KIND} · @handle … FILE NNNN // OPEN
 *   DetailHeader    the card's crest (the claimer's page-image editor, as
 *                   on the hero card it replaces) · kind word · name · @handle ·
 *                   chips (UNCLAIMED) · one row of buttons (Share · Watch ·
 *                   Message · Vouch · Back · Report) · announcements
 *                   (validator pages) · the card's counts
 *   ClaimCallout    unclaimed pages only, full width above the tabs, so a
 *                   claimer finds it on a phone without scrolling the feed
 *   DetailBody      EntityTabs beside the side column:
 *                     Standing (the trust panel) · About · Facts ·
 *                     the page's own blocks (`side`, e.g. a validator's
 *                     team) · Act on this page (endorse, dispute; not on a never-claimed validator)
 *
 * The trading card is not in the header (option B); it stays on every list.
 * Delegators and the creator's Gallery are tabs. Tab order and the default
 * tab are D4's (one tab component); D2 moves placement only.
 *
 * Server component: what it shares with the card face comes from the
 * hook-free card-face-stats module, never from a card component.
 */

import type { ReactNode } from "react";

import {
  cardChainSlug,
  figuresChainSlug,
  cardFaceStats,
  cardHeaderWord,
  handleIsMachineMade,
  machineHandleChainLabel,
} from "@/components/cards/card-face-stats";
import { kindTextColor } from "@/components/cards/kind-text-color";
import { standingWarning, type StandingWarning } from "@/components/cards/standing-alarm";
import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { Crest } from "@/components/cards/Crest";
import { ShareButton } from "@/components/common/ShareButton";
import { ChainTabs } from "@/components/entity/ChainTabs";
import { OperatorDescription } from "@/components/entity/OperatorDescription";
import { ValidatorSummaryBlock } from "@/components/entity/ValidatorSummaryBlock";
import { StakingPageLink } from "@/components/staking/StakingPageLink";
import { stakingPageHref } from "@/lib/staking/chain-pages";
import { ClaimCallout } from "@/components/claim/ClaimCallout";
import { claimabilityOf } from "@/components/claim/claimability";
import { DetailBody, DETAIL_CONTAINER, DetailHeader, DetailPage, HEADER_PHONE_LINES, SideBlock } from "@/components/detail/DetailLayout";
import { HeaderMoreMenu, type HeaderMenuItem } from "@/components/detail/HeaderMoreMenu";
import { DisputeCallout } from "@/components/disputes/DisputeCallout";
import { EndorseButton } from "@/components/endorse/EndorseButton";
import { AnnouncementsSection } from "@/components/announcements/AnnouncementsSection";
import {
  delegatorGroupHasContent,
  delegatorGroupsSupported,
} from "@/components/entity/delegator-group-visibility";
import { offersNoGroup } from "@/lib/validators/introductions";
import { EntityTabs } from "@/components/entity/EntityTabs";
import { EntityWatchButton } from "@/components/entity/EntityWatchButton";
import { ValidatorIntroduction } from "@/components/entity/ValidatorIntroduction";
import { CardReviewsPanel } from "@/components/entity/panels/CardReviewsPanel";
import { CardWatchersPanel } from "@/components/entity/panels/CardWatchersPanel";
import { DelegatorGroupPanel } from "@/components/entity/panels/DelegatorGroupPanel";
import { PageStreamPanel } from "@/components/entity/panels/PageStreamPanel";
import { LockedStreamPanel } from "@/components/entity/LockedStreamPanel";
import { FileRail } from "@/components/layout/FileRail";
import { MESSAGING_UNAVAILABLE_LINE, MessageValidatorButton } from "@/components/messages/MessageValidatorButton";
import { AttestationActionCluster } from "@/components/profile/AttestationActionCluster";
import { AttestationRoster } from "@/components/profile/AttestationRoster";
import { ReputationSummaryPanel } from "@/components/profile/ReputationSummaryPanel";
import { ReviewCallout } from "@/components/review/ReviewCallout";
import { OwnerVerificationBadge, readOwnerVerification } from "@/components/ui/OwnerVerificationBadge";
import { PanelEmpty, PanelTitle } from "@/components/ui/PanelParts";
import type { RosterSeed } from "@/hooks/useAttestationRoster";
import type {
  AttestationTargetKind,
  Card,
  CardKind,
  EntityCardKind,
} from "@/lib/api/types";
import { isAllowed, reasonCode, unlockHint } from "@/lib/permissions";
import { ATTESTATION_COPY } from "@/lib/copy/trust-layer";
import { isNeverClaimedValidator, isOwnerlessValidator, resolveValidatorMessageAction } from "@/lib/validators/messaging";
import { displayHandle, shortenName, stripUnshowable } from "@/lib/format";
import { entityFileStatus, fileNumber } from "@/lib/format/file-rail";
import { entityFacts, OnchainSignalsBlock, onchainTabCells } from "@/components/entity/onchain-signals";
import { stoppedNetworkLine } from "@/components/entity/stopped-network-line";

/** The Vouches tab's empty line on a stopped network: it invites no message and no claim. */
const STOPPED_NO_VOUCHES = "No vouches yet.";

/**
 * Why a page nobody owns takes no reviews (the server refuses every one).
 * Undefined: it takes them. Null: it takes none and gives no reason, because
 * on a stopped network nobody will claim it.
 */
function noReviewsReason(card: Card): string | null | undefined {
  if (!isOwnerlessValidator(card)) return undefined;
  if (card.chain_stopped != null) return null;
  return isNeverClaimedValidator(card)
    ? ATTESTATION_COPY.unclaimed_validator_no_reviews
    : ATTESTATION_COPY.unclaimed_page_no_reviews;
}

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

/** Message, as the menu shows it: the same decision as MessageValidatorButton's. */
function messageItems(card: Card): HeaderMenuItem[] {
  const action = resolveValidatorMessageAction({
    pageId: card.id,
    permissions: card.permissions,
    messaging: card.messaging,
  });
  switch (action.kind) {
    case "hidden":
      return [];
    case "unavailable":
      return [{ id: "message", label: "MESSAGE", locked: true, line: MESSAGING_UNAVAILABLE_LINE }];
    case "disabled":
      return [{ id: "message", label: action.label.toUpperCase(), locked: true, line: action.hint }];
    case "link":
      return [{ id: "message", label: action.label.toUpperCase(), href: action.href }];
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
  /** Creator pages: the Gallery tab's content (the route renders it). */
  galleryPanel?: ReactNode;
  /** Extra side-column blocks for this page (e.g. a validator's team). */
  side?: ReactNode;
}

export function EntityProfile({
  card,
  kindLabel,
  streamEmptyState,
  viewerAuthed,
  rosterSeed,
  galleryPanel,
  side,
}: EntityProfileProps) {
  const targetKind     = cardKindToAttestationTargetKind(card.card_kind);
  const entityCardKind = cardKindToEntityCardKind(card.card_kind);
  const neverClaimed   = isNeverClaimedValidator(card);
  // No owner: never claimed, or claimed once and released (the server's
  // `can_vouch.reason_code === "unclaimed"`). Vouch, Back and Report are
  // not offered on any surface of such a page.
  const ownerless      = isOwnerlessValidator(card);
  // The owner-only vote-dispute gate: the sole dispute entry point. A page
  // nobody owns never has it, so for a never-claimed validator the "Act on
  // this page" block below would hold nothing once Vouch is withheld.
  const canDispute     = isAllowed(card.permissions, "can_open_dispute");
  const warning        = standingWarning(card);
  // PR C1: the owner's public verification label (server copy). Null when
  // the field is absent, null or blank, so no chips row appears for it.
  const ownerVerification = readOwnerVerification(card.owner_verification);
  const bio            = card.bio.trim();
  const facts          = entityFacts(card);
  const showClaim      = card.is_claimed === false && card.claim_target !== null;
  const stopped        = card.chain_stopped != null;
  // No wallet can be linked on a stopped network, so an unclaimed page there
  // will never have an operator: no message, and no word of one to come.
  const noOperator     = stopped && card.is_claimed === false;
  const awaitsClaim    = card.is_claimed === false && !noOperator;
  const canMessage     = card.card_kind === "validator" && !noOperator;
  // Watch, Vouch and Back in view, Message and Share in the menu beside the
  // name (project owner, 2026-12-26): for a signed-in visitor who is offered a
  // vouch or a back. The page's own people, a page nobody owns and a
  // signed-out visitor have few buttons and keep them in the row.
  const inMenu         =
    viewerAuthed &&
    !ownerless &&
    [card.permissions.can_vouch, card.permissions.can_stand_behind].some((p) => p?.allowed === true || (p?.unlock_hint ?? null) !== null);
  // A stopped network sends no current figures, so the On-chain tab stays
  // only while it still has a past one to show (lockouts).
  const signals        = card.onchain_signals ?? null;
  const showOnchain    =
    signals !== null &&
    (!stopped || onchainTabCells(signals, figuresChainSlug(card)).length > 0);

  return (
    <DetailPage>
      {/* Status reads "OPEN" for claimed entities, "UNCLAIMED" for
          unclaimed ones — the same word the card ribbon and ClaimCallout use. */}
      <FileRail
        kind={kindLabel}
        // A machine-made handle is a URL, not a name (contract §3.2): the rail names the page instead, shortened like a title.
        subject={handleIsMachineMade(card) ? shortenName(stripUnshowable(card.name).trim()).toUpperCase() : card.handle !== "" ? `@${displayHandle(card.handle).toUpperCase()}` : ""}
        fileNumber={fileNumber(card.id)}
        status={entityFileStatus(card.is_claimed)}
      />

      <DetailHeader
        // The card's own crest, at header size. It is also the verified
        // claimer's page-image editor (upload / remove), exactly as it was
        // on the hero card: editable only when the server says
        // `can_edit_image`, so feed and directory cards stay read-only.
        avatar={<Crest card={card} canEditAvatar={isAllowed(card.permissions, "can_edit_image")} size={64} />}
        kind={cardHeaderWord(card)}
        kindColor={kindTextColor(card.card_kind)}
        name={card.name}
        {...(inMenu
          ? {
              nameAction: (
                <HeaderMoreMenu
                  groups={[canMessage ? messageItems(card) : []]}
                  share={{ path: card.links.self, title: card.name, ariaLabel: `Share ${card.name}` }}
                />
              ),
            }
          : {})}
        handle={handleIsMachineMade(card) ? "" : card.handle}
        subline={machineHandleChainLabel(card)}
        note={stoppedNetworkLine(card)}
        // No chain chip: a page card has no single-chain field (its crest is
        // keyed by trust tier, and `chains` lists 2+ chains only). The chip
        // waits for a server field.
        chips={
          warning !== null || ownerVerification !== null ? (
            <>
              {warning !== null && <WarningChip warning={warning} />}
              {/* How the owner was verified: server copy, verbatim. Absent → nothing. */}
              {ownerVerification !== null && <OwnerVerificationBadge verification={card.owner_verification} />}
            </>
          ) : undefined
        }
        actions={
          <div className={inMenu ? HEADER_PHONE_LINES : "contents"}>
            <EntityWatchButton card={card} />
            {/* Validator pages only. Visibility past this kind check is the
                server's call (messaging.destination + can_message); never
                card.is_claimed. */}
            {canMessage && !inMenu && (
              <MessageValidatorButton
                pageId={card.id}
                permissions={card.permissions}
                messaging={card.messaging}
              />
            )}
            {/* Never-claimed validator (messaging.destination "queue", NOT
                is_claimed): no operator behind the page, so Vouch and Back
                are not offered. Watch and Message stay. */}
            {!ownerless && (
              <AttestationActionCluster
                targetKind={targetKind}
                targetId={card.id}
                canVouch={card.permissions.can_vouch}
                canStandBehind={card.permissions.can_stand_behind}
                viewerAttestation={card.viewer_attestation}
                viewerHasEndorsed={card.viewer_has_endorsed}
              />
            )}
          </div>
        }
        // Entity pages are PUBLIC: Share for every viewer, on the server's
        // own route (`card.links.self`, §A2).
        {...(inMenu
          ? {}
          : { share: <ShareButton path={card.links.self} title={card.name} ariaLabel={`Share ${card.name}`} /> })}
        // §4.32 — the capability block IS the gate. Absent → no section and
        // nothing fetches. Directly above the counts; nothing to show → no gap.
        section={
          card.announcements != null ? (
            <AnnouncementsSection
              pageId={card.id}
              validatorName={card.name}
              capabilities={card.announcements.capabilities}
              hasAny={card.announcements.has_any ?? false}
              noOperator={noOperator}
            />
          ) : undefined
        }
        stats={cardFaceStats(card)}
      />

      {showClaim && card.claim_target !== null && (
        <div className={`${DETAIL_CONTAINER} mt-6`}>
          <ClaimCallout
            pageId={card.id}
            pageName={card.name}
            target={card.claim_target}
            viewerAuthed={viewerAuthed}
            canClaim={card.permissions.can_claim}
            offersGroup={delegatorGroupsSupported(card.delegator_group) && !offersNoGroup(card)}
          />
        </div>
      )}

      {/* A claimed validator page: the operator's own words, where the claim
          box sits while nobody has claimed it. */}
      <OperatorDescription card={card} viewerAuthed={viewerAuthed} />

      <DetailBody
        main={
          <EntityTabs
            backingPanel={
              <AttestationRoster
                targetKind={targetKind}
                targetId={card.id}
                emptyState={{
                  // A never-claimed validator can't be vouched for, so the
                  // empty state must not invite it.
                  body: stopped
                    ? STOPPED_NO_VOUCHES
                    : neverClaimed
                    ? ATTESTATION_COPY.unclaimed_validator_backing_empty
                    : ownerless
                      ? ATTESTATION_COPY.unclaimed_page_target
                      : "No vouches yet. Be the first to vouch.",
                }}
                seed={rosterSeed}
              />
            }
            reviewsPanel={
              entityCardKind !== null ? (
                <div className="flex flex-col gap-6">
                  {/* A page nobody owns takes no reviews; a review written
                      before keeps its REMOVE YOUR REVIEW. */}
                  {(!ownerless || card.viewer_has_reviewed) && (
                    // One item of the column, so the note stays under its button.
                    <div>
                      <ReviewCallout
                        target={{ kind: "entity", pageId: card.id }}
                        pageName={card.name}
                        canReview={isAllowed(card.permissions, "can_review")}
                        unlockHint={unlockHint(card.permissions, "can_review")}
                        hasReviewed={card.viewer_has_reviewed}
                        viewerAuthed={viewerAuthed}
                      />
                    </div>
                  )}
                  <CardReviewsPanel
                    kind={entityCardKind}
                    cardId={card.id}
                    cardName={card.name}
                    noReviewsReason={noReviewsReason(card)}
                  />
                </div>
              ) : null
            }
            /* `page_stream` is the gate for reading the page feed: validator
               pages only, and absent on a backend without the route. */
            activityPanel={
              card.page_stream != null ? (
                <PageStreamPanel
                  pageId={card.id}
                  pageName={card.name}
                  canPost={card.page_stream.can_post}
                  unclaimed={awaitsClaim}
                  emptyState={streamEmptyState}
                />
              ) : awaitsClaim ? (
                <LockedStreamPanel pageName={card.name} />
              ) : (
                <article className="bcc-panel">
                  <PanelTitle>Activity</PanelTitle>
                  <PanelEmpty heading={streamEmptyState.title} hint={streamEmptyState.body} />
                </article>
              )
            }
            watchersPanel={
              entityCardKind !== null ? (
                <CardWatchersPanel
                  kind={entityCardKind}
                  cardId={card.id}
                  cardName={card.name}
                  isClaimed={card.is_claimed === true}
                  claimable={
                    showClaim &&
                    card.claim_target !== null &&
                    claimabilityOf(card.claim_target, card.permissions.can_claim).claimable
                  }
                  watcherCount={card.stats.find((stat) => stat.key === "followers")?.raw}
                  // `unclaimed` is the server's word for "no owner", on every kind of page.
                  ownerless={reasonCode(card.permissions, "can_vouch") === "unclaimed"}
                />
              ) : null
            }
            // Validator pages: the delegator group, a tab now (it sat above
            // the tabs). Only when the block has something to show.
            delegatorsPanel={
              card.delegator_group != null && delegatorGroupHasContent(card.delegator_group) ? (
                <DelegatorGroupPanel pageId={card.id} pageName={card.name} block={card.delegator_group} />
              ) : null
            }
            onchainPanel={
              showOnchain
                ? <OnchainSignalsBlock signals={signals} chainSlug={figuresChainSlug(card)} />
                : null
            }
            galleryPanel={galleryPanel ?? null}
            chainsPanel={
              card.chains !== null ? <ChainTabs chains={card.chains} /> : null
            }
          />
        }
        // Our own words about a few validators, across both columns; nothing elsewhere.
        lead={<ValidatorIntroduction card={card} />}
        side={
          <>
            <SideBlock title="Standing" id="standing">
              {/* §J.6 reputation-first panel — same component /u/[handle]
                  uses, sourced from card data. */}
              <ReputationSummaryPanel
                showHeadline={false}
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
                scoreState={card.score_state}
              />
              {/* Social proof headline — server pre-renders the line. */}
              {card.social_proof?.headline != null && card.social_proof.headline !== "" && (
                <p className="bcc-mono mt-3 text-sm text-bcc-text-secondary">
                  {card.social_proof.headline}
                </p>
              )}
            </SideBlock>
            {bio !== "" && (
              <SideBlock title="About">
                <p className="line-clamp-6 text-[15px] leading-relaxed text-bcc-text-secondary">{bio}</p>
              </SideBlock>
            )}
            {facts.length > 0 && (
              <SideBlock title="Facts" id="facts">
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[14px]">
                  {facts.map((fact) => (
                    <div key={fact.label} className="contents">
                      <dt className="text-bcc-text-secondary">{fact.label}</dt>
                      <dd>{fact.value}</dd>
                      {fact.note !== undefined && (
                        <dd className="col-span-2 mb-1 text-[13px] leading-snug text-bcc-text-secondary">{fact.note}</dd>
                      )}
                    </div>
                  ))}
                </dl>
              </SideBlock>
            )}
            {/* A validator page that names its chain links to that chain's staking page. */}
            {card.card_kind === "validator" && stakingPageHref(cardChainSlug(card)) !== null && (
              <SideBlock title="Staking">
                {/* A 44px tap area around the line, not a 44px box: the box put
                    uneven space above and below the block's one link. */}
                <StakingPageLink
                  chain={cardChainSlug(card)}
                  className={`${HIT_AREA_44} inline-block text-[15px] text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety`}
                />
              </SideBlock>
            )}
            {/* Below the page's own facts, not first: the same words are on thousands of pages. */}
            <ValidatorSummaryBlock card={card} />
            {side}
            {/* A never-claimed validator has no operator, so Vouch is not
                offered anywhere on its page (the header cluster and the card
                already say so). The block goes with it unless something is
                left to act on: no empty titled box. */}
            {(!ownerless || canDispute) && (
              <SideBlock title="Act on this page">
                <div className="flex flex-col gap-3 pt-1">
                  {/* One item, so the note stays under its button. */}
                  {!ownerless && (
                    <div>
                      <EndorseButton
                        pageId={card.id}
                        pageName={card.name}
                        canEndorse={isAllowed(card.permissions, "can_endorse")}
                        unlockHint={card.endorse_unlock_hint}
                        hasEndorsed={card.viewer_has_endorsed}
                        viewerAuthed={viewerAuthed}
                      />
                    </div>
                  )}
                  <DisputeCallout
                    pageId={card.id}
                    pageName={card.name}
                    // can_open_dispute is the owner-only vote-dispute gate —
                    // the sole dispute entry point.
                    canDispute={canDispute}
                  />
                </div>
              </SideBlock>
            )}
          </>
        }
      />
    </DetailPage>
  );
}

/**
 * Where each warning is stated on this page. The Standing panel shows the
 * trust standing (flags, under review, open disputes) but no on-chain status;
 * "Status: Locked out" is in Facts, which a locked-out validator always has (its
 * on-chain status is always a fact).
 */
const WARNING_BLOCK: Record<StandingWarning["source"], { href: string; title: string }> = {
  standing: { href: "#standing", title: "Standing" },
  onchain: { href: "#facts", title: "Facts" },
};

/**
 * The page's active trust warning (standingWarning: "Under review", "Locked out
 * by its network", "2 open disputes"…), as a chip that jumps to the side block that
 * states it: Standing, or Facts for the on-chain status. Phones and tablets
 * only (the project owner, 2026-12-02): below `lg` the side column follows
 * the tabs, so the warning would otherwise sit below the fold; from `lg` the
 * side column is on screen beside the tabs. The same amber ground with night
 * text as the card's alarm row (globals.css,
 * `.bcc-card-standing-row[data-tone="alarm"]`), so it reads as the same
 * warning.
 */
function WarningChip({ warning }: { warning: StandingWarning }) {
  const { text } = warning;
  const block = WARNING_BLOCK[warning.source];
  return (
    <a
      href={block.href}
      aria-label={`${text}: see ${block.title}`}
      className={`${HIT_AREA_44} bcc-mono rounded-full px-2.5 py-1 lg:hidden`}
      style={{
        fontSize: "10px",
        letterSpacing: "0.14em",
        textTransform: "uppercase",
        background: "var(--bcc-trust-caution)",
        color: "var(--bcc-night)",
      }}
    >
      {text}
    </a>
  );
}
