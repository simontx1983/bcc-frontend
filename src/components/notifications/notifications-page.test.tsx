/**
 * The notification list as a page and as the bell's window:
 *   - on /notifications the page scrolls, not a box inside it, so Back from a
 *     notification returns to the same place; the bell keeps its own window;
 *   - a row is a link: opening it, here or in another tab, marks it read,
 *     and nothing else does (not scrolling, not LOAD MORE);
 *   - Mark all read leaves when it is done, and the keyboard goes to the list;
 *   - on the page, beside the title, a link goes to the notification settings;
 *   - nothing is smaller than 12px, and a row whose post is gone is readable.
 *
 * The list, the mark-read call and the scroll memory are the real hooks; only
 * the requests are stand-ins.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useRef, type AnchorHTMLAttributes, type MouseEvent } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const state = vi.hoisted(() => ({ path: "/notifications", unread: 0, session: "authenticated" }));
const api = vi.hoisted(() => ({
  getNotifications: vi.fn(),
  markNotificationsRead: vi.fn(),
  markNotificationsReadByIds: vi.fn(),
}));

vi.mock("@/lib/api/notifications-endpoints", () => api);
vi.mock("@/hooks/useBadges", () => ({
  BADGES_QUERY_KEY_ROOT: ["me", "badges"],
  useBadges: () => ({ data: { notifications_unread: state.unread }, isLoading: false, error: null }),
}));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: state.session }) }));
vi.mock("next/navigation", () => ({ usePathname: () => state.path }));
vi.mock("@/components/identity/Avatar", () => ({ Avatar: () => null }));
// jsdom can't navigate; the stand-in also shows what `prefetch` was.
vi.mock("next/link", () => ({
  default: ({
    prefetch,
    onClick,
    ...rest
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { prefetch?: boolean }) => (
    <a
      data-prefetch={String(prefetch)}
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(event);
        event.preventDefault();
      }}
      {...rest}
    />
  ),
}));

import { NotificationsPageBody } from "@/components/notifications/NotificationsPageBody";
import { NOTIFICATION_SETTINGS_HREF, NotificationsPanel } from "@/components/notifications/NotificationsPanel";
import { useScrollRestoration } from "@/hooks/useScrollRestoration";
import { BccApiError } from "@/lib/api/types";

function note(id: number, extra: Record<string, unknown> = {}) {
  return {
    id,
    type: "reaction",
    message: `Member ${id} reacted to your post`,
    created_at: "2026-12-20T12:00:00Z",
    read: false,
    actor: { id: 1000 + id, handle: `m${id}`, display_name: `M${id}`, avatar_url: "" },
    link: `/post/${500 + id}`,
    target_available: true,
    ...extra,
  };
}

const page = (items: unknown[], next: string | null = null) => ({
  items,
  pagination: { has_more: next !== null, next_cursor: next },
});

let client: QueryClient;
const onNavigate = vi.fn();

const bell = () => (
  <QueryClientProvider client={client}>
    <NotificationsPanel enabled open showTitle={false} onNavigate={onNavigate} />
    <button type="button">elsewhere</button>
  </QueryClientProvider>
);

/** The app's scrolling column. A post lives in another one, as in the app. */
function Column() {
  const ref = useRef<HTMLDivElement>(null);
  useScrollRestoration(ref);
  return (
    <div ref={ref} data-testid="column">
      {state.path === "/notifications" ? <NotificationsPageBody /> : <p>a post</p>}
    </div>
  );
}
const app = () => (
  <QueryClientProvider client={client}>
    <Column key={state.path === "/notifications" ? "app" : "detail"} />
  </QueryClientProvider>
);

/** What moves when the reader scrolls the list: the nearest scrolling parent. */
function scrollerOfList(): HTMLElement {
  let el = screen.getByRole("list", { name: "Notifications" }).parentElement;
  while (el !== null && !el.className.includes("overflow-y-auto") && el.dataset["testid"] !== "column") {
    el = el.parentElement;
  }
  if (el === null) throw new Error("the list is outside the column");
  return el;
}

