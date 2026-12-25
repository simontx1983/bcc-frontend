/**
 * A signed-out visitor's Activity tab starts from the server's read.
 *
 * The profile page reads the wall's first page for a guest (`/u/[handle]`,
 * `getUserActivityAnonSeed`) and hands it down, as a promise it does not
 * wait for: ProfileTabs → ActivityPanel, which reads it with `use()` inside
 * its own Suspense → useUserActivity, which seeds its infinite query. These
 * tests run that real chain and the real query cache; only the wire and the
 * other tabs' panels are faked.
 *
 *   - A seed inside its window is the wall: the browser does not read it.
 *   - A seed still on its way: the wall's usual loading line, then the rows.
 *   - A seed that resolves to nothing, or rejects: the browser reads.
 *   - Load more goes on from the seed's own cursor.
 *   - A seed past its window shows, then is read again in the browser.
 *   - A wall that turned private since the server's read is withdrawn when
 *     the browser's read is refused, and stays withdrawn when the visitor
 *     leaves the tab and comes back, or comes back to the page itself
 *     (Back/Forward): its seed is not used again in this tab, while the
 *     browser's read still runs.
 *   - No seed: the browser reads, as before.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderToReadableStream } from "react-dom/server";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { toAnonSeed, type AnonSeed } from "@/lib/api/anon-seed";
import { forgetWithdrawnSeeds } from "@/lib/api/resource-denial";
import { BccApiError, type ApiErrorBody, type FeedResponse } from "@/lib/api/types";
import type * as UserActivityEndpoints from "@/lib/api/user-activity-endpoints";

const api = vi.hoisted(() => ({ getUserActivity: vi.fn() }));

vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams("") }));
vi.mock("next/dynamic", () => ({
  default: () => {
    const Stub = () => <div data-testid="lazy-panel" />;
    Stub.displayName = "LazyPanelStub";
    return Stub;
  },
}));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("@/lib/api/user-activity-endpoints", async (importOriginal) => ({
  ...(await importOriginal<typeof UserActivityEndpoints>()),
  getUserActivity: (...args: unknown[]) => api.getUserActivity(...args),
}));

function stub(testId: string) {
  const S = () => <div data-testid={testId} />;
  S.displayName = testId;
  return S;
}

// The other tabs, and what a wall row looks like, are not under test.
vi.mock("@/components/entity/panels/CardReviewsPanel", () => ({ CardReviewsPanel: stub("panel-reviews") }));
vi.mock("@/components/profile/panels/BackingPanel", () => ({ BackingPanel: stub("panel-backing") }));
vi.mock("@/components/profile/panels/DisputesPanel", () => ({ DisputesPanel: stub("panel-disputes") }));
vi.mock("@/components/profile/panels/GroupsPanel", () => ({ GroupsPanel: stub("panel-groups") }));
vi.mock("@/components/profile/panels/PhotosPanel", () => ({ PhotosPanel: stub("panel-photos") }));
vi.mock("@/components/profile/panels/ProfileEditPanel", () => ({ ProfileEditPanel: stub("panel-profile") }));
vi.mock("@/components/profile/panels/ReviewsPanel", () => ({ ReviewsPanel: stub("panel-written") }));
vi.mock("@/components/profile/panels/SetupPanel", () => ({ SetupPanel: stub("panel-setup") }));
vi.mock("@/components/profile/panels/WatchingPanel", () => ({ WatchingPanel: stub("panel-watching") }));
vi.mock("@/components/composer/Composer", () => ({ Composer: () => null }));
vi.mock("@/components/profile/LivingHeader", () => ({ LivingHeader: () => null }));
vi.mock("@/components/feed/FeedItemCard", () => ({
  FeedItemCard: ({ item }: { item: { body: { text: string } } }) => <article>{item.body.text}</article>,
}));

const { ProfileTabs } = await import("@/components/profile/ProfileTabs");

function wall(texts: string[], nextCursor: string | null = null): FeedResponse {
  return {
    items: texts.map((text) => ({ id: `feed_${text}`, body: { text } })),
    pagination: { next_cursor: nextCursor, has_more: nextCursor !== null },
  } as unknown as FeedResponse;
}

/** A guest's copy of the wall, read `ageMs` ago, from the 60 s shared cache. */
function seed(data: FeedResponse, ageMs = 0): AnonSeed<FeedResponse> {
  return toAnonSeed(data, Date.now() - ageMs, 60);
}

