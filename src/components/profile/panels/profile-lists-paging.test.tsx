/**
 * Reviews written, Disputes opened and Communities on a member's profile:
 * every entry can be reached, entries lead somewhere, and nobody learns how
 * long a list is that they may not see. The real panels and hooks run
 * against a fake server that pages as the real one does.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/u/ada" }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "unauthenticated", data: null }) }));

const api = vi.hoisted(() => ({ getUserReviews: vi.fn(), getUserDisputes: vi.fn(), getUserGroups: vi.fn() }));
vi.mock("@/lib/api/user-activity-endpoints", async (orig) => ({ ...(await orig<object>()), ...api }));

import { DisputesPanel } from "./DisputesPanel";
import { GroupsPanel } from "./GroupsPanel";
import { ReviewsPanel } from "./ReviewsPanel";

const review = (n: number, over: object = {}) => ({
  id: n, grade: "A", subject: `Entry ${n}`, subject_handle: `entry-${n}`, text: `Text ${n}`,
  scope_label: "PAGE", posted_at_label: "3d ago", reply: null, ...over,
});
const dispute = (n: number) => ({
  id: n, status: "open", status_label: "OPEN", subject: `Entry ${n}`, body: `Text ${n}`,
  scope_label: "PAGE", posted_at_label: "Jan 2026",
});

let rows: Record<string, number>;
interface Ask { handle: string; page: number; perPage: number }
const answer = (make: (n: number) => object) => ({ handle, page, perPage }: Ask) => {
  const total = rows[handle] ?? 0;
  const items = Array.from({ length: total }, (_, i) => make(i + 1)).slice((page - 1) * perPage, page * perPage);
  return Promise.resolve({
    items, hidden: false,
    pagination: { page, per_page: perPage, total, total_pages: Math.ceil(total / perPage) },
  });
};
const HIDDEN = { items: [], hidden: true, pagination: { page: 1, per_page: 20, total: 0, total_pages: 0 } };
const failed = (status: number, code: string, data: object | null = null) =>
  new BccApiError(code, "raw", status, { error: { code, message: "raw", status, data } } as never);

let qc: QueryClient;
const scrollIntoView = vi.fn();
beforeEach(() => {
  rows = { ada: 45, bo: 3 };
  api.getUserReviews.mockReset().mockImplementation(answer(review));
  api.getUserDisputes.mockReset().mockImplementation(answer(dispute));
  qc = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  scrollIntoView.mockReset();
  Element.prototype.scrollIntoView = scrollIntoView;
});
afterEach(cleanup);

const wrap = (ui: React.ReactElement) => <QueryClientProvider client={qc}>{ui}</QueryClientProvider>;
const shown = () => screen.queryAllByText(/^Entry \d+$/).map((el) => Number(el.textContent!.slice(6)));
const from = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const pager = () => screen.queryByRole("navigation", { name: "Pagination" });
const chip = (name: RegExp) => within(pager()!).getByRole("button", { name });
/** As a member does it: the button has the focus when it is pressed. */
const press = (name: RegExp) => {
  chip(name).focus();
  fireEvent.click(chip(name));
};
const refresh = () => act(() => qc.invalidateQueries());

const LISTS = [
  {
    name: "Reviews written", get: api.getUserReviews, make: review,
    ui: (handle: string) => <ReviewsPanel handle={handle} />,
    ready: async () => fireEvent.click(await screen.findByRole("button", { name: /SHOW 15 MORE/ })),
    empty: "No reviews written yet", hidden: "Reviews are hidden.", error: "Couldn't load reviews. Try again in a moment.",
  },
  {
    name: "Disputes opened", get: api.getUserDisputes, make: dispute,
    ui: (handle: string) => <DisputesPanel handle={handle} />,
    ready: async () => void (await screen.findByText("Entry 1")),
    empty: "No disputes opened", hidden: "Disputes are hidden.", error: "Couldn't load disputes. Try again in a moment.",
  },
];

