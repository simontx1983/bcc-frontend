"use client";

/**
 * AuthorBadge — composite author header (Sprint 1 Identity Grammar).
 *
 * Composes <Avatar /> + display-name + optional <RankChip />, with
 * slots for inline adornments (kind label, verification badge) and a
 * trailing element (timestamp). Used at feed, comment, and
 * notification surfaces so identity reads continuously across them.
 *
 * Chip rule (Handoff v1 dev notes 33/35): a POST's byline (feed card, post
 * permalink) shows the trust chip, `chip="trust"` (tier + score); a person
 * in conversation (comments, the lightbox) shows the default rank chip.
 *
 * Critical §A2 boundary (Phillip — this is why this component does NOT
 * compute a tier locally): `RankChip` accepts `reputationTier` (the
 * canonical 5-band signal) and `reputationTier`/`tierLabel` — all server-
 * resolved on the view-model. The frontend MUST NOT manufacture a
 * reputation_tier → reputation_tier mapping itself; that's §A2/§J.6
 * server-owned business logic (bcc-trust's `AuthorBadgeResolver` /
 * `FeedHydrationPipeline::applyAuthorRankBadge` already compute and
 * attach BOTH fields to every feed/comment author, unconditionally).
 *
 * `reputation_tier` is passed straight through to `RankChip` as-is —
 * fixed a live bug where it was received on `author` but never wired
 * anywhere, so a risky-tier author's chip rendered the same neutral
 * grey as a brand-new user with zero data (`reputation_tier` is null for
 * both, by design — risky entities are hidden from card-collecting UI,
 * but the identity chip here isn't a card face and should still warn).
 *
 * Memoized at the export boundary. Stable `author` references skip
 * re-renders in dense lists (notification dropdown, comment thread).
 */

import { memo, useState } from "react";
import Link from "next/link";
import type { Route } from "next";

import { Avatar, type AvatarSize } from "@/components/identity/Avatar";
import { AuthorHoverPanel } from "@/components/identity/AuthorHoverPanel";
import { RankInfoModal } from "@/components/identity/RankInfoModal";
import { RankChip, TrustChip } from "@/components/profile/RankChip";
import { useHovercard } from "@/hooks/useHovercard";
import { usePrefetchUser } from "@/hooks/useUser";
import type {
  AuthorVouchPermission,
  ReputationTier,
  ViewerAttestation,
} from "@/lib/api/types";

export interface AuthorBadgeAuthor {
  /**
   * Author user id — present on feed/comment author blocks (the v1.5
   * polymorphic shape ships `id`; `user_id` is the legacy alias). Target
   * of the byline Vouch toggle.
   */
  id?: number | undefined;
  /** Legacy alias for {@link AuthorBadgeAuthor.id}; preferred is `id`. */
  user_id?: number | undefined;
  handle: string;
  display_name?: string | undefined;
  avatar_url?: string | undefined;
  rank_label?: string | null | undefined;
  /**
   * The trust-band signal — drives RankChip's dot color and the Avatar
   * ring tint. Required as of v1.57: it was optional with a card_tier
   * fallback, and that fallback could not represent `risky` at all.
   */
  reputation_tier: ReputationTier;
  /** Pre-rendered tier word ("Trusted", "Elite", etc.). Server-owned. */
  reputation_tier_label: string;
  is_operator?: boolean | undefined;
  /**
   * Server trust score, 0–100 (contract v1.142, bcc-trust #663). Optional
   * for one release; only read when `chip="trust"`, where absence shows
   * the tier word alone.
   */
  trust_score?: number | undefined;
  /**
   * Authed-only — the viewer's vouch state on this author, behind the
   * byline Vouch toggle. Absent (anon / surfaces that don't ship it) →
   * the toggle simply doesn't render.
   */
  viewer_attestation?: ViewerAttestation | undefined;
  /** Authed-only — whether the viewer may vouch for this author. */
  can_vouch?: AuthorVouchPermission | undefined;
}

