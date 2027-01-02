/**
 * The Messages page. Older messages can be read, the reading position
 * holds, and neither a failed refresh nor leaving the page costs the member
 * what they were writing. The real page and hooks run against a fake server
 * that pages as the real one does.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type MessageItem } from "@/lib/api/types";

const state = vi.hoisted(() => ({ conversationId: "5", viewer: "1", params: "" }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("next/navigation", () => ({
  useParams: () => ({ id: state.conversationId }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(state.params),
  usePathname: () => "/messages/5",
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated", data: { user: { id: state.viewer === "" ? undefined : state.viewer, handle: "me" } } }),
}));
vi.mock("@/hooks/useBadges", () => ({ BADGES_QUERY_KEY_ROOT: ["me", "badges"], useOpenThreadHint: () => null }));
vi.mock("@/components/identity/Avatar", () => ({ Avatar: () => null }));
vi.mock("@/components/layout/RouteRail", () => ({ RouteRail: () => null }));

const api = vi.hoisted(() => ({
  getConversation: vi.fn(),
  replyInConversation: vi.fn(),
  listConversations: vi.fn(),
  startConversation: vi.fn(),
}));
vi.mock("@/lib/api/messages-endpoints", async (orig) => ({ ...(await orig<object>()), ...api }));

const members = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useMembers", () => ({ useMembers: members }));

import ConversationPage from "@/app/(main)/(app)/messages/[id]/page";
import NewMessagePage from "@/app/(main)/(app)/messages/new/page";
import InboxPage from "@/app/(main)/(app)/messages/page";

const PEER = 2;
const DAY = 86_400_000;

function msg(id: number, over: Partial<MessageItem> = {}): MessageItem {
  return {
    id,
    author: { id: PEER, handle: "dana", display_name: "Dana", avatar_url: null } as never,
    body: `message ${id}`,
    posted_at: new Date(Date.UTC(2026, 10, 1, 12) + id * 60_000).toISOString(),
    is_inline_notice: false,
    sender_blocked_by_viewer: false,
    ...over,
  };
}

let messages: MessageItem[];
const page = (n: number, perPage: number) => {
  const end = messages.length - (n - 1) * perPage;
  const start = Math.max(0, end - perPage);
  return {
    conversation: { id: 5, is_group: false, participants: [], peer: { display_name: "Dana", handle: "dana" }, can_reply: { allowed: true, unlock_hint: null, reason_code: null } },
    items: end > 0 ? messages.slice(start, end) : [],
    pagination: { page: n, per_page: perPage, total: null, has_more: start > 0 },
  };
};

const answer = (_id: number, w: { page?: number; perPage?: number }) =>
  Promise.resolve(page(w.page ?? 1, w.perPage ?? 30));

/** The next read waits, and answers with how things are when it is let go. */
function holdNextRead(): () => void {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  api.getConversation.mockImplementationOnce(async (id, w) => {
    await held;
    return answer(id, w);
  });
  return release;
}

const broken = () => new BccApiError("bcc_unavailable", "x", 503, null);

let qc: QueryClient;
const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

/** The page inside a scrolling column, as in AppShell. */
const open = (ui = <ConversationPage />) =>
  render(
    <QueryClientProvider client={qc}>
      <main data-testid="column" style={{ overflowY: "auto" }}>
        {ui}
      </main>
    </QueryClientProvider>,
  );

const shown = () =>
  [...document.querySelectorAll("[data-row-id]")].map((el) => Number(el.getAttribute("data-row-id")));
const upTo = (n: number, from = 1) => Array.from({ length: n - from + 1 }, (_, i) => from + i);
const earlierButton = () => screen.queryByRole("button", { name: "Load earlier messages" });
const refresh = () => act(() => qc.invalidateQueries({ queryKey: ["conversation", 5] }));
const replyBox = () => screen.getByRole("textbox", { name: "Message" });

const ROW = 50;
const scrollIntoView = vi.fn();

