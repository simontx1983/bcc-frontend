import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError } from "@/lib/api/types";

/**
 * The /watching page for keyboard and screen reader users: its tabs, what a
 * page turn says, and the rows without a card.
 */

const nav = vi.hoisted(() => ({ params: "", replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/watching",
  useSearchParams: () => new URLSearchParams(nav.params),
  useRouter: () => ({ replace: nav.replace }),
}));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const state = vi.hoisted(() => ({ watching: null as unknown, watchers: null as unknown }));
vi.mock("@/hooks/useWatching", () => ({
  WATCHING_QUERY_KEY_ROOT: ["watching"],
  useWatching: () => state.watching,
  useWatchingSummary: () => ({ data: undefined, isPending: false, isError: false }),
}));
vi.mock("@/hooks/useUserActivity", () => ({
  FOLLOWS_DEFAULT_LIMIT: 24,
  useUserFollowers: () => state.watchers,
}));

const unwatchCard = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/watching-endpoints", () => ({ unwatchCard, watchCard: vi.fn() }));
vi.mock("@/components/cards/CardGrid", () => ({ CardGrid: () => <div data-testid="grid" /> }));

import { WatchersPanel } from "./WatchersPanel";
import { WatchingCardsPanel } from "./WatchingCardsPanel";
import { WatchingTabs } from "./WatchingTabs";

const settled = { isPending: false, isError: false, isSuccess: true, isFetching: false, error: null, refetch: vi.fn() };
const pending = { ...settled, isPending: true, isSuccess: false, data: undefined };
const failed = {
  ...settled,
  isError: true,
  isSuccess: false,
  data: undefined,
  error: new BccApiError("bcc_unavailable", "raw", 503, null),
};

interface Row { id: number; source?: "page"; card?: object }
function watchlist(rows: Row[], page = 1, totalPages = 1) {
  return {
    ...settled,
    data: {
      items: rows.map(({ id, source, card }) => ({
        follow_id: id,
        ...(source !== undefined ? { follow_source: source } : {}),
        card_kind: "member",
        card_handle: `${source ?? "member"}${id}`,
        card: card ?? null,
        links: { card: `/u/member${id}` },
      })),
      pagination: { page, page_size: 12, total: rows.length, total_pages: totalPages },
    },
  };
}
const watchers = (count: number, total: number) => ({
  ...settled,
  data: {
    items: Array.from({ length: count }, (_, id) => ({ id })),
    pagination: { offset: 0, limit: 24, total, has_more: total > 24 },
  },
});

function mount(ui: ReactNode) {
  const client = new QueryClient();
  const wrap = (node: ReactNode) => <QueryClientProvider client={client}>{node}</QueryClientProvider>;
  const view = render(wrap(ui));
  return { rerender: (node: ReactNode) => view.rerender(wrap(node)) };
}
const cardsPanel = (page = 1) => <WatchingCardsPanel page={page} onPageChange={onPageChange} />;
const watchersPanel = (page = 1) => <WatchersPanel handle="ada" page={page} onPageChange={onPageChange} />;
const onPageChange = vi.fn();
const unwatch = (name: string) => screen.getByRole("button", { name: `Unwatch @${name}` });
const said = () => screen.getByRole("status").textContent;

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
  HTMLElement.prototype.scrollIntoView = vi.fn();
  nav.params = "";
  nav.replace.mockClear();
  onPageChange.mockClear();
  unwatchCard.mockReset();
  state.watching = watchlist([{ id: 1 }, { id: 2 }, { id: 3 }]);
  state.watchers = watchers(2, 2);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the two tabs", () => {
  it("are one stop for Tab; the arrows move between them and Enter opens", () => {
    mount(<WatchingTabs handle="ada" />);
    const [watching, watchersTab] = screen.getAllByRole("tab") as [HTMLElement, HTMLElement];
    expect([watching.tabIndex, watchersTab.tabIndex]).toEqual([0, -1]);
    expect(watching).toHaveAttribute("aria-controls", screen.getByRole("tabpanel").id);
    expect(watchersTab).not.toHaveAttribute("aria-controls");

    watching.focus();
    fireEvent.keyDown(watching, { key: "ArrowRight" });
    expect(watchersTab).toHaveFocus();
    expect(nav.replace).not.toHaveBeenCalled();
    fireEvent.keyDown(watchersTab, { key: "Enter" });
    expect(nav.replace).toHaveBeenCalledWith("/watching?tab=watchers", { scroll: false });
  });

  it("the open list is not read out as a whole", () => {
    mount(<WatchingTabs handle="ada" />);
    expect(screen.getByRole("tabpanel")).not.toHaveAttribute("aria-live");
  });

  it("the two lines above the title are left out on phones, the title is not", () => {
    mount(<WatchingTabs handle="ada" />);
    expect(screen.getByText(/^BCC \/\//).closest("header")).toHaveClass("max-sm:hidden");
    expect(screen.getByText("@ada · watching")).toHaveClass("max-sm:hidden");
    expect(screen.getByRole("heading", { level: 1 }).className).not.toContain("hidden");
  });
});

