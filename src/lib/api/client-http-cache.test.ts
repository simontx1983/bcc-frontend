/**
 * The optional `cache` setting of the API client. Home's three tabs and a
 * member's own posts ask the server every time (`no-store`); every other call
 * sends exactly what it sent before the setting existed.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const session = vi.hoisted(() => ({ value: null as unknown }));
vi.mock("next-auth/react", () => ({ getSession: async () => session.value }));

import { bccFetch, bccFetchAsClient } from "@/lib/api/client";
import { getFeed, getHotFeed, getTagFeed } from "@/lib/api/feed-endpoints";
import { getUserActivity } from "@/lib/api/user-activity-endpoints";

const fetchMock = vi.fn();
const init = () => fetchMock.mock.calls[0]?.[1] as RequestInit;
const FEED = { items: [], pagination: { next_cursor: null, has_more: false } };

beforeEach(() => {
  session.value = null;
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => new Response(JSON.stringify({ data: FEED, _meta: {} }), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => vi.unstubAllGlobals());

describe("a call without the setting", () => {
  it("sends the same read as before", async () => {
    await bccFetch("cards");
    expect(fetchMock.mock.calls).toStrictEqual([
      [
        "https://wp.example/wp-json/bcc/v1/cards",
        { method: "GET", headers: { Accept: "application/json" }, credentials: "omit" },
      ],
    ]);
  });

  it("sends the same write as before, token, body and signal included", async () => {
    const { signal } = new AbortController();
    await bccFetch("posts", { method: "POST", body: { content: "hi" }, token: "sample", signal });
    expect(init()).toStrictEqual({
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: "Bearer sample" },
      credentials: "omit",
      body: '{"content":"hi"}',
      signal,
    });
  });

  it("sends the same read from the browser as before", async () => {
    await bccFetchAsClient("cards");
    expect(init()).toStrictEqual({ method: "GET", headers: { Accept: "application/json" }, credentials: "omit" });
  });

  it.each([
    ["the Hot feed", () => getHotFeed()],
    ["a tag feed", () => getTagFeed("welding")],
    ["somebody else's profile", () => getUserActivity("bo")],
  ])("%s does not set it", async (_name, read) => {
    await read();
    expect(init()).not.toHaveProperty("cache");
  });
});

describe("the lists that show the viewer's own new post", () => {
  it.each([
    ["Home, For You,", () => getFeed("for_you")],
    ["Home, Following,", () => getFeed("following")],
    ["Home, My Groups,", () => getFeed("groups")],
    ["Home, Signals,", () => getFeed("signals")],
    ["the viewer's own profile", () => getUserActivity("ada", {}, undefined, true)],
  ])("%s asks the server, not the browser's own copy", async (_name, read) => {
    await read();
    expect(init()).toStrictEqual({
      method: "GET",
      headers: { Accept: "application/json" },
      credentials: "omit",
      cache: "no-store",
    });
  });
});
