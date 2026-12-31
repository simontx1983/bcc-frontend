/**
 * The right rail's server seeds (right-rail-seed.ts) and their use.
 *
 *   - The (app) layout starts both reads and hands the promises to the
 *     shell, unawaited.
 *   - Each read fails OPEN: an error, a malformed answer or a read past the
 *     deadline resolves to `undefined` and never rejects, and the widget
 *     then reads in the browser as before. Never an empty rail.
 *   - A seeded widget does not ask WordPress from the browser.
 *   - Newest members: the seed is the ANONYMOUS list, so a signed-in
 *     viewer reads their own and never waits for the seed. Trending is the
 *     same for everyone and is used either way.
 *
 * Fixtures only. The browser and server reads are mocked at the endpoint
 * wrappers; the hooks and the query cache are real.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { RightRailSeeds } from "@/components/layout/right-rail-seed";
import type * as HashtagsModule from "@/lib/api/hashtags-endpoints";
import type * as MembersModule from "@/lib/api/members-endpoints";
import { SEED_DEADLINE_MS, toAnonSeed } from "@/lib/api/anon-seed";
import type { MembersResponse, TrendingHashtagsResponse } from "@/lib/api/types";

const session = vi.hoisted(() => ({ status: "unauthenticated" as "authenticated" | "unauthenticated" | "loading" }));
const api = vi.hoisted(() => ({
  getTrendingHashtags: vi.fn(),
  getTrendingHashtagsAnonSeed: vi.fn(),
  getMembers: vi.fn(),
  getMembersAnonSeed: vi.fn(),
}));
const shell = vi.hoisted(() => ({ props: null as Record<string, unknown> | null }));

vi.mock("next/headers", () => ({ cookies: async () => ({ getAll: () => [] }) }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://cms.example.test" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: session.status === "authenticated" ? { user: { id: "7" } } : null, status: session.status }),
}));
vi.mock("@/lib/api/hashtags-endpoints", async (importOriginal) => ({
  ...(await importOriginal<typeof HashtagsModule>()),
  getTrendingHashtags: api.getTrendingHashtags,
  getTrendingHashtagsAnonSeed: api.getTrendingHashtagsAnonSeed,
}));
vi.mock("@/lib/api/members-endpoints", async (importOriginal) => ({
  ...(await importOriginal<typeof MembersModule>()),
  getMembers: api.getMembers,
  getMembersAnonSeed: api.getMembersAnonSeed,
}));
// The Suggested widget and the avatars are not under test.
vi.mock("@/hooks/useSuggestedMembers", () => ({
  useSuggestedMembers: () => ({ data: undefined, isLoading: false, isError: false }),
}));
vi.mock("@/hooks/useWatch", () => ({
  useWatchMutation: () => ({ mutate: vi.fn(), isPending: false }),
  useUnwatchMutation: () => ({ mutate: vi.fn(), isPending: false }),
  watchErrorCopy: () => "",
}));
vi.mock("@/components/identity/AvatarHovercard", () => ({ AvatarHovercard: () => null }));
// The layout's other chrome, and the shell itself (its props are the point).
vi.mock("@/components/layout/SiteHeader", () => ({ SiteHeader: () => null }));
vi.mock("@/components/celebration/CelebrationGate", () => ({ CelebrationGate: () => null }));
vi.mock("@/components/layout/MobileShell", () => ({ MobileShell: () => null }));
vi.mock("@/components/layout/AppShell", () => ({
  AppShell: (props: Record<string, unknown> & { children: React.ReactNode }) => {
    shell.props = props;
    return <>{props.children}</>;
  },
}));

const {
  NEWEST_MEMBERS_COUNT,
  readNewestMembersSeed,
  readTrendingHashtagsSeed,
} = await import("@/components/layout/right-rail-seed");
const { RightSidebar } = await import("@/components/layout/RightSidebar");
const { useMembers } = await import("@/hooks/useMembers");
const { default: AppLayout } = await import("@/app/(main)/(app)/layout");

const TRENDING: TrendingHashtagsResponse = { items: [{ tag: "staking", count: 12 }, { tag: "juno", count: 4 }] } as never;
const TRENDING_FROM_BROWSER: TrendingHashtagsResponse = { items: [{ tag: "browserread", count: 1 }] } as never;

function membersPage(names: string[]): MembersResponse {
  return {
    items: names.map((name, i) => ({
      id: 100 + i,
      handle: name.toLowerCase(),
      name,
      crest: { image_url: null, image_fallback_url: null },
      reputation_tier: "neutral",
      rank_label: null,
      reputation_tier_label: "Neutral",
    })),
    pagination: { page: 1, per_page: NEWEST_MEMBERS_COUNT, total: names.length, total_pages: 1 },
  } as never;
}
const ANON_MEMBERS = membersPage(["Anvil", "Bellows"]);
const OWN_MEMBERS = membersPage(["Crucible"]);

const NOW = Date.UTC(2026, 11, 18, 12, 0, 0);

/** Rendered inside an awaited act: React 19 holds a suspension that starts
 * in a synchronous act until one is awaited. */
