/**
 * Home's tabs are For You, Watching and My Groups (F-416). My Groups reads
 * `GET /feed?scope=groups`. With nothing to show it says one neutral line and
 * links to Communities; a read that failed offers Retry instead.
 *
 * The real FeedView, hooks and API client; only `fetch` is fake, and it
 * answers in the server's envelope.
 */

import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  getSession: async () => null,
  useSession: () => ({ data: null, status: "authenticated" }),
}));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));
vi.mock("@/components/feed/DiscoverPanel", () => ({ DiscoverPanel: () => <p>DISCOVER</p> }));
vi.mock("@/components/feed/HighlightStrip", () => ({ HighlightStrip: () => <p>HIGHLIGHTS</p> }));
vi.mock("@/components/feed/FeedItemCard", () => ({
  FeedItemCard: ({ item }: { item: { id: string } }) => <p data-testid="row">{item.id}</p>,
}));

const EMPTY_LINE = "Posts from the groups and Halls you belong to show up here.";

const fetchMock = vi.fn();
/** What the server answers for each scope. */
let answers: Record<string, () => Response>;

const page = (...ids: string[]) => () =>
  new Response(
    JSON.stringify({ data: { items: ids.map((id) => ({ id })), pagination: { next_cursor: null, has_more: false } }, _meta: {} }),
    { status: 200 },
  );
const unavailable = () =>
  new Response(
    JSON.stringify({ error: { code: "bcc_unavailable", message: "RAW SERVER TEXT", status: 503 }, _meta: {} }),
    { status: 503 },
  );

let client: QueryClient;
const settle = (ms = 50) => act(() => vi.advanceTimersByTimeAsync(ms));
const reads = (scope: string) =>
  fetchMock.mock.calls.filter(([url]) => new URL(String(url)).searchParams.get("scope") === scope).length;
const rows = () => screen.queryAllByTestId("row").map((row) => row.textContent);

async function openHome(tab?: string) {
  render(
    <QueryClientProvider client={client}>
      <Home />
    </QueryClientProvider>,
  );
  await settle();
  if (tab !== undefined) {
    fireEvent.click(screen.getByRole("tab", { name: tab }));
    await settle();
  }
}
let Home: () => React.ReactElement;

beforeEach(async () => {
  vi.useFakeTimers();
  answers = { for_you: page(), following: page(), groups: page() };
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (url: string) => {
    const answer = answers[new URL(url).searchParams.get("scope") ?? ""];
    if (answer === undefined) throw new Error(`unexpected read: ${url}`);
    return answer();
  });
  vi.stubGlobal("fetch", fetchMock);
  // The chosen tab lives as long as the page load, so each case gets its own.
  vi.resetModules();
  const { FeedView } = await import("@/components/feed/FeedView");
  const { createQueryClient } = await import("@/app/providers");
  client = createQueryClient();
  Home = function Home() {
    return <FeedView isAuthenticated />;
  };
});

afterEach(() => {
  cleanup();
  client.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("Home's My Groups tab", () => {
  it("stands third, where Signals was", async () => {
    await openHome();
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["For You", "Watching", "My Groups"]);
  });

  it("is read only once it is opened, and shows what scope=groups answers", async () => {
    answers["groups"] = page("hall-post", "group-post");
    await openHome();
    expect(reads("groups")).toBe(0);

    fireEvent.click(screen.getByRole("tab", { name: "My Groups" }));
    await settle();
    expect(reads("groups")).toBe(1);
    expect(rows()).toEqual(["hall-post", "group-post"]);
    expect(screen.queryByText(EMPTY_LINE)).toBeNull();
    expect(screen.queryByText("HIGHLIGHTS")).toBeNull();
  });

  it("with no posts says one line and leads to Communities", async () => {
    await openHome("My Groups");
    expect(screen.getByText(EMPTY_LINE)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse communities" })).toHaveAttribute("href", "/communities");
    expect(screen.queryByText("DISCOVER")).toBeNull();
  });

  it("a failed read is no empty tab: it offers Retry, which reads again", async () => {
    answers["groups"] = unavailable;
    await openHome("My Groups");
    await settle(60_000);
    expect(screen.getByText("The feed is temporarily unavailable. Try again shortly.")).toBeInTheDocument();
    expect(screen.queryByText(EMPTY_LINE)).toBeNull();
    expect(screen.queryByText(/RAW/)).toBeNull();

    answers["groups"] = page("hall-post");
    fireEvent.click(screen.getByRole("button", { name: /retry|try again/i }));
    await settle();
    expect(rows()).toEqual(["hall-post"]);
  });

  it.each(["For You", "Watching"])("%s keeps the Floor's own empty state", async (tab) => {
    await openHome(tab);
    expect(screen.getByText("DISCOVER")).toBeInTheDocument();
    expect(screen.queryByText(EMPTY_LINE)).toBeNull();
  });
});
