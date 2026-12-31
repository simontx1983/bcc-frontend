/**
 * CommunitySearchResults: a group list's name search (/communities and
 * Explore's group tabs), read in the browser with the viewer's own session, so each visitor's search is rate-limited
 * on its own (the server-rendered page's requests all come from the
 * frontend's host). The page side, which never searches on the server, is
 * pinned in communities-kind-tabs.test.tsx and explore-group-lists.test.tsx.
 *
 * A 429 is retried after a pause with the directories' throttle notice
 * meanwhile; a final failure is an inline note with Retry, never an error
 * page.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as HallsEndpointsModule from "@/lib/api/halls-endpoints";
import { BccApiError } from "@/lib/api/types";

const api = vi.hoisted(() => ({ groups: vi.fn(), halls: vi.fn() }));
/** What useSession() reports; useViewerScope reads the viewer from it. */
const session = vi.hoisted(() => ({
  value: { status: "unauthenticated", data: null } as { status: string; data: { user: { id: string } } | null },
}));
const SIGNED_OUT = { status: "unauthenticated", data: null };
const viewer = (id: string) => ({ status: "authenticated", data: { user: { id } } });

vi.mock("@/lib/api/groups-discovery-endpoints", () => ({
  getGroupsDiscoveryAsClient: (...args: unknown[]) => api.groups(...args),
}));
vi.mock("@/lib/api/halls-endpoints", async (importOriginal) => ({
  ...(await importOriginal<typeof HallsEndpointsModule>()),
  getHallsAsClient: (...args: unknown[]) => api.halls(...args),
}));
vi.mock("@/components/communities/CommunityCardGrid", () => ({
  CommunityCardGrid: ({ cards }: { cards: Array<{ name: string }> }) => (
    <ul>{cards.map((c) => <li key={c.name}>{c.name}</li>)}</ul>
  ),
}));
vi.mock("@/components/cards/CardGridSkeleton", () => ({
  CardGridSkeleton: ({ ariaLabel }: { ariaLabel: string }) => <div role="status" aria-label={ariaLabel} />,
}));
vi.mock("@/components/cards/CardActionBar", () => ({ ActionBar: () => null, CommunityActionBar: () => null }));
vi.mock("@/components/cards/Crest", () => ({ Crest: () => null }));
vi.mock("@/components/cards/CardStandingStrip", () => ({ CardStandingStrip: () => null }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => session.value,
  getSession: async () => null,
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: unknown; children?: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
}));

const { CommunitySearchResults } = await import("@/components/communities/CommunitySearchResults");
const { DIRECTORY_THROTTLED_COPY } = await import("@/components/directory/DirectoryGrid");

type Props = Parameters<typeof CommunitySearchResults>[0];

const BASE: Props = {
  q: "forge",
  path: "/communities",
  chain: null,
  mineOnly: false,
  page: 1,
  kind: "user",
  hallsListing: false,
  lede: null,
  empty: <p>No communities match your search.</p>,
};

const rateLimited = () => new BccApiError("bcc_rate_limited", "x", 429, null);
/** A 429 whose wait is longer than the retry cap, so it fails at once. */
const rateLimitedLong = () =>
  new BccApiError("bcc_rate_limited", "x", 429, {
    error: { code: "bcc_rate_limited", message: "x", status: 429, data: { retry_after_seconds: 120 } },
  } as never);

function groupsPage(names: string[], page = 1, totalPages = 1, total = names.length) {
  return {
    items: names.map((name) => ({ card: { name } })),
    pagination: { page, page_size: 24, total, total_pages: totalPages },
  };
}

function hallsPage(names: string[], total = names.length) {
  return {
    items: names.map((name, i) => ({ id: i, name, card: { name } })),
    pagination: { page: 1, page_size: 24, total, total_pages: 1 },
  };
}

function show(props: Partial<Props> = {}) {
  // The app's own default (providers.tsx): one retry. A bare QueryClient
  // retries 3 times, which would hide a hook that forgot its 429 policy.
  const client = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });
  const tree = () => (
    <QueryClientProvider client={client}>
      <CommunitySearchResults {...BASE} {...props} />
    </QueryClientProvider>
  );
  const view = render(tree());
  // The same results with the same cache, after the session changed.
  return { ...view, again: () => view.rerender(tree()) };
}

