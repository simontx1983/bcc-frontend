/**
 * RankChip — the canonical "rank flavored by tier" identity chip.
 *
 * Renders the user's rank (`Apprentice`/`Journeyman`/`Veteran`) as the
 * single visible word on a tier-tinted pill, preceded by a small colored
 * TRUST DOT for the §C1 reputation tier. The tier is not a competing
 * word — the dot carries it as color; the rank carries the meaning. Dot
 * first, then rank.
 *
 * The pill fill, the border and the dot all take the tier hue; the rank
 * word stays NEUTRAL (--bcc-text) at every size. See .bcc-rank-chip in
 * globals.css for why that's a rule rather than a preference.
 *
 * Visual hierarchy (load-bearing):
 *   - rank = primary → uppercase word, dominant in the chip
 *   - tier = supporting → the leading dot (glows for caution/trusted/
 *     elite; calm/no-glow for neutral), atmospheric
 *
 * Accessibility: the tier_label is announced to screen readers via an
 * `sr-only` prefix and exposed as a `title` tooltip. Sighted users see
 * the rank word; the tier comes through as the dot color.
 *
 * Color source is `reputationTier` — the 5-band axis, risky-RED dot
 * included. The `cardTier` fallback that used to sit beside it was removed
 * in v1.57 along with the rarity vocabulary; see DOT_BY_REPUTATION_TIER.
 */

"use client";

import { type CSSProperties, useId, useState } from "react";

import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { RankInfoModal } from "@/components/identity/RankInfoModal";
import type { ReputationTier } from "@/lib/api/types";

type RankChipSize = "default" | "compact" | "micro" | "card";

interface RankChipProps {
  /**
   * The trust-band signal (`risky | caution | neutral | trusted | elite`),
   * already server-resolved.
   *
   * REQUIRED as of v1.57. It was optional, with a `cardTier` fallback for
   * view-models that shipped no reputation_tier — and that fallback could
   * not express `risky` at all, so those surfaces rendered a risky member
   * as neutral grey. Making it required is what forces every caller to
   * carry the real band.
   */
  reputationTier: ReputationTier;
  /** Pre-rendered §A2 tier display string ("Trusted", etc.) — used for sr-only + tooltip only. */
  tierLabel: string;
  /**
   * Pre-rendered rank display string ("Journeyman", etc.). When empty
   * the component renders nothing — caller doesn't need to guard.
   */
  rankLabel: string;
  /**
   * "default" — profile hero (11px text, 7px dot).
   * "compact" — directory rows / member cards (10px text, 6px dot).
   * "micro" — composer identity header, sized to sit beside a name
   * line without exceeding the avatar's height (9px text, 5px dot).
   * "card" — the trading card's header right slot (10px text, 7px dot,
   * wider tracking). Sized against the kind word it sits opposite.
   * All sizes keep the dot proportionally smaller than the rank word.
   */
  size?: RankChipSize;
  className?: string;
  /**
   * When set, the chip becomes a button that opens the Rank & Trust
   * explainer modal (RankInfoModal) for this member. Omitted → the chip
   * is inert display only (directory rows, member cards, etc.).
   */
  handle?: string;
  /**
   * When provided, a click calls this instead of opening the modal via
   * local state — used by AvatarHovercard/MentionHovercard, which own
   * the modal themselves (rendered as a sibling of the hovercard, not a
   * descendant of this chip) specifically so it survives the hovercard
   * closing. A modal rendered here as RankChip's own child would unmount
   * along with it the instant the hovercard above it closes — which is
   * exactly the "click closes the card, opens the modal" behavior this
   * exists to support: the two need to become independent of each
   * other's lifecycle, not just of each other's timing. Omitted → RankChip
   * manages the modal itself (PostDetail sidebar, directory rows, etc.),
   * unchanged from before.
   */
  onOpenRankInfo?: () => void;
  /**
   * False → the chip shows the rank only: no tier dot or tint, and the
   * tooltip and screen-reader text name no tier, the same output as an
   * unknown band. A card passes `!scoreShowsWords(card)`. While the card
   * says "No score yet", the tier is only the starting tier, and it reads
   * like a verdict next to the words (Phillip, 2026-12-03). A member shows
   * the tier from the start (Phillip, 2026-12-15).
   * The caller decides; the chip has no rule of its own. Default true.
   */
  showTier?: boolean;
}

