/**
 * MemberDetailHeader (UI audit A18): what a member's header shows and, more
 * importantly, what it never shows: unverified checks, wallet addresses,
 * follower or watcher counts. It replaced TrustHeader, whose guarantees are
 * carried over here one by one. The client action children are stubbed;
 * their own suites cover them.
 */

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BUTTON_ROLE } from "@/components/ui/button-roles";
import type { MemberProfile } from "@/lib/api/types";

const cluster = vi.hoisted(() => ({ props: [] as Array<Record<string, unknown>> }));
const nudge = vi.hoisted(() => ({ props: [] as Array<Record<string, unknown>> }));
const review = vi.hoisted(() => ({ props: [] as Array<Record<string, unknown>> }));

vi.mock("@/components/identity/RankInfoModal", () => ({ RankInfoModal: () => null }));
vi.mock("@/components/profile/AttestationActionCluster", () => ({
  AttestationActionCluster: (p: Record<string, unknown>) => {
    cluster.props.push(p);
    return <div data-testid="attestation-cluster" />;
  },
}));
vi.mock("@/components/identity/MemberFollowButton", () => ({
  MemberFollowButton: () => <button type="button">Watch</button>,
}));
vi.mock("@/components/profile/ProfileMessageButton", () => ({
  ProfileMessageButton: () => <button type="button">Message</button>,
}));
vi.mock("@/components/review/ReviewCallout", () => ({
  ReviewCallout: (p: Record<string, unknown>) => {
    review.props.push(p);
    return <button type="button">Write a review</button>;
  },
}));
vi.mock("@/components/profile/BlockToggle", () => ({ BlockToggle: () => <button type="button">Block</button> }));
vi.mock("@/components/settings/RecoveryEmailNudge", () => ({
  RecoveryEmailNudge: (p: Record<string, unknown>) => {
    nudge.props.push(p);
    return <span data-testid="recovery-nudge" />;
  },
}));
vi.mock("@/components/common/ShareButton", () => ({
  ShareButton: () => <button type="button">Share</button>,
}));
vi.mock("next/image", () => ({ default: () => null }));
// SignedOutProfileActions builds its sign-in link from the pathname.
vi.mock("next/navigation", () => ({ usePathname: () => "/u/alice" }));
vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" },
}));
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: { href: string; children: React.ReactNode } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { MemberDetailHeader } from "./MemberDetailHeader";

afterEach(() => {
  cleanup();
  cluster.props = [];
  nudge.props = [];
  review.props = [];
});

const WALLET = "0x1234567890abcdef1234567890abcdef12345678";

/** Overrides may set an optional field to `undefined` to model "absent". */
type ProfileOverrides = { [K in keyof MemberProfile]?: MemberProfile[K] | undefined };

function makeProfile(overrides: ProfileOverrides = {}): MemberProfile {
  return {
    id: 7,
    user_id: 7,
    handle: "alice",
    display_name: "Alice",
    avatar_url: "",
    joined_at: "2026-01-01T00:00:00Z",
    trust_score: 72,
    reputation_tier: "trusted",
    reputation_tier_label: "Trusted",
    member_state: "ranked",
    rank: "journeyman",
    rank_label: "Journeyman",
    is_in_good_standing: true,
    flags: [],
    bio: "",
    halls: [],
    wallets: [
      {
        id: 1,
        address: WALLET,
        address_short: "0x1234…5678",
        chain_slug: "ethereum",
        chain_name: "Ethereum",
        is_primary: true,
        verified_at: "",
      },
    ],
    attestation_summary: { vouch_count: 3, stand_behind_count: 1 },
    verifications: {
      x_verified: true,
      x_username: "alice_x",
      github_verified: false,
      github_username: "alice-gh",
      wallets_verified: 1,
      profile_completeness: 80,
    },
    counts: {
      followers: 987,
      following: 654,
      watching_size: 321,
      reviews_written: 0,
      reviews_received: 0,
      disputes_signed: 0,
      solids_given: 0,
      solids_received: 0,
      blog_posts_written: 0,
    },
    permissions: {
      can_vouch: { allowed: true, unlock_hint: null },
      can_stand_behind: { allowed: true, unlock_hint: null },
      can_report: { allowed: true, unlock_hint: null },
    },
    card: { id: 9, permissions: {}, review_target_id: 7, viewer_has_reviewed: false },
    ...overrides,
  } as unknown as MemberProfile;
}