async function renderRail(seeds: RightRailSeeds): Promise<void> {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => {
    render(
      <QueryClientProvider client={client}>
        <RightSidebar {...seeds} />
      </QueryClientProvider>,
    );
  });
}

beforeEach(() => {
  session.status = "unauthenticated";
  shell.props = null;
  for (const fn of Object.values(api)) fn.mockReset();
  api.getTrendingHashtags.mockResolvedValue(TRENDING_FROM_BROWSER);
  api.getMembers.mockResolvedValue(OWN_MEMBERS);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the seed reads", () => {
  it("trending: the shared copy of the rail's list, with when it was read and its window", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    api.getTrendingHashtagsAnonSeed.mockResolvedValue(toAnonSeed(TRENDING, NOW - 30_000, 300, NOW));
    await expect(readTrendingHashtagsSeed()).resolves.toEqual({
      data: TRENDING,
      fetchedAt: NOW - 30_000,
      ageMs: 30_000,
      windowMs: 300_000,
    });
    expect(api.getTrendingHashtagsAnonSeed).toHaveBeenCalledWith(8, 300);
  });

  it("newest members: the shared copy of the unfiltered first page, with its size", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    api.getMembersAnonSeed.mockResolvedValue(toAnonSeed(ANON_MEMBERS, NOW - 10_000, 60, NOW));
    await expect(readNewestMembersSeed()).resolves.toEqual({
      perPage: NEWEST_MEMBERS_COUNT,
      data: ANON_MEMBERS,
      fetchedAt: NOW - 10_000,
      ageMs: 10_000,
      windowMs: 60_000,
    });
    expect(api.getMembersAnonSeed).toHaveBeenCalledWith({ page: 1, perPage: NEWEST_MEMBERS_COUNT }, 60);
  });

  it.each([
    ["a failed read", () => Promise.reject(new Error("bcc_unavailable"))],
    ["an answer with no list", () => Promise.resolve(toAnonSeed({ items: null }, Date.now(), 60))],
    ["no answer at all", () => Promise.resolve(toAnonSeed(undefined, Date.now(), 60))],
  ])("fails open on %s: undefined, never a rejection", async (_label, answer) => {
    api.getTrendingHashtagsAnonSeed.mockImplementation(answer);
    api.getMembersAnonSeed.mockImplementation(answer);
    await expect(readTrendingHashtagsSeed()).resolves.toBeUndefined();
    await expect(readNewestMembersSeed()).resolves.toBeUndefined();
  });

  it("each reader gives up at the deadline, and not before", async () => {
    vi.useFakeTimers();
    api.getTrendingHashtagsAnonSeed.mockReturnValue(new Promise(() => {}));
    api.getMembersAnonSeed.mockReturnValue(new Promise(() => {}));
    const settled: string[] = [];
    const trending = readTrendingHashtagsSeed().then((seed) => {
      settled.push("trending");
      return seed;
    });
    const newest = readNewestMembersSeed().then((seed) => {
      settled.push("newest");
      return seed;
    });

    await vi.advanceTimersByTimeAsync(SEED_DEADLINE_MS - 1);
    expect(settled).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    await expect(trending).resolves.toBeUndefined();
    await expect(newest).resolves.toBeUndefined();
  });
  // `withinDeadline` itself is pinned in lib/api/anon-seed.test.ts.
});