/** React Query schedules through setTimeout(0), which fake timers hold too. */
async function advance(ms: number) {
  for (let t = 0; t < ms; t += 250) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
  }
}

beforeEach(() => {
  api.groups.mockReset();
  api.halls.mockReset();
  session.value = SIGNED_OUT;
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe.each([
  { name: "groups", hallsListing: false, path: "/communities" },
  { name: "Halls", hallsListing: true, path: "/explore" },
] as const)("a search of $name that the URL doesn't hold", ({ hallsListing, path }) => {
  it("turns its pages without a link", async () => {
    const onPageChange = vi.fn();
    const three = groupsPage(["Forge Guild"], 1, 3, 60);
    api.groups.mockResolvedValue(three);
    api.halls.mockResolvedValue({ ...hallsPage(["Forge Hall"]), pagination: three.pagination });
    show({ hallsListing, path, onPageChange });
    await advance(250);
    const pager = screen.getByRole("navigation", { name: "Pagination" });
    expect(pager).toHaveTextContent("PAGE 1 / 3");
    expect(within(pager).queryByRole("link")).toBeNull();
    fireEvent.click(within(pager).getByRole("button", { name: /NEXT/ }));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });
});

describe("a group search", () => {
  it("sends the page's filters with the query, from the browser", async () => {
    api.groups.mockResolvedValue(groupsPage(["Forge Guild"]));
    show({ path: "/explore/creators", kind: "nft", chain: "cosmos", page: 2 });
    await advance(250);
    expect(api.groups).toHaveBeenCalledTimes(1);
    expect(api.groups.mock.calls[0]?.[0]).toEqual({ q: "forge", kind: "nft", mine: false, chain: "cosmos", page: 2, page_size: 24 });
  });

  it("shows the skeleton, then the count, the cards and a pager that keeps the filters", async () => {
    api.groups.mockResolvedValue(groupsPage(["Forge Guild", "Forge Works"], 1, 3, 60));
    show({ mineOnly: true, chain: "cosmos" });
    expect(screen.getByRole("status", { name: "Loading search results" })).toBeInTheDocument();
    await advance(250);
    const line = screen.getByText('60 COMMUNITIES MATCHING "FORGE"');
    expect(line.className.split(" ")).toContain("break-words");
    expect(within(screen.getByRole("region", { name: "Community results" })).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Forge Guild",
      "Forge Works",
    ]);
    // PagerNavLinks, PagerNav's pager as links: PREV is dimmed text on page 1.
    const pager = screen.getByRole("navigation", { name: "Pagination" });
    expect(within(pager).getByRole("link", { name: "NEXT →" })).toHaveAttribute("href", "/communities?mine=1&chain=cosmos&q=forge&page=2");
    expect(within(pager).queryByRole("link", { name: "← PREV" })).toBeNull();
    expect(within(pager).getByText("← PREV").className.split(" ")).toContain("opacity-40");
  });

  it("two 429s, then results: the throttle notice meanwhile, never a failure", async () => {
    api.groups
      .mockRejectedValueOnce(rateLimited())
      .mockRejectedValueOnce(rateLimited())
      .mockResolvedValueOnce(groupsPage(["Forge Guild"]));
    show();
    await advance(500);
    expect(screen.getByRole("status", { name: "" })).toHaveTextContent(DIRECTORY_THROTTLED_COPY);
    expect(screen.queryByRole("alert")).toBeNull();
    await advance(2_000 + 4_000 + 500);
    expect(api.groups).toHaveBeenCalledTimes(3);
    expect(screen.getByText("Forge Guild")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a limit too long to wait out: an inline note with Retry, the results area kept", async () => {
    api.groups.mockRejectedValue(rateLimitedLong());
    show();
    await advance(500);
    const region = screen.getByRole("region", { name: "Community results" });
    expect(within(region).getByRole("alert")).toHaveTextContent("Loading too fast — give it a moment and try again.");
    api.groups.mockResolvedValue(groupsPage(["Forge Guild"]));
    fireEvent.click(within(region).getByRole("button", { name: /Retry/ }));
    await advance(250);
    expect(screen.getByText("Forge Guild")).toBeInTheDocument();
  });

  it("no match: the page's empty state", async () => {
    api.groups.mockResolvedValue(groupsPage([]));
    show();
    await advance(250);
    expect(screen.getByText("No communities match your search.")).toBeInTheDocument();
    expect(screen.queryByText(/MATCHING/)).toBeNull();
  });
});

describe("a Hall search", () => {
  it("reads GET /halls from the browser and shows the Hall list with its count", async () => {
    api.halls.mockResolvedValue(hallsPage(["Osmosis Hall"]));
    show({ hallsListing: true, path: "/explore", kind: "hall", q: "osmo", chain: "osmosis", lede: <p>Communities run by us.</p> });
    await advance(250);
    expect(api.groups).not.toHaveBeenCalled();
    expect(api.halls.mock.calls[0]?.[0]).toEqual({ q: "osmo", chain: "osmosis", page: 1, page_size: 24 });
    expect(screen.getByText("Communities run by us.")).toBeInTheDocument();
    expect(screen.getByText('1 COMMUNITY MATCHING "OSMO"')).toBeInTheDocument();
    // Every Hall carries a card, so HallsList draws the shared community grid.
    expect(within(screen.getByRole("region", { name: "Hall results" })).getByText("Osmosis Hall")).toBeInTheDocument();
  });

  it("two 429s, then results: the throttle notice meanwhile, never a failure", async () => {
    api.halls
      .mockRejectedValueOnce(rateLimited())
      .mockRejectedValueOnce(rateLimited())
      .mockResolvedValueOnce(hallsPage(["Osmosis Hall"]));
    show({ hallsListing: true, path: "/explore", kind: "hall", q: "osmo" });
    await advance(500);
    const waiting = screen.getByRole("region", { name: "Hall results" });
    expect(within(waiting).getByRole("status", { name: "" })).toHaveTextContent(DIRECTORY_THROTTLED_COPY);
    expect(screen.queryByRole("alert")).toBeNull();
    await advance(2_000 + 4_000 + 500);
    expect(api.halls).toHaveBeenCalledTimes(3);
    expect(within(screen.getByRole("region", { name: "Hall results" })).getByText("Osmosis Hall")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a limit too long to wait out: the Halls note with Retry, which recovers", async () => {
    api.halls.mockRejectedValue(rateLimitedLong());
    show({ hallsListing: true, path: "/explore", kind: "hall", q: "osmo" });
    await advance(500);
    const region = screen.getByRole("region", { name: "Hall results" });
    expect(within(region).getByRole("alert")).toHaveTextContent("Loading too fast — give it a moment and try again.");
    api.halls.mockResolvedValue(hallsPage(["Osmosis Hall"]));
    fireEvent.click(within(region).getByRole("button", { name: /Retry/ }));
    await advance(250);
    expect(within(screen.getByRole("region", { name: "Hall results" })).getByText("Osmosis Hall")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("the viewer is part of the search", () => {
  // `mine=1` lists the viewer's own communities and every Hall carries the
  // viewer's membership, so a cached answer is one viewer's.
  for (const [path, props, mock, page, first, second] of [
    ["groups", {}, api.groups, groupsPage, "Forge Guild", "Forge Works"],
    ["Halls", { hallsListing: true, path: "/explore", kind: "hall" }, api.halls, hallsPage, "Osmosis Hall", "Osmo Union"],
  ] as const) {
    it(`${path}: nothing is read until the viewer is known, and the skeleton shows meanwhile`, async () => {
      session.value = { status: "loading", data: null };
      mock.mockResolvedValue(page([first]));
      const view = show(props);
      await advance(500);
      expect(mock).not.toHaveBeenCalled();
      expect(screen.getByRole("status", { name: "Loading search results" })).toBeInTheDocument();
      // Never the empty state: nothing has been searched yet.
      expect(screen.queryByText("No communities match your search.")).toBeNull();
      session.value = SIGNED_OUT;
      view.again();
      await advance(250);
      expect(mock).toHaveBeenCalledTimes(1);
      expect(screen.getByText(first)).toBeInTheDocument();
    });

    it(`${path}: a different viewer reads again, and never sees the first viewer's answer`, async () => {
      session.value = viewer("7");
      mock.mockResolvedValueOnce(page([first])).mockResolvedValueOnce(page([second]));
      const view = show(props);
      await advance(250);
      expect(screen.getByText(first)).toBeInTheDocument();
      session.value = viewer("8");
      view.again();
      await advance(250);
      expect(mock).toHaveBeenCalledTimes(2);
      expect(screen.getByText(second)).toBeInTheDocument();
      expect(screen.queryByText(first)).toBeNull();
    });
  }
});
