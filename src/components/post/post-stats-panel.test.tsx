/**
 * F-324 — the author's stats panel (figma's SPEC.md, contract §4).
 *
 * Three sections kept apart (no sum, no score), TRUST with no number,
 * unknown never shown as zero, a null rate as "—" (never 0%), the zero
 * state, and no request until the disclosure is opened.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type PostAnalytics } from "@/lib/api/types";

const getMyPostAnalytics = vi.hoisted(() => vi.fn());
/** Who `useSession()` reports; the stats are keyed by this viewer. */
const viewer = vi.hoisted(() => ({
  status: "authenticated" as "authenticated" | "loading" | "unauthenticated",
  id: "9001",
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({
    data: viewer.status === "authenticated" ? { user: { id: viewer.id } } : null,
    status: viewer.status,
  }),
}));
vi.mock("@/lib/api/post-analytics-endpoints", () => ({ getMyPostAnalytics }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: unknown; children?: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
}));

const { PostStatsPanel, POST_STATS_COPY, formatRate, STANDING_HREF } = await import(
  "@/components/post/PostStatsPanel"
);
const { formatCount } = await import("@/lib/format");

/** The contract's own example, as a base to vary. */
function analytics(over: Partial<PostAnalytics> = {}): PostAnalytics {
  return {
    act_id: 4821,
    reach: {
      available: true,
      views: 312,
      daily_unique_viewers: 184,
      profile_visits: 9,
      by_source: {
        tag: { views: 72, daily_unique_viewers: 34, profile_visits: 2 },
        feed: { views: 240, daily_unique_viewers: 150, profile_visits: 7 },
      },
    },
    engagement: {
      available: true,
      unreadable: [],
      reactions: 23,
      comments: 7,
      reposts: 2,
      saves: 4,
      engagement_rate: 0.1957,
    },
    trust: { available: false, reason: "trust_is_profile_scoped" },
    ...over,
  };
}

function renderPanel() {
  const qc = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  render(
    <QueryClientProvider client={qc}>
      <PostStatsPanel actId={4821} />
    </QueryClientProvider>,
  );
  return screen.getByRole("button", { name: /STATS FOR THIS POST/ });
}

async function openWith(data: PostAnalytics) {
  getMyPostAnalytics.mockResolvedValue(data);
  fireEvent.click(renderPanel());
  await screen.findByRole("heading", { name: POST_STATS_COPY.trust });
}

const section = (name: string) => screen.getByRole("region", { name });

// A block body: vitest runs a function RETURNED from a hook as its teardown,
// and mockReset() returns the mock itself.
beforeEach(() => {
  getMyPostAnalytics.mockReset();
  viewer.status = "authenticated";
  viewer.id = "9001";
});
afterEach(cleanup);

describe("the stats are cached per viewer", () => {
  function mount() {
    const qc = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
    const ui = () => (
      <QueryClientProvider client={qc}>
        <PostStatsPanel actId={4821} />
      </QueryClientProvider>
    );
    const view = render(ui());
    return { qc, rerender: () => view.rerender(ui()) };
  }

  it("the query key carries the viewer's id", async () => {
    const { qc } = mount();
    getMyPostAnalytics.mockResolvedValue(analytics());
    fireEvent.click(screen.getByRole("button", { name: /STATS FOR THIS POST/ }));
    await screen.findByRole("heading", { name: POST_STATS_COPY.reach });
    expect(qc.getQueryCache().getAll().map((q) => q.queryKey)).toEqual([["me", "post-analytics", "9001", 4821]]);
  });

  it("another viewer in the same tab is never shown the first viewer's cached stats", async () => {
    const { rerender } = mount();
    getMyPostAnalytics.mockResolvedValueOnce(analytics());
    fireEvent.click(screen.getByRole("button", { name: /STATS FOR THIS POST/ }));
    await screen.findByText("312");

    viewer.id = "9002";
    getMyPostAnalytics.mockResolvedValueOnce(
      analytics({ reach: { available: true, views: 5, daily_unique_viewers: 4, profile_visits: 0, by_source: {} } }),
    );
    rerender();
    await screen.findByText("5");
    expect(screen.queryByText("312")).toBeNull();
    expect(getMyPostAnalytics).toHaveBeenCalledTimes(2);
  });

  it("while identity is unavailable, opening the panel sends nothing", () => {
    viewer.status = "loading";
    mount();
    fireEvent.click(screen.getByRole("button", { name: /STATS FOR THIS POST/ }));
    expect(getMyPostAnalytics).not.toHaveBeenCalled();
  });
});