export interface AuthorBadgeProps {
  author: AuthorBadgeAuthor;
  /** Right-side slot (timestamp, kind label, etc.). */
  trailing?: React.ReactNode;
  /** Pills/badges rendered to the right of the display name. */
  inlineAdornments?: React.ReactNode;
  /**
   * Secondary chips that travel WITH the rank / trust chip (e.g. the feed
   * card's REVIEWED / WATCHED kind label). Beside the name from sm up;
   * below sm they wrap onto a second line together when the name would
   * otherwise be squeezed (testnet UX audit S1).
   */
  meta?: React.ReactNode;
  /** sm (default) = 28px avatar; md = 36px avatar (composer, prominent rows). */
  size?: "sm" | "md" | undefined;
  /**
   * Override the avatar's ring color (e.g. "var(--bcc-accent)"), taking
   * precedence over the tier-derived ring. Forwarded straight to
   * `<Avatar ringColor>` — see its doc comment for the rationale.
   */
  avatarRingColor?: string | undefined;
  /** Whether the avatar + display name link to /u/{handle}. */
  asLink?: boolean | undefined;
  /**
   * Show the avatar hover card on desktop. Default true. Turn off where a
   * fuller card is already visible right beside the badge (e.g. the
   * "more from author" mini post, which sits under the author card).
   */
  hovercard?: boolean | undefined;
  /** Render the RankChip beside the name/handle. Default true. */
  showRank?: boolean | undefined;
  /**
   * "caps" sets the display name in uppercase bold stencil at 16px, the
   * Handoff v1 post-card byline (dev note 33). Opt-in so comments, the
   * hovercard and the other bylines keep the default treatment.
   */
  nameStyle?: "default" | "caps" | undefined;
  /**
   * Wrap the name in a heading. "h1" where the author line IS the page's
   * heading: the post permalink (PostDetail), whose title is "<name> on
   * Blue Collar Crypto". Unset adds no element, so every other byline
   * keeps its DOM.
   */
  nameAs?: "h1" | undefined;
  /**
   * "trust" swaps the rank chip for the Handoff v1 TrustChip — tier dot +
   * tier word + the author's server trust score ("TRUSTED 72"), dev
   * notes 33/35. Unlike the rank chip it also renders for new members
   * (it replaces the NEW MEMBER treatment there). Opt-in: comments and
   * the other bylines keep the rank chip.
   */
  chip?: "rank" | "trust" | undefined;
  className?: string | undefined;
}

const AVATAR_SIZE_BY_BADGE: Record<"sm" | "md", AvatarSize> = {
  sm: "sm",
  md: "md",
};