const frame = () => act(() => new Promise<void>((done) => requestAnimationFrame(() => done())));

beforeEach(() => {
  state.path = "/notifications";
  state.unread = 0;
  state.session = "authenticated";
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
  onNavigate.mockReset();
  api.getNotifications.mockReset().mockResolvedValue(page([note(1), note(2)]));
  api.markNotificationsRead.mockReset().mockResolvedValue({ ok: true, updated: 1 });
});
afterEach(() => {
  cleanup();
  client.clear();
});

describe("the way to the settings", () => {
  it("stands beside the page's title, a full target, and says which settings it means", async () => {
    render(app());
    const link = await screen.findByRole("link", { name: "Notification settings" });
    expect(link).toHaveAttribute("href", NOTIFICATION_SETTINGS_HREF);
    expect(link).toHaveClass("min-h-[44px]");
    expect(link.parentElement).toContainElement(screen.getByRole("heading", { level: 1, name: "Notifications" }));
  });

  it("is not there for somebody who is signed out", () => {
    state.session = "unauthenticated";
    render(app());
    expect(screen.queryByRole("link", { name: "Notification settings" })).toBeNull();
  });
});

describe("the page scrolls, not a box inside it", () => {
  it("Back from a notification returns to the same place, with every loaded row", async () => {
    api.getNotifications.mockImplementation(({ cursor }: { cursor: string | null }) =>
      Promise.resolve(cursor === null ? page([note(1), note(2)], "2") : page([note(3), note(4)])),
    );
    const view = render(app());
    fireEvent.click(await screen.findByRole("button", { name: "LOAD MORE" }));
    await screen.findByRole("link", { name: /Member 4 reacted/ });

    const scroller = scrollerOfList();
    scroller.scrollTop = 900;
    fireEvent.scroll(scroller);
    await frame();
    // Reading on is not opening.
    expect(api.markNotificationsRead).not.toHaveBeenCalled();

    state.path = "/post/504";
    view.rerender(app());
    await frame();
    expect(screen.getByText("a post")).toBeInTheDocument();

    state.path = "/notifications";
    window.dispatchEvent(new PopStateEvent("popstate"));
    view.rerender(app());
    await frame();
    expect(screen.getByRole("link", { name: /Member 4 reacted/ })).toBeInTheDocument();
    expect(scrollerOfList().scrollTop).toBe(900);
  });

  it("the bell keeps a window of its own size", async () => {
    render(bell());
    await screen.findByRole("list", { name: "Notifications" });
    expect(scrollerOfList()).toHaveClass("max-h-[60vh]", "overflow-y-auto");
  });
});

