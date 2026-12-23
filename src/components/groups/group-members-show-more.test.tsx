/**
 * A community's roster: SHOW MORE MEMBERS, the same words on every press.
 *
 * The first press shows the rest of the loaded page (24), later ones load the
 * next page, and each puts the focus on the first member it added. It used to
 * fall to the page: the first button goes away when pressed, and the second
 * was `disabled` while loading. The real hook runs; only the API is mocked.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type Card, type GroupDetailResponse } from "@/lib/api/types";

const api = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/client", () => ({ bccFetchAsClient: api }));
vi.mock("@/components/identity/Avatar", () => ({ Avatar: () => null }));
vi.mock("@/components/cards/CardFactory", () => ({
  CardFactory: ({ card }: { card: Card }) => <a href={card.links.self}>{`Open ${card.name}`}</a>,
}));
vi.mock("@/hooks/useViewerWatch", () => ({
  WATCH_UNKNOWN_COPY: "unknown",
  useViewerWatch: () => ({ watching: false, toggle: () => {}, unknown: false, error: null }),
}));

import { GroupMembersStrip } from "@/components/groups/GroupMembersStrip";

const GROUP = { id: 9, members_visible: true } as unknown as GroupDetailResponse;

/** Members `from`..`from + count - 1` of `total`, as the server pages them. */
function rosterPage(from: number, count: number, total: number, { withCards = false } = {}) {
  const offset = Math.floor((from - 1) / 24) * 24;
  return {
    items: Array.from({ length: count }, (_, at) => {
      const id = from + at;
      return {
        id,
        handle: `m${id}`,
        display_name: `Member ${id}`,
        avatar_url: "",
        role: "member",
        role_label: "MEMBER",
        card: withCards
          ? { id, name: `Member ${id}`, card_kind: "member", permissions: {}, links: { self: `/u/m${id}` } }
          : null,
      };
    }),
    pagination: { offset, limit: 24, total, has_more: offset + 24 < total },
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <button type="button">elsewhere</button>
      <GroupMembersStrip group={GROUP} />
    </QueryClientProvider>,
  );
const more = () => screen.getByRole("button", { name: "SHOW MORE MEMBERS" });
const press = (button: HTMLElement) => {
  button.focus();
  fireEvent.click(button);
};
const shown = () => screen.getAllByRole("listitem").length;
const member = (id: number) => screen.getByRole("link", { name: new RegExp(`Member ${id}\\b`) });

beforeEach(() => { api.mockReset(); });
afterEach(cleanup);

describe("SHOW MORE MEMBERS", () => {
  it.each([true, false])("adds people on each press and focuses the first one added (cards: %s)", async (withCards) => {
    api.mockResolvedValueOnce(rosterPage(1, 24, 30, { withCards }));
    show();
    await screen.findAllByRole("listitem");
    expect(shown()).toBe(8);

    press(more());
    expect(shown()).toBe(24);
    expect(member(9)).toHaveFocus();
    expect(api).toHaveBeenCalledTimes(1);

    const next = deferred<ReturnType<typeof rosterPage>>();
    api.mockReturnValueOnce(next.promise);
    press(more());
    // Busy, the button keeps the focus.
    const busy = await screen.findByRole("button", { name: "Loading…" });
    expect(busy).toHaveFocus();
    expect(busy).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(busy);
    expect(api).toHaveBeenCalledTimes(2);

    await act(async () => next.resolve(rosterPage(25, 6, 30, { withCards })));
    await waitFor(() => expect(shown()).toBe(30));
    expect(member(25)).toHaveFocus();
    expect(screen.queryByRole("button", { name: "SHOW MORE MEMBERS" })).toBeNull();
  });

  it("leaves the focus alone when the viewer has moved on meanwhile", async () => {
    api.mockResolvedValueOnce(rosterPage(1, 24, 30));
    show();
    await screen.findAllByRole("listitem");
    press(more());
    const next = deferred<ReturnType<typeof rosterPage>>();
    api.mockReturnValueOnce(next.promise);
    press(more());
    const elsewhere = screen.getByRole("button", { name: "elsewhere" });
    elsewhere.focus();
    await act(async () => next.resolve(rosterPage(25, 6, 30)));
    await waitFor(() => expect(shown()).toBe(30));
    expect(elsewhere).toHaveFocus();
  });

  it("focuses the first member added after a failed page is tried again", async () => {
    api.mockResolvedValueOnce(rosterPage(1, 24, 30));
    show();
    await screen.findAllByRole("listitem");
    press(more());
    api.mockRejectedValueOnce(new BccApiError("bcc_unavailable", "x", 503, null));
    press(more());
    const retry = await screen.findByRole("button", { name: /retry|try again/i });
    api.mockResolvedValueOnce(rosterPage(25, 6, 30));
    press(retry);
    await waitFor(() => expect(shown()).toBe(30));
    expect(member(25)).toHaveFocus();
  });

  // The server leaves out members this viewer may not see, so a page can hold
  // fewer than 24, and `total` can count people no press would add.
  it("loads the next page at once when the first page has nothing left to show", async () => {
    api.mockResolvedValueOnce(rosterPage(1, 6, 30));
    show();
    await screen.findAllByRole("listitem");
    api.mockResolvedValueOnce(rosterPage(25, 6, 30));
    press(more());
    await waitFor(() => expect(shown()).toBe(12));
    expect(member(25)).toHaveFocus();
  });

  it("offers nothing when everyone who can be shown is shown", async () => {
    api.mockResolvedValueOnce(rosterPage(1, 6, 20));
    show();
    await screen.findAllByRole("listitem");
    expect(screen.queryByRole("button", { name: "SHOW MORE MEMBERS" })).toBeNull();
  });
});
