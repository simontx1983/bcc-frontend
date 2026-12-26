/**
 * The Watchers tab beside the card's own number. The list can be shorter than
 * that number: a page without an owner lists nobody, and a member with a
 * private profile is counted but not listed. The tab says "no one" only when
 * the card counts 0, and gives a reason only where it knows one.
 *
 * The real page and the real panel; only the list's request and the parts of
 * the page outside the tab are replaced.
 */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as ReactQueryModule from "@tanstack/react-query";

const list = vi.hoisted(() => ({
  items: [] as unknown[],
  total: null as number | null,
  hasMore: false,
  isPending: false,
  error: null as unknown,
}));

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
      pages: [{ items: list.items, pagination: { offset: 0, limit: 24, total: list.total ?? list.items.length, has_more: list.hasMore } }],
    },
    hasNextPage: list.hasMore,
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
  list.total = null;
  list.hasMore = false;
  list.isPending = false;
  list.error = null;
});
afterEach(cleanup);

const ALLOWED = { allowed: true, unlock_hint: null };
const UNCLAIMED = { allowed: false, unlock_hint: null, reason_code: "unclaimed" };
const NOBODY = "No one is watching Anvil yet.";
const REASON = "Their names aren't shown, because nobody runs this page.";
const BEFORE_CLAIM = "Members can watch a page before anyone claims it.";

const ownerless = { is_claimed: false, permissions: { can_vouch: UNCLAIMED } };
const TARGET = { entity_type: "validator", entity_id: 9, chain_slug: "cosmos", claimable: true };
const toClaim = { ...ownerless, claim_target: TARGET };
const stopped = { chain_stopped: { reason: "stopped_by_team", year: 2026 } };

const count = (raw: number | undefined) => ({
  key: "followers",
  label: "Followers",
  value: String(raw ?? 3),
  ...(raw === undefined ? {} : { raw }),
  format: "count",
});
const TRUST = { key: "trust", label: "Trust", value: "50", raw: 50, format: "score" };

const member = (id: number) => ({
  id,
  name: `Member ${id}`,
  handle: `member-${id}`,
  rank_label: null,
  reputation_tier: "neutral",
  crest: { initials: "M", image_url: null, image_fallback_url: null },
});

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
const title = () => screen.getByRole("heading", { level: 3 }).textContent;
const tab = () => screen.getByTestId("tab");
const viewSwitch = () => screen.queryByRole("group", { name: "Watcher view" });

describe("a page nobody owns", () => {
  it.each([
    [1, "1 person is watching Anvil.", "Their name isn't shown, because nobody runs this page."],
    [3, "3 people are watching Anvil.", REASON],
  ])("%i on the card: says so, and why there are no names", (raw, says, why) => {
    show({ ...ownerless, stats: [TRUST, count(raw)] });
    expect(heading()).toBe(says);
    expect(tab()).toHaveTextContent(why);
    expect(tab()).not.toHaveTextContent(/no one|claim/i);
  });

  it.each(["project", "creator"])("the same on a %s page", (card_kind) => {
    show({ ...ownerless, card_kind });
    expect(heading()).toBe("3 people are watching Anvil.");
    expect(tab()).toHaveTextContent(REASON);
  });

  it("on a stopped network: the same, with no word of an operator or a claim", () => {
    show({ ...ownerless, ...stopped });
    expect(heading()).toBe("3 people are watching Anvil.");
    expect(tab()).toHaveTextContent(REASON);
    expect(tab()).not.toHaveTextContent(/operator|claim|yet/i);
  });

  it("0 on a page that can be claimed: no one yet, and that watching needs no claim", () => {
    show({ ...toClaim, stats: [TRUST, count(0)] });
    expect(heading()).toBe(NOBODY);
    expect(tab()).toHaveTextContent(BEFORE_CLAIM);
  });

  it.each([
    ["a project", { card_kind: "project" }],
    ["a creator", { card_kind: "creator" }],
    ["a validator on a stopped network", stopped],
    ["a validator the server can't prove an operator for", { claim_target: { ...TARGET, claimable: false } }],
  ])("0 on a page nobody can claim, %s: no one yet, and nothing below it", (_name, page) => {
    show({ ...ownerless, ...page, stats: [TRUST, count(0)] });
    expect(heading()).toBe(NOBODY);
    expect(tab()).toHaveTextContent(/^WatchersNo one is watching Anvil yet\.$/);
  });
});

describe("a page with an owner", () => {
  it.each([
    [1, "1 person is watching Anvil.", "Their name isn't shown here."],
    [3, "3 people are watching Anvil.", "Their names aren't shown here."],
  ])("%i on the card and nobody listed: how many, and no reason", (raw, says, line) => {
    show({ stats: [TRUST, count(raw)] });
    expect(heading()).toBe(says);
    expect(tab()).toHaveTextContent(line);
    expect(tab()).not.toHaveTextContent(/no one|because|private|runs/i);
  });

  it("not claimed, but somebody runs it: still no reason", () => {
    show({ is_claimed: false, claim_target: TARGET });
    expect(tab()).toHaveTextContent("Their names aren't shown here.");
    expect(tab()).not.toHaveTextContent(/because|claim/i);
  });

  it("0 on the card: as before", () => {
    show({ stats: [TRUST, count(0)] });
    expect(heading()).toBe(NOBODY);
    expect(tab()).toHaveTextContent("Watchers light up once members start watching this card.");
  });

  it.each([
    [[member(1)], "1 of 3 is listed here."],
    [[member(1), member(2)], "2 of 3 are listed here."],
  ])("a list shorter than the card's number says so below it", (items, line) => {
    list.items = items;
    show({});
    expect(title()).toBe("3 Watchers");
    expect(tab()).toHaveTextContent(line);
  });

  it("a row the server counted but left out is missing from the list too", () => {
    list.items = [member(1), member(2)];
    list.total = 4;
    show({});
    expect(title()).toBe("4 Watchers");
    expect(tab()).toHaveTextContent("2 of 4 are listed here.");
  });

  it("while there is more to load, nothing is called missing", () => {
    list.items = [member(1), member(2)];
    list.hasMore = true;
    show({});
    expect(screen.getByRole("button", { name: "LOAD MORE" })).toBeInTheDocument();
    expect(tab()).not.toHaveTextContent("listed here");
  });

  it.each([
    ["as many as the card counts", 2],
    ["more than the card counts, which can be a minute behind", 1],
  ])("a list with %s: its own number, and nothing below it", (_name, raw) => {
    list.items = [member(1), member(2)];
    show({ stats: [TRUST, count(raw)] });
    expect(title()).toBe("2 Watchers");
    expect(tab()).not.toHaveTextContent("listed here");
  });
});

describe("a card without a number", () => {
  it.each([
    ["no such figure", [TRUST]],
    ["a figure without its number", [TRUST, count(undefined)]],
  ])("%s: the tab gives none, and doesn't say that no one is watching", (_name, stats) => {
    show({ stats });
    expect(heading()).toBe("No watchers to show.");
    expect(tab()).not.toHaveTextContent(/no one|yet|\d/i);
  });

  it("with people listed: the heading stays without a number", () => {
    list.items = [member(1), member(2)];
    show({ stats: [TRUST] });
    expect(title()).toBe("Watchers");
    expect(tab()).not.toHaveTextContent("listed here");
  });
});

describe("the LIST / GRID switch", () => {
  it("is there when somebody is listed, and not otherwise", () => {
    show({});
    expect(viewSwitch()).toBeNull();
    cleanup();
    list.items = [member(1)];
    show({});
    expect(viewSwitch()).toBeInTheDocument();
  });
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