describe("the (app) layout", () => {
  it("starts both reads and hands the shell the promises, unawaited", async () => {
    api.getTrendingHashtagsAnonSeed.mockResolvedValue(toAnonSeed(TRENDING, Date.now(), 300));
    api.getMembersAnonSeed.mockResolvedValue(toAnonSeed(ANON_MEMBERS, Date.now(), 60));
    render(<AppLayout><p>page</p></AppLayout>);

    expect(screen.getByText("page")).toBeInTheDocument();
    const props = shell.props as { trendingSeed: Promise<unknown>; newestSeed: Promise<unknown> };
    expect(props.trendingSeed).toBeInstanceOf(Promise);
    expect(props.newestSeed).toBeInstanceOf(Promise);
    await expect(props.trendingSeed).resolves.toMatchObject({ data: TRENDING });
    await expect(props.newestSeed).resolves.toMatchObject({ data: ANON_MEMBERS, perPage: NEWEST_MEMBERS_COUNT });
    expect(api.getTrendingHashtagsAnonSeed).toHaveBeenCalledTimes(1);
    expect(api.getMembersAnonSeed).toHaveBeenCalledTimes(1);
  });
});

describe("the rail with seeds", () => {
  const seeds = () => ({
    trendingSeed: Promise.resolve(toAnonSeed(TRENDING, Date.now(), 300)),
    newestSeed: Promise.resolve({ ...toAnonSeed(ANON_MEMBERS, Date.now(), 60), perPage: NEWEST_MEMBERS_COUNT }),
  });

  it("signed out: both lists from the seeds, and the browser asks WordPress for neither", async () => {
    await renderRail(seeds());
    expect(await screen.findByText("#staking")).toBeInTheDocument();
    expect(await screen.findByText("Anvil")).toBeInTheDocument();
    expect(api.getTrendingHashtags).not.toHaveBeenCalled();
    expect(api.getMembers).not.toHaveBeenCalled();
  });

  it("signed in: trending from the seed; newest members from the viewer's own read", async () => {
    session.status = "authenticated";
    await renderRail(seeds());
    expect(await screen.findByText("#staking")).toBeInTheDocument();
    expect(await screen.findByText("Crucible")).toBeInTheDocument();
    expect(screen.queryByText("Anvil")).toBeNull();
    expect(api.getTrendingHashtags).not.toHaveBeenCalled();
    expect(api.getMembers).toHaveBeenCalledTimes(1);
  });

  it("signed in: the members seed is never waited for", async () => {
    session.status = "authenticated";
    await renderRail({ newestSeed: new Promise(() => {}) });
    expect(await screen.findByText("Crucible")).toBeInTheDocument();
  });

  it("session still loading (next-auth reports it to a signed-in viewer during update()): the members seed is neither used nor waited for", async () => {
    session.status = "loading";
    await renderRail({ trendingSeed: seeds().trendingSeed, newestSeed: new Promise(() => {}) });
    expect(await screen.findByText("Crucible")).toBeInTheDocument();
    expect(api.getMembers).toHaveBeenCalledTimes(1);

    cleanup();
    await renderRail(seeds());
    expect(await screen.findByText("Crucible")).toBeInTheDocument();
    expect(screen.queryByText("Anvil")).toBeNull();
  });

  it("a seed that failed or was late: each widget reads in the browser, never an empty rail", async () => {
    await renderRail({ trendingSeed: Promise.resolve(undefined), newestSeed: Promise.resolve(undefined) });
    expect(await screen.findByText("#browserread")).toBeInTheDocument();
    expect(await screen.findByText("Crucible")).toBeInTheDocument();
    expect(api.getTrendingHashtags).toHaveBeenCalledTimes(1);
    expect(api.getMembers).toHaveBeenCalledTimes(1);
  });

  it("a seed that rejects (the page's stream ended before it arrived): each widget reads in the browser, and nothing escapes the rail", async () => {
    // What React's Flight client does to every chunk still pending when the
    // stream closes. Handled here so the test itself raises nothing.
    const closed = (): Promise<never> => {
      const rejected = Promise.reject(new Error("Connection closed."));
      rejected.catch(() => {});
      return rejected;
    };
    // React reports the caught error on the console.
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await renderRail({ trendingSeed: closed(), newestSeed: closed() });
      expect(await screen.findByText("#browserread")).toBeInTheDocument();
      expect(await screen.findByText("Crucible")).toBeInTheDocument();
      expect(api.getTrendingHashtags).toHaveBeenCalledTimes(1);
      expect(api.getMembers).toHaveBeenCalledTimes(1);
    } finally {
      quiet.mockRestore();
    }
  });

  it("no seeds (the (detail) layout): the browser reads as before", async () => {
    await renderRail({});
    expect(await screen.findByText("#browserread")).toBeInTheDocument();
    expect(await screen.findByText("Crucible")).toBeInTheDocument();
  });

  it("a widget waiting for its seed shows its skeleton, and the other isn't held up", async () => {
    let release: (v: undefined) => void = () => {};
    await renderRail({
      trendingSeed: Promise.resolve(toAnonSeed(TRENDING, Date.now(), 300)),
      newestSeed: new Promise((resolve) => { release = resolve; }),
    });
    expect(await screen.findByText("#staking")).toBeInTheDocument();
    expect(screen.getByText("Newest Members")).toBeInTheDocument();
    expect(screen.queryByText("Crucible")).toBeNull();
    await act(async () => release(undefined));
    expect(await screen.findByText("Crucible")).toBeInTheDocument();
  });

  it("the feedback box stands between the two, also while they load or when they stay away", async () => {
    const heads = () => [...document.querySelectorAll(".bcc-widget-head")].map((head) => head.textContent);
    const box = "We're building this for you";
    await renderRail({ trendingSeed: new Promise(() => {}), newestSeed: new Promise(() => {}) });
    expect(heads()).toEqual(["Newest Members", box, "Trending"]);
    // As many grey lines as members, so the box doesn't move down later.
    expect(document.querySelectorAll(".bcc-widget:first-child .h-9")).toHaveLength(NEWEST_MEMBERS_COUNT);

    cleanup();
    api.getMembers.mockRejectedValue(new Error("down"));
    api.getTrendingHashtags.mockRejectedValue(new Error("down"));
    await renderRail({ trendingSeed: Promise.resolve(undefined), newestSeed: Promise.resolve(undefined) });
    await waitFor(() => expect(heads()).toEqual([box]));
  });

  it("staleness counts from the server's read: a seed past its window shows, then refreshes in the browser", async () => {
    await renderRail({
      trendingSeed: Promise.resolve(toAnonSeed(TRENDING, Date.now() - 6 * 60_000, 300)),
    });
    expect(await screen.findByText("#browserread")).toBeInTheDocument();
    expect(api.getTrendingHashtags).toHaveBeenCalledTimes(1);
  });
});

