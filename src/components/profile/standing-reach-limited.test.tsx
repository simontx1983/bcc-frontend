/**
 * F-582 M1 (trust #902): when a Caution or Risky tier limits the member's
 * reach, their OWN Standing file says so, calmly, and stops claiming their
 * posts surface to other members.
 *
 *   - shown only for `is_self` AND `standing.reach_limited === true`;
 *   - false, null ("not disclosed", never false) and absent (a backend
 *     before #902) show nothing, and the usual sentence stays;
 *   - another member's file never shows it, even if the value were true;
 *   - no dates in the copy.
 */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example/wp-json/bcc/v1" } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/me/progression",
  useSearchParams: () => new URLSearchParams(),
}));

import {
  REACH_LIMITED_ACTIVITY,
  REACH_LIMITED_NOTE,
  StandingFileBody,
} from "@/components/profile/StandingFileBody";
import type { MemberProfile } from "@/lib/api/types";

afterEach(cleanup);

const USUAL = "Posts, reviews, and comments you write surface to other members on the floor.";

function profile(over: Record<string, unknown> = {}, standing: Record<string, unknown> | undefined = {}): MemberProfile {
  return {
    id: 7,
    handle: "welder",
    display_name: "Welder",
    is_self: true,
    member_state: "new_member",
    reputation_tier: "caution",
    reputation_tier_label: "Caution",
    rank_label: null,
    trust_score: 41,
    flags: [],
    verifications: { x_verified: false, github_verified: false, wallet_verified: false },
    wallets: [],
    halls: [],
    counts: { blog_posts_written: 0, reviews_written: 0, solids_received: 0 },
    ...(standing === undefined
      ? {}
      : { standing: { is_in_good_standing: false, since_label: "", facts: [], ...standing } }),
    ...over,
  } as unknown as MemberProfile;
}

describe("the reach-limited note", () => {
  it("shows on your own file when the server says exactly true, and the activity line tells the truth", () => {
    render(<StandingFileBody profile={profile({}, { reach_limited: true })} />);
    const note = screen.getByRole("region", { name: "REACH LIMITED" });
    expect(note).toHaveTextContent(REACH_LIMITED_NOTE);
    expect(screen.getByText(REACH_LIMITED_ACTIVITY, { exact: false })).toBeInTheDocument();
    expect(screen.queryByText(USUAL, { exact: false })).toBeNull();
  });

  it.each([
    ["false (your reach is not limited)", { reach_limited: false }],
    ["null (not disclosed: never read as false)", { reach_limited: null }],
    ["absent (a backend before #902)", {}],
  ])("%s → no note, the usual line", (_l, standing) => {
    render(<StandingFileBody profile={profile({}, standing)} />);
    expect(screen.queryByRole("region", { name: "REACH LIMITED" })).toBeNull();
    expect(screen.getByText(USUAL, { exact: false })).toBeInTheDocument();
  });

  it("no standing block at all → no note", () => {
    render(<StandingFileBody profile={profile({}, undefined)} />);
    expect(screen.queryByRole("region", { name: "REACH LIMITED" })).toBeNull();
  });

  it("never on someone else's file, even if the value were true", () => {
    render(<StandingFileBody profile={profile({ is_self: false }, { reach_limited: true })} />);
    expect(screen.queryByRole("region", { name: "REACH LIMITED" })).toBeNull();
    expect(screen.queryByText(REACH_LIMITED_ACTIVITY, { exact: false })).toBeNull();
  });

  it("the copy carries no dates or counts", () => {
    for (const copy of [REACH_LIMITED_NOTE, REACH_LIMITED_ACTIVITY]) {
      expect(copy).not.toMatch(/\d|until|days?\b|week|month/i);
    }
  });
});