type Seed = AnonSeed<FeedResponse>;

function newClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

/**
 * A guest's profile tabs, as the page hands them a seed: a promise. Rendered
 * inside an awaited act, since React 19 holds a suspension that starts in a
 * synchronous act until one is awaited. `client` is the tab's query cache,
 * kept across pages as the app keeps it.
 */
async function guestTabs(
  activitySeed?: Seed | Promise<Seed | undefined>,
  { client = newClient(), handle = "dana" }: { client?: QueryClient; handle?: string } = {},
) {
  const seed = activitySeed === undefined || activitySeed instanceof Promise ? activitySeed : Promise.resolve(activitySeed);
  let view: ReturnType<typeof render> | undefined;
  await act(async () => {
    view = render(guestTabsElement(seed, client, handle));
  });
  return view as ReturnType<typeof render>;
}

function guestTabsElement(seed: Promise<Seed | undefined> | undefined, client: QueryClient, handle = "dana") {
  return (
    <QueryClientProvider client={client}>
      <ProfileTabs
        handle={handle}
        displayName="Dana"
        targetUserId={42}
        reputationScore={50}
        profile={{ handle, display_name: "Dana", user_id: 42, bio: "" } as never}
        receivedCount={0}
        writtenCount={0}
        {...(seed !== undefined ? { activitySeed: seed } : {})}
      />
    </QueryClientProvider>
  );
}

/** The whole HTML of a server render stream. */
async function readAll(stream: ReadableStream<Uint8Array>): Promise<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let html = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return html + decoder.decode();
    html += decoder.decode(value, { stream: true });
  }
}

const firstPage = (call: unknown[] | undefined) => call?.slice(0, 2);

/** The API's answer for a wall that has turned private. */
function refusal(): BccApiError {
  const body: ApiErrorBody = {
    error: { code: "bcc_forbidden", message: "x", status: 403, data: { reason: "profile_private" } },
    _meta: {} as ApiErrorBody["_meta"],
  };
  return new BccApiError("bcc_forbidden", "x", 403, body);
}

