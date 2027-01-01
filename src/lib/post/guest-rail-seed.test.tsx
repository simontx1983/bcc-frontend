/**
 * The guest copies of a post page's right column, server half
 * (`guest-rail-seed.ts`) and both post pages.
 *
 *   - A page rendered with a session starts no read: a member never uses or
 *     fills a shared copy.
 *   - A read starts only for a full page load from a browser that isn't a
 *     phone's; a missing hint starts none.
 *   - The reads are token-less and go through the shared copy.
 *   - The page doesn't wait for them, and a slow or failed one can't fail it.
 *   - Only what the column shows is handed over.
 */

import type { Session } from "next-auth";
import type { ReactElement, ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SEED_DEADLINE_MS, toAnonSeed } from "@/lib/api/anon-seed";
import { BccApiError } from "@/lib/api/types";

const api = vi.hoisted(() => ({ getUserAnonSeed: vi.fn(), getUserActivityAnonSeed: vi.fn(), getFeedItemById: vi.fn() }));
const request = vi.hoisted(() => ({ session: null as unknown, headers: {} as Record<string, string> }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://cms.example.test" } }));
vi.mock("next-auth", () => ({ getServerSession: async () => request.session }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(request.headers) }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/og/post-metadata", () => ({ buildPostMetadata: async () => ({}) }));
vi.mock("@/lib/api/feed-endpoints", () => ({ getFeedItemById: api.getFeedItemById }));
vi.mock("@/lib/api/user-endpoints", () => ({ getUserAnonSeed: api.getUserAnonSeed }));
vi.mock("@/lib/api/user-activity-endpoints", () => ({ getUserActivityAnonSeed: api.getUserActivityAnonSeed }));
vi.mock("@/components/feed/PostBackButton", () => ({ PostBackButton: () => null }));
vi.mock("@/components/feed/PostDetail", () => ({ PostDetail: () => null }));
vi.mock("@/components/feed/PostUnavailable", () => ({ PostUnavailable: () => null }));

const { loadsPageWithColumn, startGuestRailSeed } = await import("./guest-rail-seed");
const { PostRailRegistrar } = await import("@/components/feed/PostRailRegistrar");
const { default: PostPage } = await import("@/app/(main)/(detail)/post/[id]/page");
const { default: PostByShortcodePage } = await import("@/app/(main)/(detail)/u/[handle]/post/[shortcode]/page");

const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0 Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1";
const COMPUTER = { "user-agent": CHROME, "sec-fetch-dest": "document", "sec-ch-ua-mobile": "?0" };

const ITEM = { id: "feed_1", author: { handle: "anvil", user_id: 7 } } as never;
const MEMBER = { user: { handle: "reader" } } as unknown as Session;
const PROFILE = {
  id: 7,
  handle: "anvil",
  display_name: "Anvil",
  avatar_url: "",
  bio: "Runs two nodes.",
  cover_photo_url: null,
  cover_photo_position: { x: 50, y: 50 },
  counts: { following: 3, followers: 9 },
  reputation_tier: "neutral",
  reputation_tier_label: "Neutral",
  member_state: "ranked",
  rank_label: "Journeyman",
  is_self: false,
  viewer_is_watching: null,
  viewer_watch: null,
  trust_score: 50,
  flags: [],
  living: { heavy: "x".repeat(20_000) },
};
const read = (secondsAgo: number) => Date.now() - secondsAgo * 1000;
const profile = (secondsAgo = 0) => toAnonSeed(PROFILE, read(secondsAgo), 60);
const posts = (...ids: string[]) => toAnonSeed({ items: ids.map((id) => ({ id })) }, Date.now(), 60);

beforeEach(() => {
  request.session = null;
  request.headers = COMPUTER;
  api.getUserAnonSeed.mockResolvedValue(profile());
  api.getUserActivityAnonSeed.mockResolvedValue(posts("feed_1", "feed_2", "feed_3", "feed_4"));
  api.getFeedItemById.mockResolvedValue(ITEM);
});
afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});

function expectNoRead() {
  expect(api.getUserAnonSeed).not.toHaveBeenCalled();
  expect(api.getUserActivityAnonSeed).not.toHaveBeenCalled();
}

describe("which request gets the guest copies", () => {
  it.each([
    ["a computer", COMPUTER, true],
    ["a computer whose browser sends no phone hint", { "user-agent": CHROME, "sec-fetch-dest": "document" }, true],
    ["a phone by its hint", { ...COMPUTER, "sec-ch-ua-mobile": "?1" }, false],
    ["a phone by its name", { "user-agent": IPHONE, "sec-fetch-dest": "document" }, false],
    ["a move inside the site", { ...COMPUTER, "sec-fetch-dest": "empty" }, false],
    ["no word on what is loaded (a crawler)", { "user-agent": CHROME }, false],
    ["no browser name", { "sec-fetch-dest": "document" }, false],
    ["no headers at all", {}, false],
  ])("%s", (_name, sent, wanted) => {
    expect(loadsPageWithColumn(new Headers(sent as Record<string, string>))).toBe(wanted);
    expect(startGuestRailSeed(null, new Headers(sent as Record<string, string>), ITEM) !== undefined).toBe(wanted);
    if (!wanted) expectNoRead();
  });

  it("a member's page starts no read, on any request", () => {
    expect(startGuestRailSeed(MEMBER, new Headers(COMPUTER), ITEM)).toBeUndefined();
    expectNoRead();
  });

  it("an author without a handle starts no read", () => {
    expect(startGuestRailSeed(null, new Headers(COMPUTER), { id: "feed_1", author: { handle: "" } } as never)).toBeUndefined();
    expectNoRead();
  });
});

describe("what is read and handed over", () => {
  it("both reads are the anonymous shared copies, one each", async () => {
    const seed = startGuestRailSeed(null, new Headers(COMPUTER), ITEM);
    await Promise.all([seed?.card, seed?.posts]);
    expect(api.getUserAnonSeed.mock.calls).toEqual([["anvil", 60]]);
    expect(api.getUserActivityAnonSeed.mock.calls).toEqual([["anvil", 60]]);
  });

  it("hands over the card's fields only, and two posts without the one on the page", async () => {
    const seed = startGuestRailSeed(null, new Headers(COMPUTER), ITEM);
    const card = await seed?.card;
    expect(card?.data).toMatchObject({ display_name: "Anvil", bio: "Runs two nodes.", counts: PROFILE.counts, rank_label: "Journeyman" });
    expect(card?.data).not.toHaveProperty("living");
    expect(JSON.stringify(card).length).toBeLessThan(1_000);
    expect((await seed?.posts)?.data.map((post) => post.id)).toEqual(["feed_2", "feed_3"]);
  });

  it("leaves out a plain repost, and takes the next post instead", async () => {
    const repost = { id: "feed_2", post_kind: "status", body: { text: "" }, repost_of: { id: "feed_90" } };
    api.getUserActivityAnonSeed.mockResolvedValue(
      toAnonSeed({ items: [repost, { id: "feed_3" }, { id: "feed_4" }] }, Date.now(), 60),
    );
    const seed = startGuestRailSeed(null, new Headers(COMPUTER), ITEM);
    expect((await seed?.posts)?.data.map((post) => post.id)).toEqual(["feed_3", "feed_4"]);
  });

  it("an author with no other post hands over an empty list, which is an answer", async () => {
    api.getUserActivityAnonSeed.mockResolvedValue(posts("feed_1"));
    expect((await startGuestRailSeed(null, new Headers(COMPUTER), ITEM)?.posts)?.data).toEqual([]);
  });

  it.each([
    ["refused (a private profile)", () => Promise.reject(new BccApiError("bcc_forbidden", "x", 403, null))],
    ["down", () => Promise.reject(new BccApiError("bcc_unavailable", "x", 503, null))],
    ["without the parts the column needs", () => Promise.resolve({})],
  ])("a read that is %s hands over nothing and never rejects", async (_name, answer) => {
    api.getUserAnonSeed.mockImplementation(answer);
    api.getUserActivityAnonSeed.mockImplementation(answer);
    const seed = startGuestRailSeed(null, new Headers(COMPUTER), ITEM);
    await expect(seed?.card).resolves.toBeUndefined();
    await expect(seed?.posts).resolves.toBeUndefined();
  });

  it.each([
    ["the card", 120.001, 0],
    ["the posts", 0, 120.001],
    ["both", 86_400, 86_400],
    ["neither, at just two windows", 120, 120],
  ])("a copy older than two windows is not handed on: %s", async (_name, cardAge, postsAge) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    api.getUserAnonSeed.mockResolvedValue(profile(cardAge));
    api.getUserActivityAnonSeed.mockResolvedValue(toAnonSeed({ items: [{ id: "feed_2" }] }, read(postsAge), 60));
    const seed = startGuestRailSeed(null, new Headers(COMPUTER), ITEM);
    expect((await seed?.card)?.data.display_name).toBe(cardAge > 120 ? undefined : "Anvil");
    expect((await seed?.posts)?.data).toEqual(postsAge > 120 ? undefined : [{ id: "feed_2" }]);
  });

  it("a copy from the window before is dated from this render, so the browser still uses it", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    api.getUserAnonSeed.mockResolvedValue(profile(90));
    expect((await startGuestRailSeed(null, new Headers(COMPUTER), ITEM)?.card)?.fetchedAt).toBe(Date.now());
  });

  it("one part failing leaves the other", async () => {
    api.getUserAnonSeed.mockRejectedValue(new Error("x"));
    const seed = startGuestRailSeed(null, new Headers(COMPUTER), ITEM);
    await expect(seed?.card).resolves.toBeUndefined();
    expect((await seed?.posts)?.data).toHaveLength(2);
  });
});