describe("what a page turn says", () => {
  it.each([
    {
      name: "Watching",
      panel: cardsPanel,
      show: (s: unknown) => (state.watching = s),
      page: watchlist([{ id: 1, card: {} }], 1, 3),
      loading: "Loading your watchlist",
    },
    {
      name: "Watchers",
      panel: watchersPanel,
      show: (s: unknown) => (state.watchers = s),
      page: watchers(24, 60),
      loading: "Loading your watchers",
    },
  ])("$name: loading, then the page; a failure is left to its alert", ({ panel, show, page, loading }) => {
    show(page);
    const view = mount(panel(1));
    const region = screen.getByRole("status");
    expect(said()).toBe("Page 1 / 3");

    show(pending);
    view.rerender(panel(2));
    expect(said()).toBe(loading);

    show(page);
    view.rerender(panel(2));
    expect(said()).toBe("Page 2 / 3");
    // The same element all along, or it wouldn't be read.
    expect(screen.getByRole("status")).toBe(region);

    show(failed);
    view.rerender(panel(3));
    expect(said()).toBe("");
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("says nothing when there is one page", () => {
    mount(cardsPanel());
    expect(said()).toBe("");
    cleanup();
    mount(watchersPanel());
    expect(said()).toBe("");
  });

  it("an emptied last page is not an empty list: the page before it is loading", () => {
    state.watching = watchlist([], 2, 1);
    mount(cardsPanel(2));
    expect(screen.queryByText("WATCHING NOTHING")).toBeNull();
    expect(screen.getByRole("list", { name: "Loading your watchlist" })).toBeInTheDocument();
    expect(onPageChange).toHaveBeenCalledWith(1);
    cleanup();

    state.watchers = watchers(0, 24);
    mount(watchersPanel(2));
    expect(screen.queryByText("NO WATCHERS")).toBeNull();
    expect(screen.getByRole("list", { name: "Loading your watchers" })).toBeInTheDocument();
  });
});

describe("rows without a card", () => {
  it("a refused unwatch says so in its own row, and the button can be pressed again", async () => {
    unwatchCard.mockRejectedValue(new BccApiError("bcc_rate_limited", "raw", 429, null));
    mount(cardsPanel());
    await act(async () => fireEvent.click(unwatch("member2")));

    const row = unwatch("member2").closest("li") as HTMLElement;
    expect(await within(row).findByRole("alert")).toHaveTextContent("Too fast — wait a moment and try again.");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(document.body).not.toHaveTextContent("raw");

    await act(async () => fireEvent.click(unwatch("member2")));
    expect(unwatchCard).toHaveBeenCalledTimes(2);
  });

  it("while it runs, the button keeps the focus and a second press does nothing", async () => {
    unwatchCard.mockReturnValue(new Promise(() => {}));
    mount(cardsPanel());
    const button = unwatch("member1");
    button.focus();
    await act(async () => fireEvent.click(button));
    await waitFor(() => expect(button).toHaveAttribute("aria-disabled", "true"));
    expect(button).toHaveFocus();
    await act(async () => fireEvent.click(button));
    expect(unwatchCard).toHaveBeenCalledTimes(1);
  });

  it("the focus goes to the next row, and after the last one to the list", async () => {
    unwatchCard.mockResolvedValue({ status: "unwatched", follow_id: 1 });
    const cards = { id: 9, card: {} };
    state.watching = watchlist([cards, { id: 1 }, { id: 2 }]);
    const view = mount(cardsPanel());

    unwatch("member1").focus();
    await act(async () => fireEvent.click(unwatch("member1")));
    state.watching = watchlist([cards, { id: 2 }]);
    view.rerender(cardsPanel());
    expect(unwatch("member2").closest("li")).toHaveFocus();

    unwatch("member2").focus();
    await act(async () => fireEvent.click(unwatch("member2")));
    state.watching = watchlist([cards]);
    view.rerender(cardsPanel());
    expect(document.activeElement).toContainElement(screen.getByTestId("grid"));
    expect(document.activeElement).not.toBe(document.body);
  });

  it("the focus goes to the empty message when nothing is left", async () => {
    unwatchCard.mockResolvedValue({ status: "unwatched", follow_id: 1 });
    state.watching = watchlist([{ id: 1 }]);
    const view = mount(cardsPanel());
    unwatch("member1").focus();
    await act(async () => fireEvent.click(unwatch("member1")));
    state.watching = watchlist([]);
    view.rerender(cardsPanel());
    expect(document.activeElement).toHaveTextContent("Nothing on your watchlist yet.");
    expect(document.activeElement).not.toBe(document.body);
  });

  // The two kinds of follow number their rows separately.
  it("a page and a member with the same number are two rows", async () => {
    unwatchCard.mockResolvedValue({ status: "unwatched", follow_id: 1 });
    state.watching = watchlist([{ id: 1 }, { id: 1, source: "page" }, { id: 2 }]);
    const view = mount(cardsPanel());
    unwatch("page1").focus();
    await act(async () => fireEvent.click(unwatch("page1")));
    expect(unwatchCard).toHaveBeenCalledWith(1, "page");
    state.watching = watchlist([{ id: 1 }, { id: 2 }]);
    view.rerender(cardsPanel());
    expect(unwatch("member2").closest("li")).toHaveFocus();
  });
});