describe("a row is a link, and opening it marks it read", () => {
  const row = () => screen.findByRole("link", { name: /Member 1 reacted/ });
  const marked = () => api.markNotificationsRead.mock.calls.map(([id]) => id as unknown);

  it("a plain click marks it and lets the host close", async () => {
    render(bell());
    const link = await row();
    expect(link).toHaveAttribute("href", "/post/501");
    fireEvent.click(link);
    await waitFor(() => expect(marked()).toEqual([1]));
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });

  it.each(["ctrlKey", "metaKey", "shiftKey"])("a click with %s marks it and leaves the host open", async (key) => {
    render(bell());
    fireEvent.click(await row(), { [key]: true });
    await waitFor(() => expect(marked()).toEqual([1]));
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it("the middle button marks it and leaves the host open; the right button does nothing", async () => {
    render(bell());
    const link = await row();
    fireEvent(link, new MouseEvent("auxclick", { bubbles: true, button: 2 }));
    await frame();
    expect(marked()).toEqual([]);
    fireEvent(link, new MouseEvent("auxclick", { bubbles: true, button: 1 }));
    await waitFor(() => expect(marked()).toEqual([1]));
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it("a row that is read already isn't marked again", async () => {
    api.getNotifications.mockResolvedValue(page([note(1, { read: true })]));
    render(bell());
    fireEvent.click(await row());
    await frame();
    expect(marked()).toEqual([]);
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });

  it("no row asks for its page before it is opened", async () => {
    render(bell());
    expect(await row()).toHaveAttribute("data-prefetch", "false");
  });
});

describe("Mark all read", () => {
  const button = () => screen.findByRole("button", { name: /Mark all read|Marking…/ });

  it("goes when it is done, and the keyboard goes to the list", async () => {
    state.unread = 4;
    const view = render(bell());
    await screen.findByRole("list", { name: "Notifications" });
    const markAll = await button();
    markAll.focus();
    fireEvent.click(markAll);
    await waitFor(() => expect(api.markNotificationsRead).toHaveBeenCalledWith(undefined));
    state.unread = 0;
    view.rerender(bell());
    expect(screen.queryByRole("button", { name: /Mark all read|Marking…/ })).toBeNull();
    expect(screen.getByRole("list", { name: "Notifications" })).toHaveFocus();
  });

  it("whoever has moved on meanwhile stays there", async () => {
    state.unread = 4;
    const view = render(bell());
    const markAll = await button();
    markAll.focus();
    fireEvent.click(markAll);
    screen.getByRole("button", { name: "elsewhere" }).focus();
    state.unread = 0;
    view.rerender(bell());
    expect(screen.getByRole("button", { name: "elsewhere" })).toHaveFocus();
  });

  it("a press that never had the focus doesn't move it", async () => {
    state.unread = 4;
    const view = render(bell());
    fireEvent.click(await button());
    state.unread = 0;
    view.rerender(bell());
    expect(document.body).toHaveFocus();
  });

  it("while it works it can't be pressed twice, and it keeps the focus when it is refused", async () => {
    state.unread = 4;
    let refuse: (reason: unknown) => void = () => {};
    api.markNotificationsRead.mockReturnValue(
      new Promise((_resolve, reject) => {
        refuse = reject;
      }),
    );
    render(bell());
    const markAll = await button();
    markAll.focus();
    fireEvent.click(markAll);
    await waitFor(() => expect(markAll).toHaveAttribute("aria-disabled", "true"));
    expect(markAll).not.toBeDisabled();
    fireEvent.click(markAll);
    await frame();
    expect(api.markNotificationsRead).toHaveBeenCalledTimes(1);

    refuse(new BccApiError("bcc_rate_limited", "raw", 429, null));
    expect(await screen.findByRole("alert")).toHaveTextContent("Too many tries.");
    expect(markAll).not.toHaveAttribute("aria-disabled");
    expect(markAll).toHaveFocus();
  });
});

describe("readable", () => {
  it("nothing in the list is smaller than 12px, and LOAD MORE is a full target", async () => {
    state.unread = 4;
    api.getNotifications.mockResolvedValue(page([note(1), note(2, { target_available: false })], "2"));
    const { container } = render(bell());
    expect(await screen.findByRole("button", { name: "LOAD MORE" })).toHaveClass("min-h-[44px]");
    const sizes = [...container.innerHTML.matchAll(/text-\[(\d+)px\]/g)].map((m) => Number(m[1]));
    expect(sizes.length).toBeGreaterThan(3);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(12);
  });

  it("a row whose post is gone fades its picture, never its words", async () => {
    api.getNotifications.mockResolvedValue(page([note(2, { target_available: false })]));
    render(bell());
    for (const text of ["This post is no longer available.", "Member 2 reacted to your post"]) {
      const words = await screen.findByText(text);
      expect(words.closest('[class*="opacity-"]')).toBeNull();
      expect(words).toHaveClass("text-[var(--bcc-text-secondary)]");
    }
  });
});
