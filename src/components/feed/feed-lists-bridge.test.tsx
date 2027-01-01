/**
 * A block made in one window empties the feed lists of the other windows of
 * the same browser, whether or not a feed is on screen there. "The other
 * window" here is a second channel with the same name.
 */

import { QueryClientProvider, QueryObserver, type QueryClient } from "@tanstack/react-query";
import { act, cleanup, render, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ status: "authenticated" }));
const blockUser = vi.hoisted(() => vi.fn());
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://x" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: session.status }),
  getSession: async () => null,
}));
vi.mock("@/lib/api/blocks-endpoints", () => ({ blockUser, unblockUser: vi.fn(), getMyBlocks: vi.fn() }));

/** Delivers to every open channel of that name but the sender, as a browser does. */
class FakeChannel extends EventTarget {
  static open = new Set<FakeChannel>();
  static sent = 0;
  constructor(readonly name: string) {
    super();
    FakeChannel.open.add(this);
  }
  postMessage(data: unknown) {
    FakeChannel.sent += 1;
    for (const other of FakeChannel.open) {
      if (other !== this && other.name === this.name) other.dispatchEvent(new MessageEvent("message", { data }));
    }
  }
}

const KEPT = { pages: [{ items: [{ id: "theirs" }] }], pageParams: [null] };
const FOR_YOU = ["feed", "for_you"];
const SETTINGS = ["me", "blocks", 1];

let client: QueryClient;

async function openWindow() {
  const { FeedListsBridge } = await import("@/components/feed/FeedListsBridge");
  return render(<FeedListsBridge />, {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
}

beforeEach(async () => {
  FakeChannel.open.clear();
  FakeChannel.sent = 0;
  vi.stubGlobal("BroadcastChannel", FakeChannel);
  // The channel lives as long as the window, so each case opens a new one.
  vi.resetModules();
  session.status = "authenticated";
  blockUser.mockReset().mockResolvedValue({ ok: true });
  const { createQueryClient } = await import("@/app/providers");
  client = createQueryClient();
  client.setQueryData(FOR_YOU, KEPT);
  client.setQueryData(SETTINGS, { items: [] });
});

afterEach(() => {
  cleanup();
  client.clear();
  vi.unstubAllGlobals();
});

describe("FeedListsBridge", () => {
  it("empties the kept lists when another window asks, and nothing else", async () => {
    await openWindow();
    act(() => new FakeChannel("bcc-feed-lists").postMessage("empty"));
    expect(client.getQueryData(FOR_YOU)).toBeUndefined();
    expect(client.getQueryData(SETTINGS)).toBeDefined();
  });

  it("a block asks the other windows, once and without naming anybody", async () => {
    const heard: unknown[] = [];
    new FakeChannel("bcc-feed-lists").addEventListener("message", (e) => heard.push((e as MessageEvent).data));
    const { useBlockUser } = await import("@/hooks/useBlocks");
    const { result } = renderHook(() => useBlockUser(), {
      wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
    });
    await act(async () => { await result.current.mutateAsync(42); });
    expect(heard).toEqual(["empty"]);
  });

  it("a refused block asks nobody and keeps the lists", async () => {
    const heard: unknown[] = [];
    new FakeChannel("bcc-feed-lists").addEventListener("message", (e) => heard.push((e as MessageEvent).data));
    blockUser.mockRejectedValue(new Error("refused"));
    const { useBlockUser } = await import("@/hooks/useBlocks");
    const { result } = renderHook(() => useBlockUser(), {
      wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
    });
    await act(async () => { await result.current.mutateAsync(42).catch(() => {}); });
    expect(heard).toEqual([]);
    expect(client.getQueryData(FOR_YOU)).toBeDefined();
  });

  it("does nothing for any other message, when signed out, or once it is gone", async () => {
    const view = await openWindow();
    act(() => new FakeChannel("bcc-feed-lists").postMessage("something else"));
    expect(client.getQueryData(FOR_YOU)).toBeDefined();
    view.unmount();
    session.status = "unauthenticated";
    await openWindow();
    act(() => new FakeChannel("bcc-feed-lists").postMessage("empty"));
    expect(client.getQueryData(FOR_YOU)).toBeDefined();
  });

  it("a block in one window empties both windows, each with its own lists, with one message", async () => {
    await openWindow();
    const second = client;

    // A second load of the modules is a second window: its own channel.
    vi.resetModules();
    const { createQueryClient } = await import("@/app/providers");
    const { useBlockUser } = await import("@/hooks/useBlocks");
    client = createQueryClient();
    const first = client;
    first.setQueryData(FOR_YOU, KEPT);
    await openWindow();
    const { result } = renderHook(() => useBlockUser(), {
      wrapper: ({ children }) => <QueryClientProvider client={first}>{children}</QueryClientProvider>,
    });
    await act(async () => { await result.current.mutateAsync(42); });

    expect(FakeChannel.open.size).toBe(2);
    expect(first.getQueryData(FOR_YOU)).toBeUndefined();
    expect(second.getQueryData(FOR_YOU)).toBeUndefined();
    // Nobody passes it on.
    expect(FakeChannel.sent).toBe(1);
    second.clear();
  });

  it("the window that made the block doesn't hear itself: its list on screen is read once", async () => {
    await openWindow();
    const { useBlockUser } = await import("@/hooks/useBlocks");
    const read = vi.fn(async () => KEPT);
    const watching = new QueryObserver(client, { queryKey: FOR_YOU, queryFn: read, staleTime: Infinity });
    const stop = watching.subscribe(() => {});
    const reset = vi.spyOn(client, "resetQueries");
    const { result } = renderHook(() => useBlockUser(), {
      wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
    });
    await act(async () => { await result.current.mutateAsync(42); });
    expect(FakeChannel.sent).toBe(1);
    // Once for the feeds, once for the posts on profiles (E-342).
    expect(reset.mock.calls.map(([filters]) => filters?.queryKey)).toEqual([["feed"], ["users", "profile-posts"]]);
    expect(read).toHaveBeenCalledTimes(1);
    stop();
  });

  it("reads again only the list on screen, once", async () => {
    await openWindow();
    client.setQueryData(["feed", "signals"], KEPT);
    const read = vi.fn(async () => KEPT);
    const watching = new QueryObserver(client, { queryKey: FOR_YOU, queryFn: read, staleTime: Infinity });
    const stop = watching.subscribe(() => {});
    await act(async () => new FakeChannel("bcc-feed-lists").postMessage("empty"));
    expect(read).toHaveBeenCalledTimes(1);
    expect(client.isFetching()).toBe(0);
    expect(client.getQueryData(["feed", "signals"])).toBeUndefined();
    stop();
  });

  it.each([
    ["is missing", undefined],
    ["is refused", class { constructor() { throw new DOMException("x", "SecurityError"); } }],
  ])("a block and the page still work when BroadcastChannel %s", async (_name, value) => {
    vi.stubGlobal("BroadcastChannel", value);
    await openWindow();
    const { useBlockUser } = await import("@/hooks/useBlocks");
    const { result } = renderHook(() => useBlockUser(), {
      wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
    });
    await act(async () => { await expect(result.current.mutateAsync(42)).resolves.toEqual({ ok: true }); });
    expect(client.getQueryData(FOR_YOU)).toBeUndefined();
  });

  it("is part of the app's providers", async () => {
    const { readFileSync } = await import("node:fs");
    expect(readFileSync("src/app/providers.tsx", "utf8")).toContain("<FeedListsBridge />");
  });
});
