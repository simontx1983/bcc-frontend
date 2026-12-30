/**
 * A GIF search that fails can be tried again, in the post composer and in the
 * comment box. Both said "Try again" with nothing to press. And Enter in the
 * search doesn't send the post or comment around it.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type * as ReactQuery from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const giphy = vi.hoisted(() => ({ search: vi.fn(), trending: vi.fn() }));
vi.mock("@/lib/api/giphy-client", () => ({ giphySearch: giphy.search, giphyTrending: giphy.trending }));
// The hook asks once more by itself, a second later; the tests don't wait for that.
vi.mock("@tanstack/react-query", async (original) => {
  const actual = await original<typeof ReactQuery>();
  return { ...actual, useQuery: (options: object) => actual.useQuery({ ...options, retry: false } as never) };
});

import { GifPicker } from "@/components/composer/GifPicker";
import { CommentGifPicker } from "@/components/feed/CommentGifPicker";

const config = { enabled: true, api_key: "k", rating: "pg", display_limit: 25 };
const gif = { id: "g1", title: "Hammer", preview_url: "https://media.example/g1.gif", url: "https://media.example/g1.gif" };

beforeEach(() => {
  giphy.trending.mockReset();
  giphy.search.mockReset();
});
afterEach(cleanup);

describe.each([
  ["the post composer", GifPicker],
  ["the comment box", CommentGifPicker],
])("%s", (_where, Picker) => {
  const open = () => {
    const submit = vi.fn((event: Event) => event.preventDefault());
    render(
      <QueryClientProvider client={new QueryClient()}>
        <form onSubmit={(event) => submit(event.nativeEvent)}>
          <Picker config={config} onSelect={vi.fn()} onClose={vi.fn()} />
        </form>
      </QueryClientProvider>,
    );
    return submit;
  };

  it("RETRY asks again and shows the GIFs, without sending the post and without losing the focus", async () => {
    giphy.trending.mockRejectedValueOnce(new Error("down")).mockResolvedValueOnce([gif]);
    const submit = open();
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load GIFs. Try again.");
    const retry = screen.getByRole("button", { name: "Retry" });
    retry.focus();
    fireEvent.click(retry);

    expect(await screen.findByRole("button", { name: "Hammer" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(giphy.trending).toHaveBeenCalledTimes(2);
    expect(submit).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByRole("region", { name: "GIF picker" }));
  });

  it("a search repeats the words that were typed", async () => {
    giphy.trending.mockResolvedValue([gif]);
    giphy.search.mockRejectedValueOnce(new Error("down")).mockResolvedValueOnce([]);
    open();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "weld" } });
    fireEvent.click(await screen.findByRole("button", { name: "Retry" }));
    expect(await screen.findByText(/No GIFs match/)).toHaveTextContent("weld");
    expect(giphy.search.mock.calls.map(([words]) => words)).toEqual(["weld", "weld"]);
  });

  it("Enter in the search doesn't send what is being written", async () => {
    giphy.trending.mockResolvedValue([gif]);
    open();
    // Its own scroll box: the room focus leaves for the page's bars is off here.
    expect(await screen.findByRole("button", { name: "Hammer" })).toHaveClass("scroll-my-0");
    const box = screen.getByRole("searchbox");
    // False = the browser's own answer to the key, sending the form, is off.
    expect(fireEvent.keyDown(box, { key: "Enter" })).toBe(false);
    // Any other key does what it always did.
    expect(fireEvent.keyDown(box, { key: "w" })).toBe(true);
  });
});
