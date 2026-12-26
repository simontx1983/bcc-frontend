/**
 * The Watchers tab of a page nobody owns. The server lists the owner's
 * followers, so without an owner the list is empty whoever watches the page,
 * while the card still counts them. The tab then says how many there are.
 *
 * The real page and the real panel; only the list's request and the parts of
 * the page outside the tab are replaced.
 */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as ReactQueryModule from "@tanstack/react-query";

const list = vi.hoisted(() => ({ items: [] as unknown[], isPending: false, error: null as unknown }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" }, serverEnv: {} }));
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
  CARD_WATCHERS_QUERY_KEY_ROOT: ["entities", "watchers"],
  useCardWatchers: () => ({
    isPending: list.isPending,
    isError: list.error !== null,
    isRefetchError: false,
    error: list.error,
    data: list.isPending || list.error !== null ? undefined : {
      pages: [{ items: list.items, pagination: { offset: 0, limit: 24, total: list.items.length, has_more: false } }],
    },
    hasNextPage: false,
    isFetchingNextPage: false,
  }),
}));
vi.mock("@/components/entity/EntityTabs", () => ({
  EntityTabs: ({ watchersPanel }: { watchersPanel?: React.ReactNode }) => <div data-testid="tab">{watchersPanel}</div>,
}));

function none(name: string) {
  return { [name]: () => null };
}
vi.mock("@/components/announcements/AnnouncementsSection", () => none("AnnouncementsSection"));
vi.mock("@/components/cards/Crest", () => none("Crest"));
vi.mock("@/components/claim/ClaimCallout", () => none("ClaimCallout"));
vi.mock("@/components/common/ShareButton", () => none("ShareButton"));
vi.mock("@/components/disputes/DisputeCallout", () => none("DisputeCallout"));
vi.mock("@/components/endorse/EndorseButton", () => none("EndorseButton"));
vi.mock("@/components/entity/EntityWatchButton", () => none("EntityWatchButton"));
vi.mock("@/components/entity/OperatorDescription", () => none("OperatorDescription"));
vi.mock("@/components/entity/panels/CardReviewsPanel", () => none("CardReviewsPanel"));
vi.mock("@/components/messages/MessageValidatorButton", () => none("MessageValidatorButton"));
vi.mock("@/components/profile/AttestationActionCluster", () => none("AttestationActionCluster"));
vi.mock("@/components/profile/ReputationSummaryPanel", () => none("ReputationSummaryPanel"));
vi.mock("@/components/review/ReviewCallout", () => none("ReviewCallout"));

const { EntityProfile } = await import("@/components/entity/EntityProfile");
const { BccApiError } = await import("@/lib/api/types");

beforeEach(() => {
  list.items = [];
  list.isPending = false;
  list.error = null;
});
afterEach(cleanup);

const ALLOWED = { allowed: true, unlock_hint: null };
const UNCLAIMED = { allowed: false, unlock_hint: null, reason_code: "unclaimed" };
const NOBODY = "No one is watching Anvil yet.";
const REASON = "Their names aren't shown, because nobody runs this page.";

const ownerless = { is_claimed: false, permissions: { can_vouch: UNCLAIMED } };
const stopped = { chain_stopped: { reason: "stopped_by_team", year: 2026 } };

const count = (raw: number | undefined, value = String(raw)) => ({
  key: "followers",
  label: "Followers",
  value,
  ...(raw === undefined ? {} : { raw }),
  format: "count",
});
const TRUST = { key: "trust", label: "Trust", value: "50", raw: 50, format: "score" };

function show(overrides: Record<string, unknown>) {
  const card = {
    id: 77,
    name: "Anvil",
    handle: "anvil",
    card_kind: "validator",
    is_claimed: true,
    claim_target: null,
    chain_stopped: null,
    trust_score: 50,
    reputation_tier: "neutral",
    flags: [],
    stats: [TRUST, count(3)],
    chains: null,
    social_proof: null,
    announcements: null,
    viewer_attestation: null,
    viewer_has_endorsed: false,
    viewer_has_reviewed: false,
    endorse_unlock_hint: null,
    permissions: { can_vouch: ALLOWED },
    links: { self: "/v/anvil" },
    bio: "",
    crest: { initials: "AV", monogram_color: "#777777", background_kind: "tier", background_value: "neutral", image_url: null },
    ...overrides,
  } as never;
  render(<EntityProfile card={card} kindLabel="VALIDATOR" streamEmptyState={{ title: "", body: "" }} viewerAuthed={false} />);
}

const heading = () => screen.queryByRole("heading", { level: 4 })?.textContent;
const tab = () => screen.getByTestId("tab");

describe("the Watchers tab of a page nobody owns", () => {
  it.each([
    [1, "1", "1 person is watching Anvil."],
    [3, "3", "3 people are watching Anvil."],
    [1200, "1.2K", "1.2K people are watching Anvil."],
  ])("%i on the card: says so, in the card's own figure, and why there are no names", (raw, value, says) => {
    show({ ...ownerless, stats: [TRUST, count(raw, value)] });
    expect(heading()).toBe(says);
    expect(tab()).toHaveTextContent(REASON);
    expect(tab()).not.toHaveTextContent(/no one|claim/i);
  });

  it.each(["project", "creator"])("the same on a %s page", (card_kind) => {
    show({ ...ownerless, card_kind });
    expect(heading()).toBe("3 people are watching Anvil.");
  });

  it("on a stopped network: the same, with no word of an operator or a claim", () => {
    show({ ...ownerless, ...stopped });
    expect(heading()).toBe("3 people are watching Anvil.");
    expect(tab()).toHaveTextContent(REASON);
    expect(tab()).not.toHaveTextContent(/operator|claim|yet/i);
  });

  it.each([
    ["0 on the card", [TRUST, count(0)]],
    ["no count on the card", [TRUST]],
    ["a count without its number", [TRUST, count(undefined, "3")]],
  ])("%s: as before", (_name, stats) => {
    show({ ...ownerless, stats });
    expect(heading()).toBe(NOBODY);
    expect(tab()).toHaveTextContent(/claim anchors the page/);
    expect(tab()).not.toHaveTextContent(REASON);
  });

  it("while the list loads, only that it loads", () => {
    list.isPending = true;
    show(ownerless);
    expect(tab()).toHaveTextContent("Loading watchers…");
    expect(heading()).toBeUndefined();
  });

  it("when the list could not be read, only that", () => {
    list.error = new BccApiError("bcc_unavailable", "x", 503, null);
    show(ownerless);
    expect(tab()).toHaveTextContent("Watchers are temporarily unavailable.");
    expect(tab()).not.toHaveTextContent(REASON);
  });
});

it("a page with an owner keeps its words, whatever the card counts", () => {
  show({});
  expect(heading()).toBe(NOBODY);
  expect(tab()).toHaveTextContent("Watchers light up once members start watching this card.");
});