/** The props the page gave the column's registrar. */
function registrarProps(node: ReactNode): Record<string, unknown> | undefined {
  if (Array.isArray(node)) return node.map(registrarProps).find((found) => found !== undefined);
  if (node === null || typeof node !== "object" || !("props" in node)) return undefined;
  const element = node as ReactElement<Record<string, unknown> & { children?: ReactNode }>;
  return element.type === PostRailRegistrar ? element.props : registrarProps(element.props.children);
}

const searchParams = Promise.resolve({});
describe.each([
  ["/post/[id]", () => PostPage({ params: Promise.resolve({ id: "1" }), searchParams })],
  [
    "/u/[handle]/post/[shortcode]",
    () => PostByShortcodePage({ params: Promise.resolve({ handle: "anvil", shortcode: "ABCDEFGH" }), searchParams }),
  ],
])("%s", (_route, renderPage) => {
  it("gives a guest's column both copies", async () => {
    const props = registrarProps(await renderPage());
    expect(props).toMatchObject({ feedId: "feed_1", author: { handle: "anvil" } });
    const seed = props?.["guestSeed"] as ReturnType<typeof startGuestRailSeed>;
    expect((await seed?.card)?.data.display_name).toBe("Anvil");
    expect((await seed?.posts)?.data).toHaveLength(2);
  });

  it("gives a member's column none and reads nothing for it", async () => {
    request.session = MEMBER;
    const props = registrarProps(await renderPage());
    expect(props).toMatchObject({ feedId: "feed_1" });
    expect(props?.["guestSeed"]).toBeUndefined();
    expectNoRead();
  });

  it("is ready while WordPress still hangs on both reads, and lets go after the deadline", async () => {
    vi.useFakeTimers();
    api.getUserAnonSeed.mockReturnValue(new Promise(() => {}));
    api.getUserActivityAnonSeed.mockReturnValue(new Promise(() => {}));
    // No timer runs here, so a page that waited would never resolve.
    const props = registrarProps(await renderPage());
    expect(api.getUserAnonSeed).toHaveBeenCalledTimes(1);
    expect(api.getUserActivityAnonSeed).toHaveBeenCalledTimes(1);

    const seed = props?.["guestSeed"] as NonNullable<ReturnType<typeof startGuestRailSeed>>;
    const settled: unknown[] = [];
    void seed.card.then((value) => settled.push(value));
    void seed.posts.then((value) => settled.push(value));
    await vi.advanceTimersByTimeAsync(SEED_DEADLINE_MS - 1);
    expect(settled).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(settled).toEqual([undefined, undefined]);
  });

  it("still renders when both reads throw at once", async () => {
    api.getUserAnonSeed.mockImplementation(() => {
      throw new Error("x");
    });
    api.getUserActivityAnonSeed.mockImplementation(() => {
      throw new Error("x");
    });
    const seed = registrarProps(await renderPage())?.["guestSeed"] as ReturnType<typeof startGuestRailSeed>;
    await expect(seed?.card).resolves.toBeUndefined();
    await expect(seed?.posts).resolves.toBeUndefined();
  });
});