function AuthorBadgeImpl({
  author,
  trailing,
  inlineAdornments,
  meta,
  size = "sm",
  avatarRingColor,
  asLink = true,
  hovercard = true,
  showRank = true,
  nameStyle = "default",
  nameAs,
  chip = "rank",
  className,
}: AuthorBadgeProps) {
  const avatarSize = AVATAR_SIZE_BY_BADGE[size];
  const hover = useHovercard();
  const prefetchUser = usePrefetchUser();
  // Owned here, not by RankChip, specifically so it survives the
  // hovercard closing — see RankChip's onOpenRankInfo doc comment.
  const [rankModalOpen, setRankModalOpen] = useState(false);
  const hasDisplayName =
    typeof author.display_name === "string" && author.display_name !== "";
  const nameText = hasDisplayName ? (author.display_name as string) : `@${author.handle}`;

  // RankChip self-hides on empty rankLabel — see RankChip.tsx:77. We
  // also short-circuit here so the wrapping <div> doesn't reserve space
  // for an invisible chip and shift the header layout.
  const rankLabel =
    typeof author.rank_label === "string" && author.rank_label !== ""
      ? author.rank_label
      : "";
  const reputationTier: ReputationTier = author.reputation_tier;
  const tierLabel: string = author.reputation_tier_label;

  // Vouch toggle target — prefer the v1.5 `id`, fall back to the legacy
  // `user_id`. AuthorVouchButton self-hides when the author block carries
  // no can_vouch/viewer_attestation (anon, or surfaces that don't ship it).
  const vouchTargetId =
    typeof author.id === "number" && author.id > 0
      ? author.id
      : typeof author.user_id === "number" && author.user_id > 0
        ? author.user_id
        : 0;

  // Operator pill is intentionally folded into AuthorBadge per Sprint 1
  // brief — it used to render inline on FeedItemCard; consolidating
  // here makes operator presence travel with identity to every surface
  // that adopts AuthorBadge (comments, notifications, etc.).
  const operatorPill =
    author.is_operator === true ? (
      <span
        className="bcc-mono shrink-0 rounded px-1.5 py-0.5 text-[10px] tracking-[0.18em]"
        style={{
          color:      "var(--verified)",
          border:     "1px solid rgb(var(--verified-rgb) / 0.40)",
        }}
        title="Verified operator/creator on at least one entity."
      >
        OPERATOR
      </span>
    ) : null;

  const nameClass =
    nameStyle === "caps"
      ? "bcc-stencil truncate text-[16px] font-bold uppercase tracking-[0.03em] text-[var(--bcc-text)]"
      : "bcc-stencil truncate text-[var(--bcc-text)]";

  const nameNode = asLink ? (
    <Link
      href={`/u/${author.handle}` as Route}
      // 44px tall to a tap (B-10): `truncate` clips a ::before, so the box
      // grows by 9px of padding each way and the negative margin keeps the
      // layout. `relative` puts it above the @handle line under it, which
      // goes to the same profile.
      className={`${nameClass} relative -my-[9px] py-[9px] hover:underline`}
    >
      {nameText}
    </Link>
  ) : (
    <span className={nameClass}>{nameText}</span>
  );
  // `flex min-w-0` keeps the name a flex item inside the heading, so its
  // `truncate` and 44px tap box behave as without one; Tailwind's preflight
  // resets the heading's own font and margin, so the look is the name's.
  const nameSlot = nameAs === "h1" ? <h1 className="flex min-w-0">{nameNode}</h1> : nameNode;

  const avatarNode = (
    <Avatar
      avatarUrl={author.avatar_url}
      handle={author.handle}
      displayName={author.display_name}
      size={avatarSize}
      variant="rounded"
      tier={reputationTier === null ? undefined : reputationTier}
      isOperator={author.is_operator === true}
      ringColor={avatarRingColor}
      asLink={asLink}
    />
  );

  // Identity Grammar v2 — avatar + a name/@handle stack, the two aligned
  // on a shared center so the stack reads as vertically centered against
  // the avatar (the avatar edging it very slightly taller). This pair is
  // the ONE hover trigger: hovering the avatar OR the name text opens the
  // card (B6). The RankChip sits OUTSIDE this pair so hovering it never
  // opens the author card (it gets its own affordance) and the hover hit
  // area stays tight to the identity, not the whole byline width (#2/#6).
  const identityCore = (
    <>
      {avatarNode}
      <div className="flex min-w-0 flex-col">
        <div className="flex min-w-0 items-center gap-1.5">
          {nameSlot}
          {operatorPill}
          {inlineAdornments}
        </div>
        {hasDisplayName && (
          <span className="bcc-mono truncate text-[11px] leading-tight text-[var(--bcc-text-secondary)]">
            @{author.handle}
          </span>
        )}
      </div>
    </>
  );

  const rank = !showRank ? null : chip === "trust" ? (
    <TrustChip
      reputationTier={reputationTier}
      tierLabel={tierLabel}
      score={author.trust_score}
      size="compact"
      className="shrink-0"
      handle={author.handle}
      onOpenRankInfo={() => setRankModalOpen(true)}
    />
  ) : rankLabel !== "" ? (
      <RankChip
        reputationTier={reputationTier}
        tierLabel={tierLabel}
        rankLabel={rankLabel}
        size="compact"
        className="shrink-0"
        handle={author.handle}
      />
    ) : null;

  // Warm the profile cache the instant the pointer lands on the identity,
  // before the hover open delay elapses.
  const onEnter = () => {
    prefetchUser(author.handle);
    hover.triggerHandlers.onMouseEnter();
  };

  // Testnet UX audit S1: at 375px the name shared one row with the chip
  // (and the feed's kind label), and was cut to 3–4 characters. Below sm
  // the row wraps instead: the identity keeps at least 12rem (or the whole
  // row, if narrower), so when the chips don't fit beside it they move to
  // a second line. From sm up it never wraps, as before. One DOM copy of
  // each chip either way.
  const identityClass = "flex min-w-[min(100%,12rem)] items-center gap-2.5 sm:min-w-0";

  return (
    <div
      className={`flex w-full items-start justify-between gap-3 ${className ?? ""}`}
    >
      {/* gap-y-3.5: when the chips wrap under the identity (below sm),
          14px between the rows keeps the avatar's and the chip's 44px tap
          areas from overlapping (B-10). From sm up the row never wraps. */}
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-3.5 sm:flex-nowrap">
        {hovercard ? (
          <span
            ref={hover.triggerRef}
            className={identityClass}
            onMouseEnter={onEnter}
            onMouseLeave={hover.triggerHandlers.onMouseLeave}
          >
            {identityCore}
            {hover.open && hover.coords !== null && (
              <AuthorHoverPanel
                coords={hover.coords}
                handlers={hover.popoverHandlers}
                label={`${nameText} preview`}
                handle={author.handle}
                displayName={author.display_name}
                avatarUrl={author.avatar_url}
                reputationTier={reputationTier}
                tierLabel={tierLabel}
                rankLabel={rankLabel}
                isOperator={author.is_operator === true}
                userId={vouchTargetId}
                viewerAttestation={author.viewer_attestation}
                canVouch={author.can_vouch}
                enabled={hover.open}
                onOpenRankInfo={() => {
                  hover.close();
                  setRankModalOpen(true);
                }}
              />
            )}
          </span>
        ) : (
          <span className={identityClass}>{identityCore}</span>
        )}
        {rank}
        {meta}
      </div>
      {trailing !== undefined && trailing !== null && (
        <div className="flex shrink-0 items-baseline">{trailing}</div>
      )}
      {rankModalOpen && (
        <RankInfoModal
          handle={author.handle}
          reputationTier={reputationTier}
          tierLabel={tierLabel}
          rankLabel={rankLabel}
          onClose={() => setRankModalOpen(false)}
        />
      )}
    </div>
  );
}

export const AuthorBadge = memo(AuthorBadgeImpl);
AuthorBadge.displayName = "AuthorBadge";
