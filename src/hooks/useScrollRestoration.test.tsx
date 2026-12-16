import { cleanup, render } from "@testing-library/react";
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

/** Renders at an address and reports where the column was put. */
function arrive(path: string, hash: string) {
  state.path = path;
  window.location.hash = hash;
  const view = render(<Column />);
  const column = view.getByTestId("column");
  column.scrollTop = 500;
  vi.advanceTimersToNextFrame();
  return column;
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
  it("opens a page at the top", () => {
    expect(arrive("/plain", "").scrollTop).toBe(0);
    expect(jumped).not.toHaveBeenCalled();
  });

  it("opens a link to a heading at the heading", () => {
    arrive("/guide", "#what-you-could-lose");
    expect(jumped).toHaveBeenCalledTimes(1);
  });

  it("opens at the top when the address names nothing on the page", () => {
    expect(arrive("/other", "#gone").scrollTop).toBe(0);
    expect(jumped).not.toHaveBeenCalled();
  });
});
