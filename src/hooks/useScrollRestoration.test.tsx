import { cleanup, fireEvent, render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = { path: "/a" };
vi.mock("next/navigation", () => ({ usePathname: () => state.path }));

const { useScrollRestoration } = await import("@/hooks/useScrollRestoration");

const jumped = vi.fn();

function Column() {
  const ref = useRef<HTMLDivElement>(null);
  useScrollRestoration(ref);
  return (
    <div ref={ref} data-testid="column">
      <h2 id="what-you-could-lose">What you could lose</h2>
    </div>
  );
}

/**
 * Loads an address with a fresh column. `scrolled` is where the reader (or the
 * browser) had already put it when the scripts ran.
 */
function load(path: string, hash: string, scrolled = 0) {
  state.path = path;
  window.location.hash = hash;
  const view = render(<Column />);
  const column = view.getByTestId("column");
  column.scrollTop = scrolled;
  vi.advanceTimersToNextFrame();
  return { view, column };
}

/** Moves the same column to another address, as a link in the app does. */
function goTo({ view, column }: ReturnType<typeof load>, path: string, hash = "") {
  state.path = path;
  window.location.hash = hash;
  view.rerender(<Column />);
  vi.advanceTimersToNextFrame();
  return column;
}

/** The reader scrolls, and the listener records it. */
function scrollTo(column: HTMLElement, top: number) {
  column.scrollTop = top;
  fireEvent.scroll(column);
  vi.advanceTimersToNextFrame();
}

beforeEach(() => {
  vi.useFakeTimers();
  Element.prototype.scrollIntoView = jumped;
  jumped.mockClear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  window.location.hash = "";
});

describe("useScrollRestoration", () => {
  it("leaves a freshly loaded page where it is, at the top or where the reader scrolled", () => {
    expect(load("/plain", "").column.scrollTop).toBe(0);
    cleanup();
    expect(load("/early-scroll", "", 900).column.scrollTop).toBe(900);
    expect(jumped).not.toHaveBeenCalled();
  });

  it("opens a link to a heading at the heading", () => {
    load("/guide", "#what-you-could-lose");
    expect(jumped).toHaveBeenCalledTimes(1);
  });

  it("does not pull a reader who has already scrolled back to the heading", () => {
    expect(load("/guide-read", "#what-you-could-lose", 900).column.scrollTop).toBe(900);
    expect(jumped).not.toHaveBeenCalled();
  });

  it("opens the next page at the top, or at the heading its address names", () => {
    const first = load("/from", "");
    scrollTo(first.column, 500);
    expect(goTo(first, "/next").scrollTop).toBe(0);
    expect(goTo(first, "/gone", "#gone").scrollTop).toBe(0);
    expect(jumped).not.toHaveBeenCalled();
    goTo(first, "/next-guide", "#what-you-could-lose");
    expect(jumped).toHaveBeenCalledTimes(1);
  });

  it("goes back to where a page was, including a scroll made before the scripts ran", () => {
    const first = load("/list", "", 700);
    expect(goTo(first, "/detail").scrollTop).toBe(0);
    expect(goTo(first, "/list").scrollTop).toBe(700);
  });
});
