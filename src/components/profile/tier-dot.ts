/**
 * The tier dot's colour table, shared by RankChip and NewMemberChip. A plain
 * module (no "use client") so server components can import it.
 */

import type { ReputationTier } from "@/lib/api/types";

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
export const DOT_BY_REPUTATION_TIER: Record<ReputationTier, { color: string; glow: boolean }> = {
  risky:   { color: "var(--bcc-trust-risky)",   glow: true  },
  caution: { color: "var(--bcc-trust-caution)", glow: true  },
  neutral: { color: "var(--bcc-trust-neutral)", glow: false },
  trusted: { color: "var(--bcc-trust-trusted)", glow: true  },
  elite:   { color: "var(--bcc-trust-proven)",  glow: true  },
};
