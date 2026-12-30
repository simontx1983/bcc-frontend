/**
 * combos.ts — the curated rank×trust states the onboarding reputation
 * demo cycles through. New content, written for this demo — does NOT
 * touch the constitutionally-locked strings in `lib/copy/trust-layer.ts`.
 *
 * Tier labels follow bcc-trust's honest `ReputationTierMap::TIER_LABEL`;
 * the top band is "Elite" (Phillip, 2026-11-24).
 *
 * Border color is null for the three middle bands on purpose — violet/
 * red borders stay rare and meaningful, mirroring the real feed's
 * eventual "only the extremes" rule (task 4, gated separately).
 *
 * `rankLabel` must always be a label the server catalog can emit
 * (GET /bcc/v1/ranks — Apprentice / Journeyman / Veteran; the old
 * client-side rung-list constant was deleted with the Rank redesign
 * Phase 5, and the server catalog is the only rung source).
 * The top rung is **Veteran**; "Master" stays RESERVED per contract
 * v1.58 and "Foreman" stays retired per v1.36 — neither may reappear in
 * demo fixtures. Captions must not imply a rank says anything about
 * skill or trustworthiness; that is the trust axis's job. The
 * `risky-veteran` combo is the load-bearing one — it exists to teach
 * that the two axes are independent.
 */

import type { ReputationTier } from "@/lib/api/types";

export interface ReputationDemoCombo {
  id: string;
  rankLabel: string;
  reputationTier: ReputationTier;
  tierLabel: string;
  /** CSS color value for the post card's border, or null = default border. */
  borderColor: string | null;
  caption: string;
  stokeCount: number;
  commentCount: number;
  shareCount: number;
}

export const REPUTATION_DEMO_COMBOS: readonly ReputationDemoCombo[] = [
  {
    id: "proven-veteran",
    rankLabel: "Veteran",
    reputationTier: "elite",
    tierLabel: "Elite",
    borderColor: "var(--bcc-trust-proven)",
    caption:
      "The highest trust tier on the floor. It takes support from several different members, and months rather than days. The Veteran tag underneath is a separate thing, earned over time by taking part and helping others. The violet is the part other members had to give them.",
    stokeCount: 412,
    commentCount: 58,
    shareCount: 21,
  },
  {
    id: "trusted-apprentice",
    rankLabel: "Apprentice",
    reputationTier: "trusted",
    tierLabel: "Trusted",
    borderColor: null,
    caption:
      "New to the floor, but already vouched for by people with a track record of their own. Trust isn't locked to seniority. A newcomer can earn it when established members vouch for them.",
    stokeCount: 34,
    commentCount: 6,
    shareCount: 2,
  },
  {
    id: "risky-veteran",
    rankLabel: "Veteran",
    reputationTier: "risky",
    tierLabel: "Risky",
    borderColor: "var(--bcc-trust-risky)",
    caption:
      "Rank and trust measure different things. Rank is earned by taking part and helping others over time, and this member has done plenty of both. Trust comes mainly from what other members say about them, and recent reviews have pulled theirs down. Long-standing is not the same as reliable.",
    stokeCount: 19,
    commentCount: 47,
    shareCount: 3,
  },
  {
    id: "neutral-journeyman",
    rankLabel: "Journeyman",
    reputationTier: "neutral",
    tierLabel: "Neutral",
    borderColor: null,
    caption:
      "No red flags, but no long track record either — this is where most members sit while they're still building a public history. Neither a warning nor an endorsement, just the honest starting point.",
    stokeCount: 8,
    commentCount: 1,
    shareCount: 0,
  },
] as const;
