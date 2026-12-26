/**
 * A validator page that HAS an owner, with reviews in its list: the opposite
 * of reviews-of-ownerless-validator.test.tsx.
 *
 * The real page, Reviews tab, reply part and delegator panel are rendered;
 * only the requests and the parts of the page around them are replaced. The
 * rows have the shape the server sends (contract §4.32.1: every row carries
 * `reply`, `viewer_stale_reply` and `permissions.can_reply`).
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { CardPermissionEntry, CardReview, DelegatorGroupBlock, MemberSummary, ReviewReply } from "@/lib/api/types";

const api = vi.hoisted(() => ({ reviews: vi.fn(), reply: vi.fn() }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {}, replace: () => {}, push: () => {} }),
  usePathname: () => "/v/anvil",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/api/card-tabs-endpoints", () => ({ getCardReviews: (...a: unknown[]) => api.reviews(...a), getCardWatchers: vi.fn() }));
vi.mock("@/lib/api/posts-endpoints", () => ({
  createReviewReply: (...a: unknown[]) => api.reply(...a),
  updateReviewReply: vi.fn(),
  deleteReviewReply: vi.fn(),
  removeReview: vi.fn(),
}));
vi.mock("@/components/composer/Composer", () => ({ Composer: () => null }));
vi.mock("@/components/entity/EntityTabs", () => ({
  EntityTabs: ({ reviewsPanel, delegatorsPanel }: { reviewsPanel?: React.ReactNode; delegatorsPanel?: React.ReactNode }) => (
    <>
      <div data-testid="reviews">{reviewsPanel}</div>
      <div data-testid="delegators">{delegatorsPanel}</div>
    </>
  ),
}));

function none(name: string) {
  return { [name]: () => null };
}
vi.mock("@/components/announcements/AnnouncementsSection", () => none("AnnouncementsSection"));
vi.mock("@/components/cards/Crest", () => none("Crest"));
vi.mock("@/components/common/ShareButton", () => none("ShareButton"));
vi.mock("@/components/disputes/DisputeCallout", () => none("DisputeCallout"));
vi.mock("@/components/endorse/EndorseButton", () => none("EndorseButton"));
vi.mock("@/components/entity/EntityWatchButton", () => none("EntityWatchButton"));
vi.mock("@/components/entity/OperatorDescription", () => none("OperatorDescription"));
vi.mock("@/components/messages/MessageValidatorButton", () => none("MessageValidatorButton"));
vi.mock("@/components/profile/AttestationActionCluster", () => none("AttestationActionCluster"));
vi.mock("@/components/profile/ReputationSummaryPanel", () => none("ReputationSummaryPanel"));

const { EntityProfile } = await import("@/components/entity/EntityProfile");

const allow: CardPermissionEntry = { allowed: true, unlock_hint: null, reason_code: null };
const deny = (reason_code: string, unlock_hint: string | null = null): CardPermissionEntry => ({ allowed: false, unlock_hint, reason_code });

const member = (id: number, handle: string, display_name: string): MemberSummary => ({
  id,
  handle,
  display_name,
  avatar_url: "",
  cover_photo_url: null,
  joined_at: "2026-04-01T00:00:00Z",
  reputation_tier_label: "Neutral",
  rank_label: "Apprentice",
  is_in_good_standing: true,
  flags: [],
  trust_score: 50,
  followers_count: 0,
  following_count: 0,
  primary_hall: null,
  owned_pages_count: 0,
  owned_pages_by_type: { validator: 0, project: 0, nft: 0, dao: 0 },
  verifications: { x_verified: false, x_username: null, github_verified: false, github_username: null, wallets_verified: 0 },
  engagement: { endorsements_received: 0, solids_received: 0, reviews_written: 1, disputes_signed: 0 },
});

const REPLY: ReviewReply = {
  id: 9,
  body: "Thanks. The signing gap is fixed.",
  author: member(7, "mara", "Mara Quinn"),
  posted_at: "2026-12-20T12:00:00Z",
  edited_at: null,
  feed_id: "feed_321",
  permissions: { can_edit: deny("not_author"), can_delete: deny("not_author"), can_report: allow },
};

const review = (over: Partial<CardReview> = {}): CardReview => ({
  id: 88,
  grade: "A",
  text: "Reliable validator.",
  posted_at_label: "3 days ago",
  author: member(8, "ada", "Ada"),
  reply: null,
  viewer_stale_reply: null,
  permissions: { can_reply: deny("not_applicable") },
  ...over,
});

const delegators = (over: Partial<DelegatorGroupBlock> = {}): DelegatorGroupBlock => ({
  group: null,
  can_create: false,
  can_edit_min_stake: false,
  options: [{ validator_id: 7, name: "Anvil", chain_slug: "cosmos", chain_name: "Cosmos Hub", native_token: "atom" }],
  unavailable_reason: null,
  ...over,
});

/** A claimed validator page as the server describes it to a member who doesn't own it. */
function show(overrides: Record<string, unknown> = {}, viewerAuthed = true) {
  const card = {
    id: 77,
    name: "Anvil",
    handle: "anvil",
    card_kind: "validator",
    is_claimed: true,
    claim_target: null,
    messaging: { destination: "operator", operator: { handle: "mara" } },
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
    delegator_group: delegators(),
    permissions: { can_review: allow, can_vouch: allow },
    links: { self: "/v/anvil" },
    bio: "",
    crest: { initials: "AV", monogram_color: "#777777", background_kind: "tier", background_value: "neutral", image_url: null },
    ...overrides,
  } as never;
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <EntityProfile card={card} kindLabel="VALIDATOR" streamEmptyState={{ title: "", body: "" }} viewerAuthed={viewerAuthed} />
    </QueryClientProvider>,
  );
}
const list = (...items: CardReview[]) =>
  api.reviews.mockResolvedValue({ items, pagination: { page: 1, per_page: 20, total: items.length, total_pages: 1 } });