// Tier DOT — overrides the Sprint-4 "no per-tier color" decision (read
// docs/Sprint-4-audit). That pass removed color because it imported
// NFT-rarity / collectible-scarcity reading ("we don't rank people").
// This dot is a DIFFERENT signal: a trust/RISK band (red = be cautious
// of this user/page → gold = elite), not a scarcity palette. The colors
// are the semantic --bcc-trust-* ramp (the rarity set is retired).
//
// Keyed directly by reputation_tier — the only tier axis as of v1.57.
//
// A `cardTier` fallback used to sit beside this for card-only view-models
// that shipped no reputation_tier. It is gone: the rarity slugs it consumed
// are retired, and it was structurally incapable of showing `risky` (the
// server mapped risky → card_tier:null), so any surface that fell back to
// it rendered the product's most safety-relevant state as neutral grey.
// The server now emits reputation_tier on every author and card surface.
const DOT_BY_REPUTATION_TIER: Record<ReputationTier, { color: string; glow: boolean }> = {
  risky:   { color: "var(--bcc-trust-risky)",   glow: true  },
  caution: { color: "var(--bcc-trust-caution)", glow: true  },
  neutral: { color: "var(--bcc-trust-neutral)", glow: false },
  trusted: { color: "var(--bcc-trust-trusted)", glow: true  },
  elite:   { color: "var(--bcc-trust-proven)",  glow: true  },
};

// Mono at these sizes with wide tracking reads thin at the default weight,
// so every size carries font-semibold.
const SIZE_STYLES: Record<
  RankChipSize,
  { dot: number; gap: string; pad: string; font: string; tracking: string }
> = {
  default: { dot: 7, gap: "gap-1.5", pad: "py-[3px] pl-1.5 pr-2.5", font: "text-[11px]",   tracking: "tracking-[0.18em]" },
  compact: { dot: 6, gap: "gap-1.5", pad: "py-[2px] pl-1.5 pr-2",   font: "text-[10px]",   tracking: "tracking-[0.18em]" },
  micro:   { dot: 5, gap: "gap-1",   pad: "py-0 pl-1 pr-1.5",       font: "text-[9px]",    tracking: "tracking-[0.18em]" },
  card:    { dot: 7, gap: "gap-1.5", pad: "py-[2px] pl-1.5 pr-2",   font: "text-[10px]",   tracking: "tracking-[0.17em]" },
};

/** What a chip that opens the Rank & Trust explainer says about itself. */
const CHIP_HELP = "What does this mean?";