describe("the disclosure", () => {
  it("is collapsed and sends nothing until opened; then one request for this act_id", async () => {
    const button = renderPanel();
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button.className).toContain("min-h-[44px]");
    expect(getMyPostAnalytics).not.toHaveBeenCalled();

    getMyPostAnalytics.mockResolvedValue(analytics());
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    await screen.findByRole("heading", { name: POST_STATS_COPY.reach });
    expect(getMyPostAnalytics).toHaveBeenCalledTimes(1);
    expect(getMyPostAnalytics.mock.calls[0]?.[0]).toBe(4821);
  });

  it("shows a skeleton while loading (aria-busy), not a spinner", () => {
    getMyPostAnalytics.mockReturnValue(new Promise(() => {}));
    fireEvent.click(renderPanel());
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.queryByRole("heading", { name: POST_STATS_COPY.reach })).toBeNull();
  });
});

describe("three separate sections", () => {
  it("REACH, ENGAGEMENT and TRUST each stand alone; nothing sums or scores them", async () => {
    await openWith(analytics());
    const reach = section(POST_STATS_COPY.reach);
    const engagement = section(POST_STATS_COPY.engagement);
    const trust = section(POST_STATS_COPY.trust);
    expect(within(reach).getByText("312")).toBeInTheDocument();
    expect(within(reach).getByText("184")).toBeInTheDocument();
    expect(within(engagement).getByText("23")).toBeInTheDocument();
    expect(within(engagement).getByText("19.6%")).toBeInTheDocument();
    // No blended figure anywhere: not views + engagement, not the four
    // engagement counts added up, and no "score".
    const text = document.body.textContent ?? "";
    for (const blended of ["348", "36", "score", "Score"]) expect(text).not.toContain(blended);
    // TRUST carries no number at all.
    expect(trust.textContent).not.toMatch(/\d/);
    expect(within(trust).getByText(POST_STATS_COPY.trustLine)).toBeInTheDocument();
    expect(within(trust).getByRole("link", { name: POST_STATS_COPY.trustLink })).toHaveAttribute("href", STANDING_HREF);
    expect(STANDING_HREF).toBe("/me/progression");
  });

  it("by source: highest views first, the spec's names, only the sources sent", async () => {
    await openWith(analytics());
    const rows = within(section(POST_STATS_COPY.reach)).getAllByRole("rowheader").map((r) => r.textContent);
    expect(rows).toEqual(["Feeds", "Tags"]);
    expect(screen.queryByText("Hot")).toBeNull();
  });

  it("the rate is per DAILY unique viewer and says it is a minimum", async () => {
    await openWith(analytics());
    const engagement = section(POST_STATS_COPY.engagement);
    expect(within(engagement).getByText(POST_STATS_COPY.rateUnit)).toBeInTheDocument();
    expect(within(engagement).getByText(POST_STATS_COPY.rateFootnote)).toBeInTheDocument();
  });
});

describe("unknown is never zero", () => {
  it("a section that couldn't be read says so, with no values; the others render", async () => {
    await openWith(analytics({ reach: { available: false } }));
    const reach = section(POST_STATS_COPY.reach);
    expect(within(reach).getByText(POST_STATS_COPY.sectionUnavailable)).toBeInTheDocument();
    expect(reach.textContent).not.toMatch(/\d/);
    expect(within(section(POST_STATS_COPY.engagement)).getByText("23")).toBeInTheDocument();
  });

  it("an engagement section that couldn't be read shows no counts", async () => {
    await openWith(analytics({ engagement: { available: false } }));
    const engagement = section(POST_STATS_COPY.engagement);
    expect(within(engagement).getByText(POST_STATS_COPY.sectionUnavailable)).toBeInTheDocument();
    expect(engagement.textContent).not.toMatch(/\d/);
  });

  it("an unreadable count is — with COULDN'T READ, and the rate says it leaves it out", async () => {
    await openWith(
      analytics({
        engagement: { available: true, unreadable: ["saves"], reactions: 23, comments: 7, reposts: 2, saves: null, engagement_rate: 0.17 },
      }),
    );
    const engagement = section(POST_STATS_COPY.engagement);
    expect(within(engagement).getByText(POST_STATS_COPY.couldntRead)).toBeInTheDocument();
    expect(within(engagement).getByText("—")).toBeInTheDocument();
    expect(within(engagement).getByText(POST_STATS_COPY.rateLeavesOut)).toBeInTheDocument();
  });

  it("a null rate is — and never 0%; with reach unread it waits for reach", async () => {
    await openWith(
      analytics({
        reach: { available: false },
        engagement: { available: true, unreadable: [], reactions: 3, comments: 0, reposts: 0, saves: 0, engagement_rate: null },
      }),
    );
    const engagement = section(POST_STATS_COPY.engagement);
    expect(within(engagement).getByText("—")).toBeInTheDocument();
    expect(engagement.textContent).not.toContain("0%");
    expect(within(engagement).getByText(POST_STATS_COPY.rateAwaitsReach)).toBeInTheDocument();
    expect(within(engagement).queryByText(POST_STATS_COPY.rateFootnote)).toBeNull();
  });
});

