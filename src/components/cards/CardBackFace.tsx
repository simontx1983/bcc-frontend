/**
 * CardBackFace — the back of the trading card.
 *
 * Was an undesigned column (an h3, a handle, an italic quoted bio, an
 * <hr> and a <dl>). It now runs the same chassis as the front:
 *
 *   top rule + header   ← identical to the front, so the flip reads as
 *                         ONE OBJECT rather than two unrelated panels
 *   identity header     ← 36px avatar + name + @handle
 *   bio                 ← serif, 3-line clamp
 *   [dossier / stats]   ← per-kind body
 *   <spacer flex: 1>
 *   standing strip + flip chip
 *
 * The flex:1 spacer is what stops a short back face leaving the strip
 * stranded mid-card: short backs push it to the floor, tall ones don't
 * move it.
 */

import { cardHeaderWord, figuresChainSlug, handleIsMachineMade, machineHandleChainLabel } from "@/components/cards/card-face-stats";
import { FallbackImg } from "@/components/ui/FallbackImg";
import { OnchainStatsList } from "@/components/cards/CardOnchainSignals";
import { CardStandingStrip, standingStripShowsRequirement } from "@/components/cards/CardStandingStrip";
import { CommunityDossierBack } from "@/components/cards/CommunityDossier";
import { MemberDossierBack } from "@/components/cards/MemberDossier";
import type { Card } from "@/lib/api/types";
import { kindTextColor } from "@/components/cards/kind-text-color";
import { displayHandle } from "@/lib/format";

export function CardBackFace({
  card,
  kindColor,
  flipped,
  onFlip,
}: {
  card: Card;
  kindColor: string;
  flipped: boolean;
  onFlip: () => void;
}) {
  // Same rule as the front's nameplate, so a flip never shows what the front
  // hid: a handle the indexer generated is a URL, not a name (contract
  // §3.2), and the page's chain stands in its place, or nothing does.
  const showHandle = !handleIsMachineMade(card) && !card.handle.includes("@");
  const chainLine = machineHandleChainLabel(card);

  return (
    // `inert` while the front is showing: hidden by backface-visibility, its
    // flip chip and links were still Tab stops and read by screen readers
    // as a second copy of the card. CardFactory moves focus between the
    // faces' flip chips when the card turns.
    <div className="bcc-card-face bcc-card-back" inert={!flipped}>
      {/* Header row — mirrors the front's geometry exactly (46px, kind
          word left) so the two faces read as one object turning over. */}
      <div className="relative z-[1] flex h-[46px] shrink-0 items-center px-4">
        <span
          className="bcc-stencil"
          style={{
            fontSize: 20,
            lineHeight: 1,
            letterSpacing: "0.04em",
            textTransform: "uppercase",
            color: kindTextColor(card.card_kind),
          }}
        >
          {/* The same word as the front's header (HOLDER GROUP, CHAIN HALL, ...). */}
          {cardHeaderWord(card)}
        </span>
      </div>

      <div className="relative z-[1] flex min-h-0 flex-1 flex-col px-5 pb-1">
        {/* Identity header — small avatar so the viewer keeps their place
            after the flip, without repeating the front's 108px portrait. */}
        <div className="flex shrink-0 items-center gap-2.5">
          <BackAvatar card={card} />
          <span className="flex min-w-0 flex-col">
            <span
              className="bcc-stencil truncate"
              style={{ fontSize: 16, lineHeight: 1.15, color: "var(--bcc-text)" }}
            >
              {card.name}
            </span>
            {showHandle && (
              <span
                className="bcc-mono truncate"
                style={{ fontSize: 12, color: "var(--bcc-text-secondary)" }}
              >
                @{displayHandle(card.handle)}
              </span>
            )}
            {chainLine !== null && (
              <span
                className="bcc-mono truncate"
                style={{ fontSize: 12, color: "var(--bcc-text-secondary)" }}
              >
                {chainLine}
              </span>
            )}
          </span>
        </div>

        {card.bio !== "" && (
          <p
            className="font-serif"
            style={{
              fontSize: 13,
              lineHeight: 1.45,
              marginTop: 8,
              color: "var(--bcc-text-secondary)",
              display: "-webkit-box",
              WebkitLineClamp: 3,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            {card.bio}
          </p>
        )}

        <div className="min-h-0 flex-1 overflow-hidden">
          {/* Member cards render the trust dossier (VERIFIED / ON THE
              FLOOR, typed-role pills, primary-hall chip, cold-start
              fallback). The front's stats panel already carries
              trust/reviews, so the generic <dl> is skipped for members
              and communities to avoid a duplicate number wall. */}
          {card.card_kind === "member" && card.member_dossier != null ? (
            <MemberDossierBack dossier={card.member_dossier} />
          ) : card.card_kind === "community" && card.community_dossier != null ? (
            <CommunityDossierBack
              dossier={card.community_dossier}
              requirementInStrip={standingStripShowsRequirement(card)}
            />
          ) : (
            // A column, so the figures can share the room left under the
            // heading (see .bcc-card-back-rows).
            <div className="flex h-full min-h-0 flex-col">
              {/* Stake vocabulary is fixed and not up for debate:
                  Total Stake · Self Delegation · Delegators ·
                  Commission · Rank by stake. One exception: on THORChain
                  the server's counts are bond providers and slash
                  points, so those two rows say so (onchain-count-labels). */}
              {card.onchain_signals != null && (
                <OnchainStatsList
                  signals={card.onchain_signals}
                  chainSlug={figuresChainSlug(card)}
                  chainStopped={card.chain_stopped != null}
                />
              )}

              {card.social_proof?.headline != null && (
                <p
                  className="bcc-mono mt-3 shrink-0"
                  style={{ fontSize: 12, letterSpacing: "0.06em", color: "var(--bcc-text-secondary)" }}
                >
                  {card.social_proof.headline}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      <CardStandingStrip
        card={card}
        kindColor={kindColor}
        flipped={flipped}
        onFlip={onFlip}
      />
    </div>
  );
}

/**
 * 36px identity avatar. Deliberately plain — the accent ring belongs to
 * the front's portrait, and repeating it here would make the back face
 * compete with the front rather than continue it.
 */
function BackAvatar({ card }: { card: Card }) {
  const { image_url: imageUrl, image_fallback_url: imageFallbackUrl, initials } = card.crest;
  const hasImage = imageUrl !== null && imageUrl !== "";

  return (
    <span
      className="relative flex items-center justify-center overflow-hidden rounded-full"
      style={{
        width: 36,
        height: 36,
        flex: "none",
        background: "var(--bcc-surface-hover)",
        border: "1px solid var(--bcc-glass-border)",
      }}
    >
      {hasImage ? (
        // A plain image at 36px: page art can be NFT/IPFS (outside the
        // next/image allowlist, see lib/media.ts), and the front face
        // already paid for the optimized fetch of this same URL. F-187
        // fallback chain; exhausted → initials.
        <FallbackImg
          src={imageUrl}
          fallbackSrc={imageFallbackUrl}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
          placeholder={
            <span
              className="bcc-stencil"
              style={{ fontSize: 14, lineHeight: 1, color: "var(--bcc-text)" }}
            >
              {initials}
            </span>
          }
        />
      ) : (
        <span
          className="bcc-stencil"
          style={{ fontSize: 14, lineHeight: 1, color: "var(--bcc-text)" }}
        >
          {initials}
        </span>
      )}
    </span>
  );
}
