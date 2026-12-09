import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The Next Data Cache window (`revalidate`) is for anonymous reads only.
 *   - bccFetch drops it whenever a token is sent, whatever the caller passed.
 *   - getGroupsDiscovery asks for it only when signed out and not `mine`.
 */

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));

vi.mock("next-auth/react", () => ({
  getSession: async () => null,
}));

import { ANON_SSR_REVALIDATE_SECONDS } from "@/lib/api/cache-policy";
import { bccFetch } from "@/lib/api/client";
import { getGroupsDiscovery } from "@/lib/api/groups-discovery-endpoints";

type NextInit = RequestInit & { next?: { revalidate: number } };

const EMPTY_DISCOVERY = {
  items: [],
  pagination: { page: 1, page_size: 24, total: 0, total_pages: 0 },
};

const fetchMock = vi.fn();

function lastInit(): NextInit {
  const call = fetchMock.mock.calls.at(-1);
  if (call === undefined) throw new Error("fetch was not called");
  return call[1] as NextInit;
}

beforeEach(() => {
  fetchMock.mockImplementation(async () =>
    new Response(JSON.stringify({ data: EMPTY_DISCOVERY, _meta: { version: "1" } }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
  );
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

describe("bccFetch: revalidate is anonymous-only", () => {
  it("forwards the window on an anonymous read", async () => {
    await bccFetch("floor/ledger", { token: null, revalidate: 60 });
    expect(lastInit().next).toEqual({ revalidate: 60 });
  });

  it("drops the window when a token is sent", async () => {
    await bccFetch("groups/discovery", { token: "t0ken", revalidate: 60 });
    expect(lastInit().next).toBeUndefined();
    expect((lastInit().headers as Record<string, string>)["Authorization"]).toBe("Bearer t0ken");
  });

  it("sets no window when none is asked for", async () => {
    await bccFetch("groups/discovery", { token: null });
    expect(lastInit().next).toBeUndefined();
  });
});

describe("getGroupsDiscovery: one shared copy for signed-out lists", () => {
  it("a signed-out list read carries the anonymous window", async () => {
    await getGroupsDiscovery({ page: 1, page_size: 24 }, null);
    expect(lastInit().next).toEqual({ revalidate: ANON_SSR_REVALIDATE_SECONDS });
  });

  it("a signed-in read never carries it", async () => {
    await getGroupsDiscovery({ page: 1, page_size: 24 }, "t0ken");
    expect(lastInit().next).toBeUndefined();
  });

  it("a `mine` read never carries it, even without a token", async () => {
    await getGroupsDiscovery({ mine: true }, null);
    expect(lastInit().next).toBeUndefined();
  });

  it("an explicit mine: false signed-out read still carries it", async () => {
    await getGroupsDiscovery({ mine: false, kind: "hall" }, null);
    expect(lastInit().next).toEqual({ revalidate: ANON_SSR_REVALIDATE_SECONDS });
  });
});