describe("MemberDetailHeader: what it shows", () => {
  it("the review form gets the card's own answer about Caution", () => {
    const can_review_caution = { allowed: false, unlock_hint: null, reason_code: "points_required", points: 1.2, minimum: 3 };
    const card = { ...makeProfile().card, permissions: { can_review_caution } } as unknown as MemberProfile["card"];
    render(<MemberDetailHeader profile={makeProfile({ card })} isOwner={false} viewerAuthed />);
    expect(review.props[0]?.["cautionPermission"]).toBe(can_review_caution);
  });

  it("the name is the page's <h1>, under the MEMBER kind word, with the @handle", () => {
    render(<MemberDetailHeader profile={makeProfile()} isOwner={false} viewerAuthed />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("Alice");
    expect(screen.getByText("member")).toBeInTheDocument();
    expect(screen.getByText("@alice")).toBeInTheDocument();
  });

  it("an email-shaped handle is not shown behind an @", () => {
    render(<MemberDetailHeader profile={makeProfile({ handle: "a@b.co" })} isOwner={false} viewerAuthed />);
    expect(screen.queryByText(/@a@b\.co/)).toBeNull();
  });

  it("the stats strip is Trust alone, reputation_score first", () => {
    const { unmount } = render(<MemberDetailHeader profile={makeProfile()} isOwner={false} viewerAuthed />);
    const strip = screen.getByRole("term").closest("dl")!;
    expect(within(strip).getAllByRole("term").map((t) => t.textContent)).toEqual(["Trust"]);
    expect(within(strip).getByRole("definition").textContent).toBe("72");
    unmount();
    render(<MemberDetailHeader profile={makeProfile({ reputation_score: 55 })} isOwner={false} viewerAuthed />);
    expect(screen.getByRole("definition").textContent).toBe("55");
  });

  it("chips: rank, tier, GOOD STANDING, and only the verified checks", () => {
    render(<MemberDetailHeader profile={makeProfile()} isOwner={false} viewerAuthed />);
    expect(screen.getByText("JOURNEYMAN")).toBeInTheDocument();
    expect(screen.getByText("GOOD STANDING")).toBeInTheDocument();
    const line = screen.getByTestId("member-header-verifications");
    // `display: contents` drops list semantics in older Safari; the role keeps them.
    expect(line).toHaveAttribute("role", "list");
    expect(line.textContent).toContain("3 VOUCH");
    expect(line.textContent).toContain("1 BACKS");
    expect(line.textContent).toContain("X");
    expect(line.textContent).toContain("WALLET");
    // github_verified is false: omitted even though a username is present.
    expect(line.textContent).not.toContain("GITHUB");
    expect(within(line).queryByText(/alice-gh/)).toBeNull();
  });

  it("the watcher view drops the verification chips (dev note 28)", () => {
    render(<MemberDetailHeader profile={makeProfile({ viewer_is_watching: true })} isOwner={false} viewerAuthed />);
    expect(screen.queryByTestId("member-header-verifications")).toBeNull();
    expect(screen.getByRole("definition").textContent).toBe("72");
  });

  it("no verification chips at all when nothing is verified and no summary shipped", () => {
    const profile = makeProfile({
      attestation_summary: undefined,
      verifications: {
        x_verified: false,
        x_username: null,
        github_verified: false,
        github_username: null,
        wallets_verified: 0,
        profile_completeness: 0,
      },
    });
    render(<MemberDetailHeader profile={profile} isOwner={false} viewerAuthed />);
    expect(screen.queryByTestId("member-header-verifications")).toBeNull();
  });

  it("C8: new_member → NEW MEMBER chip; member_state absent → no rank chip", () => {
    const { unmount } = render(
      <MemberDetailHeader
        profile={makeProfile({ member_state: "new_member", rank: null, rank_label: null })}
        isOwner={false}
        viewerAuthed
      />,
    );
    expect(screen.getByText("NEW MEMBER")).toBeInTheDocument();
    unmount();
    render(<MemberDetailHeader profile={makeProfile({ member_state: undefined })} isOwner={false} viewerAuthed />);
    expect(screen.queryByText("NEW MEMBER")).toBeNull();
    expect(screen.queryByText("JOURNEYMAN")).toBeNull();
  });

  it("a sub-page's back link (About → the profile)", () => {
    render(
      <MemberDetailHeader
        profile={makeProfile()}
        isOwner={false}
        viewerAuthed={false}
        backHref={"/u/alice" as never}
        backLabel="Back to profile"
      />,
    );
    expect(screen.getByRole("link", { name: /BACK TO PROFILE/ })).toHaveAttribute("href", "/u/alice");
  });
});

describe("MemberDetailHeader: what it never shows", () => {
  it("never a wallet address or a follower/watcher count", () => {
    const { container } = render(<MemberDetailHeader profile={makeProfile()} isOwner={false} viewerAuthed />);
    const text = container.textContent ?? "";
    expect(text).not.toContain(WALLET);
    expect(text).not.toContain("0x1234");
    expect(text).not.toContain("987");
    expect(text).not.toContain("654");
    expect(text).not.toContain("321");
    expect(text).not.toMatch(/watchers|followers/i);
  });
});

describe("MemberDetailHeader: actions", () => {
  it("a signed-in visitor: Watch, Message, Vouch/Back/Report in one cluster, Review, Block", () => {
    render(<MemberDetailHeader profile={makeProfile()} isOwner={false} viewerAuthed />);
    for (const name of ["Watch", "Message", "Write a review", "Block"]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
    expect(cluster.props).toHaveLength(1);
    const p = cluster.props[0]!;
    expect(p["targetKind"]).toBe("user_profile");
    expect(p["targetId"]).toBe(7);
    expect(Object.keys(p)).toEqual(expect.arrayContaining(["canVouch", "canStandBehind", "canReport"]));
    expect(screen.queryByRole("link", { name: "Edit profile" })).toBeNull();
    expect(screen.queryByTestId("recovery-nudge")).toBeNull();
  });

  it("signed out: one SIGN IN TO VOUCH link in the cluster's place, and Block; no Watch, Message or Review", () => {
    render(<MemberDetailHeader profile={makeProfile()} isOwner={false} viewerAuthed={false} />);
    // Not the cluster: three locked buttons each saying "Sign in to…" read
    // as broken (credibility audit 2026-12-03, #4).
    expect(screen.queryByTestId("attestation-cluster")).toBeNull();
    expect(cluster.props).toHaveLength(0);
    const link = screen.getByRole("link", { name: "SIGN IN TO VOUCH" });
    expect(link).toHaveAttribute("href", "/login?callbackUrl=%2Fu%2Falice");
    expect(screen.getByText("Members can vouch for, back and report other members.")).toBeInTheDocument();
    for (const name of ["Watch", "Message", "Write a review"]) {
      expect(screen.queryByRole("button", { name })).toBeNull();
    }
    // Block self-hides via can_block; signed out it still mounts.
    expect(screen.getByRole("button", { name: "Block" })).toBeInTheDocument();
  });

  it("signed in, the cluster is the real one and the sign-in link is absent", () => {
    render(<MemberDetailHeader profile={makeProfile()} isOwner={false} viewerAuthed />);
    expect(screen.getByTestId("attestation-cluster")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "SIGN IN TO VOUCH" })).toBeNull();
  });

  it("the owner: Edit profile, Edit About and the recovery-email nudge, all on their own handle; no visitor actions", () => {
    render(<MemberDetailHeader profile={makeProfile()} isOwner viewerAuthed />);
    expect(screen.getByRole("link", { name: "Edit profile" })).toHaveAttribute("href", "/u/alice?tab=profile");
    // Edit About (Figma dev note 39), moved here from the retired
    // TrustHeader with #295: the quiet role, a 44px box.
    const editAbout = screen.getByRole("link", { name: "Edit About" });
    expect(editAbout).toHaveAttribute("href", "/u/alice/about/edit");
    expect(editAbout.className).toBe(BUTTON_ROLE.quiet);
    expect(nudge.props).toHaveLength(1);
    expect(nudge.props[0]?.["href"]).toBe("/u/alice?tab=account");
    expect(screen.queryByTestId("attestation-cluster")).toBeNull();
    for (const name of ["Watch", "Message", "Write a review", "Block"]) {
      expect(screen.queryByRole("button", { name })).toBeNull();
    }
  });

  it("a visitor never gets Edit About", () => {
    render(<MemberDetailHeader profile={makeProfile()} isOwner={false} viewerAuthed />);
    expect(screen.queryByRole("link", { name: "Edit About" })).toBeNull();
  });
});