describe("a new post (no views yet)", () => {
  it("is calm: 'No views yet.', no table, no zero grid, and nothing to measure the rate against", async () => {
    await openWith(
      analytics({
        reach: { available: true, views: 0, daily_unique_viewers: 0, profile_visits: 0, by_source: {} },
        engagement: { available: true, unreadable: [], reactions: 0, comments: 0, reposts: 0, saves: 0, engagement_rate: null },
      }),
    );
    const reach = section(POST_STATS_COPY.reach);
    expect(within(reach).getByText(POST_STATS_COPY.noViews)).toBeInTheDocument();
    expect(within(reach).queryByRole("table")).toBeNull();
    expect(reach.textContent).not.toMatch(/\d/);
    const engagement = section(POST_STATS_COPY.engagement);
    expect(within(engagement).getByText(POST_STATS_COPY.noEngagement)).toBeInTheDocument();
    expect(within(engagement).getByText(POST_STATS_COPY.nothingToMeasure)).toBeInTheDocument();
  });

  it("with no views but a reaction, shows only the non-zero count", async () => {
    await openWith(
      analytics({
        reach: { available: true, views: 0, daily_unique_viewers: 0, profile_visits: 0, by_source: {} },
        engagement: { available: true, unreadable: [], reactions: 2, comments: 0, reposts: 0, saves: 0, engagement_rate: null },
      }),
    );
    const engagement = section(POST_STATS_COPY.engagement);
    expect(within(engagement).getByText(POST_STATS_COPY.reactions)).toBeInTheDocument();
    expect(within(engagement).queryByText(POST_STATS_COPY.comments)).toBeNull();
  });
});

describe("the request failing", () => {
  it("404 is a plain line with no Retry", async () => {
    getMyPostAnalytics.mockRejectedValue(new BccApiError("bcc_not_found", "Not found.", 404, null));
    fireEvent.click(renderPanel());
    expect(await screen.findByText(POST_STATS_COPY.notAvailable)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Retry/ })).toBeNull();
  });

  it("anything else is LoadFailure with Retry, which asks again", async () => {
    getMyPostAnalytics.mockRejectedValue(new BccApiError("bcc_unavailable", "Down.", 503, null));
    fireEvent.click(renderPanel());
    expect(await screen.findByText(POST_STATS_COPY.requestFailed)).toBeInTheDocument();
    const calls = getMyPostAnalytics.mock.calls.length;
    getMyPostAnalytics.mockResolvedValue(analytics());
    fireEvent.click(screen.getByRole("button", { name: /Retry/ }));
    await screen.findByRole("heading", { name: POST_STATS_COPY.reach });
    expect(getMyPostAnalytics.mock.calls.length).toBe(calls + 1);
  });
});

describe("numbers", () => {
  it("as written below 10,000, then compact with one decimal, rounded down", () => {
    expect(formatCount(0)).toBe("0");
    // A fixed separator, whatever the runtime's locale: the same figure on
    // the server and in the browser.
    expect(formatCount(9_999)).toBe("9,999");
    expect(formatCount(10_000)).toBe("10k");
    expect(formatCount(12_499)).toBe("12.4k");
    expect(formatCount(999_999)).toBe("999.9k");
    expect(formatCount(1_200_000)).toBe("1.2M");
    expect(formatRate(0.1957)).toBe("19.6%");
  });

  it("no forbidden words, currency or comparison in any of the panel's copy", () => {
    const copy = Object.values(POST_STATS_COPY).join(" ").toLowerCase();
    // cadence-pressure-guard:allow — a deny-list: asserts the panel copy never uses these words
    for (const word of ["performance", "boost", "grow", "viral", "reach more", "beat", "rank", "best time", "streak", "you haven't", "days since", "$", "€", "£"]) {
      expect(copy).not.toContain(word);
    }
  });
});