beforeAll(() => {
  // The tab strip reads the reduced-motion setting on mount, and jsdom has
  // no matchMedia. Same stub the sibling ProfileTabs tests use.
  window.matchMedia = ((q: string) => ({
    matches: false,
    media: q,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  Element.prototype.scrollIntoView = () => {};
});

beforeEach(() => {
  api.getUserActivity.mockReset();
  api.getUserActivity.mockResolvedValue(wall(["From the browser"]));
});
afterEach(() => {
  cleanup();
  // The tab's memory of withdrawn seeds outlives a test.
  forgetWithdrawnSeeds();
});

describe("a guest's Activity tab with the server's read", () => {
  it("shows the server's first page, and the browser does not read it again", async () => {
    await guestTabs(seed(wall(["Upgraded the relay", "Second post"])));
    expect(screen.getByText("Upgraded the relay")).toBeInTheDocument();
    expect(screen.getByText("Second post")).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(api.getUserActivity).not.toHaveBeenCalled();
  });

  it("trusts it for its own window (60 s), past the hook's 30 s", async () => {
    await guestTabs(seed(wall(["Upgraded the relay"]), 45_000));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(api.getUserActivity).not.toHaveBeenCalled();
  });

  it("Load more goes on from the seed's own cursor", async () => {
    await guestTabs(seed(wall(["Upgraded the relay"], "c2")));
    api.getUserActivity.mockResolvedValue(wall(["Older post"]));
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    expect(await screen.findByText("Older post")).toBeInTheDocument();
    expect(screen.getByText("Upgraded the relay")).toBeInTheDocument();
    expect(firstPage(api.getUserActivity.mock.calls[0])).toEqual(["dana", { cursor: "c2", limit: 20 }]);
  });

  it("past its window: shown, then read again in the browser", async () => {
    let answer: (value: FeedResponse) => void = () => {};
    api.getUserActivity.mockReturnValue(new Promise<FeedResponse>((resolve) => {
      answer = resolve;
    }));
    await guestTabs(seed(wall(["Upgraded the relay"]), 61_000));
    // Shown while the browser's read is out.
    expect(screen.getByText("Upgraded the relay")).toBeInTheDocument();
    await act(async () => {
      answer(wall(["From the browser"]));
    });
    expect(await screen.findByText("From the browser")).toBeInTheDocument();
    expect(api.getUserActivity).toHaveBeenCalledTimes(1);
    expect(firstPage(api.getUserActivity.mock.calls[0])).toEqual(["dana", { cursor: null, limit: 20 }]);
  });

  it("a wall made private since the server's read: the refused browser read takes the rows away", async () => {
    let refuse: (error: BccApiError) => void = () => {};
    api.getUserActivity.mockReturnValue(new Promise<FeedResponse>((_resolve, reject) => {
      refuse = reject;
    }));
    await guestTabs(seed(wall(["Upgraded the relay"]), 61_000));
    expect(screen.getByText("Upgraded the relay")).toBeInTheDocument();
    await act(async () => {
      refuse(refusal());
    });
    await waitFor(() => expect(screen.queryByText("Upgraded the relay")).toBeNull());
    expect(api.getUserActivity).toHaveBeenCalledTimes(1);
  });

  it("withdrawn rows stay withdrawn: leaving the tab and coming back is a first load, not the seed again", async () => {
    api.getUserActivity.mockRejectedValue(refusal());
    await guestTabs(seed(wall(["Upgraded the relay"]), 61_000));
    await waitFor(() => expect(screen.queryByText("Upgraded the relay")).toBeNull());
    expect(api.getUserActivity).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("tab", { name: "Reputation" }));
    fireEvent.click(screen.getByRole("tab", { name: "Activity" }));

    // Never painted again, not even before the browser's read answers.
    expect(screen.queryByText("Upgraded the relay")).toBeNull();
    await waitFor(() => expect(api.getUserActivity).toHaveBeenCalledTimes(2));
    expect(firstPage(api.getUserActivity.mock.calls[1])).toEqual(["dana", { cursor: null, limit: 20 }]);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByText("Upgraded the relay")).toBeNull();
  });
});

describe("a seed the page did not wait for", () => {
  it("still on its way: the wall's usual loading line, then the server's rows, with no browser read", async () => {
    let arrive: (value: Seed | undefined) => void = () => {};
    const pending = new Promise<Seed | undefined>((resolve) => {
      arrive = resolve;
    });
    await guestTabs(pending);
    // The rest of the tabs are there already; only the wall waits.
    expect(screen.getByRole("tab", { name: "Activity" })).toBeInTheDocument();
    expect(screen.getByText("Loading activity…")).toBeInTheDocument();

    await act(async () => {
      arrive(seed(wall(["Upgraded the relay"])));
    });
    expect(await screen.findByText("Upgraded the relay")).toBeInTheDocument();
    expect(screen.queryByText("Loading activity…")).toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(api.getUserActivity).not.toHaveBeenCalled();
  });

  it("resolved to nothing (the server's read failed, was refused or ran past its deadline): the browser reads, as before", async () => {
    await guestTabs(Promise.resolve(undefined));
    expect(await screen.findByText("From the browser")).toBeInTheDocument();
    expect(api.getUserActivity).toHaveBeenCalledTimes(1);
  });

  it("rejected (the page's stream ended before it arrived): the browser reads, and nothing escapes the panel", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const rejected = Promise.reject(new Error("Connection closed."));
      rejected.catch(() => {});
      await guestTabs(rejected);
      expect(await screen.findByText("From the browser")).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: "Activity" })).toBeInTheDocument();
      expect(api.getUserActivity).toHaveBeenCalledTimes(1);
    } finally {
      consoleError.mockRestore();
    }
  });
});