describe("useMembers applies a seed to its own listing only", () => {
  const seed = () => ({ ...toAnonSeed(ANON_MEMBERS, Date.now(), 60), perPage: NEWEST_MEMBERS_COUNT });

  async function readWith(options: Parameters<typeof useMembers>[0]) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useMembers(options), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    return result.current.data;
  }

  it("the unfiltered first page of the seed's size: the seed, no browser read", async () => {
    expect(await readWith({ page: 1, perPage: NEWEST_MEMBERS_COUNT, seed: seed() })).toBe(ANON_MEMBERS);
    expect(api.getMembers).not.toHaveBeenCalled();
  });

  it.each([
    ["another page", { page: 2, perPage: NEWEST_MEMBERS_COUNT }],
    ["another size", { page: 1, perPage: 24 }],
    ["a search", { page: 1, perPage: NEWEST_MEMBERS_COUNT, q: "an" }],
    ["a type filter", { page: 1, perPage: NEWEST_MEMBERS_COUNT, type: "validator" as const }],
    ["a verification filter", { page: 1, perPage: NEWEST_MEMBERS_COUNT, verified: ["github" as const] }],
    ["mentors only", { page: 1, perPage: NEWEST_MEMBERS_COUNT, mentors: true }],
  ])("%s: read in the browser, the seed ignored", async (_label, options) => {
    expect(await readWith({ ...options, seed: seed() })).toBe(OWN_MEMBERS);
    expect(api.getMembers).toHaveBeenCalledTimes(1);
  });
});
