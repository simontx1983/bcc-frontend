/**
 * Where the hover card opens. Its height changes when the profile arrives, so
 * it is fixed to the edge that touches its trigger, and it never lies on top
 * of the trigger: there it closed by itself once it shrank from under the
 * pointer. jsdom has no layout, so the trigger's box and the window are given.
 */

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useHovercard } from "@/hooks/useHovercard";

function Probe() {
  const { open, coords, triggerRef, triggerHandlers } = useHovercard();
  return (
    <>
      <span ref={triggerRef} data-testid="trigger" {...triggerHandlers} />
      {open && <output>{JSON.stringify(coords)}</output>}
    </>
  );
}

const SIZE = 36;

/** Hovers a 36px trigger at (left, top) in a window, and reads the place. */
function placeFor(windowSize: [number, number], left: number, top: number) {
  vi.stubGlobal("innerWidth", windowSize[0]);
  vi.stubGlobal("innerHeight", windowSize[1]);
  render(<Probe />);
  const trigger = screen.getByTestId("trigger");
  trigger.getBoundingClientRect = () => new DOMRect(left, top, SIZE, SIZE);
  fireEvent.mouseEnter(trigger);
  act(() => vi.advanceTimersByTime(300));
  return JSON.parse(screen.getByRole("status").textContent ?? "null") as unknown;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("the hover card's place", () => {
  it("below the trigger when there is room", () => {
    expect(placeFor([1280, 900], 100, 100)).toEqual({ top: 144, left: 100 });
  });

  it("above it, held at its bottom edge, near the end of the window", () => {
    // 8px between them whatever the card's height: 900 - 700 + 8.
    expect(placeFor([1280, 900], 100, 700)).toEqual({ bottom: 208, left: 100 });
  });

  it("beside it in a low window, never on top of it", () => {
    expect(placeFor([1280, 560], 1013, 288)).toEqual({ top: 198, left: 717 });
    cleanup();
    expect(placeFor([1280, 560], 40, 288)).toEqual({ top: 198, left: 84 });
  });

  it("stays inside a window lower than the card", () => {
    expect(placeFor([1280, 340], 1013, 150)).toEqual({ top: 12, left: 717 });
  });

  it("no room beside it either: the side with more room", () => {
    expect(placeFor([400, 560], 200, 300)).toEqual({ bottom: 268, left: 100 });
    cleanup();
    expect(placeFor([400, 560], 200, 200)).toEqual({ top: 244, left: 100 });
  });

  it("a trigger near the right edge keeps the card inside the window", () => {
    expect(placeFor([1280, 900], 1200, 100)).toEqual({ top: 144, left: 980 });
  });
});
