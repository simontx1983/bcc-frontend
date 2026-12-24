/**
 * The Standing and Reliability pages: every section title is a heading, a
 * link opens the settings tab that holds the thing it names, and the quest
 * links can be hit with a thumb.
 */

import { cleanup, render, screen, within } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { MeReliabilityResponse, MemberProfile } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  usePathname: () => "/me/progression",
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: unknown; children?: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/hooks/useOAuthConnections", () => ({
  useVerifyXShare: () => ({ mutate: vi.fn(), isPending: false, error: null }),
}));

const { HIT_AREA_44 } = await import("@/components/feed/hitArea");
const { ReliabilityMirrorBody } = await import("@/components/profile/ReliabilityMirrorBody");
const { StandingFileBody } = await import("@/components/profile/StandingFileBody");

afterEach(cleanup);

const ACCOUNT = "/u/me?tab=account";
const DETAILS = "/u/me?tab=profile";

const quest = (slug: string) => ({ slug, label: slug, hint: "", done: false, category: "engagement" });

const RANKED = {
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
  quests: {
    completed_count: 0,
    total_count: 3,
    pct: 0,
    items: [quest("share_x"), quest("first_vote"), quest("explore_projects")],
  },
};

const NEW_MEMBER = {
  member_state: "new_member",
  readiness: {
    profile_setup: false,
    verified_identity: false,
    qualifying_contribution: false,
    confirmation_due_at: null,
  },
};

function profile(progression: Record<string, unknown>): MemberProfile {
  return {
    id: 7,
    handle: "anvil",
    display_name: "Anvil",
    is_self: true,
    member_state: progression["member_state"],
    reputation_tier: "neutral",
    reputation_tier_label: "Neutral",
    rank_label: null,
    trust_score: 41,
    flags: [],
    verifications: { x_verified: false, github_verified: false, wallet_verified: false },
    wallets: [],
    halls: [],
    counts: { blog_posts_written: 0, reviews_written: 0, solids_received: 0 },
    standing: { is_in_good_standing: false, since_label: "", facts: [] },
    progression,
  } as unknown as MemberProfile;
}

const RELIABILITY = {
  operator_reliability: 0,
  reliability_standing: "newly_active",
  since_attestation_count: 0,
  stand_behind_allocation: { slots_total: 1, slots_used: 0, slots_recyclable_count: 0, next_slot_unlocks_at: null },
  track_record: {
    total_attestations: 0,
    outcomes: {
      targets_disputed_and_upheld: 0,
      targets_disputed_and_dismissed: 0,
      targets_received_further_attestations: 0,
      targets_clean_and_active: 0,
    },
  },
  trends: { reliability_30d_ago: 0, reliability_90d_ago: 0, direction: "steady" },
  divergence_state: "untested",
  explainer: { state: "untested", headline: "", body: "" },
} as MeReliabilityResponse;

/** The section titles, as a screen reader's heading list says them. */
const headings = () => screen.getAllByRole("heading", { level: 2 });

/** The link in the list row that starts with this label. */
function rowLink(label: string): HTMLElement {
  const row = screen
    .getAllByRole("listitem")
    .find((item) => within(item).queryByText(label) !== null);
  if (row === undefined) throw new Error(`no row "${label}"`);
  return within(row).getByRole("link");
}

describe("section titles are headings", () => {
  it("on the Standing page, without the file number", () => {
    render(<StandingFileBody profile={profile(RANKED)} />);
    for (const name of ["CURRENT GRADE", "VERIFIED IDENTITY", "ON THE FLOOR", "RANK PROGRESS", "REQUIREMENTS", "VESTING & STANDING", "TRUST QUESTS"]) {
      expect(screen.getByRole("heading", { level: 2, name })).toBeInTheDocument();
    }
    expect(headings()[0]).toHaveTextContent("FILE 01 // CURRENT GRADE");
  });

  it("on the Reliability page, without the file number", () => {
    render(<ReliabilityMirrorBody reliability={RELIABILITY} />);
    for (const name of ["STANDING", "WHERE YOU'VE SHOWN UP", "HOW THIS WORKS"]) {
      expect(screen.getByRole("heading", { level: 2, name })).toBeInTheDocument();
    }
    expect(headings()[0]).toHaveTextContent("FILE 01 // STANDING");
  });

  it("keep the look of the small label: the page-wide heading weight and line height don't apply", () => {
    render(<StandingFileBody profile={profile(RANKED)} />);
    render(<ReliabilityMirrorBody reliability={RELIABILITY} />);
    for (const heading of headings()) expect(heading).toHaveClass("bcc-mono", "font-normal", "leading-[1.6]");
  });
});

describe("links open the settings tab that holds the thing", () => {
  it.each([
    ["WALLET", ACCOUNT],
    ["GITHUB", ACCOUNT],
    ["X", ACCOUNT],
    ["PROFILE", DETAILS],
  ])("verified identity: %s → %s", (label, href) => {
    render(<StandingFileBody profile={profile(RANKED)} />);
    expect(rowLink(label)).toHaveAttribute("href", href);
  });

  it("getting started: the profile step opens Details, the identity step Account", () => {
    render(<StandingFileBody profile={profile(NEW_MEMBER)} />);
    const section = screen.getByRole("heading", { name: "GETTING STARTED" }).closest("section");
    if (section === null) throw new Error("no section");
    expect(within(section).getByRole("link", { name: "Complete →" })).toHaveAttribute("href", DETAILS);
    expect(within(section).getByRole("link", { name: "Verify →" })).toHaveAttribute("href", ACCOUNT);
  });

  it("the share step without X opens Account", () => {
    render(<StandingFileBody profile={profile(RANKED)} />);
    expect(screen.getByRole("link", { name: "Connect X first →" })).toHaveAttribute("href", ACCOUNT);
  });
});

describe("quest links", () => {
  it("are 44px to tap, and the two under each other have room for it", () => {
    render(<StandingFileBody profile={profile(RANKED)} />);
    const names = ["Connect X first →", "Browse members →", "Communities →", "Validators →"];
    for (const name of names) {
      expect(screen.getByRole("link", { name })).toHaveClass(...HIT_AREA_44.split(" "));
    }
    // A 12px label is 19.2px high at line height 1.6: 28px between two makes 47px from middle to middle.
    expect(screen.getByRole("link", { name: "Communities →" }).parentElement).toHaveClass("gap-7");
  });
});
