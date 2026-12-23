/**
 * The landing page's "on the floor right now" peek asks for posts people
 * wrote (`GET /feed/hot?authored_only=1`, contract §4), and nothing else
 * does.
 *
 * The server's allowlist (bcc-trust `AuthoredPostKinds`) shipped on
 * 2026-12-03 with no caller, so the strip went on opening with "Started
 * watching N cards" (second pass, 2026-12-08). This pins the request the
 * peek makes, the request the paginated hot feed keeps, and the parameter
 * builder's spelling, so the flag cannot drop off again unnoticed.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { FeedResponse } from "@/lib/api/types";

const fetches = vi.hoisted(() => ({
  paths: [] as string[],
  empty: { items: [], pagination: { next_cursor: null, has_more: false } } as unknown as FeedResponse,
}));

vi.mock("@/lib/api/client", () => ({
  bccFetch: vi.fn(),
  bccFetchAsClient: vi.fn((path: string) => {
    fetches.paths.push(path);
    return Promise.resolve(fetches.empty);
  }),
}));

const { useHotFeed, useHotFeedPeek } = await import("@/hooks/useFeed");
const { getHotFeed } = await import("@/lib/api/feed-endpoints");

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  fetches.paths = [];
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("the landing peek asks for authored posts only", () => {
  it("useHotFeedPeek requests /feed/hot with authored_only=1 and the count", async () => {
    const { result } = renderHook(() => useHotFeedPeek(3), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(fetches.paths).toHaveLength(1);
    const path = fetches.paths[0] ?? "";
    expect(path.startsWith("feed/hot?")).toBe(true);
    const params = new URLSearchParams(path.slice("feed/hot?".length));
    expect(params.get("authored_only")).toBe("1");
    expect(params.get("limit")).toBe("3");
    // A first page: the server refuses the flag beside a cursor.
    expect(params.has("cursor")).toBe(false);
  });

  it("the paginated hot feed (useHotFeed) keeps its full shape: no authored_only", async () => {
    const { result } = renderHook(() => useHotFeed(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(fetches.paths).toHaveLength(1);
    expect(fetches.paths[0]).not.toContain("authored_only");
  });
});

describe("getHotFeed spells the flag the way the contract reads it", () => {
  it("authored_only: true → authored_only=1", async () => {
    await getHotFeed({ limit: 3, authored_only: true });
    expect(fetches.paths[0]).toBe("feed/hot?limit=3&authored_only=1");
  });

  it("false or omitted → the request is the one from before the flag existed", async () => {
    await getHotFeed({ limit: 3, authored_only: false });
    await getHotFeed({ limit: 3 });
    expect(fetches.paths).toEqual(["feed/hot?limit=3", "feed/hot?limit=3"]);
  });
});