const tab = () => within(screen.getByTestId("reviews"));

beforeAll(() => {
  window.matchMedia = ((media: string) => ({
    matches: false, media, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
beforeEach(() => {
  api.reviews.mockReset();
  api.reply.mockReset();
});
afterEach(cleanup);

describe("the Reviews tab of an owned page that has reviews", () => {
  it("has the button, the count and the review, and nothing between them", async () => {
    list(review(), review({ id: 89, author: member(10, "bo", "Bo"), text: "Quick answers." }));
    show();
    expect(await tab().findByText("Reliable validator.")).toBeInTheDocument();
    expect(tab().getByText("Quick answers.")).toBeInTheDocument();
    expect(tab().getByRole("button", { name: "WRITE A REVIEW" })).toBeEnabled();
    expect(screen.getByTestId("reviews").textContent).toMatch(/^WRITE A REVIEW2 Reviews/);
    // The sentence of a page without an owner has gone, and so has its line.
    // (The one empty line left is the button's, for "Your review is posted.")
    expect(screen.getByTestId("reviews").querySelector("p:empty:not([role=status])")).toBeNull();
    expect(tab().queryByText(/can't be reviewed/)).toBeNull();
  });

  it("a member who can't write yet reads the server's reason, with the reviews below it", async () => {
    const hint = "Become an Apprentice and keep your standing at Neutral or better to write reviews.";
    list(review());
    show({ permissions: { can_review: deny("feature_locked", hint), can_vouch: allow } });
    expect(await tab().findByText("Reliable validator.")).toBeInTheDocument();
    expect(tab().getByRole("button", { name: "WRITE A REVIEW" })).toBeDisabled();
    expect(tab().getByText(hint)).toBeInTheDocument();
  });

  it("shows the owner's reply under the review it answers, and offers a reader no reply", async () => {
    list(review({ reply: REPLY }), review({ id: 89, author: member(10, "bo", "Bo"), text: "Quick answers." }));
    show();
    const answered = (await tab().findByText("Reliable validator.")).closest("li");
    const other = tab().getByText("Quick answers.").closest("li");
    expect(answered).toHaveTextContent(REPLY.body);
    expect(answered).toHaveTextContent("REPLY FROM @MARA");
    expect(other).not.toHaveTextContent(REPLY.body);
    expect(tab().queryByRole("button", { name: "REPLY" })).toBeNull();
  });

  it("the owner answers from the tab, under the one review that has no reply yet", async () => {
    list(
      review({ permissions: { can_reply: allow } }),
      review({ id: 89, author: member(10, "bo", "Bo"), text: "Quick answers.", reply: REPLY, permissions: { can_reply: deny("already_replied") } }),
    );
    api.reply.mockResolvedValue({ reply: { ...REPLY, id: 12 } });
    show();
    await tab().findByText("Reliable validator.");
    const reply = tab().getAllByRole("button", { name: "REPLY" });
    expect(reply).toHaveLength(1);
    fireEvent.click(reply[0]!);
    fireEvent.change(tab().getByRole("textbox"), { target: { value: "Thank you, Ada." } });
    fireEvent.click(tab().getByRole("button", { name: "POST REPLY" }));
    await waitFor(() => expect(api.reply).toHaveBeenCalledTimes(1));
    expect(api.reply.mock.calls[0]?.slice(0, 2)).toEqual([88, { body: "Thank you, Ada." }]);
  });
});

describe("the rest of an owned page", () => {
  it("the file line says OPEN, and the claim box is not there", () => {
    list();
    show();
    expect(screen.getByText(/\/\/ OPEN/)).toBeInTheDocument();
    expect(screen.queryByText(/UNCLAIMED/)).toBeNull();
    expect(screen.queryByRole("button", { name: /CLAIM THIS PAGE/ })).toBeNull();
  });

  it("offers the operator to create a delegator group, and a reader nothing", () => {
    list();
    show({ delegator_group: delegators({ can_create: true }) });
    expect(within(screen.getByTestId("delegators")).getByRole("button", { name: "CREATE DELEGATOR GROUP" })).toBeEnabled();
    cleanup();
    show();
    expect(screen.getByTestId("delegators")).toBeEmptyDOMElement();
  });
});
