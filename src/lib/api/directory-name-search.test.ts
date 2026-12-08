import { beforeEach, expect, it, vi } from "vitest";

const client = vi.hoisted(() => ({ fetch: vi.fn(), asClient: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ bccFetch: client.fetch, bccFetchAsClient: client.asClient }));

const { getGroupsDiscovery, getGroupsDiscoveryAsClient } = await import("./groups-discovery-endpoints");
const { getHalls, getHallsAsClient } = await import("./halls-endpoints");

beforeEach(() => {
  client.fetch.mockReset();
  client.asClient.mockReset();
});

it("sends a community name search with type, chain, membership and pagination", async () => {
  await getGroupsDiscovery({ q: "Node_% & crew", kind: "nft", chain: "cosmos", mine: true, page: 2 }, "test-token");
  const path = client.fetch.mock.calls[0]?.[0] as string;
  const query = new URL(`https://example.test/${path}`).searchParams;
  expect(query.get("q")).toBe("Node_% & crew");
  expect(query.get("kind")).toBe("nft");
  expect(query.get("mine")).toBe("1");
  expect(query.get("chain")).toBe("cosmos");
  expect(query.get("page")).toBe("2");
  expect(client.fetch.mock.calls[0]?.[1]).toMatchObject({ method: "GET", token: "test-token" });
});

it("sends the Hall search to its existing directory endpoint", async () => {
  await getHalls({ q: "Chain Hall", chain: "cosmos", page: 2 }, null);
  const path = client.fetch.mock.calls[0]?.[0] as string;
  const url = new URL(`https://example.test/${path}`);
  expect(url.pathname).toBe("/halls");
  expect(url.searchParams.get("q")).toBe("Chain Hall");
  expect(url.searchParams.get("chain")).toBe("cosmos");
  expect(url.searchParams.get("page")).toBe("2");
});

it("keeps empty searches out of browse requests", async () => {
  await getGroupsDiscovery({ q: "" }, null);
  await getHalls({ q: "" }, null);
  expect(client.fetch.mock.calls.map(([path]) => path)).toEqual(["groups", "halls"]);
});

it("the browser variants send the same request, with the viewer's own session", async () => {
  // The Communities name search runs in the browser (useCommunitySearch),
  // so each visitor's search is rate-limited on its own.
  const signal = new AbortController().signal;
  await getGroupsDiscoveryAsClient({ q: "Node_% & crew", kind: "nft", chain: "cosmos", mine: true, page: 2, page_size: 24 }, signal);
  await getGroupsDiscovery({ q: "Node_% & crew", kind: "nft", chain: "cosmos", mine: true, page: 2, page_size: 24 }, null);
  await getHallsAsClient({ q: "Chain Hall", chain: "cosmos", page: 2 }, signal);
  await getHalls({ q: "Chain Hall", chain: "cosmos", page: 2 }, null);
  expect(client.asClient.mock.calls.map(([path]) => path)).toEqual(client.fetch.mock.calls.map(([path]) => path));
  expect(client.asClient.mock.calls[0]?.[1]).toEqual({ method: "GET", signal });
  expect(client.asClient.mock.calls[1]?.[1]).toEqual({ method: "GET", signal });
});
