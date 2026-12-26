/**
 * F-539: findings the server could not read are not a clean file.
 *
 * `progression.findings_unavailable === true` (with `findings: []`) shows
 * the FINDINGS section as a load failure with a retry, never the list and
 * never nothing. ABSENT is false: every pre-F-539 shape renders exactly as
 * before, which is what makes this safe to ship before the backend field
 * is live. The absent-field cases below are that merge-safety evidence.
 */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { MemberProfile, MemberProgressionRanked, RankFinding } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const router = vi.hoisted(() => ({ refresh: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/me/progression" }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: unknown; children?: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
}));
// The list and the quests have their own suites; here only whether they render.
vi.mock("@/components/profile/FindingsSection", () => ({
  FindingsSection: ({ findings }: { findings: RankFinding[] }) => (
    <div data-testid="findings-list">{findings.length} findings</div>
  ),
}));
vi.mock("@/components/profile/TrustQuestsBlock", () => ({ TrustQuestsBlock: () => <div data-testid="quests" /> }));
vi.mock("@/components/profile/TrustQuestShareAction", () => ({ TrustQuestShareAction: () => null }));
vi.mock("@/components/profile/RankChip", () => ({ RankChip: () => null }));
vi.mock("@/components/identity/NewMemberChip", () => ({ NewMemberChip: () => null }));

const { StandingFileBody } = await import("@/components/profile/StandingFileBody");

const FINDING = {
  id: 9,
  type: "coordinated_voting",
  severity: "minor",
  score_penalty: 5,
  ceiling_rank: null,
  ceiling_expires_at: null,
  penalty_expires_at: "2026-12-30T00:00:00Z",
  appeal_status: "none",
  status: "active",
  created_at: "2026-11-30T00:00:00Z",
} as unknown as RankFinding;

/** `extra` overrides fields; a key set to `undefined` is REMOVED (an absent field, as an old backend sends it). */
function ranked(extra: Record<string, unknown> = {}): MemberProgressionRanked {
  const base = {
    member_state: "ranked",
    rank: "journeyman",
    rank_label: "Journeyman",
    next_rank: "veteran",
    next_rank_label: "Veteran",
    rank_score: 40,
    next_threshold: 80,
    categories: {
      contribution: { score: 10, max: 30 },
      helping: { score: 10, max: 30 },
      recognition: { score: 10, max: 30 },
      outcomes: { score: 10, max: 30 },
    },
    diversity: { contribution_types: 2, journeyman_required: 2, veteran_required: 4 },
    recognizers: { independent: 3, journeyman_required: 3, veteran_required: 6 },
    outcomes: { count: 1, types: 1, veteran_required: 3, veteran_types_required: 2 },
    trust_windows: {
      journeyman: { qualifying: 10, required: 10, window: 30, min_tier: "neutral" },
      veteran: { qualifying: 5, required: 30, window: 60, min_tier: "trusted" },
    },
    vesting: { maturity: 0.8, days_elapsed: 40, span_days: 90 },
    decay: { active: false, points: 0 },
    recovery: null,
    quests: { items: [] },
    ...extra,
  };
  // An absent key is absent, not `undefined` — delete what the caller removed.
  for (const k of Object.keys(extra)) if (extra[k] === undefined) delete (base as Record<string, unknown>)[k];
  return base as unknown as MemberProgressionRanked;
}

function profile(progression: unknown): MemberProfile {
  return {
    handle: "anvil",
    member_state: "ranked",
    rank_label: "Journeyman",
    trust_score: 61,
    reputation_tier: "neutral",
    reputation_tier_label: "Neutral",
    wallets: [],
    halls: [],
    counts: { blog_posts_written: 0, reviews_written: 0, solids_received: 0 },
    verifications: {
      x_verified: false,
      x_username: null,
      github_verified: false,
      github_username: null,
      profile_complete: true,
      profile_completeness: 100,
    },
    progression,
  } as unknown as MemberProfile;
}

const findingsFrame = () => screen.queryByRole("heading", { level: 2, name: "FINDINGS" });
const questsLabel = () => screen.getByRole("heading", { level: 2, name: "TRUST QUESTS" }).textContent ?? "";

beforeEach(() => {
  router.refresh.mockReset();
});
afterEach(cleanup);

describe("absent findings_unavailable renders exactly as before (merge-safety evidence)", () => {
  it("absent field + no findings: no FINDINGS section, TRUST QUESTS keeps 07", () => {
    render(<StandingFileBody profile={profile(ranked({ findings: [] }))} />);
    expect(findingsFrame()).toBeNull();
    expect(screen.queryByText("Couldn't load your findings.")).toBeNull();
    expect(questsLabel()).toMatch(/FILE 07/);
  });

  it("absent field + absent findings (an older backend): the same, no section", () => {
    render(<StandingFileBody profile={profile(ranked({ findings: undefined }))} />);
    expect(findingsFrame()).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(questsLabel()).toMatch(/FILE 07/);
  });

  it("absent field + findings: the list, TRUST QUESTS moves to 08", () => {
    render(<StandingFileBody profile={profile(ranked({ findings: [FINDING] }))} />);
    expect(findingsFrame()).toHaveTextContent("FILE 07");
    expect(screen.getByTestId("findings-list")).toHaveTextContent("1 findings");
    expect(screen.queryByText("Couldn't load your findings.")).toBeNull();
    expect(questsLabel()).toMatch(/FILE 08/);
  });
});

describe("findings_unavailable", () => {
  it("false + no findings: a clean file, no section", () => {
    render(<StandingFileBody profile={profile(ranked({ findings: [], findings_unavailable: false }))} />);
    expect(findingsFrame()).toBeNull();
    expect(questsLabel()).toMatch(/FILE 07/);
  });

  it("true: the section says it couldn't load them and offers Retry — never the list, never nothing", () => {
    render(<StandingFileBody profile={profile(ranked({ findings: [], findings_unavailable: true }))} />);
    expect(findingsFrame()).toHaveTextContent("FILE 07");
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load your findings.");
    expect(screen.queryByTestId("findings-list")).toBeNull();
    expect(questsLabel()).toMatch(/FILE 08/);
    // The rest of the file still renders.
    expect(screen.getByTestId("quests")).toBeInTheDocument();
  });

  it("Retry re-runs the server render that carries the progression", () => {
    render(<StandingFileBody profile={profile(ranked({ findings: [], findings_unavailable: true }))} />);
    fireEvent.click(screen.getByRole("button", { name: /^Retry$/ }));
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });

  it("true wins even if a list came along (all or nothing): the failure, not a partial list", () => {
    render(<StandingFileBody profile={profile(ranked({ findings: [FINDING], findings_unavailable: true }))} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load your findings.");
    expect(screen.queryByTestId("findings-list")).toBeNull();
  });

  it("a New Member's file is unaffected (no findings block at all)", () => {
    render(
      <StandingFileBody
        profile={profile({
          member_state: "new_member",
          rank: null,
          rank_label: null,
          readiness: { items: [], ready: false },
        })}
      />,
    );
    expect(findingsFrame()).toBeNull();
    expect(screen.queryByText("Couldn't load your findings.")).toBeNull();
  });
});
