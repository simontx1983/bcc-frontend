/**
 * Dialogs listen for keys on `window`. A dialog opened inside another
 * (a delete confirm inside the photo Lightbox) must take Escape alone:
 * one Escape closes only the topmost dialog, never the one underneath,
 * so the inner dialog can't be unmounted mid-request.
 */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { flushSync } from "react-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/usePrefersReducedMotion", () => ({
  usePrefersReducedMotion: () => true,
}));

import { Dialog } from "@/components/ui/Dialog";

afterEach(cleanup);

function pressEscape() {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", false);
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  vi.unstubAllGlobals();
}

describe("Dialog — nested Escape", () => {
  it("Escape closes only the topmost dialog", () => {
    const outerClose = vi.fn();
    const innerClose = vi.fn();
    const { rerender } = render(
      <Dialog title="Outer" onClose={outerClose}>
        <p>outer</p>
        <Dialog title="Inner" onClose={innerClose}>
          <p>inner</p>
        </Dialog>
      </Dialog>,
    );

    fireEvent.keyDown(window, { key: "Escape" });
    expect(innerClose).toHaveBeenCalledTimes(1);
    expect(outerClose).not.toHaveBeenCalled();

    // Once the inner one is gone, Escape reaches the outer one again.
    rerender(
      <Dialog title="Outer" onClose={outerClose}>
        <p>outer</p>
      </Dialog>,
    );
    fireEvent.keyDown(window, { key: "Escape" });
    expect(outerClose).toHaveBeenCalledTimes(1);
  });

  // In a browser React takes the inner dialog off the page between two
  // listeners of one key press. `flushSync` does that here, with a press that
  // isn't sent inside `act`, which would hold the clean-up back. The outer one
  // listens last when it opened together with the inner one, or when it was
  // drawn again with a new `onClose` in the meantime.
  it.each([["opened together", false], ["the outer one drawn again", true]])(
    "one Escape closes one dialog, also when the inner one is gone at once (%s)",
    (_name, drawnAgain) => {
      // Closing the inner one doesn't draw the outer one again.
      function Question() {
        const [open, setOpen] = useState(!drawnAgain);
        return (
          <>
            <button type="button" onClick={() => setOpen(true)}>Ask</button>
            {open && <Dialog title="Inner" onClose={() => flushSync(() => setOpen(false))}><p>inner</p></Dialog>}
          </>
        );
      }
      function Two() {
        const [open, setOpen] = useState(true);
        const [, setCount] = useState(0);
        return open ? (
          <Dialog title="Outer" onClose={() => flushSync(() => setOpen(false))}>
            <button type="button" onClick={() => setCount((n) => n + 1)}>Draw again</button>
            <Question />
          </Dialog>
        ) : null;
      }
      render(<Two />);
      if (drawnAgain) {
        fireEvent.click(screen.getByRole("button", { name: "Ask" }));
        fireEvent.click(screen.getByRole("button", { name: "Draw again" }));
      }
      pressEscape();
      expect(screen.queryByRole("dialog", { name: "Inner" })).toBeNull();
      expect(screen.getByRole("dialog", { name: "Outer" })).toBeTruthy();
      pressEscape();
      expect(screen.queryByRole("dialog")).toBeNull();
    },
  );

  it("control: a single dialog still closes on Escape", () => {
    const onClose = vi.fn();
    render(
      <Dialog title="Only" onClose={onClose}>
        <p>x</p>
      </Dialog>,
    );
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
