import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type WatchingSummaryResponse } from "@/lib/api/types";
import { WatchingHeader } from "./WatchingHeader";

const state = vi.hoisted(() => ({
  summary: {
    data: undefined as WatchingSummaryResponse | undefined,
    isPending: false,
    isError: false,
    error: null as unknown,
    refetch: vi.fn(),
  },
  watching: {
    data: {
      items: [{ follow_id: 1, card: { id: 1 } }],
      pagination: { page: 1, page_size: 12, total: 1, total_pages: 1 },
    },
    isPending: false, isError: false, isSuccess: true, isFetching: false,
    error: null, refetch: vi.fn(),
  },
}));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/hooks/useWatching", () => ({
  useWatchingSummary: () => state.summary,
  useWatching: () => state.watching,
}));
vi.mock("@/hooks/useWatch", () => ({ useUnwatchMutation: () => ({ isPending: false, mutate: vi.fn() }) }));
vi.mock("@/components/cards/CardGrid", () => ({ CardGrid: () => <div>Watchlist cards</div> }));

import { WatchingCardsPanel } from "./WatchingCardsPanel";

function summary(): WatchingSummaryResponse {
  const empty = { count: 0, percent: 0 };
  return {
    total: 1000,
    tier_distribution: { legendary: empty, rare: empty, uncommon: empty, common: empty, unknown: empty },
    reputation_distribution: {
      total: 1000,
      buckets: [
        { tier: "trusted", label: "Trusted", count: 998, percent: 100 },
        { tier: "risky", label: "Risky", count: 1, percent: 0 },
        { tier: null, label: "Tier not recorded", count: 1, percent: 0 },
      ],
    },
    monthly_activity: { reviews: 0, solids_received: 0, disputes_signed: 0 },
  };
}

afterEach(cleanup);
beforeEach(() => {
  state.summary.data = undefined;
  state.summary.isPending = false;
  state.summary.isError = false;
  state.summary.error = null;
  vi.clearAllMocks();
});

describe("watchlist summary", () => {
  it("keeps a positive count in the bar and legend when its percentage rounds to zero", () => {
    render(<WatchingHeader total={1000} summary={summary()} />);
    expect(screen.getByText("Risky 1")).toBeInTheDocument();
    const segment = screen.getByTitle("Risky: 1");
    expect(segment).toHaveStyle({ width: "0%", minWidth: "2px", background: "var(--bcc-trust-risky)" });
    expect(screen.getByRole("img")).toHaveAccessibleName(/Risky: 1/);
    expect(screen.getByText("Tier not recorded 1")).toBeInTheDocument();
    expect(screen.getByText(/does not mean unscored/)).toBeInTheDocument();
    expect(screen.queryByText(/Legendary|Uncommon|Other/)).not.toBeInTheDocument();
  });

  it("renders server labels and does not translate an older server's rarity buckets", () => {
    const old = summary();
    delete old.reputation_distribution;
    old.tier_distribution.legendary = { count: 4, percent: 100 };
    render(<WatchingHeader total={4} summary={old} />);
    expect(screen.getByText("Tier breakdown unavailable.")).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.queryByText(/Legendary|Elite/)).not.toBeInTheDocument();
    cleanup();
    const labelled = summary();
    if (labelled.reputation_distribution !== undefined) {
      labelled.reputation_distribution.buckets = [{ tier: "elite", label: "Server label", count: 4, percent: 100 }];
    }
    render(<WatchingHeader total={4} summary={labelled} />);
    expect(screen.getByText("Server label 4")).toBeInTheDocument();
  });

  it("shows loading only while pending, then replaces a failed summary with recovery beside the cards", () => {
    state.summary.isPending = true;
    const view = render(<WatchingCardsPanel page={1} onPageChange={vi.fn()} />);
    expect(screen.getByRole("status", { name: "Loading watchlist summary" })).toBeInTheDocument();
    state.summary.isPending = false;
    state.summary.isError = true;
    state.summary.error = new BccApiError("bcc_unavailable", "raw message", 503, null);
    view.rerender(<WatchingCardsPanel page={1} onPageChange={vi.fn()} />);
    expect(screen.queryByRole("status", { name: "Loading watchlist summary" })).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Your watchlist summary is temporarily unavailable.");
    expect(screen.getByText("Watchlist cards")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(state.summary.refetch).toHaveBeenCalledOnce();
    expect(screen.queryByText("raw message")).not.toBeInTheDocument();
  });

  it("a failed refresh exposes recovery even when an earlier summary remains cached", () => {
    state.summary.data = summary();
    state.summary.isError = true;
    state.summary.error = new BccApiError("bcc_rate_limited", "raw message", 429, null);
    render(<WatchingCardsPanel page={1} onPageChange={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Too many requests.");
    expect(screen.queryByText("loading…")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });
});
