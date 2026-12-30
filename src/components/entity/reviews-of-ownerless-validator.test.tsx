/**
 * The Reviews tab of a validator page nobody owns. The server refuses every
 * review of such a page, so the page offers none and says why. Reviews from
 * before stay readable, and their author can still remove them.
 *
 * The real panel and the real button are rendered; only the list's request
 * and the parts of the page outside the tab are replaced.
 */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as ReactQueryModule from "@tanstack/react-query";

const list = vi.hoisted(() => ({ items: [] as unknown[], isPending: false, error: null as unknown }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {}, replace: () => {}, push: () => {} }),
  usePathname: () => "/v/anvil",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...(await importOriginal<typeof ReactQueryModule>()),
  useQueryClient: () => ({ invalidateQueries: () => {}, removeQueries: () => {} }),
}));
vi.mock("@/hooks/useCardTabs", () => ({
  CARD_REVIEWS_QUERY_KEY_ROOT: ["entities", "reviews"],
  useCardReviews: () => ({
    isPending: list.isPending,
    isError: list.error !== null,
    error: list.error,
    data: list.isPending || list.error !== null ? undefined : {
      pages: [{ items: list.items, pagination: { page: 1, per_page: 10, total: list.items.length, total_pages: 1 } }],
    },
    hasNextPage: false,
  }),
}));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));
vi.mock("@/components/composer/Composer", () => ({ Composer: () => null }));
vi.mock("@/components/review/ReviewReplySection", () => ({ ReviewReplySection: () => null }));
vi.mock("@/components/entity/EntityTabs", () => ({
  EntityTabs: ({ reviewsPanel }: { reviewsPanel?: React.ReactNode }) => <div data-testid="tab">{reviewsPanel}</div>,
}));

function none(name: string) {
  return { [name]: () => null };
}
vi.mock("@/components/announcements/AnnouncementsSection", () => none("AnnouncementsSection"));
vi.mock("@/components/cards/Crest", () => none("Crest"));
vi.mock("@/components/claim/ClaimCallout", () => none("ClaimCallout"));
vi.mock("@/components/common/ShareButton", () => none("ShareButton"));
vi.mock("@/components/disputes/DisputeCallout", () => none("DisputeCallout"));
vi.mock("@/components/entity/EntityWatchButton", () => none("EntityWatchButton"));
vi.mock("@/components/entity/OperatorDescription", () => none("OperatorDescription"));
vi.mock("@/components/messages/MessageValidatorButton", async (original) => ({
  ...(await original<object>()),
  ...none("MessageValidatorButton"),
}));
vi.mock("@/components/profile/AttestationActionCluster", () => none("AttestationActionCluster"));
vi.mock("@/components/profile/ReputationSummaryPanel", () => none("ReputationSummaryPanel"));

const { EntityProfile } = await import("@/components/entity/EntityProfile");

beforeEach(() => {
  list.items = [];
  list.isPending = false;
  list.error = null;
});
afterEach(cleanup);

const NEVER_CLAIMED = "This validator hasn't been claimed yet, so it can't be reviewed.";
const RELEASED = "Nobody has claimed this page right now, so it can't be reviewed.";
const INVITE = "Be the first to write one.";

const ALLOWED = { allowed: true, unlock_hint: null };
const UNCLAIMED = { allowed: false, unlock_hint: null, reason_code: "unclaimed" };

const never = { is_claimed: false, messaging: { destination: "queue", operator: null } };
const released = {
  is_claimed: false,
  messaging: { destination: "unavailable", operator: null },
  permissions: { can_review: ALLOWED, can_vouch: UNCLAIMED },
};
const stopped = { chain_stopped: { reason: "stopped_by_team", year: 2026 } };

const REVIEW = {
  id: 5,
  grade: "A",
  text: "Answers questions within a day.",
  posted_at_label: "3 DAYS AGO",
  author: { handle: "ada", display_name: "Ada", avatar_url: "" },
};

function show(overrides: Record<string, unknown> = {}, viewerAuthed = true) {
  const card = {
    id: 77,
    name: "Anvil",
    handle: "anvil",
    card_kind: "validator",
    is_claimed: true,
    claim_target: null,
    messaging: { destination: "operator", operator: null },
    chain_stopped: null,
    trust_score: 50,
    reputation_tier: "neutral",
    flags: [],
    stats: [],
    chains: null,
    social_proof: null,
    announcements: null,
    viewer_attestation: null,
    viewer_has_endorsed: false,
    viewer_has_reviewed: false,
    endorse_unlock_hint: null,
    permissions: { can_review: ALLOWED, can_vouch: ALLOWED },
    links: { self: "/v/anvil" },
    bio: "",
    crest: { initials: "AV", monogram_color: "#777777", background_kind: "tier", background_value: "neutral", image_url: null },
    ...overrides,
  } as never;
  render(<EntityProfile card={card} kindLabel="VALIDATOR" streamEmptyState={{ title: "", body: "" }} viewerAuthed={viewerAuthed} />);
}

