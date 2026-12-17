/**
 * NewMemberChip — the explicit New Member account-state label (Rank
 * redesign Phase 5, C8).
 *
 * NOT a rank: a New Member holds no rung on the earned ladder, so this
 * chip is deliberately visually distinct from RankChip — squared
 * corners and a dashed border instead of the rounded rank pill, muted
 * text. It reads as a status stamp, not an identity credential.
 *
 * TIER: the chip itself claims no rank, but a card must still show the
 * member's reputation tier, and the rank chip's dot was the only place a
 * member card carried it. Pass `reputationTier` + `tierLabel` (the card
 * does) and the chip shows the same dot as RankChip, with the same
 * screen-reader text and tooltip suffix. Leave them off (profile page,
 * which has its own tier chip) and the chip is the plain stamp. An
 * unknown band renders no dot, never a neutral fallback.
 *
 * Render rule (enforced at call sites, restated here because it is the
 * whole point): render this ONLY when the payload says
 * `member_state === "new_member"`. When `member_state` is absent (old
 * backend, partial hydration, failure) render NOTHING — absence is
 * "no information", never "new member".
 *
 * Server component-safe: no state, no effects, no browser APIs. Theme
 * aware via --bcc-* tokens.
 */

import type { ReputationTier } from "@/lib/api/types";
import { DOT_BY_REPUTATION_TIER } from "@/components/profile/tier-dot";

type NewMemberChipSize = "default" | "compact" | "micro" | "card";

// Dot sizes match RankChip's for the same chip size.
const SIZE_STYLES: Record<NewMemberChipSize, { pad: string; font: string; tracking: string; dot: number }> = {
  default: { pad: "px-2.5 py-[3px]", font: "text-[11px]", tracking: "tracking-[0.18em]", dot: 7 },
  compact: { pad: "px-2 py-[2px]", font: "text-[10px]", tracking: "tracking-[0.18em]", dot: 6 },
  micro: { pad: "px-1.5 py-0", font: "text-[9px]", tracking: "tracking-[0.18em]", dot: 5 },
  // The card's header row, the same size as RankChip's `card` size (12px,
  // little tracking) so the two chips read alike on a phone.
  card: { pad: "px-2 py-[2px]", font: "text-[12px]", tracking: "tracking-[0.1em]", dot: 7 },
};

const NEW_MEMBER_TITLE = "New member — getting started on the floor. Ranks are earned.";

export function NewMemberChip({
  size = "default",
  className,
  reputationTier,
  tierLabel,
}: {
  size?: NewMemberChipSize;
  className?: string;
  /** Show the tier dot (cards). Both props, or neither. */
  reputationTier?: ReputationTier;
  tierLabel?: string;
}) {
  const sizeStyles = SIZE_STYLES[size];
  const dot =
    reputationTier !== undefined && tierLabel !== undefined
      ? DOT_BY_REPUTATION_TIER[reputationTier]
      : undefined;

  return (
    <span
      className={[
        "bcc-mono inline-flex items-center gap-1.5 rounded-[3px] border border-dashed border-[var(--bcc-border)] bg-[var(--bcc-surface-active)] text-[var(--bcc-text-secondary)]",
        sizeStyles.tracking,
        sizeStyles.pad,
        sizeStyles.font,
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      title={dot !== undefined ? `${NEW_MEMBER_TITLE} · ${tierLabel} reputation tier` : NEW_MEMBER_TITLE}
    >
      {dot !== undefined && (
        <>
          <span className="sr-only">{`${tierLabel} reputation tier. `}</span>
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
        </>
      )}
      NEW MEMBER
    </span>
  );
}