describe.each(LISTS)("$name", ({ get, make, ui, ready, empty, hidden, error }) => {
  /** The next read waits; the result lets it go. */
  function hold() {
    let release: () => void = () => {};
    get.mockImplementationOnce(async (ask: Ask) => {
      await new Promise<void>((resolve) => (release = resolve));
      return answer(make)(ask);
    });
    return () => act(async () => release());
  }

  it("every entry can be reached, and back again", async () => {
    render(wrap(ui("ada")));
    await ready();
    expect(shown()).toEqual(from(1, 20));
    press(/NEXT/);
    await waitFor(() => expect(shown()).toEqual(from(21, 40)));
    press(/NEXT/);
    await waitFor(() => expect(shown()).toEqual(from(41, 45)));
    expect(pager()).toHaveTextContent("PAGE 3 / 3");
    expect(chip(/NEXT/)).toHaveAttribute("aria-disabled", "true");
    press(/PREV/);
    await waitFor(() => expect(shown()).toEqual(from(21, 40)));
  });

  it("no buttons when everything fits on one page", async () => {
    render(wrap(ui("bo")));
    await waitFor(() => expect(shown()).toEqual([1, 2, 3]));
    expect(pager()).toBeNull();
  });

  it("keeps the old page and the focus while the next one loads, then goes to the top of the list", async () => {
    render(wrap(ui("ada")));
    await ready();
    const release = hold();
    press(/NEXT/);
    const next = chip(/NEXT/);
    expect(shown()).toEqual(from(1, 20));
    expect(screen.getByRole("list")).toHaveAttribute("aria-busy", "true");
    expect(scrollIntoView).not.toHaveBeenCalled();
    await release();
    await waitFor(() => expect(shown()).toEqual(from(21, 40)));
    expect(screen.getByRole("list")).not.toHaveAttribute("aria-busy");
    expect(next).toHaveFocus();
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.instances[0]).toBe(screen.getByRole("article"));
    // A refresh in the background moves nobody.
    await refresh();
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it("goes back to the last page there is when the one asked for is gone", async () => {
    render(wrap(ui("ada")));
    await ready();
    press(/NEXT/);
    await waitFor(() => expect(shown()).toEqual(from(21, 40)));
    rows["ada"] = 30;
    press(/NEXT/);
    await waitFor(() => expect(pager()).toHaveTextContent("PAGE 2 / 2"));
    await waitFor(() => expect(shown()).toEqual(from(21, 30)));
    expect(screen.queryByText(empty)).toBeNull();
    expect(chip(/NEXT/)).toHaveFocus();
  });

  it("the last page empties during a refresh: the page before it comes, never the empty list's words", async () => {
    rows["ada"] = 21;
    render(wrap(ui("ada")));
    await ready();
    press(/NEXT/);
    await waitFor(() => expect(shown()).toEqual([21]));
    rows["ada"] = 20;
    qc.removeQueries({ predicate: (q) => q.queryKey[3] === 1 });
    const seen: string[] = [];
    const watch = new MutationObserver(() => seen.push(document.body.textContent!));
    watch.observe(document.body, { childList: true, subtree: true, characterData: true });
    await refresh();
    await waitFor(() => expect(shown()).toEqual(from(1, 20)));
    watch.disconnect();
    expect(seen.some((text) => text.includes(empty))).toBe(false);
    expect(pager()).toBeNull();
  });

  it("the focus goes to the list when the pressed button is gone", async () => {
    rows["ada"] = 25;
    render(wrap(ui("ada")));
    await ready();
    rows["ada"] = 18;
    press(/NEXT/);
    await waitFor(() => expect(pager()).toBeNull());
    await waitFor(() => expect(screen.getByRole("article")).toHaveFocus());
    expect(shown()).toEqual(from(1, 18));
  });

  it("a member who moves on while the page stepped back to is read stays on their own choice", async () => {
    const view = render(wrap(ui("ada")));
    await ready();
    press(/NEXT/);
    await waitFor(() => expect(shown()).toEqual(from(21, 40)));
    rows["ada"] = 30;
    rows["bo"] = 25;
    get.mockImplementationOnce(answer(make));
    const release = hold();
    press(/NEXT/);
    await waitFor(() => expect(pager()).toHaveTextContent("PAGE 2 / 2"));
    expect(screen.getByRole("list")).toHaveAttribute("aria-busy", "true");
    view.rerender(wrap(ui("bo")));
    await waitFor(() => expect(shown()).toEqual(from(1, 20)));
    press(/NEXT/);
    await waitFor(() => expect(shown()).toEqual(from(21, 25)));
    await release();
    expect(shown()).toEqual(from(21, 25));
  });

  it("a page that fails keeps the buttons and the focus, and can be tried again", async () => {
    render(wrap(ui("ada")));
    await ready();
    get.mockRejectedValue(failed(503, "bcc_unavailable"));
    press(/NEXT/);
    expect(await screen.findByRole("alert")).toHaveTextContent(/temporarily unavailable/);
    expect(shown()).toEqual([]);
    expect(pager()).toHaveTextContent("PAGE 2 / 3");
    expect(chip(/NEXT/)).toHaveFocus();
    get.mockImplementation(answer(make));
    fireEvent.click(screen.getByRole("button", { name: /retry/i }));
    await waitFor(() => expect(shown()).toEqual(from(21, 40)));
  });

  it.each([
    ["private profile", failed(403, "bcc_forbidden", { reason: "profile_private" })],
    ["block", failed(403, "bcc_blocked")],
    ["ended session", failed(401, "bcc_unauthorized")],
    ["profile that is gone", failed(404, "bcc_not_found")],
  ])("%s: no entries and no number of pages, on the first page or a later one", async (_why, refusal) => {
    get.mockRejectedValue(refusal);
    const first = render(wrap(ui("ada")));
    await waitFor(() => expect(screen.queryByText(/Loading/)).toBeNull());
    expect(pager()).toBeNull();
    first.unmount();
    qc.clear();

    get.mockImplementation(answer(make));
    render(wrap(ui("ada")));
    await ready();
    get.mockRejectedValue(refusal);
    press(/NEXT/);
    await waitFor(() => expect(pager()).toBeNull());
    expect(shown()).toEqual([]);
    expect(document.body.textContent).not.toMatch(/PAGE \d/);
  });

  it("a refused refresh takes the entries and the buttons away", async () => {
    render(wrap(ui("ada")));
    await ready();
    get.mockRejectedValue(failed(403, "bcc_forbidden", { reason: "profile_private" }));
    await refresh();
    await waitFor(() => expect(shown()).toEqual([]));
    expect(pager()).toBeNull();
  });

  it("a hidden list says so, without buttons, also when it was hidden meanwhile", async () => {
    render(wrap(ui("ada")));
    await ready();
    // Reading page 1 again takes for ever: its old rows must not fill the gap.
    get.mockImplementation(() => new Promise(() => {})).mockResolvedValueOnce(HIDDEN);
    press(/NEXT/);
    expect(await screen.findByText(hidden)).toBeInTheDocument();
    expect(pager()).toBeNull();
    expect(shown()).toEqual([]);
  });

  it("another member's profile starts at its first page and never shows the entries of the one before", async () => {
    const view = render(wrap(ui("ada")));
    await ready();
    press(/NEXT/);
    await waitFor(() => expect(shown()).toEqual(from(21, 40)));
    const release = hold();
    scrollIntoView.mockReset();
    view.rerender(wrap(ui("bo")));
    expect(shown()).toEqual([]);
    expect(pager()).toBeNull();
    await release();
    await waitFor(() => expect(shown()).toEqual([1, 2, 3]));
    expect(get.mock.lastCall![0]).toMatchObject({ handle: "bo", page: 1 });
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("no entries although the server counts some is a failure, not an empty list", async () => {
    get.mockResolvedValue({ items: [], hidden: false, pagination: { page: 1, per_page: 20, total: 4, total_pages: 1 } });
    render(wrap(ui("ada")));
    expect(await screen.findByRole("alert")).toHaveTextContent(error);
    expect(screen.queryByText(empty)).toBeNull();
  });

  it("the way on from such a page shows that it loads, not the failure of the page before", async () => {
    get.mockResolvedValueOnce({ items: [], hidden: false, pagination: { page: 1, per_page: 20, total: 45, total_pages: 3 } });
    render(wrap(ui("ada")));
    await screen.findByRole("alert");
    const release = hold();
    press(/NEXT/);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText(/^Loading/)).toBeInTheDocument();
    await release();
    await waitFor(() => expect(shown()[0]).toBe(21));
  });
});

describe("Reviews written", () => {
  it("SHOW MORE comes before the page buttons and hands the focus to the first row it brings", async () => {
    render(wrap(<ReviewsPanel handle="ada" />));
    const more = await screen.findByRole("button", { name: /SHOW 15 MORE/ });
    expect(shown()).toEqual(from(1, 5));
    expect(pager()).toBeNull();
    more.focus();
    fireEvent.click(more);
    expect(screen.getByText("Entry 6").closest("li")).toHaveFocus();
    expect(pager()).toBeInTheDocument();
  });

  it("only SHOW MORE does that: stepping back from a page that failed leaves the focus on the button", async () => {
    render(wrap(<ReviewsPanel handle="ada" />));
    fireEvent.click(await screen.findByRole("button", { name: /SHOW 15 MORE/ }));
    api.getUserReviews.mockRejectedValue(failed(503, "bcc_unavailable"));
    press(/NEXT/);
    await screen.findByRole("alert");
    press(/PREV/);
    await waitFor(() => expect(shown()).toEqual(from(1, 20)));
    expect(chip(/PREV/)).toHaveFocus();
  });

  it("a reviewed member can be opened; a page can't, because its kind isn't known", async () => {
    api.getUserReviews.mockResolvedValue({
      items: [
        review(1, { scope_label: "MEMBER", subject_handle: "bo" }),
        review(2),
        review(3, { scope_label: "MEMBER", subject_handle: "" }),
      ],
      hidden: false,
      pagination: { page: 1, per_page: 20, total: 3, total_pages: 1 },
    });
    render(wrap(<ReviewsPanel handle="ada" />));
    expect(await screen.findByRole("link", { name: "Entry 1" })).toHaveAttribute("href", "/u/bo");
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });

  it("a review without text shows no empty quotation marks", async () => {
    api.getUserReviews.mockResolvedValue({
      items: [review(1, { text: "" }), review(2)],
      hidden: false,
      pagination: { page: 1, per_page: 20, total: 2, total_pages: 1 },
    });
    render(wrap(<ReviewsPanel handle="ada" />));
    await screen.findByText("Entry 1");
    expect(document.body.textContent!.match(/“/g)).toHaveLength(1);
    expect(screen.getByText("“Text 2”")).toBeInTheDocument();
  });
});

describe("Communities", () => {
  it("each one can be opened, Halls included", async () => {
    const group = (id: number, type: string) => ({
      group_id: id, slug: `room-${id}`, name: `Room ${id}`, type, type_label: type, member_count: 2,
      privacy: "open", verification: null, actions: {}, permissions: {},
    });
    api.getUserGroups.mockResolvedValue({ items: [group(1, "user"), group(2, "hall")] });
    render(wrap(<GroupsPanel handle="ada" />));
    expect(await screen.findByRole("link", { name: "Room 1" })).toHaveAttribute("href", "/communities/room-1");
    expect(screen.getByRole("link", { name: "Room 2" })).toHaveAttribute("href", "/communities/room-2");
  });
});
