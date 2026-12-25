/**
 * A rank-up is shown once. It travels with the badges answer, which is read
 * again and again, in every open tab, so the same celebration comes by more
 * than once before the server has cleared it.
 *
 * The real badges provider and gate run against a pretend server.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, type RenderResult } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
const session = vi.hoisted(() => ({ id: "9001" as string | null }));
vi.mock("next-auth/react", () => ({
  useSession: () =>
    session.id === null
      ? { status: "unauthenticated", data: null }
      : { status: "authenticated", data: { user: { id: session.id } } },
  getSession: async () => (session.id === null ? null : { user: { id: session.id } }),
}));
const server = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ bccFetchAsClient: server.fetch }));

import type { Celebration } from "@/lib/api/types";
import { VIEWER_SCOPED_STORAGE_KEYS } from "@/lib/auth/viewer-storage";
import { CELEBRATIONS_SHOWN_KEY } from "@/lib/celebrations/shown";

const KEY = "bcc.celebrations.shown::9001";
const rankUp = (id: string, label: string): Celebration => ({ id, kind: "rank_up", label, icon: "rank" });
const JOURNEYMAN = rankUp("c-1", "You're a Journeyman");
const FOREMAN = rankUp("c-2", "You're a Foreman");

/** What the server holds. `undefined`: a server from before the field. */
let waiting: Celebration | null | undefined;
let consumeWorks: boolean;
let reads: number;
let qc: QueryClient;
let view: RenderResult;
let CelebrationGate: () => React.ReactNode;
let BadgesProvider: (props: { children: React.ReactNode }) => React.ReactNode;

const told = () =>
  server.fetch.mock.calls.filter(([path]) => path === "me/celebrations/consume").map(([, options]) => options);
const pass = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
/** The header's next badges read. */
const poll = async () => {
  await act(async () => { await qc.refetchQueries({ queryKey: ["me", "badges"] }); });
  await pass();
};
const ANIMATION = 1500;

/** A page: a new load has nothing in memory but what the browser stored. */
async function load(): Promise<void> {
  vi.resetModules();
  ({ CelebrationGate } = await import("@/components/celebration/CelebrationGate"));
  ({ BadgesProvider } = await import("@/hooks/useBadges"));
  qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  view = render(site());
  await pass();
}
const site = () => (
  <QueryClientProvider client={qc}>
    <BadgesProvider><CelebrationGate /></BadgesProvider>
  </QueryClientProvider>
);