export function RankChip({
  reputationTier,
  tierLabel,
  rankLabel,
  size = "default",
  className,
  handle,
  onOpenRankInfo,
  showTier = true,
}: RankChipProps) {
  const [open, setOpen] = useState(false);
  const helpId = useId();

  if (rankLabel === "") {
    return null;
  }

  const sizeStyles = SIZE_STYLES[size];
  // One path, no *substitute* band: reputationTier is required, so every
  // chip resolves a real band. The old two-branch resolution existed only
  // to cope with view-models that shipped no reputation_tier, and its
  // fallback silently rendered them — risky included — as neutral grey.
  //
  // The lookup is nonetheless guarded, because TypeScript only polices our
  // callers, not the wire: a tier the client doesn't know about (a server
  // ahead of a deployed bundle) would otherwise be `undefined` here and
  // throw on `dot.glow` below — taking out the whole feed row, not just
  // the chip. On an unknown band we render the rank word with NO dot:
  // showing no tier is honest, and defaulting to neutral grey is exactly
  // the v1.57 defect (a risky member reading as safe). Never reintroduce a
  // colored fallback here. `showTier` false takes the same no-tier path.
  const dot: { color: string; glow: boolean } | undefined = showTier
    ? DOT_BY_REPUTATION_TIER[reputationTier]
    : undefined;

  // Both axes, same order as the chip reads. The `!== null` guards these
  // replaced were dead — tierLabel is typed `string`, never null.
  const tooltip =
    dot !== undefined
      ? `${rankLabel} rank · ${tierLabel} reputation tier`
      : `${rankLabel} rank`;

  const baseClass = [
    "bcc-rank-chip bcc-mono inline-flex items-center rounded-full font-semibold",
    dot === undefined ? "bcc-rank-chip-untiered" : "",
    sizeStyles.gap,
    sizeStyles.pad,
    sizeStyles.font,
    sizeStyles.tracking,
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  // The tier hue drives the pill fill, the border and the dot. Handed to
  // CSS as a custom property (see .bcc-rank-chip in globals.css) rather
  // than written as an inline border/background, so the :hover rule can
  // still take effect.
  const tierStyle =
    dot !== undefined ? ({ ["--chip-tier" as string]: dot.color } as CSSProperties) : undefined;

  const inner = (
    <>
      {/*
        Name BOTH axes for screen readers. The visible chip distinguishes
        them by form — dot = tier, word = rank — which is invisible to a
        reader; without this it announced only "<tier> reputation tier"
        followed by a bare word, leaving the rank unlabelled. The dot is
        aria-hidden because this text carries it, and so is the visible
        word: this sentence is all a screen reader hears. It ends with a
        full stop, never an em dash, which was read aloud as "dash".
      */}
      <span className="sr-only">
        {rankLabel} rank
        {dot !== undefined ? `, ${tierLabel} reputation tier` : ""}.{" "}
      </span>
      {dot !== undefined && (
        <span
          aria-hidden
          style={{
            width: sizeStyles.dot,
            height: sizeStyles.dot,
            borderRadius: "9999px",
            background: dot.color,
            flexShrink: 0,
            boxShadow: dot.glow ? `0 0 5px ${dot.color}` : undefined,
          }}
        />
      )}
      <span aria-hidden>{rankLabel.toUpperCase()}</span>
    </>
  );

  // Inert display (directory rows, member cards) when no handle.
  if (handle === undefined) {
    return (
      <span className={baseClass} style={tierStyle} title={tooltip}>
        {inner}
      </span>
    );
  }

  // Interactive: the whole pill opens the Rank & Trust explainer. stop
  // propagation + preventDefault so a click doesn't also trigger an
  // enclosing card link / row navigation.
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (onOpenRankInfo !== undefined) {
            onOpenRankInfo();
          } else {
            setOpen(true);
          }
        }}
        aria-haspopup="dialog"
        data-bcc-tour="rankchip.trigger"
        // The tooltip for sighted users names the chip; for a screen reader
        // the description is just the question (aria-describedby, a hidden
        // span). A `title` is the description only when nothing else is, so
        // the name isn't read twice, and neither has a dash ("dash" aloud).
        title={`${tooltip}. ${CHIP_HELP}`}
        aria-describedby={helpId}
        style={tierStyle}
        // Hover/focus styling lives in .bcc-rank-chip (globals.css) so it can
        // intensify the TIER tint instead of swapping to accent — the inline
        // tier style would beat any hover class on specificity. The
        // motion-reduce guard is kept from the Phase 9 a11y sweep.
        // Drawn 20–24px tall; HIT_AREA_44 makes the tap area 44 (B-10).
        className={`${HIT_AREA_44} ${baseClass} cursor-pointer transition-colors motion-reduce:transition-none`}
      >
        {inner}
      </button>
      <span id={helpId} hidden>
        {CHIP_HELP}
      </span>
      {/* Only self-manages the modal when the caller hasn't taken ownership
          of it (see onOpenRankInfo doc). */}
      {onOpenRankInfo === undefined && open && (
        <RankInfoModal
          handle={handle}
          reputationTier={reputationTier}
          tierLabel={showTier ? tierLabel : null}
          rankLabel={rankLabel}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

// ──────────────────────────────────────────────────────────────────────
// TrustChip — the tier-led sibling of RankChip: "● TRUSTED 72".
//
// Same chip, same .bcc-rank-chip CSS, same --chip-tier hand-off, same dot
// table and the same RankInfoModal trigger — the difference is only what
// the visible words are. RankChip leads with the earned rank and lets the
// dot carry the tier; TrustChip names the tier itself (the server's
// pre-rendered `tierLabel`, uppercased) and, when the server sent one,
// the numeric trust score after it.
//
// Unlike RankChip it does NOT depend on rank, so it renders for New
// Members too. The word and the number stay neutral — the dot, border and
// fill carry the hue (doctrine: color the mark, not the word).
// ──────────────────────────────────────────────────────────────────────

type TrustChipSize = "default" | "compact";

interface TrustChipProps {
  reputationTier: ReputationTier;
  /** Pre-rendered §A2 tier display string ("Trusted"). Rendered uppercased, never derived. */
  tierLabel: string;
  /**
   * Server trust score (0–100). Undefined → the chip shows the tier word
   * alone; the number is never estimated.
   */
  score?: number | undefined;
  /** "default" — 24px tall (headers). "compact" — dense rows (bylines, lists). */
  size?: TrustChipSize;
  /** Same contract as RankChip.handle: set → the chip opens RankInfoModal. */
  handle?: string;
  /** Same contract as RankChip.onOpenRankInfo. */
  onOpenRankInfo?: () => void;
  className?: string;
}

const TRUST_SIZE_STYLES: Record<
  TrustChipSize,
  { dot: number; gap: string; pad: string; font: string; height: string }
> = {
  default: { dot: 7, gap: "gap-1.5", pad: "pl-1.5 pr-2.5", font: "text-[11px]", height: "h-6" },
  compact: { dot: 6, gap: "gap-1.5", pad: "py-[2px] pl-1.5 pr-2", font: "text-[10px]", height: "" },
};

export function TrustChip({
  reputationTier,
  tierLabel,
  score,
  size = "default",
  handle,
  onOpenRankInfo,
  className,
}: TrustChipProps) {
  const [open, setOpen] = useState(false);
  const helpId = useId();

  if (tierLabel === "") {
    return null;
  }

  const sizeStyles = TRUST_SIZE_STYLES[size];
  // Same guard as RankChip: an unknown band renders with NO dot and no
  // tint, never with a substitute colour.
  const dot: { color: string; glow: boolean } | undefined =
    DOT_BY_REPUTATION_TIER[reputationTier];
  const hasScore = typeof score === "number" && Number.isFinite(score);

  const tooltip = hasScore
    ? `${tierLabel} reputation tier · trust score ${score}`
    : `${tierLabel} reputation tier`;

  const baseClass = [
    "bcc-rank-chip bcc-mono inline-flex items-center rounded-full font-semibold tracking-[0.18em]",
    dot === undefined ? "bcc-rank-chip-untiered" : "",
    sizeStyles.gap,
    sizeStyles.pad,
    sizeStyles.font,
    sizeStyles.height,
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  const tierStyle =
    dot !== undefined ? ({ ["--chip-tier" as string]: dot.color } as CSSProperties) : undefined;

  const inner = (
    <>
      {/* All a screen reader hears (the visible words are aria-hidden). It
          ends with a full stop, not an em dash, which was read aloud as "dash". */}
      <span className="sr-only">
        {tierLabel} reputation tier{hasScore ? `, trust score ${score}` : ""}.{" "}
      </span>
      {dot !== undefined && (
        <span
          aria-hidden
          data-testid="trust-chip-dot"
          style={{
            width: sizeStyles.dot,
            height: sizeStyles.dot,
            borderRadius: "9999px",
            background: dot.color,
            flexShrink: 0,
            boxShadow: dot.glow ? `0 0 5px ${dot.color}` : undefined,
          }}
        />
      )}
      <span aria-hidden>{tierLabel.toUpperCase()}</span>
      {hasScore && <span aria-hidden className="tabular-nums">{score}</span>}
    </>
  );

  if (handle === undefined) {
    return (
      <span className={baseClass} style={tierStyle} title={tooltip}>
        {inner}
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (onOpenRankInfo !== undefined) {
            onOpenRankInfo();
          } else {
            setOpen(true);
          }
        }}
        aria-haspopup="dialog"
        // As RankChip's: the name in the tooltip, only the question in
        // the description, no dash.
        title={`${tooltip}. ${CHIP_HELP}`}
        aria-describedby={helpId}
        style={tierStyle}
        // Drawn 20–24px tall; HIT_AREA_44 makes the tap area 44 (B-10).
        className={`${HIT_AREA_44} ${baseClass} cursor-pointer transition-colors motion-reduce:transition-none`}
      >
        {inner}
      </button>
      <span id={helpId} hidden>
        {CHIP_HELP}
      </span>
      {onOpenRankInfo === undefined && open && (
        <RankInfoModal
          handle={handle}
          reputationTier={reputationTier}
          tierLabel={tierLabel}
          // No rank on this chip — the modal resolves the member's real
          // rank from its own profile read (and "" falls back cleanly).
          rankLabel=""
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
