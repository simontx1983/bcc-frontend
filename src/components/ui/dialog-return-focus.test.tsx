/**
 * Dialog hands focus back to its trigger on close, even when a child
 * focuses itself on mount (F-494).
 *
 * Children's mount effects run before the Dialog's own, so the Dialog
 * used to record the child's self-focused element (the New Post dialog's
 * composer textarea) as "what had focus before". On close it focused that
 * unmounted element, and focus fell to <body>.
 */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/usePrefersReducedMotion", () => ({
  usePrefersReducedMotion: () => true,
}));

import { Dialog } from "@/components/ui/Dialog";

afterEach(cleanup);

function SelfFocusingField() {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return <textarea ref={ref} aria-label="draft" />;
}

function Host({ autofocusChild }: { autofocusChild: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        open
      </button>
      {open && (
        <Dialog title="Test dialog" onClose={() => setOpen(false)}>
          {autofocusChild ? <SelfFocusingField /> : <textarea aria-label="draft" />}
          <button type="button" onClick={() => setOpen(false)}>
            done
          </button>
        </Dialog>
      )}
    </>
  );
}

function openFromTrigger() {
  const trigger = screen.getByRole("button", { name: "open" });
  trigger.focus();
  fireEvent.click(trigger);
  return trigger;
}

/** A press right after the window is on the page, before the Dialog's own effect. */
function PressedAtOnce({ children }: { children: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <button ref={ref} type="button">
      {children}
    </button>
  );
}

describe("Dialog — where the focus goes on opening", () => {
  it("the Close button, when nothing inside has it", () => {
    render(<Host autofocusChild={false} />);
    openFromTrigger();
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
  });

  it("stays in a field that focuses itself", () => {
    render(<Host autofocusChild />);
    openFromTrigger();
    expect(screen.getByRole("textbox", { name: "draft" })).toHaveFocus();
  });

  it("stays on a button pressed before the Dialog got to it", () => {
    render(
      <Dialog title="Test dialog" onClose={() => {}}>
        <PressedAtOnce>JOIN</PressedAtOnce>
      </Dialog>,
    );
    expect(screen.getByRole("button", { name: "JOIN" })).toHaveFocus();
  });

  it("moves into a second window, away from the first", () => {
    render(
      <Dialog title="First" onClose={() => {}}>
        <Host autofocusChild={false} />
      </Dialog>,
    );
    openFromTrigger();
    expect(screen.getByRole("dialog", { name: "Test dialog" })).toContainElement(document.activeElement as HTMLElement);
  });
});

describe("Dialog — focus returns to the trigger", () => {
  it("when a child focuses itself on mount", () => {
    render(<Host autofocusChild />);
    const trigger = openFromTrigger();
    expect(screen.getByRole("dialog", { name: "Test dialog" })).toContainElement(document.activeElement as HTMLElement);

    fireEvent.click(screen.getByRole("button", { name: "done" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("on Escape, too", () => {
    render(<Host autofocusChild />);
    const trigger = openFromTrigger();

    fireEvent.keyDown(window, { key: "Escape" });

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("control: a child that doesn't focus itself", () => {
    render(<Host autofocusChild={false} />);
    const trigger = openFromTrigger();

    fireEvent.click(screen.getByRole("button", { name: "done" }));

    expect(document.activeElement).toBe(trigger);
  });
});