describe("the server's HTML (what a crawler reads)", () => {
  it("a slow seed: the tabs and the loading line are sent first, then the rows, in the same response", async () => {
    let arrive: (value: Seed | undefined) => void = () => {};
    const pending = new Promise<Seed | undefined>((resolve) => {
      arrive = resolve;
    });
    // Resolves once the shell is ready, with the seed still out.
    const stream = await renderToReadableStream(guestTabsElement(pending, newClient()));
    const reader = stream.getReader();
    const decoder = new TextDecoder();
    const first = decoder.decode((await reader.read()).value, { stream: true });
    expect(first).toContain('id="tab-activity"');
    expect(first).toContain("Loading activity…");
    expect(first).not.toContain("Upgraded the relay");

    arrive(seed(wall(["Upgraded the relay"])));
    let rest = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      rest += decoder.decode(value, { stream: true });
    }
    expect(rest).toContain("Upgraded the relay");
    expect(api.getUserActivity).not.toHaveBeenCalled();
  });

  it("a seed that has arrived when the panel renders: the rows are in the HTML", async () => {
    const stream = await renderToReadableStream(guestTabsElement(Promise.resolve(seed(wall(["Upgraded the relay"]))), newClient()));
    await stream.allReady;
    expect(await readAll(stream)).toContain("Upgraded the relay");
  });

  it("a seed that resolved to nothing: the loading line, and the browser reads", async () => {
    const stream = await renderToReadableStream(guestTabsElement(Promise.resolve(undefined), newClient()));
    await stream.allReady;
    const html = await readAll(stream);
    expect(html).toContain("Loading activity…");
    expect(html).not.toContain("Upgraded the relay");
  });
});

describe("a withdrawn wall's seed is not used again in this tab", () => {
  /** A guest's wall withdrawn on one page, which then unmounts (navigation). */
  async function withdrawnOnce(client: QueryClient, handle = "dana") {
    api.getUserActivity.mockRejectedValue(refusal());
    const first = await guestTabs(seed(wall(["Upgraded the relay"]), 61_000), { client, handle });
    await waitFor(() => expect(screen.queryByText("Upgraded the relay")).toBeNull());
    first.unmount();
    api.getUserActivity.mockClear();
  }

  it("the page shown again (Back/Forward, or a return to it): never painted, and the browser reads", async () => {
    const client = newClient();
    await withdrawnOnce(client);

    // The same page again, with the same server's copy in it.
    await guestTabs(seed(wall(["Upgraded the relay"]), 61_000), { client });
    expect(screen.queryByText("Upgraded the relay")).toBeNull();
    await waitFor(() => expect(api.getUserActivity).toHaveBeenCalledTimes(1));
    expect(firstPage(api.getUserActivity.mock.calls[0])).toEqual(["dana", { cursor: null, limit: 20 }]);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByText("Upgraded the relay")).toBeNull();
  });

  it("the member lets guests read it again: it shows normally, read by the browser", async () => {
    const client = newClient();
    await withdrawnOnce(client);
    api.getUserActivity.mockResolvedValue(wall(["Public again"]));

    await guestTabs(seed(wall(["Upgraded the relay"]), 0), { client });
    expect(await screen.findByText("Public again")).toBeInTheDocument();
    expect(screen.queryByText("Upgraded the relay")).toBeNull();
  });

  it("another member's wall keeps its seed", async () => {
    const client = newClient();
    await withdrawnOnce(client, "dana");

    await guestTabs(seed(wall(["Erin's post"]), 0), { client, handle: "erin" });
    expect(screen.getByText("Erin's post")).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(api.getUserActivity).not.toHaveBeenCalled();
  });
});

describe("the server's read", () => {
  it("is the page the tab asks for first, token-less, with its age and window", async () => {
    const { getUserActivityAnonSeed } = await import("@/lib/api/user-activity-endpoints");
    const fetchMock = vi.fn(() =>
      Promise.resolve(
        new Response(JSON.stringify({ data: wall(["Upgraded the relay"]), _meta: {} }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    try {
      const out = await getUserActivityAnonSeed("dana", 60);
      expect(out.data).toEqual(wall(["Upgraded the relay"]));
      expect(out.windowMs).toBe(60_000);
      const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
      expect(url).toMatch(/\/users\/dana\/activity\?limit=20$/);
      expect(new Headers(init.headers).get("authorization")).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("no server read (a member, another tab, or a failed read)", () => {
  it("the browser reads the first page, as before", async () => {
    await guestTabs();
    expect(await screen.findByText("From the browser")).toBeInTheDocument();
    expect(api.getUserActivity).toHaveBeenCalledTimes(1);
    expect(firstPage(api.getUserActivity.mock.calls[0])).toEqual(["dana", { cursor: null, limit: 20 }]);
  });
});