beforeEach(() => {
  messages = upTo(95).map((id) => msg(id));
  Object.assign(state, { conversationId: "5", viewer: "1", params: "" });
  for (const fn of Object.values(api)) fn.mockReset();
  api.getConversation.mockImplementation(answer);
  members.mockReset().mockReturnValue({ data: undefined, isPending: false, isError: false });
  qc = newClient();
  scrollIntoView.mockReset();
  Element.prototype.scrollIntoView = scrollIntoView;
  window.matchMedia = ((query: string) => ({
    matches: false, media: query, onchange: null,
    addListener: () => undefined, removeListener: () => undefined,
    addEventListener: () => undefined, removeEventListener: () => undefined,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  window.localStorage.clear();
  window.sessionStorage.clear();
  // jsdom has no layout: every row is 50px, the column shows 400px.
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const column = document.querySelector("[data-testid=column]");
    const rows = [...document.querySelectorAll("[data-row-id]")];
    const at = rows.indexOf(this);
    return { top: (at < 0 ? 0 : at * ROW) - (column?.scrollTop ?? 0) } as DOMRect;
  });
  vi.spyOn(Element.prototype, "scrollHeight", "get").mockImplementation(
    () => document.querySelectorAll("[data-row-id]").length * ROW,
  );
  vi.spyOn(Element.prototype, "clientHeight", "get").mockImplementation(() => 400);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const column = () => screen.getByTestId("column");
const scrollTo = (top: number) =>
  act(() => {
    column().scrollTop = top;
    column().dispatchEvent(new Event("scroll"));
  });

describe("Load earlier messages", () => {
  it("reads a conversation of 95 messages back to the first, each one once", async () => {
    open();
    await waitFor(() => expect(shown()).toEqual(upTo(95, 66)));
    for (let press = 0; press < 5 && earlierButton() !== null; press++) {
      const before = shown().length;
      fireEvent.click(earlierButton() as HTMLElement);
      await waitFor(() => expect(shown().length).toBeGreaterThan(before));
    }
    expect(shown()).toEqual(upTo(95));
    expect(earlierButton()).toBeNull();
    // Nothing claims that the conversation begins here.
    expect(document.body.textContent).not.toMatch(/beginning|start of/i);
  });

  it("no button when there is nothing older", async () => {
    messages = upTo(30).map((id) => msg(id));
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    expect(earlierButton()).toBeNull();
  });

  it("a message that arrives while older ones load is neither lost nor double", async () => {
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    const release = holdNextRead();
    fireEvent.click(earlierButton() as HTMLElement);
    await waitFor(() => expect(api.getConversation).toHaveBeenCalledTimes(2));
    messages = [...messages, msg(96)];
    await refresh();
    await waitFor(() => expect(shown()).toContain(96));
    await act(async () => release());
    await waitFor(() => expect(shown().length).toBeGreaterThan(31));
    expect(shown()).toEqual(upTo(96, shown()[0]));
  });

  it("two tabs: a reply sent in the other one joins what this one has loaded", async () => {
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    fireEvent.click(earlierButton() as HTMLElement);
    await waitFor(() => expect(shown().length).toBeGreaterThan(30));
    const first = shown()[0];
    messages = [...messages, msg(96, { author: { id: 1, handle: "me", display_name: "Me", avatar_url: null } as never })];
    await refresh();
    await waitFor(() => expect(shown()).toEqual(upTo(96, first)));
  });

  it("two quick presses ask once", async () => {
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    api.getConversation.mockClear();
    act(() => {
      fireEvent.click(earlierButton() as HTMLElement);
      fireEvent.click(earlierButton() as HTMLElement);
    });
    await waitFor(() => expect(shown().length).toBeGreaterThan(30));
    expect(api.getConversation).toHaveBeenCalledTimes(1);
  });

  it("keeps the message the reader was looking at in its place", async () => {
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    scrollTo(120);
    scrollIntoView.mockReset();
    fireEvent.click(earlierButton() as HTMLElement);
    await waitFor(() => expect(shown().length).toBeGreaterThan(30));
    expect(column().scrollTop).toBe(120 + (shown().length - 30) * ROW);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("the focus stays on the button, and goes to the thread when the button goes", async () => {
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    const button = earlierButton() as HTMLElement;
    button.focus();
    const release = holdNextRead();
    fireEvent.click(button);
    await waitFor(() => expect(button).toHaveAttribute("aria-disabled", "true"));
    expect(button).toHaveFocus();
    await act(async () => release());
    await waitFor(() => expect(shown().length).toBeGreaterThan(30));
    expect(button).toHaveFocus();
    for (let press = 0; press < 5 && earlierButton() !== null; press++) {
      const before = shown().length;
      fireEvent.click(button);
      await waitFor(() => expect(shown().length).toBeGreaterThan(before));
    }
    expect(document.activeElement).toContainElement(document.querySelector("[data-row-id]") as HTMLElement);
    expect(document.activeElement).not.toBe(document.body);
  });

  it("tells a screen reader that they are there, and doesn't call them new", async () => {
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    fireEvent.click(earlierButton() as HTMLElement);
    expect(await screen.findByText("Earlier messages loaded.")).toBeInTheDocument();
    expect(screen.queryByText(/new message/i)).toBeNull();
  });

  it("says when it failed, keeps the button and the focus, and works the next time", async () => {
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    api.getConversation.mockRejectedValueOnce(new BccApiError("bcc_unavailable", "x", 503, null));
    (earlierButton() as HTMLElement).focus();
    fireEvent.click(earlierButton() as HTMLElement);
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load earlier messages.");
    expect(earlierButton()).toHaveFocus();
    expect(shown()).toHaveLength(30);
    fireEvent.click(earlierButton() as HTMLElement);
    await waitFor(() => expect(shown().length).toBeGreaterThan(30));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says so when so much arrived meanwhile that the older ones no longer fit", async () => {
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    const release = holdNextRead();
    fireEvent.click(earlierButton() as HTMLElement);
    await waitFor(() => expect(api.getConversation).toHaveBeenCalledTimes(2));
    const older = page(2, 30);
    messages = [...messages, ...upTo(195, 96).map((id) => msg(id))];
    await refresh();
    await waitFor(() => expect(shown()).toEqual(upTo(195, 166)));
    // The held read answers with what it asked for before all that.
    api.getConversation.mockImplementation(() => Promise.resolve(older));
    messages = messages.slice(0, 95);
    await act(async () => release());
    expect(await screen.findByText(/Couldn't load earlier messages/)).toBeInTheDocument();
    expect(shown()).toEqual(upTo(195, 166));
    expect(earlierButton()).toBeInTheDocument();
  });

  it.each([
    ["the reader is no longer in it", new BccApiError("bcc_forbidden", "x", 403, null)],
    ["the conversation is gone", new BccApiError("bcc_not_found", "x", 404, null)],
    ["the session ended", new BccApiError("bcc_token_expired", "x", 401, null)],
  ])("takes the whole conversation away when, while loading, %s", async (_why, error) => {
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    fireEvent.click(earlierButton() as HTMLElement);
    await waitFor(() => expect(shown().length).toBeGreaterThan(30));
    api.getConversation.mockRejectedValue(error);
    fireEvent.click(earlierButton() as HTMLElement);
    await waitFor(() => expect(shown()).toHaveLength(0));
    expect(screen.queryByRole("textbox", { name: "Message" })).toBeNull();
  });

  it("a failure that isn't about access asks nothing more", async () => {
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    api.getConversation.mockClear();
    api.getConversation.mockRejectedValueOnce(new BccApiError("bcc_unavailable", "x", 503, null));
    fireEvent.click(earlierButton() as HTMLElement);
    await screen.findByRole("alert");
    expect(api.getConversation).toHaveBeenCalledTimes(1);
  });

  it("blocking somebody in another tab folds their older messages too, and unblocking opens them", async () => {
    const block = (on: boolean) => {
      messages = messages.map((m) => ({
        ...m,
        body: on ? "hidden by the server" : `message ${m.id}`,
        sender_blocked_by_viewer: on,
      }));
    };
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    fireEvent.click(earlierButton() as HTMLElement);
    expect(await screen.findByText("message 60")).toBeInTheDocument();
    block(true);
    await refresh();
    await waitFor(() => expect(screen.queryByText("message 60")).toBeNull());
    expect(document.body.textContent).not.toMatch(/message \d/);
    fireEvent.click(earlierButton() as HTMLElement);
    await screen.findByText("Earlier messages loaded.");
    block(false);
    await refresh();
    expect(await screen.findByText("message 95")).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("hidden by the server");
  });

  it("what was revealed of a blocked member stays revealed when older ones join it", async () => {
    const leo = { id: 3, handle: "leo", display_name: "Leo", avatar_url: null } as never;
    messages = messages.map((m) => (m.id <= 70 ? { ...m, author: leo, sender_blocked_by_viewer: true } : m));
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Show 5 messages" }));
    expect(await screen.findByText("message 70")).toBeInTheDocument();
    fireEvent.click(earlierButton() as HTMLElement);
    expect(await screen.findByText("message 60")).toBeInTheDocument();
    expect(screen.getByText("message 70")).toBeInTheDocument();
  });
});

describe("reading older messages in the scrolling column", () => {
  it("a new message doesn't move the reader, and the pill says there is one", async () => {
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    scrollTo(100);
    scrollIntoView.mockReset();
    messages = [...messages, msg(96)];
    await refresh();
    expect(await screen.findByRole("button", { name: "New messages" })).toBeInTheDocument();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("a reader at the bottom follows along", async () => {
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    scrollTo(30 * ROW - 400);
    scrollIntoView.mockReset();
    messages = [...messages, msg(96)];
    await refresh();
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("button", { name: "New messages" })).toBeNull();
  });
});

describe("the day above the first message of each day", () => {
  it("Today, Yesterday, then the date, with the year when it is another one", async () => {
    const noon = new Date();
    noon.setHours(12, 0, 0, 0);
    const at = (daysAgo: number, minutes = 0) =>
      new Date(noon.getTime() - daysAgo * DAY + minutes * 60_000).toISOString();
    messages = [
      msg(1, { posted_at: at(800) }),
      msg(2, { posted_at: at(1) }),
      msg(3, { posted_at: at(1, 5) }),
      msg(4, { posted_at: at(0) }),
    ];
    open();
    await waitFor(() => expect(shown()).toHaveLength(4));
    const old = new Date(at(800));
    expect(screen.getByText((text) => text.includes(String(old.getFullYear())))).toBeInTheDocument();
    expect(screen.getAllByText("Yesterday")).toHaveLength(1);
    expect(screen.getAllByText("Today")).toHaveLength(1);
  });
});

describe("a refresh that fails", () => {
  it("leaves the conversation and the reply being written on screen", async () => {
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    fireEvent.change(replyBox(), { target: { value: "half a reply" } });
    api.getConversation.mockRejectedValue(new BccApiError("bcc_internal_error", "x", 500, null));
    await refresh();
    const notice = await screen.findByText(/Couldn't check for new messages/);
    // Above the reply box, where it is seen without scrolling on.
    expect(notice.compareDocumentPosition(replyBox()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(shown()).toHaveLength(30);
    expect(replyBox()).toHaveValue("half a reply");
    api.getConversation.mockImplementation(answer);
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(screen.queryByText(/Couldn't check for new messages/)).toBeNull());
    expect(replyBox()).toHaveValue("half a reply");
  });

  it("doesn't move the reply box, or a reader who is further up", async () => {
    const line = (top: number) =>
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => ({ top, height: 40 }) as DOMRect);
    const failAndRetry = async (during: number) => {
      api.getConversation.mockRejectedValue(new BccApiError("bcc_internal_error", "x", 500, null));
      await refresh();
      const retry = await screen.findByRole("button", { name: "Retry" });
      expect(column().scrollTop).toBe(during);
      api.getConversation.mockImplementation(answer);
      fireEvent.click(retry);
      await waitFor(() => expect(screen.queryByRole("button", { name: "Retry" })).toBeNull());
      expect(column().scrollTop).toBe(300);
    };
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    scrollTo(300);
    line(window.innerHeight - 200);
    await failAndRetry(340);
    line(window.innerHeight + 500);
    await failAndRetry(300);
  });

  it.each([
    ["the conversation is gone", new BccApiError("bcc_not_found", "x", 404, null)],
    ["the reader is no longer in it", new BccApiError("bcc_forbidden", "x", 403, null)],
    ["the session ended", new BccApiError("bcc_token_expired", "x", 401, null)],
  ])("takes it off the screen when %s", async (_why, error) => {
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    api.getConversation.mockRejectedValue(error);
    await refresh();
    await waitFor(() => expect(shown()).toHaveLength(0));
    expect(screen.queryByRole("textbox", { name: "Message" })).toBeNull();
  });

  const refused = [
    ["403", new BccApiError("bcc_forbidden", "x", 403, null)],
    ["403 with another code", new BccApiError("bcc_fraud_locked", "x", 403, null)],
    ["404", new BccApiError("bcc_not_found", "x", 404, null)],
    ["404 without our code", new BccApiError("rest_no_route", "x", 404, null)],
    ["401", new BccApiError("bcc_token_expired", "x", 401, null)],
  ] as const;
  it.each(refused)("once refused (%s) it stays away until a read succeeds", async (_why, error) => {
    const view = open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    api.getConversation.mockRejectedValue(error);
    await refresh();
    await waitFor(() => expect(shown()).toHaveLength(0));

    api.getConversation.mockRejectedValue(broken());
    await refresh();
    expect(await screen.findByText(/temporarily unavailable/)).toBeInTheDocument();
    expect(shown()).toHaveLength(0);

    // Nor after coming back to the page.
    view.unmount();
    open();
    await screen.findByText(/temporarily unavailable/);
    expect(shown()).toHaveLength(0);

    api.getConversation.mockImplementation(answer);
    await refresh();
    await waitFor(() => expect(shown()).toEqual(upTo(95, 66)));
  });

  it("a refusal while older ones load closes it, also when the next read is broken", async () => {
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    fireEvent.click(earlierButton() as HTMLElement);
    await waitFor(() => expect(shown().length).toBeGreaterThan(30));
    api.getConversation.mockRejectedValue(broken());
    api.getConversation.mockRejectedValueOnce(refused[0][1]);
    fireEvent.click(earlierButton() as HTMLElement);
    expect(await screen.findByText(/temporarily unavailable/)).toBeInTheDocument();
    expect(shown()).toHaveLength(0);
    // Allowed again: from the newest page, without what was loaded before.
    api.getConversation.mockImplementation(answer);
    await refresh();
    await waitFor(() => expect(shown()).toEqual(upTo(95, 66)));
  });

  it("a refresh already on its way doesn't bring a refused conversation back", async () => {
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    const release = holdNextRead();
    act(() => void qc.invalidateQueries({ queryKey: ["conversation", 5] }));
    await waitFor(() => expect(api.getConversation).toHaveBeenCalledTimes(2));
    api.getConversation.mockRejectedValue(broken());
    api.getConversation.mockRejectedValueOnce(refused[0][1]);
    fireEvent.click(earlierButton() as HTMLElement);
    await waitFor(() => expect(shown()).toHaveLength(0));
    await act(async () => release());
    expect(await screen.findByText(/temporarily unavailable/)).toBeInTheDocument();
    expect(shown()).toHaveLength(0);
  });

  it("older messages are not left in any cache", async () => {
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    fireEvent.click(earlierButton() as HTMLElement);
    await waitFor(() => expect(shown()).toContain(60));
    cleanup();
    await waitFor(() => expect(qc.getMutationCache().getAll()).toHaveLength(0));
    const cached = JSON.stringify(qc.getQueryCache().getAll().map((q) => q.state.data));
    expect(cached).toContain("message 95");
    expect(cached).not.toContain("message 60");
  });

  it("leaves the inbox on screen too, but not when it may not be read", async () => {
    const list = {
      items: [{ id: 5, is_group: false, participants: [], peer: { id: PEER, display_name: "Dana", handle: "dana", avatar_url: null }, unread_count: 0, last_activity: "2026-11-01T12:00:00Z", last_message: { id: 1, author: null, preview: "hi", posted_at: "2026-11-01T12:00:00Z", sender_blocked_by_viewer: false } }],
      pagination: { page: 1, per_page: 20, total: 1, total_pages: 1 },
    };
    api.listConversations.mockResolvedValue(list);
    open(<InboxPage />);
    expect(await screen.findByText("Dana")).toBeInTheDocument();
    const again = () => act(() => qc.invalidateQueries({ queryKey: ["conversations"] }));
    api.listConversations.mockRejectedValue(new BccApiError("bcc_internal_error", "x", 500, null));
    await again();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByText("Dana")).toBeInTheDocument();
    api.listConversations.mockRejectedValue(new BccApiError("bcc_forbidden", "x", 403, null));
    await again();
    await waitFor(() => expect(screen.queryByText("Dana")).toBeNull());
    api.listConversations.mockRejectedValue(broken());
    await again();
    await screen.findByText(/temporarily unavailable/);
    expect(screen.queryByText("Dana")).toBeNull();
  });
});

describe("a message that hasn't been sent", () => {
  const reopen = async () => {
    cleanup();
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
  };

  it("is still there after looking at another page, and never on the device", async () => {
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    fireEvent.change(replyBox(), { target: { value: "half a reply" } });
    await reopen();
    expect(replyBox()).toHaveValue("half a reply");
    expect(JSON.stringify({ ...window.localStorage, ...window.sessionStorage })).not.toContain("half");
  });

  it("doesn't show in another conversation, to another member, or after signing out", async () => {
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    fireEvent.change(replyBox(), { target: { value: "half a reply" } });
    state.conversationId = "6";
    await reopen();
    expect(replyBox()).toHaveValue("");
    state.conversationId = "5";
    state.viewer = "9";
    await reopen();
    expect(replyBox()).toHaveValue("");
    // What a sign-out does with everything held in memory.
    state.viewer = "1";
    cleanup();
    qc.clear();
    await reopen();
    expect(replyBox()).toHaveValue("");
  });

  it("doesn't move along when only the address changes", async () => {
    const view = open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    fireEvent.change(replyBox(), { target: { value: "for number 5" } });
    const go = (ui: React.JSX.Element) =>
      view.rerender(
        <QueryClientProvider client={qc}>
          <main data-testid="column" style={{ overflowY: "auto" }}>{ui}</main>
        </QueryClientProvider>,
      );
    state.conversationId = "6";
    go(<ConversationPage />);
    await waitFor(() => expect(replyBox()).toHaveValue(""));
    state.conversationId = "5";
    go(<ConversationPage />);
    await waitFor(() => expect(replyBox()).toHaveValue("for number 5"));


    // The same for a change of member, without leaving the page.
    state.viewer = "9";
    go(<ConversationPage />);
    await waitFor(() => expect(shown()).toHaveLength(30));
    expect(replyBox()).toHaveValue("");
  });

  it("isn't kept while the member isn't known", async () => {
    state.viewer = "";
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    fireEvent.change(replyBox(), { target: { value: "half a reply" } });
    await reopen();
    expect(replyBox()).toHaveValue("");
  });

  it("is gone once it was sent", async () => {
    api.replyInConversation.mockResolvedValue({ conversation_id: 5, message_id: 96, is_new_conversation: false });
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    fireEvent.change(replyBox(), { target: { value: "a whole reply" } });
    fireEvent.click(screen.getByRole("button", { name: "SEND" }));
    await waitFor(() => expect(replyBox()).toHaveValue(""));
    await reopen();
    expect(replyBox()).toHaveValue("");
  });

  /** Sends a reply, leaves, and comes back before the answer. */
  async function comeBackWhileSending() {
    let settle = { ok: () => {}, fail: () => {} };
    api.replyInConversation.mockImplementation(
      () =>
        new Promise((resolve, reject) => {
          settle = {
            ok: () => resolve({ conversation_id: 5, message_id: 96, is_new_conversation: false }),
            fail: () => reject(broken()),
          };
        }),
    );
    cleanup();
    api.replyInConversation.mockClear();
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    fireEvent.change(replyBox(), { target: { value: "a whole reply" } });
    fireEvent.click(screen.getByRole("button", { name: "SEND" }));
    await waitFor(() => expect(api.replyInConversation).toHaveBeenCalledTimes(1));
    await reopen();
    expect(replyBox()).toHaveValue("");
    expect(screen.getByRole("button", { name: "SEND" })).toBeDisabled();
    return settle;
  }

  it("a reply on its way can't be sent again after coming back, and leaves newer text alone", async () => {
    const settle = await comeBackWhileSending();
    fireEvent.change(replyBox(), { target: { value: "and one more thing" } });
    await act(async () => settle.ok());
    expect(replyBox()).toHaveValue("and one more thing");
    await reopen();
    expect(replyBox()).toHaveValue("and one more thing");
  });

  const NOT_SENT = "This message wasn’t sent. Your text is still here.";
  const notSent = () => screen.queryByText(NOT_SENT);

  it("a reply that fails after the member left is back in the box, and the page says it wasn't sent", async () => {
    const settle = await comeBackWhileSending();
    // The place is there before the words, so a screen reader reads them.
    const place = replyBox().closest("form")?.querySelector("[aria-live]") as HTMLElement;
    expect(place).toHaveTextContent("");
    await act(async () => settle.fail());
    await waitFor(() => expect(replyBox()).toHaveValue("a whole reply"));
    expect(place).toHaveTextContent(NOT_SENT);
    expect(place).toHaveAttribute("aria-live", "polite");
    // The member can still empty it.
    fireEvent.change(replyBox(), { target: { value: "" } });
    expect(replyBox()).toHaveValue("");
    await reopen();
    expect(replyBox()).toHaveValue("");
  });

  it("says so on every visit until the text is changed or sent again", async () => {
    const settle = await comeBackWhileSending();
    cleanup();
    await act(async () => settle.fail());
    await reopen();
    expect(notSent()).toBeInTheDocument();
    await reopen();
    expect(notSent()).toBeInTheDocument();
    // Only where it belongs.
    state.conversationId = "6";
    await reopen();
    fireEvent.change(replyBox(), { target: { value: "a whole reply" } });
    expect(notSent()).toBeNull();
    state.conversationId = "5";
    await reopen();
    fireEvent.change(replyBox(), { target: { value: "a whole reply, and more" } });
    expect(notSent()).toBeNull();
    await reopen();
    expect(notSent()).toBeNull();

    fireEvent.change(replyBox(), { target: { value: "a whole reply" } });
    expect(notSent()).toBeInTheDocument();
    api.replyInConversation.mockResolvedValue({ conversation_id: 5, message_id: 96, is_new_conversation: false });
    fireEvent.click(screen.getByRole("button", { name: "SEND" }));
    await waitFor(() => expect(replyBox()).toHaveValue(""));
    // Sent: the same words written again are a new message.
    fireEvent.change(replyBox(), { target: { value: "a whole reply" } });
    expect(notSent()).toBeNull();
  });

  it("with the member still there, the error says it and nothing says it twice", async () => {
    api.replyInConversation.mockRejectedValue(broken());
    open();
    await waitFor(() => expect(shown()).toHaveLength(30));
    fireEvent.change(replyBox(), { target: { value: "a whole reply" } });
    fireEvent.click(screen.getByRole("button", { name: "SEND" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(notSent()).toBeNull();
    expect(replyBox()).toHaveValue("a whole reply");
  });

  it("a reply that fails doesn't replace what was written since, or come back after signing out", async () => {
    const settle = await comeBackWhileSending();
    fireEvent.change(replyBox(), { target: { value: "newer" } });
    await act(async () => settle.fail());
    await reopen();
    expect(replyBox()).toHaveValue("newer");

    fireEvent.change(replyBox(), { target: { value: "" } });
    const again = await comeBackWhileSending();
    cleanup();
    qc.clear();
    await act(async () => again.fail());
    expect(JSON.stringify(qc.getQueryCache().getAll().map((q) => q.state.data))).not.toContain("whole");
  });
});

describe("the text of a new message belongs to its recipient", () => {
  const card = (id: number, handle: string) => ({
    id,
    card_kind: "member",
    name: handle.toUpperCase(),
    handle,
    crest: { image_url: null },
    permissions: {},
  });
  const box = () => screen.findByRole("textbox", { name: "MESSAGE" });
  const to = (name: string) => screen.findByText(`@${name}`);
  const write = async (value: string) => fireEvent.change(await box(), { target: { value } });
  const sendButton = () => screen.getByRole("button", { name: "SEND →" });

  beforeEach(() => {
    qc.setQueryDefaults(["card"], { staleTime: Infinity, gcTime: Infinity });
    qc.setQueryData(["card", "member", "dana"], card(2, "dana"));
    qc.setQueryData(["card", "member", "erin"], card(3, "erin"));
    members.mockReturnValue({ data: { items: [card(2, "dana"), card(3, "erin")] }, isPending: false, isError: false, isSuccess: true });
  });

  /** Open the page at this link, as a fresh visit. */
  const visit = (params: string) => {
    cleanup();
    state.params = params;
    return open(<NewMessagePage />);
  };
  async function pick(name: string) {
    fireEvent.change(document.getElementById("new-message-to") as HTMLElement, { target: { value: name } });
    fireEvent.click(await screen.findByRole("button", { name: new RegExp(`@${name}`) }));
    await to(name);
  }
  const change = () => fireEvent.click(screen.getByRole("button", { name: /change/i }));

  it("Dana's link, CHANGE, written for Erin: Erin has it, Dana's link is empty", async () => {
    visit("to_handle=dana");
    await to("dana");
    change();
    await pick("erin");
    await write("for Erin");

    visit("to_handle=dana");
    await to("dana");
    expect(await box()).toHaveValue("");
    expect(sendButton()).toBeDisabled();
    visit("to_handle=erin");
    await to("erin");
    expect(await box()).toHaveValue("for Erin");
  });

  it("text that goes along to Erin is no longer kept for Dana", async () => {
    visit("to_handle=dana");
    await to("dana");
    await write("hello");
    change();
    expect(await box()).toHaveValue("hello");
    await pick("erin");
    expect(await box()).toHaveValue("hello");

    visit("to_handle=dana");
    await to("dana");
    expect(await box()).toHaveValue("");
    visit("to_handle=erin");
    expect(await box()).toHaveValue("hello");
  });

  it("without a recipient nothing is kept, and what was picked by hand is found by its link", async () => {
    visit("");
    await write("for nobody yet");
    visit("");
    expect(await box()).toHaveValue("");
    await pick("dana");
    await write("for Dana");
    visit("");
    expect(await box()).toHaveValue("");
    // Choosing Dana again brings it back; choosing Erin doesn't.
    await pick("erin");
    expect(await box()).toHaveValue("");
    change();
    await pick("dana");
    expect(await box()).toHaveValue("for Dana");
    visit("to_handle=dana");
    expect(await box()).toHaveValue("for Dana");
  });

  it("holds when only the address or the member changes, also with the browser's back button", async () => {
    const view = visit("to_handle=dana");
    const go = (params: string) => {
      state.params = params;
      view.rerender(
        <QueryClientProvider client={qc}>
          <main data-testid="column" style={{ overflowY: "auto" }}>
            <NewMessagePage />
          </main>
        </QueryClientProvider>,
      );
    };
    await to("dana");
    await write("for Dana");
    go("to_handle=erin");
    await to("erin");
    expect(await box()).toHaveValue("");
    await write("for Erin");
    go("to_handle=dana");
    await to("dana");
    expect(await box()).toHaveValue("for Dana");
    state.viewer = "9";
    go("to_handle=dana");
    await to("dana");
    expect(await box()).toHaveValue("");
  });

  it("is gone after sending, and the recipient can't be changed on the way", async () => {
    let settle: (error: Error) => void = () => {};
    api.startConversation.mockImplementation(() => new Promise((_ok, fail) => (settle = fail)));
    visit("to_handle=dana");
    await to("dana");
    await write("for Dana");
    fireEvent.click(sendButton());
    await waitFor(() => expect(screen.getByRole("button", { name: /change/i })).toBeDisabled());
    // Leave while it is on its way, and come back: not there to send twice.
    visit("to_handle=dana");
    await to("dana");
    expect(await box()).toHaveValue("");
    // It failed after all: back, for Dana only.
    await act(async () => settle(broken()));
    await waitFor(async () => expect(await box()).toHaveValue("for Dana"));
    expect(screen.getByText("This message wasn’t sent. Your text is still here.")).toBeInTheDocument();
    visit("to_handle=erin");
    await to("erin");
    expect(await box()).toHaveValue("");
    expect(screen.queryByText(/wasn’t sent/)).toBeNull();

    visit("to_handle=dana");
    api.startConversation.mockResolvedValue({ conversation_id: 5, message_id: 1, is_new_conversation: true });
    await to("dana");
    fireEvent.click(sendButton());
    await waitFor(async () => expect(await box()).toHaveValue(""));
    visit("to_handle=dana");
    await to("dana");
    expect(await box()).toHaveValue("");
  });
});

describe("a new message", () => {
  const validator = { id: 77, card_kind: "validator", name: "Node 77", handle: "node-77", crest: { image_url: null }, messaging: { destination: "queue", operator: null } };

  it("goes out once on a double press, keeps the cursor, and its confirmation is readable", async () => {
    state.params = "to_page=77&to_kind=validator";
    qc.setQueryDefaults(["card"], { staleTime: Infinity });
    qc.setQueryData(["card", "validator", "77"], validator);
    let release: (v: object) => void = () => {};
    api.startConversation.mockImplementation(() => new Promise((resolve) => (release = resolve)));
    open(<NewMessagePage />);
    const box = await screen.findByRole("textbox", { name: "MESSAGE" });
    fireEvent.change(box, { target: { value: "hello" } });
    box.focus();
    const form = box.closest("form") as HTMLFormElement;
    act(() => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });
    await waitFor(() => expect(api.startConversation).toHaveBeenCalledTimes(1));
    expect(box).toHaveFocus();
    expect(box).toHaveAttribute("readonly");
    await act(async () => release({ queued: true }));
    const confirmation = await screen.findByText(/Message queued/);
    expect(confirmation.closest("p")).toHaveClass("text-bcc-text");
    expect(document.body.innerHTML).not.toContain("text-cardstock");
    expect(box).toHaveValue("");
  });
});
