/**
 * JOIN for an NFT collection from a list: its card and the profile's
 * Communities tab. The list finishes the join when it can; whatever needs a
 * wallet leads to the collection's page, at the join box, which has the
 * steps. Before, both lists sent a join that could only be refused, with no
 * way on.
 *
 * The real card wrapper, panel and hooks run; only the API client is faked.
 * Fixtures only.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type Card, type UserGroupItem } from "@/lib/api/types";

const h = vi.hoisted(() => ({
  fetch: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
  captured: vi.fn(),
  wallets: vi.fn(),
  join: vi.fn(),
  groups: [] as unknown[],
  session: "authenticated",
}));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/api/client", () => ({ bccFetchAsClient: h.fetch, bccFetch: vi.fn() }));
vi.mock("@/lib/analytics/posthog", () => ({ captureAnalyticsEvent: h.captured }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: h.push, refresh: h.refresh, replace: vi.fn() }),
  usePathname: () => "/explore/creators",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: h.session, data: null }),
  getSession: async () => null,
}));
vi.mock("@/hooks/useUserActivity", () => ({
  USER_ACTIVITY_QUERY_KEY_ROOT: ["users", "activity"],
  USER_GROUPS_QUERY_KEY_ROOT: ["user-groups"],
  useUserGroups: () => ({ isPending: false, isError: false, error: null, data: { items: h.groups }, refetch: vi.fn() }),
}));

const { CommunityJoinCard } = await import("@/components/communities/CommunityJoinCard");
const { GroupsPanel } = await import("@/components/profile/panels/GroupsPanel");

const denied = () => ({ allowed: false, unlock_hint: null, reason_code: null });

function nftCard(over: object = {}): Card {
  return {
    id: 42,
    name: "Holders: Sample Apes",
    handle: "holders-sample-apes",
    card_kind: "community",
    kicker: "HOLDER GROUP",
    card_tier: null,
    rank_label: null,
    is_in_good_standing: false,
    flags: [],
    bio: "On-chain verified holders of Sample Apes. Auto-managed.",
    trust_score: 0,
    crest: { initials: "HS", image_url: null },
    stats: [
      { key: "members", label: "Members", value: "12", raw: 12, format: "count" },
      { key: "posts_7d", label: "Posts (7d)", value: "3", raw: 3, format: "count" },
      { key: "access", label: "Access", value: "Private", format: "text" },
    ],
    permissions: {
      can_vouch: denied(), can_review: denied(), can_watch: denied(), can_endorse: denied(),
      can_post_as_entity: false, can_edit_bio: false, can_edit_image: denied(),
    },
    social_proof: null,
    links: { self: "/communities/holders-sample-apes" },
    community_dossier: {
      type: "nft", privacy: "closed", member_count: 12, verification: null, chain_tag: "cosmos", trust_min: null,
      collection_stats: { token_standard: null, holders_display: null, supply_display: null, min_balance_display: "1 NFT", marketplace: null },
      viewer_is_member: false, viewer_membership_status: "none",
      can_join:
        h.session === "authenticated"
          ? { allowed: true, unlock_hint: null, reason_code: "verify_on_join" }
          : { allowed: false, unlock_hint: "Sign in to join.", reason_code: "auth_required" },
      can_request_join: { allowed: false, unlock_hint: null, reason_code: "not_applicable" },
    },
    ...over,
  } as unknown as Card;
}

function profileRow(can_join: object, over: object = {}): UserGroupItem {
  return {
    group_id: 42, slug: "holders-sample-apes", name: "Sample Apes", type: "nft", type_label: "NFT", member_count: 12,
    privacy: "closed", verification: null, actions: {},
    permissions: { can_join: { allowed: true, unlock_hint: null, reason_code: null, ...can_join }, can_leave: denied() },
    ...over,
  } as unknown as UserGroupItem;
}

function refusal(reason_code: string): BccApiError {
  const code = "bcc_permission_denied";
  return new BccApiError(code, "raw", 403, { error: { code, message: "raw", status: 403, data: { reason_code, min_balance: 1 } } } as never);
}

function mount(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}
const pressJoin = () => fireEvent.click(screen.getAllByRole("button", { name: /^JOIN/i })[0]!);

beforeAll(() => {
  window.matchMedia = ((media: string) => ({
    matches: false, media, addEventListener: () => {}, removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});
beforeEach(() => {
  for (const f of [h.fetch, h.push, h.refresh, h.captured, h.wallets, h.join]) f.mockReset();
  h.session = "authenticated";
  h.groups = [];
  h.wallets.mockResolvedValue({ items: [{ verified: true, chain_slug: "cosmos" }] });
  h.join.mockResolvedValue({ joined: true });
  h.fetch.mockImplementation((path: string) => (path.startsWith("me/holder-groups/") ? h.join(path) : h.wallets(path)));
});
afterEach(cleanup);

const PAGE = "/communities/holders-sample-apes";
const NOT_FOUND = "We didn’t find an NFT from this collection in your linked wallets. Is it in another wallet? Connect that one.";
const NOT_SET_UP = "This community isn't fully set up yet, so nobody can join it right now.";

describe("JOIN on a collection's card", () => {
  it("showing the card reads nothing, wallets included", async () => {
    mount(<CommunityJoinCard card={nftCard()} />);
    await Promise.resolve();
    expect(h.fetch).not.toHaveBeenCalled();
  });

  it("a wallet on the chain: joins, counts it once, and re-reads the list", async () => {
    mount(<CommunityJoinCard card={nftCard()} />);
    pressJoin();
    await waitFor(() => expect(h.refresh).toHaveBeenCalledTimes(1));
    expect(h.join).toHaveBeenCalledExactlyOnceWith("me/holder-groups/42/join");
    expect(h.captured).toHaveBeenCalledTimes(1);
    expect(h.push).not.toHaveBeenCalled();
  });

  it.each([
    ["none", []],
    ["another chain's only", [{ verified: true, chain_slug: "ethereum" }]],
    ["an unverified one", [{ verified: false, chain_slug: "cosmos" }]],
  ])("no usable wallet (%s): to the page's join box, no join sent", async (_what, items) => {
    h.wallets.mockResolvedValue({ items });
    mount(<CommunityJoinCard card={nftCard()} />);
    pressJoin();
    await waitFor(() => expect(h.push).toHaveBeenCalledExactlyOnceWith(`${PAGE}#join`));
    expect(h.join).not.toHaveBeenCalled();
  });

  it("wallets that can't be read: the server decides", async () => {
    h.wallets.mockRejectedValue(new BccApiError("bcc_unavailable", "raw", 503, null));
    mount(<CommunityJoinCard card={nftCard()} />);
    pressJoin();
    await waitFor(() => expect(h.join).toHaveBeenCalledTimes(1));
    expect(h.push).not.toHaveBeenCalled();
  });

  it("a chain no wallet connects to here: the join is sent, not the page with nothing to connect", async () => {
    h.wallets.mockResolvedValue({ items: [] });
    const card = nftCard();
    mount(<CommunityJoinCard card={{ ...card, community_dossier: { ...card.community_dossier!, chain_tag: "not-a-wallet-chain" } }} />);
    pressJoin();
    await waitFor(() => expect(h.join).toHaveBeenCalledExactlyOnceWith("me/holder-groups/42/join"));
    expect(h.push).not.toHaveBeenCalled();
  });

  it("the NFT isn't in the linked wallets: says so, and links to the page's other-wallet step", async () => {
    h.join.mockRejectedValue(refusal("not_eligible"));
    mount(<CommunityJoinCard card={nftCard()} />);
    pressJoin();
    expect(await screen.findByRole("alert")).toHaveTextContent(NOT_FOUND);
    expect(screen.getByRole("link", { name: "Connect another wallet" })).toHaveAttribute("href", `${PAGE}?wallet=another#join`);
    expect(h.captured).not.toHaveBeenCalled();
  });

  it.each([
    ["a moderator's removal", refusal("opt_out_active"), "A moderator removed you from this community."],
    ["not fully set up", new BccApiError("bcc_gate_not_configured", "raw", 503, null), NOT_SET_UP],
    ["a failed check", new BccApiError("bcc_upstream_unavailable", "raw", 503, null), "We couldn’t check your wallets just now. Try again."],
    ["a suspension", new BccApiError("bcc_forbidden", "raw", 403, null), "Your account is suspended, so you can't do this."],
  ])("%s: its own sentence and no wallet offer", async (_what, err, words) => {
    h.join.mockRejectedValue(err);
    mount(<CommunityJoinCard card={nftCard()} />);
    pressJoin();
    expect(await screen.findByRole("alert")).toHaveTextContent(words);
    expect(screen.queryByRole("link", { name: "Connect another wallet" })).toBeNull();
  });

  it("two presses send one join", async () => {
    mount(<CommunityJoinCard card={nftCard()} />);
    const button = screen.getAllByRole("button", { name: /^JOIN/i })[0]!;
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(h.refresh).toHaveBeenCalled());
    await new Promise((done) => setTimeout(done, 20));
    expect(h.join).toHaveBeenCalledTimes(1);
  });

  it("signed out: signing in leads to the page's join box, not back to the list", () => {
    h.session = "unauthenticated";
    mount(<CommunityJoinCard card={nftCard()} />);
    const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href") ?? "").filter((x) => x.startsWith("/login"));
    expect(new Set(hrefs)).toEqual(new Set([`/login?callbackUrl=${encodeURIComponent(`${PAGE}#join`)}`]));
  });

  it("reads as the collection: its name, NFT COLLECTION, members and posts, never private or an address", () => {
    const { container } = mount(<CommunityJoinCard card={nftCard()} />);
    const text = container.textContent ?? "";
    expect(text).toContain("Sample Apes");
    expect(text).toContain("NFT COLLECTION");
    expect(text).not.toMatch(/Holders:|HOLDER GROUP|@holders|Private|Auto-managed|approval/i);
    expect(screen.getAllByText("Own 1 NFT to join").length).toBeGreaterThan(0);
  });
});

describe("JOIN on the profile's Communities tab", () => {
  it.each([
    ["allowed", { allowed: true }],
    ["not eligible with the wallets linked so far", { allowed: false, reason_code: "not_eligible", unlock_hint: "Hold one to join." }],
  ])("%s: joins", async (_what, canJoin) => {
    h.groups = [profileRow(canJoin)];
    mount(<GroupsPanel handle="someone" />);
    pressJoin();
    await waitFor(() => expect(h.join).toHaveBeenCalledExactlyOnceWith("me/holder-groups/42/join"));
    // This list has no chain, so the wallets couldn't answer anything.
    expect(h.wallets).not.toHaveBeenCalled();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("the NFT isn't in the linked wallets: the same words and link", async () => {
    h.join.mockRejectedValue(refusal("not_eligible"));
    h.groups = [profileRow({})];
    mount(<GroupsPanel handle="someone" />);
    pressJoin();
    expect(await screen.findByRole("alert")).toHaveTextContent(NOT_FOUND);
    expect(screen.getByRole("link", { name: "Connect another wallet" })).toHaveAttribute("href", `${PAGE}?wallet=another#join`);
  });

  it("a press while the server checks sends nothing", async () => {
    h.join.mockReturnValue(new Promise(() => {}));
    h.groups = [profileRow({})];
    mount(<GroupsPanel handle="someone" />);
    pressJoin();
    fireEvent.click(await screen.findByRole("button", { name: "CHECKING…" }));
    await new Promise((done) => setTimeout(done, 20));
    expect(h.join).toHaveBeenCalledTimes(1);
  });

  it("any other denial stays the server's hint", () => {
    h.groups = [profileRow({ allowed: false, reason_code: "removed", unlock_hint: "A moderator removed you from this community." })];
    mount(<GroupsPanel handle="someone" />);
    expect(screen.queryByRole("button", { name: /^JOIN/i })).toBeNull();
    expect(screen.getByText("A moderator removed you from this community.")).toBeInTheDocument();
  });
});