function onScreen(state: "visible" | "hidden"): void {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  session.id = "9001";
  waiting = JOURNEYMAN;
  consumeWorks = true;
  reads = 0;
  server.fetch.mockReset().mockImplementation(async (path: string, options: { body?: { id: string } }) => {
    if (path === "me/celebrations/consume") {
      if (!consumeWorks) throw new Error("network");
      if (waiting?.id === options.body?.id) waiting = null;
      return { ok: true };
    }
    reads += 1;
    return {
      messages_unread: 0,
      notifications_unread: 0,
      open_thread_hints: {},
      polled_at: `read ${reads}`,
      ...(waiting === undefined ? {} : { celebration: waiting }),
    };
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  Reflect.deleteProperty(document, "visibilityState");
});

describe("a celebration", () => {
  it("is shown once, and the server is told which one", async () => {
    await load();
    expect(screen.getByRole("heading", { name: JOURNEYMAN.label })).toBeInTheDocument();
    expect(told()).toEqual([]);

    await pass(ANIMATION);
    expect(screen.queryByRole("status")).toBeNull();
    expect(told()).toEqual([{ method: "POST", body: { id: "c-1" } }]);
    // The answer in memory still holds it.
    await pass(1000);
    await poll();
    expect(screen.queryByRole("status")).toBeNull();
    expect(told()).toHaveLength(1);
  });

  it("makes no read of its own", async () => {
    await load();
    await pass(ANIMATION);
    expect([...new Set(server.fetch.mock.calls.map(([path]) => String(path).split("?")[0]))]).toEqual([
      "me/badges",
      "me/celebrations/consume",
    ]);
    expect(reads).toBe(1);
  });

  it("is written down before the animation starts, so another tab doesn't repeat it", async () => {
    await load();
    expect(JSON.parse(window.localStorage.getItem(KEY)!)).toEqual(["c-1"]);
    cleanup();

    await load();
    expect(screen.queryByRole("status")).toBeNull();
    expect(told()).toEqual([{ method: "POST", body: { id: "c-1" } }]);
  });

  it("isn't cut short or started again by a badges read in the middle", async () => {
    await load();
    await pass(1000);
    await poll();
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(told()).toEqual([]);
    await pass(500);
    expect(screen.queryByRole("status")).toBeNull();
    expect(told()).toHaveLength(1);
  });

  it("isn't shown again when telling the server failed: it is told again, once for each new answer", async () => {
    consumeWorks = false;
    await load();
    await pass(ANIMATION);
    expect(told()).toHaveLength(1);

    await poll();
    expect(screen.queryByRole("status")).toBeNull();
    expect(told()).toHaveLength(2);
    await pass(1000);
    expect(told()).toHaveLength(2);

    consumeWorks = true;
    await poll();
    await poll();
    expect(told()).toHaveLength(3);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("leaving the tab and coming back tells the server nothing new", async () => {
    consumeWorks = false;
    await load();
    await pass(ANIMATION);
    await poll();
    expect(told()).toHaveLength(2);
    for (const state of ["hidden", "visible", "hidden", "visible"] as const) {
      await act(async () => onScreen(state));
      await pass();
    }
    expect(reads).toBe(2);
    expect(told()).toHaveLength(2);
  });

  it("is followed by a different one that arrived during the animation", async () => {
    await load();
    waiting = FOREMAN;
    await poll();
    expect(screen.getByRole("heading").textContent).toBe(JOURNEYMAN.label);

    await pass(ANIMATION);
    expect(screen.getByRole("heading").textContent).toBe(FOREMAN.label);
    await pass(ANIMATION);
    expect(told().map((options) => options.body.id)).toEqual(["c-1", "c-2"]);
    expect(waiting).toBeNull();
  });

  describe("while a window is open", () => {
    let dialog: HTMLElement;
    beforeEach(() => {
      dialog = document.createElement("div");
      dialog.setAttribute("role", "dialog");
      document.body.append(dialog);
    });
    afterEach(() => dialog.remove());

    it("waits, and doesn't count as shown; it comes when the window is closed", async () => {
      await load();
      await pass(5000);
      expect(screen.queryByRole("status")).toBeNull();
      expect(window.localStorage.getItem(KEY)).toBeNull();
      expect(told()).toEqual([]);

      dialog.remove();
      await pass(500);
      expect(screen.getByRole("heading", { name: JOURNEYMAN.label })).toBeInTheDocument();
      await pass(ANIMATION);
      expect(told().map((options) => options.body.id)).toEqual(["c-1"]);
    });

    it("the next one waits too, for a window opened after the first", async () => {
      dialog.remove();
      await load();
      await pass(ANIMATION + 1000);
      waiting = FOREMAN;
      document.body.append(dialog);
      await poll();
      await pass(2000);
      expect(screen.queryByRole("status")).toBeNull();
      dialog.remove();
      await pass(500);
      expect(screen.getByRole("heading").textContent).toBe(FOREMAN.label);
    });

    it("only the newest one comes when another took its place meanwhile", async () => {
      await load();
      waiting = FOREMAN;
      await poll();
      dialog.remove();
      await pass(500);
      expect(screen.getByRole("heading").textContent).toBe(FOREMAN.label);
      await pass(ANIMATION + 1000);
      expect(screen.queryByRole("status")).toBeNull();
    });

    it("doesn't come while the tab isn't on screen either", async () => {
      await load();
      await act(async () => onScreen("hidden"));
      dialog.remove();
      await pass(2000);
      expect(screen.queryByRole("status")).toBeNull();
      await act(async () => onScreen("visible"));
      await pass(500);
      expect(screen.getByRole("status")).toBeInTheDocument();
    });

    it("doesn't come any more when the server has none left, because another device showed it", async () => {
      await load();
      waiting = null;
      await poll();
      dialog.remove();
      await pass(1000);
      expect(screen.queryByRole("status")).toBeNull();
    });

    it("isn't repeated when another tab showed it meanwhile", async () => {
      await load();
      window.localStorage.setItem(KEY, '["c-1"]');
      dialog.remove();
      await pass(1000);
      expect(screen.queryByRole("status")).toBeNull();
    });
  });

  it("waits while the tab isn't on screen", async () => {
    onScreen("hidden");
    await load();
    expect(screen.queryByRole("status")).toBeNull();
    expect(window.localStorage.getItem(KEY)).toBeNull();
    await act(async () => onScreen("visible"));
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("a tab that isn't on screen leaves telling the server to the one that is", async () => {
    window.localStorage.setItem(KEY, '["c-1"]');
    onScreen("hidden");
    await load();
    expect(told()).toEqual([]);
    await act(async () => onScreen("visible"));
    expect(told()).toHaveLength(1);
  });

  it("is still shown once where the browser keeps nothing", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    consumeWorks = false;
    await load();
    await pass(ANIMATION);
    await poll();
    expect(screen.queryByRole("status")).toBeNull();
    expect(told()).toHaveLength(2);
  });

  it("belongs to one member: the next one on this browser sees their own", async () => {
    await load();
    cleanup();
    session.id = "9002";
    await load();
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(window.localStorage.getItem("bcc.celebrations.shown::9002")).toBe('["c-1"]');
  });
});

describe("when the member changes without a page load", () => {
  it.each([
    ["somebody else signs in", "9002"],
    ["the member signs out", null],
  ])("%s: the celebration goes with the member it was for", async (_case, next) => {
    await load();
    waiting = null;
    await poll();
    session.id = next;
    view.rerender(site());
    await pass();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("a visitor doesn't get one that is still in memory", async () => {
    await load();
    session.id = null;
    view.rerender(site());
    await pass();
    expect(screen.queryByRole("status")).toBeNull();
  });
});

it("what was shown is forgotten when the member signs out", () => {
  expect(VIEWER_SCOPED_STORAGE_KEYS).toContain(CELEBRATIONS_SHOWN_KEY);
});

it("remembers the last few only", async () => {
  const { markCelebrationShown } = await import("@/lib/celebrations/shown");
  for (const id of ["1", "2", "3", "4", "5", "6"]) markCelebrationShown("9001", id);
  expect(window.localStorage.getItem(KEY)).toBe('["2","3","4","5","6"]');
});

describe("no celebration", () => {
  it.each([
    ["nothing is waiting", null],
    ["the server doesn't send the field yet", undefined],
  ])("when %s", async (_case, value) => {
    waiting = value;
    await load();
    await pass(ANIMATION);
    expect(screen.queryByRole("status")).toBeNull();
    expect(told()).toEqual([]);
  });

  it("for a visitor, and nothing is asked", async () => {
    session.id = null;
    await load();
    expect(server.fetch).not.toHaveBeenCalled();
  });
});
