/**
 * PREV and NEXT bring the reader to the top of the new page, on every list
 * that replaces its rows. The real components, hooks and pagers run against a
 * fake server that pages as the real one does. The profile lists have their
 * own file, `profile-lists-paging.test.tsx`.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState, useSyncExternalStore, type ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: { id: 1 } } }) }));

/** Next keeps `useSearchParams` in step with `history.replaceState`. */
const address = vi.hoisted(() => ({ listeners: new Set<() => void>() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: (href: string) => window.history.replaceState(null, "", href), refresh: vi.fn() }),
  usePathname: () => "/members",
  useSearchParams: () => {
    const search = useSyncExternalStore(
      (l) => {
        address.listeners.add(l);
        return () => address.listeners.delete(l);
      },
      () => window.location.search,
    );
    return new URLSearchParams(search);
  },
}));

type Ask = { page?: number; perPage?: number; page_size?: number; offset?: number; limit?: number };
const read = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/blocks-endpoints", async (orig) => ({ ...(await orig<object>()), getMyBlocks: read }));
vi.mock("@/lib/api/members-endpoints", async (orig) => ({ ...(await orig<object>()), getMembers: read }));
vi.mock("@/lib/api/user-activity-endpoints", async (orig) => ({ ...(await orig<object>()), getUserFollowers: read }));
vi.mock("@/lib/api/watching-endpoints", async (orig) => ({
  ...(await orig<object>()),
  getWatching: read,
  // Refused, so the header above the list offers no "try again" of its own.
  getWatchingSummary: () => Promise.reject(new BccApiError("bcc_permission_denied", "raw", 403, null)),
}));
vi.mock("@/lib/api/messages-endpoints", async (orig) => ({
  ...(await orig<object>()),
  listConversations: read,
  listQueuedMessages: read,
}));
// A function declaration: the mocks below run before the lines of this file.
function Entries({ items }: { items: Array<{ id: number }> }) {
  return (
    <ul>
      {items.map((c) => (
        <li key={c.id}>Entry {c.id}</li>
      ))}
    </ul>
  );
}
vi.mock("@/components/messages/ConversationList", () => ({ ConversationList: Entries }));
vi.mock("@/components/messages/QueuedMessagesList", () => ({ QueuedMessagesList: Entries }));
vi.mock("@/components/cards/CardGrid", () => ({
  CardGrid: ({ cards }: { cards: Array<{ id: number }> }) => <Entries items={cards} />,
}));

import MentorsPage from "@/app/(main)/(app)/members/mentors/page";
import MembersPage from "@/app/(main)/(app)/members/page";
import MessagesPage from "@/app/(main)/(app)/messages/page";
import { BlocksList } from "@/components/settings/BlocksList";
import { WatchersPanel } from "@/components/watching/WatchersPanel";
import { WatchingCardsPanel } from "@/components/watching/WatchingCardsPanel";

const PER_PAGE = 2;
let total: number;

/** One row that every list can draw; each reads its own fields. */
const row = (n: number) => ({
  id: n, user_id: n, handle: `entry-${n}`, display_name: `Entry ${n}`, avatar_url: "",
  is_mentor: true, card: { id: n },
});
const answer = (ask: Ask) => {
  const page = ask.offset !== undefined ? ask.offset / ask.limit! + 1 : (ask.page ?? 1);
  const items = Array.from({ length: total }, (_, i) => row(i + 1)).slice((page - 1) * PER_PAGE, page * PER_PAGE);
  return Promise.resolve({
    items,
    // The watchers' page count is worked out from their own page size.
    pagination: {
      page, per_page: PER_PAGE, offset: ask.offset, limit: ask.limit,
      total: ask.limit !== undefined ? (total / PER_PAGE) * ask.limit : total,
      total_pages: Math.ceil(total / PER_PAGE), has_more: page * PER_PAGE < total,
    },
    type_counts: { validator: 0, project: 0, nft: 0, dao: 0 },
  });
};

function Paged({ panel }: { panel: (page: number, go: (n: number) => void) => ReactElement }) {
  const [page, setPage] = useState(1);
  return panel(page, setPage);
}

/** `url`: where the list starts, when its page number is in the address. */
const LISTS: Array<{ name: string; ui: () => ReactElement; url: string | false }> = [
  { name: "People you blocked", ui: () => <BlocksList />, url: false },
  { name: "Your watchers", ui: () => <Paged panel={(p, go) => <WatchersPanel handle="ada" page={p} onPageChange={go} />} />, url: false },
  { name: "Your watchlist", ui: () => <Paged panel={(p, go) => <WatchingCardsPanel page={p} onPageChange={go} />} />, url: false },
  { name: "Members", ui: () => <MembersPage />, url: "/members" },
  { name: "Mentors", ui: () => <MentorsPage />, url: "/members/mentors" },
  { name: "Messages", ui: () => <MessagesPage />, url: "/messages" },
  { name: "Queued messages", ui: () => <MessagesPage />, url: "/messages?tab=queued" },
];

