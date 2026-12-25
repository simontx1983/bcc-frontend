/**
 * A click beside a window closes it. Selecting text and letting go outside
 * the window doesn't: the browser sends that click to the backdrop too, so
 * the three events are replayed here in the order a browser sends them.
 */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));

import { Dialog } from "@/components/ui/Dialog";

afterEach(cleanup);

/** Press on one element, let go on another. The click goes to the backdrop when either is outside the panel. */
function press(from: Element, to: Element, clicked: Element) {
  fireEvent.mouseDown(from);
  fireEvent.mouseUp(to);
  fireEvent.click(clicked);
}
const backdrop = (title = "Window") => screen.getByRole("dialog", { name: title });

function open(children = <textarea aria-label="Text" />) {
  const onClose = vi.fn();
  render(
    <Dialog title="Window" onClose={onClose}>
      {children}
    </Dialog>,
  );
  return onClose;
}

describe("Dialog: what counts as a click beside it", () => {
  it("text selected inside and let go outside keeps it open; a click beside it afterwards closes it", () => {
    const onClose = open();
    press(screen.getByLabelText("Text"), backdrop(), backdrop());
    expect(onClose).not.toHaveBeenCalled();
    press(backdrop(), backdrop(), backdrop());
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("a press that starts outside and ends inside keeps it open", () => {
    const onClose = open();
    press(backdrop(), screen.getByLabelText("Text"), backdrop());
    expect(onClose).not.toHaveBeenCalled();
  });

  it("holds when a control inside keeps the press to itself", () => {
    const onClose = open(<button onMouseDown={(e) => e.stopPropagation()}>Grab</button>);
    press(backdrop(), screen.getByText("Grab"), screen.getByText("Grab"));
    press(screen.getByText("Grab"), backdrop(), backdrop());
    expect(onClose).not.toHaveBeenCalled();
  });

  it("a press beside it leaves the focus where it is, a press in it doesn't get in the way", () => {
    open();
    // A browser moves the focus on mousedown, unless that is prevented.
    expect(fireEvent.mouseDown(backdrop())).toBe(false);
    expect(fireEvent.mouseDown(screen.getByLabelText("Text"))).toBe(true);
    expect(fireEvent.mouseDown(backdrop().firstElementChild!)).toBe(true);
  });

  it("without a form, a click beside it and Escape each close it", () => {
    const onClose = open(<p>Only words</p>);
    press(backdrop(), backdrop(), backdrop());
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("a click beside an inner window closes that one only", () => {
    const inner = vi.fn();
    const outer = open(
      <Dialog title="Inner" onClose={inner}>
        <p>x</p>
      </Dialog>,
    );
    press(backdrop("Inner"), backdrop("Inner"), backdrop("Inner"));
    expect(inner).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
  });
});