const write = () => screen.queryByRole("button", { name: "WRITE A REVIEW" });
const remove = () => screen.queryByRole("button", { name: "REMOVE YOUR REVIEW" });
const tab = () => screen.getByTestId("tab").textContent ?? "";

describe("the Reviews tab of a validator nobody owns", () => {
  it.each([
    ["never claimed, signed in", never, true, NEVER_CLAIMED],
    ["never claimed, signed out", never, false, NEVER_CLAIMED],
    ["released, signed in", released, true, RELEASED],
    ["released, signed out", released, false, RELEASED],
  ])("%s: no button, no invitation, the reason once", (_name, card, viewerAuthed, reason) => {
    show(card, viewerAuthed);
    expect(write()).toBeNull();
    expect(tab()).toBe(`ReviewsNo reviews of Anvil yet${reason}`);
  });

  it.each([
    ["never claimed", never],
    ["released", released],
  ])("on a stopped network, %s: only that there are none", (_name, card) => {
    show({ ...card, ...stopped });
    expect(write()).toBeNull();
    expect(tab()).toBe("ReviewsNo reviews yet.");
  });

  it("shows old reviews of a released page, with the reason above them where the button was", () => {
    list.items = [REVIEW];
    show(released);
    expect(write()).toBeNull();
    expect(remove()).toBeNull();
    expect(tab()).toMatch(new RegExp(`^${RELEASED}1 Review`));
    expect(tab()).toContain(REVIEW.text);
  });

  it("shows old reviews on a stopped network without a reason", () => {
    list.items = [REVIEW];
    show({ ...released, ...stopped });
    expect(write()).toBeNull();
    expect(tab()).toMatch(/^1 Review/);
    expect(tab()).not.toContain("No reviews yet.");
    // Nor an empty line where the reason would be.
    expect(screen.getByTestId("tab").querySelector("p:empty")).toBeNull();
  });

  it.each([
    ["a running network", released],
    ["a stopped network", { ...released, ...stopped }],
  ])("keeps the author's way to remove their review on %s", (_name, card) => {
    list.items = [REVIEW];
    show({ ...card, viewer_has_reviewed: true });
    expect(remove()).toBeEnabled();
    expect(write()).toBeNull();
  });

  it("invites nobody while the list loads or when it couldn't be read", () => {
    list.isPending = true;
    show(never);
    expect(write()).toBeNull();
    expect(tab()).toBe("ReviewsLoading reviews…");
    cleanup();
    list.isPending = false;
    list.error = new Error("down");
    show(never);
    expect(write()).toBeNull();
    expect(tab()).toContain("Couldn't load reviews.");
  });
});

describe("what the card says about a dispute reaches the button", () => {
  it("removing a disputed review: what that does", () => {
    show({ viewer_has_reviewed: true, viewer_review_disputed: true });
    fireEvent.click(remove()!);
    expect(screen.getByRole("dialog")).toHaveTextContent("If you delete it, the dispute ends");
  });

  it("a review that can't be changed: why", () => {
    show({ permissions: { can_review: { allowed: false, unlock_hint: "Not now.", reason_code: "review_disputed" }, can_vouch: ALLOWED } });
    expect(write()).toBeDisabled();
    expect(tab()).toContain("This review is disputed, so it can't be changed until the dispute ends.");
  });
});

describe("every other page keeps the button and the invitation", () => {
  it.each([
    ["a claimed validator", {}],
    ["a claimed validator on a stopped network", stopped],
    // The same messaging value as a released page, but it has a way to an owner.
    ["a validator with competing claims", { messaging: { destination: "unavailable", operator: null } }],
    ["a project nobody claimed", { ...released, card_kind: "project" }],
    ["a creator nobody claimed", { ...never, card_kind: "creator" }],
  ])("%s", (_name, card) => {
    show(card);
    expect(write()).toBeEnabled();
    expect(tab()).toContain(`No reviews of Anvil yet${INVITE}`);
  });

  it("signed out, the button is there and locked, as before", () => {
    show({}, false);
    expect(write()).toBeDisabled();
    expect(tab()).toContain("Sign in to write a review.");
  });
});