let qc: QueryClient;
const scrolled = vi.fn();
const replaceState = window.history.replaceState.bind(window.history);

beforeEach(() => {
  total = 6;
  read.mockReset().mockImplementation(answer);
  qc = new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: 0 } } });
  scrolled.mockReset();
  Element.prototype.scrollIntoView = scrolled;
  window.matchMedia = ((media: string) => ({
    matches: false, media, addEventListener: () => {}, removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  replaceState(null, "", "/members");
  window.history.replaceState = (...args) => {
    replaceState(...args);
    address.listeners.forEach((l) => l());
  };
});
afterEach(() => {
  cleanup();
  window.history.replaceState = replaceState;
});

const show = (ui: ReactElement) => render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
const pager = () => screen.getByRole("navigation", { name: "Pagination" });
const button = (name: RegExp) => within(pager()).getByRole("button", { name });
/** As a member does it: the button has the focus when it is pressed. */
const press = (name: RegExp) => {
  button(name).focus();
  fireEvent.click(button(name));
};

describe.each(LISTS)("$name", ({ ui, url }) => {
  beforeEach(() => {
    if (url !== false) replaceState(null, "", url);
  });

  it("goes to the top of the list once the next page is there, and not before", async () => {
    show(ui());
    await screen.findByText("Entry 1");
    let release: () => void = () => {};
    read.mockImplementationOnce(async (ask: Ask) => {
      await new Promise<void>((resolve) => (release = resolve));
      return answer(ask);
    });
    press(/NEXT/);
    await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
    expect(scrolled).not.toHaveBeenCalled();

    await act(async () => release());
    const first = await screen.findByText("Entry 3");
    expect(screen.queryByText("Entry 1")).toBeNull();
    expect(scrolled).toHaveBeenCalledTimes(1);
    expect(scrolled).toHaveBeenCalledWith({ block: "start" });
    const top = scrolled.mock.instances[0] as unknown as HTMLElement;
    expect(top).toContainElement(first);
    // Clear of the fixed header, and able to take the focus.
    expect(top).toHaveClass("scroll-mt-24");
    expect(top).toHaveAttribute("tabindex", "-1");
    // The place on the page is never lost: the button, or else the list.
    expect(document.body).not.toHaveFocus();
  });

  it("leaves the scroll position alone when nobody pressed a button", async () => {
    show(ui());
    await screen.findByText("Entry 1");
    await act(() => qc.invalidateQueries());
    expect(scrolled).not.toHaveBeenCalled();

    press(/NEXT/);
    await screen.findByText("Entry 3");
    expect(scrolled).toHaveBeenCalledTimes(1);
    await act(() => qc.invalidateQueries());
    expect(scrolled).toHaveBeenCalledTimes(1);
    if (url === false) return;
    // Back, or a link to another page of the same list.
    act(() => window.history.replaceState(null, "", url));
    await screen.findByText("Entry 1");
    expect(scrolled).toHaveBeenCalledTimes(1);
  });

  it("goes to the message when the next page fails, with the way back below it", async () => {
    show(ui());
    await screen.findByText("Entry 1");
    // Every time: some of the lists ask again by themselves first.
    read.mockRejectedValue(new BccApiError("bcc_unavailable", "raw", 503, null));
    press(/NEXT/);
    const retry = await screen.findByRole("button", { name: /retry|try again/i });
    expect(scrolled).toHaveBeenCalledTimes(1);
    expect(scrolled.mock.instances[0]).toContainElement(retry);
    expect(document.body).not.toHaveFocus();
    read.mockImplementation(answer);
    press(/PREV/);
    await screen.findByText("Entry 1");
    expect(scrolled).toHaveBeenCalledTimes(2);
  });
});

describe("People you blocked", () => {
  it("the list that takes the focus says what it is", async () => {
    show(
      <>
        <h2 id="blocked">Blocked members</h2>
        <BlocksList headingId="blocked" />
      </>,
    );
    await screen.findByText("Entry 1");
    press(/NEXT/);
    await screen.findByText("Entry 3");
    expect(screen.getByRole("group", { name: "Blocked members" })).toHaveFocus();
  });

  it("ignores PREV on the first page and NEXT on the last, and says so", async () => {
    total = 4;
    show(<BlocksList />);
    await screen.findByText("Entry 1");
    expect(button(/PREV/)).toHaveAttribute("aria-disabled", "true");
    press(/PREV/);
    expect(pager()).toHaveTextContent("PAGE 1 / 2 · 4 TOTAL");

    press(/NEXT/);
    await screen.findByText("Entry 3");
    expect(button(/NEXT/)).toHaveAttribute("aria-disabled", "true");
    press(/NEXT/);
    expect(pager()).toHaveTextContent("PAGE 2 / 2 · 4 TOTAL");
    expect(read).toHaveBeenCalledTimes(2);
  });
});
