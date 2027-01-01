/**
 * The landing page's "on the floor right now" posts are in the server's HTML.
 *
 * They used to load in the browser only, so the HTML a search engine got held
 * the heading and three placeholders (SEO check, 2026-12-15). These tests
 * render the server component to a string, where no effect or browser request
 * can run, and pin who gets the server's copy: signed-out visitors only, from
 * a token-less cached read, with the old browser load as the fallback.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { FeedResponse } from "@/lib/api/types";

const wire = vi.hoisted(() => ({
  session: null as unknown,
  server: vi.fn(),
  browser: vi.fn(),
}));

vi.mock("next-auth", () => ({ getServerSession: () => Promise.resolve(wire.session) }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/api/client", async () => {
  const { toAnonSeed } = await import("@/lib/api/anon-seed");
  return {
    bccFetch: wire.server,
    bccFetchAsClient: wire.browser,
    // The real one reads through the shared cache; here, the same fake wire,
    // and a copy read just now.
    bccFetchAnonSeed: async (path: string, revalidate: number) =>
      toAnonSeed(await wire.server(path, { method: "GET", token: null, revalidate }), Date.now(), revalidate),
  };
});

const { SeededFloorPeek } = await import("@/components/landing/LandingFloorPosts");
const { LandingFloorPeek } = await import("@/components/landing/LandingFloorPeek");
const { toAnonSeed } = await import("@/lib/api/anon-seed");

const PATH = "feed/hot?limit=3&authored_only=1";

function feed(...texts: string[]): FeedResponse {
  return {
    items: texts.map((text, i) => ({
      id: `feed_${i + 1}`,
      post_kind: "status",
      posted_at: "2026-12-01T00:00:00Z",
      author: { handle: "anvil", display_name: "Anvil" },
      body: { text },
      reactions: { stoke_count: 2 },
      comment_count: 1,
      links: { self: `/post/feed_${i + 1}` },
    })),
    pagination: { next_cursor: null, has_more: false },
  } as unknown as FeedResponse;
}

function withClient(el: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{el}</QueryClientProvider>;
}

async function serverHtml(): Promise<string> {
  // React puts an empty comment between adjacent text nodes.
  return renderToString(withClient(await SeededFloorPeek())).replaceAll("<!-- -->", "");
}

const PLACEHOLDER = "animate-pulse";

beforeEach(() => {
  wire.session = null;
  wire.server.mockReset();
  wire.browser.mockReset();
  wire.browser.mockResolvedValue(feed("From the browser"));
});
afterEach(cleanup);

describe("a signed-out visitor", () => {
  it("gets the posts, their authors and their links in the HTML", async () => {
    wire.server.mockResolvedValue(feed("Upgraded the relay", "Second post", "Third post"));
    const html = await serverHtml();
    for (const text of ["Upgraded the relay", "Second post", "Third post", "@anvil"]) expect(html).toContain(text);
    expect(html).toContain('href="/post/feed_1"');
    expect(html).not.toContain(PLACEHOLDER);
  });

  it("a plain repost shows the original, which has the words", async () => {
    const answer = feed("", "The original");
    const [repost, original] = answer.items;
    wire.server.mockResolvedValue({ ...answer, items: [{ ...repost, repost_of: original }] });
    const html = await serverHtml();
    expect(html).toContain("The original");
    expect(html).toContain('href="/post/feed_2"');
    expect(html).not.toContain('href="/post/feed_1"');
  });

  it("costs one token-less read of the authored peek, cached for 60 s", async () => {
    wire.server.mockResolvedValue(feed("a"));
    await serverHtml();
    expect(wire.server.mock.calls).toEqual([[PATH, { method: "GET", token: null, revalidate: 60 }]]);
  });

  it("makes no browser request for posts the server just read", async () => {
    wire.server.mockResolvedValue(feed("Upgraded the relay"));
    render(withClient(await SeededFloorPeek()));
    expect(screen.getByText("Upgraded the relay")).toBeInTheDocument();
    await Promise.resolve();
    expect(wire.browser).not.toHaveBeenCalled();
  });

  it("shows no cards and no placeholders when the floor has no posts", async () => {
    wire.server.mockResolvedValue(feed());
    expect(await serverHtml()).toBe("");
  });
});

describe("no server copy, so the browser loads the posts as before", () => {
  it.each([
    ["the read fails", () => wire.server.mockRejectedValue(new Error("down"))],
    ["the answer has no list", () => wire.server.mockResolvedValue({})],
    ["the answer is empty", () => wire.server.mockResolvedValue(undefined)],
  ])("when %s", async (_name, arrange) => {
    arrange();
    const el = await SeededFloorPeek();
    expect(renderToString(withClient(el))).toContain(PLACEHOLDER);
    render(withClient(el));
    expect(await screen.findByText("From the browser")).toBeInTheDocument();
    expect(wire.browser.mock.calls[0]?.[0]).toBe(PATH);
  });

  it("when the visitor is signed in, and the server reads nothing", async () => {
    wire.session = { user: { handle: "anvil" } };
    render(withClient(await SeededFloorPeek()));
    expect(await screen.findByText("From the browser")).toBeInTheDocument();
    expect(wire.server).not.toHaveBeenCalled();
  });
});

describe("a stale server copy", () => {
  // Read 61 s ago: past its 60 s window.
  const seed = () => toAnonSeed(feed("From the server"), Date.now() - 61_000, 60);

  it("is refreshed in the browser, counted from the server's read time", async () => {
    render(withClient(<LandingFloorPeek count={3} seed={seed()} />));
    expect(await screen.findByText("From the browser")).toBeInTheDocument();
  });

  it("is not refreshed while inside its window, past the hook's own 30 s", async () => {
    render(withClient(<LandingFloorPeek count={3} seed={toAnonSeed(feed("From the server"), Date.now() - 45_000, 60)} />));
    expect(screen.getByText("From the server")).toBeInTheDocument();
    await Promise.resolve();
    expect(wire.browser).not.toHaveBeenCalled();
  });

  it("stays on the page when that refresh fails", async () => {
    wire.browser.mockRejectedValue(new Error("down"));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <LandingFloorPeek count={3} seed={seed()} />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(client.getQueryCache().getAll()[0]?.state.status).toBe("error"));
    expect(screen.getByText("From the server")).toBeInTheDocument();
  });
});
