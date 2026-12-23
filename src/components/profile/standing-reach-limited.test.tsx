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

  // Contract 3.1 `standing.reach_limited` documents ONE exception: an NFT
  // holder room lifts the limit for that room's ACTIVE members. Copy that
  // says flatly "nobody sees your posts" would tell a member their posts are
  // hidden where they are not, which is the worse way to be wrong.
  it("both strings carry the room exception, so neither promises more privacy than there is", () => {
    for (const copy of [REACH_LIMITED_NOTE, REACH_LIMITED_ACTIVITY]) {
      expect(copy).toContain("NFT holder room");
      expect(copy).toContain("active member");
    }
  });

  // The asymmetry this field exists for: the member keeps seeing their own
  // posts, so the limit is invisible to them unless they are told.
  it("the note says the member still sees their own posts", () => {
    expect(REACH_LIMITED_NOTE).toContain("You still see your posts");
  });

  // A review is NOT untouched. getCautionAndRiskyUserIdsForExclusion() has
  // three callers on bcc-trust main, and FloorLedgerService drops this
  // member's review/vouch/stand_behind rows from the landing ledger
  // (review agent, 2026-12-08). The claim is scoped to the page a review is
  // about, which no reviews-list reader filters; it must not widen back to
  // "your comments and reviews aren't affected".
  it("the reviews claim is scoped to the page, never a blanket not-affected", () => {
    for (const copy of [REACH_LIMITED_NOTE, REACH_LIMITED_ACTIVITY]) {
      expect(copy).toContain("on the pages you review");
      expect(copy).not.toMatch(/reviews (aren't|are not) affected/i);
      expect(copy).not.toMatch(/still reach (other members|them)/i);
    }
  });

  // Neither surface the copy stays silent about may be asserted into it by
  // accident: mentioning them is a product call that has not been made.
  it("says nothing about the landing ledger or suggestions", () => {
    for (const copy of [REACH_LIMITED_NOTE, REACH_LIMITED_ACTIVITY]) {
      expect(copy).not.toMatch(/ledger|suggestion/i);
    }
  });

  it("the copy carries no dates or counts", () => {
    for (const copy of [REACH_LIMITED_NOTE, REACH_LIMITED_ACTIVITY]) {
      expect(copy).not.toMatch(/\d|until|days?\b|week|month/i);
    }
  });
});
