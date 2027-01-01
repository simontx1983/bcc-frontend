/**
 * The end of a list of posts: the button that loads more, where the
 * keyboard is afterwards, and what a screen reader hears.
 */

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";

import { LoadMorePosts } from "@/components/feed/LoadMorePosts";

afterEach(cleanup);

const page = (posts: number) => ({ items: Array.from({ length: posts }, (_, n) => n) });
const END = "End of the feed.";
type Props = ComponentProps<typeof LoadMorePosts>;

/** The list with its first page, and what its parent does with it. */
function openList(start: Partial<Props> = {}) {
  const onLoadMore = vi.fn();
  let props: Props = {
    pages: [page(2)],
    canLoadMore: true,
    isLoadingMore: false,
    onLoadMore,
    failure: null,
    end: null,
    ...start,
  };
  const tree = () => (
    <>
      <LoadMorePosts {...props} />
      <button type="button">Elsewhere</button>
    </>
  );
  const { rerender } = render(tree());
  const becomes = (next: Partial<Props>) => {
    props = { ...props, ...next };
    rerender(tree());
  };
  return {
    onLoadMore,
    becomes,
    loads: () => becomes({ isLoadingMore: true, failure: null }),
    /** Another page arrives; `last`: the server has no more. */
    arrives: (posts: number, last = false) =>
      becomes({
        pages: [...props.pages, page(posts)],
        isLoadingMore: false,
        ...(last ? { canLoadMore: false, end: END } : {}),
      }),
    fails: () =>
      becomes({
        isLoadingMore: false,
        failure: (
          <button type="button" onClick={onLoadMore}>
            Retry
          </button>
        ),
      }),
  };
}

const button = (name = "Load more") => screen.getByRole("button", { name });
const heard = () => document.querySelector("[aria-live]")?.textContent;
/** As with the keyboard: the button has the focus and is pressed. */
function press(name?: string) {
  act(() => button(name).focus());
  fireEvent.click(button(name));
}

describe("the button", () => {
  it("asks once, and stays in place with the focus while the page loads", () => {
    const list = openList();
    const before = button();
    press();
    list.loads();
    fireEvent.click(button());
    expect(list.onLoadMore).toHaveBeenCalledTimes(1);
    expect(button()).toBe(before);
    expect(button()).toHaveAttribute("aria-busy", "true");
    expect(button()).toHaveAttribute("aria-disabled", "true");
    expect(before).toHaveFocus();

    list.arrives(3);
    expect(button()).toBe(before);
    expect(button()).toHaveAttribute("aria-busy", "false");
    expect(before).toHaveFocus();
  });
});

describe("where the keyboard is when the pressed button is gone", () => {
  it("the last page: on the line that says so", () => {
    const list = openList();
    press();
    list.loads();
    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    list.arrives(1, true);
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
    expect(screen.getByText(END)).toHaveFocus();
    // The reader's place stays: the line may be below the screen.
    expect(focus.mock.calls).toEqual([[{ preventScroll: true }]]);
    focus.mockRestore();
  });

  it("a failed page never stands beside the line that the list is over", () => {
    const list = openList({ canLoadMore: false, end: END });
    list.fails();
    expect(button("Retry")).toBeInTheDocument();
    expect(screen.queryByText(END)).toBeNull();
  });

  it("a failed page: on Retry, and after Retry on Load more", () => {
    const list = openList();
    press();
    list.loads();
    list.fails();
    expect(button("Retry")).toHaveFocus();

    press("Retry");
    list.loads();
    expect(button()).toHaveFocus();
    list.arrives(2);
    expect(button()).toHaveFocus();
  });

  it("somebody who has gone elsewhere is left alone", () => {
    const list = openList();
    press();
    list.loads();
    act(() => button("Elsewhere").focus());
    list.arrives(1, true);
    expect(button("Elsewhere")).toHaveFocus();
  });

  it("somebody who clicked an empty part of the page is left alone", () => {
    const list = openList();
    press();
    list.loads();
    list.arrives(3);
    act(() => button().blur());
    list.becomes({ pages: [page(2), page(4)] });
    expect(document.body).toHaveFocus();
  });

  it("nothing in its place (no more to ask for, and not the end): nothing later takes the focus", () => {
    const list = openList();
    press();
    list.loads();
    list.becomes({ isLoadingMore: false, canLoadMore: false });
    expect(document.body).toHaveFocus();
    list.becomes({ canLoadMore: true });
    expect(document.body).toHaveFocus();
  });

  it("a finger, which gives the button no focus: nothing takes it", () => {
    const list = openList();
    fireEvent.click(button());
    list.loads();
    list.arrives(1, true);
    expect(document.body).toHaveFocus();
  });

  it("a list that is complete from the start takes no focus", () => {
    openList({ canLoadMore: false, end: END });
    expect(screen.getByText(END)).toBeInTheDocument();
    expect(document.body).toHaveFocus();
  });
});

describe("what a screen reader hears", () => {
  it("how many posts came, each time", () => {
    const list = openList();
    expect(heard()).toBe("");
    press();
    list.loads();
    expect(heard()).toBe("");
    list.arrives(3);
    expect(heard()).toBe("3 more posts loaded.");
    const first = document.querySelector("[aria-live]")!.firstChild;

    // The same number again is a new line, or it wouldn't be read out.
    press();
    list.loads();
    list.arrives(3);
    expect(heard()).toBe("3 more posts loaded.");
    expect(document.querySelector("[aria-live]")!.firstChild).not.toBe(first);

    press();
    list.loads();
    list.arrives(1, true);
    expect(heard()).toBe("1 more post loaded.");
  });

  it("a page that is empty for this reader", () => {
    const list = openList();
    press();
    list.loads();
    list.arrives(0);
    expect(heard()).toBe("No more posts to show so far.");
  });

  it("the posts that came with Retry", () => {
    const list = openList();
    press();
    list.loads();
    list.fails();
    expect(heard()).toBe("");
    press("Retry");
    list.loads();
    list.arrives(2);
    expect(heard()).toBe("2 more posts loaded.");
  });

  it("nothing for a list that was only read again, or that somebody else made longer", () => {
    const list = openList();
    list.becomes({ pages: [page(4)] });
    list.arrives(2);
    expect(heard()).toBe("");
  });

  it("nothing on another tab", () => {
    const list = openList({ listKey: "for_you" });
    press();
    list.loads();
    list.becomes({ listKey: "following", pages: [page(2), page(2), page(2)], isLoadingMore: false });
    expect(heard()).toBe("");
    list.becomes({ listKey: "for_you", pages: [page(2), page(3)] });
    expect(heard()).toBe("");
  });

  it("nothing again on coming back to the tab", () => {
    const list = openList({ listKey: "for_you" });
    press();
    list.loads();
    list.arrives(3);
    expect(heard()).toBe("3 more posts loaded.");
    list.becomes({ listKey: "following" });
    expect(heard()).toBe("");
    list.becomes({ listKey: "for_you" });
    expect(heard()).toBe("");
  });
});
