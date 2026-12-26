/**
 * While something is sent, a window disables the button that was pressed. A
 * browser takes the focus off a disabled control and doesn't give it back, and
 * the next Tab went to the page behind the window.
 *
 * jsdom leaves the focus on it, so `focusLeaves` does here what a browser does.
 */

import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));

import { Dialog } from "@/components/ui/Dialog";

// The window skips controls that aren't drawn; jsdom draws nothing.
const offsetParent = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetParent")!;

beforeEach(() => {
  document.body.tabIndex = -1;
  Object.defineProperty(HTMLElement.prototype, "offsetParent", { configurable: true, get(this: HTMLElement) { return this.parentElement; } });
});
afterEach(() => {
  cleanup();
  Object.defineProperty(HTMLElement.prototype, "offsetParent", offsetParent);
  document.body.removeAttribute("tabindex");
});

/** Lets the window notice what changed on the page. */
const settle = () => act(async () => { await Promise.resolve(); });
/** Longer than the window waits for what replaced a button. */
const later = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 150)); });
const focusLeaves = () => { document.body.focus(); };
const button = (name: string) => screen.getByRole("button", { name });
const panel = () => screen.getByRole("dialog").firstElementChild as HTMLElement;

function Form({ sending = false, done = false, other = false, group = false }: { sending?: boolean; done?: boolean; other?: boolean; group?: boolean }) {
  return (
    <Dialog title="Report" onClose={() => {}}>
      <input aria-label="Note" />
      <button type="button" disabled={other}>Other</button>
      {done ? <p>Thank you</p> : (
        <fieldset disabled={group && sending}>
          <button type="button" disabled={!group && sending}>Send</button>
        </fieldset>
      )}
    </Dialog>
  );
}

async function send(props: { group?: boolean } = {}) {
  const { rerender } = render(<Form {...props} />);
  button("Send").focus();
  rerender(<Form {...props} sending />);
  await settle();
  focusLeaves();
  expect(document.body).toHaveFocus();
  return async (next: Parameters<typeof Form>[0]) => {
    rerender(<Form {...props} {...next} />);
    await settle();
  };
}

describe("the focus after something was sent", () => {
  it("goes back to the button when it can be pressed again, every time", async () => {
    const show = await send();
    await show({});
    expect(button("Send")).toHaveFocus();
    await show({ sending: true });
    focusLeaves();
    await show({});
    expect(button("Send")).toHaveFocus();
  });

  it("also in a browser that takes the focus away before the window can see it there", async () => {
    const { rerender } = render(<Form />);
    button("Send").focus();
    rerender(<Form sending />);
    focusLeaves();
    await settle();
    fireEvent.keyDown(document.body, { key: "Tab" });
    expect(button("Close")).toHaveFocus();

    rerender(<Form />);
    button("Send").focus();
    rerender(<Form sending />);
    focusLeaves();
    await settle();
    rerender(<Form />);
    await settle();
    expect(button("Send")).toHaveFocus();
  });

  it("goes back once: not again when the member has clicked beside it since", async () => {
    const show = await send();
    await show({});
    focusLeaves();
    await show({ other: true });
    expect(document.body).toHaveFocus();
  });

  it("isn't taken from a control that got it while the browser was in the background, which tells nobody", async () => {
    const show = await send();
    const untold = (e: Event) => e.stopImmediatePropagation();
    window.addEventListener("focusin", untold, true);
    screen.getByRole("textbox", { name: "Note" }).focus();
    window.removeEventListener("focusin", untold, true);
    await show({});
    expect(screen.getByRole("textbox", { name: "Note" })).toHaveFocus();
  });

  it("also when a whole group was disabled", async () => {
    const show = await send({ group: true });
    await show({});
    expect(button("Send")).toHaveFocus();
  });

  it("waits while the button is still disabled", async () => {
    const show = await send();
    await show({ sending: true, other: true });
    expect(document.body).toHaveFocus();
    await show({});
    expect(button("Send")).toHaveFocus();
  });

  it("goes to the window when the button is gone", async () => {
    const show = await send();
    await show({ done: true });
    // Until then Tab stays in the window.
    expect(document.body).toHaveFocus();
    // Prevented, or the browser would go one further.
    expect(fireEvent.keyDown(document.body, { key: "Tab" })).toBe(false);
    expect(button("Close")).toHaveFocus();
    focusLeaves();
    await later();
    expect(document.body).toHaveFocus();

    await show({});
    button("Send").focus();
    await show({ sending: true });
    focusLeaves();
    await show({ done: true });
    await waitFor(() => expect(panel()).toHaveFocus());
  });

  it("is left to what replaced the button, when that wants it", async () => {
    const show = await send();
    await show({ done: true });
    // A little later, as an effect does, and only when nothing has the focus.
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
    expect(document.body).toHaveFocus();
    button("Other").focus();
    await later();
    expect(button("Other")).toHaveFocus();
  });

  it("goes nowhere when the window closes in that moment", async () => {
    const { rerender } = render(<Form />);
    button("Send").focus();
    rerender(<Form sending />);
    await settle();
    focusLeaves();
    rerender(<Form done />);
    await settle();
    const focus = vi.spyOn(panel(), "focus");
    rerender(<></>);
    await later();
    expect(focus).not.toHaveBeenCalled();
  });

  it("goes back from the window itself, where Tab lands while everything is disabled", async () => {
    const show = await send();
    panel().focus();
    await show({});
    expect(button("Send")).toHaveFocus();
  });

  it("stays where the member put it, also when they leave that place again", async () => {
    const show = await send();
    screen.getByRole("textbox", { name: "Note" }).focus();
    await show({});
    expect(screen.getByRole("textbox", { name: "Note" })).toHaveFocus();

    await show({ sending: true });
    focusLeaves();
    await show({});
    expect(document.body).toHaveFocus();
  });

  it("a button that stays disabled gets nothing, and Tab stays in the window", async () => {
    const show = await send();
    await show({ sending: true, other: true });
    await show({ sending: true });
    expect(document.body).toHaveFocus();
    fireEvent.keyDown(document.body, { key: "Tab" });
    expect(button("Close")).toHaveFocus();
    focusLeaves();
    await show({ sending: true, other: true });
    await show({});
    expect(document.body).toHaveFocus();
  });

  it("backwards too: Shift+Tab goes to the last control that can be used", async () => {
    await send();
    expect(fireEvent.keyDown(document.body, { key: "Tab", shiftKey: true })).toBe(false);
    expect(button("Other")).toHaveFocus();
  });

  it("is where it came from when the window closes while it is still sending", async () => {
    const trigger = document.body.appendChild(document.createElement("button"));
    trigger.focus();
    const { rerender } = render(<Form />);
    button("Send").focus();
    rerender(<Form sending />);
    await settle();
    focusLeaves();
    rerender(<></>);
    await settle();
    expect(trigger).toHaveFocus();
    // The answer comes later; somebody is somewhere else by then.
    focusLeaves();
    rerender(<p>Sent</p>);
    await settle();
    expect(document.body).toHaveFocus();
    trigger.remove();
  });

  describe("a control that goes away with the focus on it", () => {
    const ui = (...names: string[]) => (
      <Dialog title="Report" onClose={() => {}}>
        {names.map((name) => <button key={name} type="button">{name}</button>)}
      </Dialog>
    );
    /** Tab, or Shift+Tab, once `from` has become `to` with the focus on `on`. */
    const tab = async (from: string[], on: string, to: string[], shiftKey = false) => {
      const { rerender } = render(ui(...from));
      button(on).focus();
      rerender(ui(...to));
      await settle();
      expect(document.body).toHaveFocus();
      expect(fireEvent.keyDown(document.body, { key: "Tab", shiftKey })).toBe(false);
      return (document.activeElement as HTMLElement).getAttribute("aria-label") ?? document.activeElement?.textContent;
    };

    it.each([
      ["in the middle: Tab goes to the one after it", ["A", "B", "C"], "B", ["A", "C"], false, "C"],
      ["in the middle: Shift+Tab goes to the one before it", ["A", "B", "C"], "B", ["A", "C"], true, "A"],
      ["its neighbour before it went too", ["A", "B", "C", "D"], "C", ["A", "D"], false, "D"],
      ["others came in its place, as after LOAD MORE", ["A", "More", "C"], "More", ["A", "New 1", "New 2", "C"], false, "New 1"],
      ["it was the last: Tab goes to the first in the window", ["A", "B"], "B", ["A"], false, "Close"],
      ["it was the last: Shift+Tab goes to the one before it", ["A", "B"], "B", ["A"], true, "A"],
    ])("%s", async (_case, from, on, to, shiftKey, expected) => {
      expect(await tab(from, on, to, shiftKey)).toBe(expected);
    });

    it("also a field that took the focus itself when the window opened", async () => {
      const own = (field: boolean) => (
        <Dialog title="Report" onClose={() => {}}>
          <button type="button">A</button>
          {field && <input autoFocus aria-label="Note" />}
          <button type="button">B</button>
        </Dialog>
      );
      const { rerender } = render(own(true));
      expect(screen.getByLabelText("Note")).toHaveFocus();
      rerender(own(false));
      await settle();
      fireEvent.keyDown(document.body, { key: "Tab" });
      expect(button("B")).toHaveFocus();
    });

    it("nothing was left of it: the first, backwards the last", async () => {
      const bare = (name: string) => (
        <Dialog title="Report" bare onClose={() => {}}>
          <button key={name} type="button">{name}</button>
          <button key={`${name}2`} type="button">{`${name}2`}</button>
        </Dialog>
      );
      for (const [shiftKey, expected] of [[false, "B"], [true, "B2"]] as const) {
        const { rerender, unmount } = render(bare("A"));
        button("A2").focus();
        rerender(bare("B"));
        await settle();
        fireEvent.keyDown(document.body, { key: "Tab", shiftKey });
        expect(button(expected)).toHaveFocus();
        unmount();
      }
    });
  });

  it("goes on from the button that opened an inner window, when that is gone too", async () => {
    const both = (inner: boolean, opener: boolean) => (
      <Dialog title="Outer" onClose={() => {}}>
        <button type="button">One</button>
        {opener && <button type="button">Open</button>}
        <button type="button">Two</button>
        {inner && <Dialog title="Inner" onClose={() => {}}><button type="button">Yes</button></Dialog>}
      </Dialog>
    );
    const { rerender } = render(both(false, true));
    button("Open").focus();
    rerender(both(true, true));
    await settle();
    button("Yes").focus();
    rerender(both(false, false));
    focusLeaves();
    fireEvent.keyDown(document.body, { key: "Tab" });
    expect(button("Two")).toHaveFocus();
  });

  it("Shift+Tab passes a control that was made invisible with the focus on it", async () => {
    const window = (visibility: "visible" | "hidden") => (
      <Dialog title="Report" onClose={() => {}}>
        <button type="button">One</button>
        <button type="button" style={{ visibility }}>Two</button>
      </Dialog>
    );
    const { rerender } = render(window("visible"));
    button("Two").focus();
    rerender(window("hidden"));
    focusLeaves();
    fireEvent.keyDown(document.body, { key: "Tab", shiftKey: true });
    expect(button("One")).toHaveFocus();
  });

  it("stays in a window opened from inside this one", async () => {
    const both = (sending: boolean) => (
      <Dialog title="Outer" onClose={() => {}}>
        <button type="button" disabled={sending}>Send</button>
        {sending && <Dialog title="Inner" onClose={() => {}}><button type="button">Yes</button></Dialog>}
      </Dialog>
    );
    const { rerender } = render(both(false));
    button("Send").focus();
    rerender(both(true));
    await settle();
    expect(screen.getByRole("dialog", { name: "Inner" })).toContainElement(document.activeElement as HTMLElement);
    screen.getByRole("button", { name: "Yes" }).focus();
    await settle();
    expect(button("Yes")).toHaveFocus();
  });

  it("a button that is disabled in the inner window is no business of the outer one", async () => {
    const both = (sending: boolean, outer: boolean) => (
      <Dialog title="Outer" onClose={() => {}}>
        <button type="button" disabled={outer}>Outside</button>
        <Dialog title="Inner" onClose={() => {}}><button type="button" disabled={sending}>Yes</button></Dialog>
      </Dialog>
    );
    const { rerender } = render(both(false, false));
    button("Yes").focus();
    // Something changes in the outer window before the focus is gone, and after.
    rerender(both(true, true));
    await settle();
    focusLeaves();
    rerender(both(true, false));
    await later();
    expect(document.body).toHaveFocus();
    rerender(both(false, false));
    await settle();
    expect(button("Yes")).toHaveFocus();
  });

  it("isn't moved when a control that didn't have it is disabled", async () => {
    const { rerender } = render(<Form />);
    focusLeaves();
    rerender(<Form sending />);
    await settle();
    rerender(<Form />);
    await settle();
    expect(document.body).toHaveFocus();
  });
});

describe("a held key", () => {
  // jsdom makes no click from Enter; a browser makes none when this is
  // prevented. fireEvent answers false for a prevented event.
  const enter = (target: Element, repeat: boolean) => fireEvent.keyDown(target, { key: "Enter", repeat });

  it("doesn't press a button again, a new press does", () => {
    render(<Form />);
    expect(enter(button("Send"), true)).toBe(false);
    expect(enter(button("Send"), false)).toBe(true);
  });

  it("nor does a Space that was already held when the button got the focus back; a new press does", () => {
    render(<Form />);
    const space = (target: Element, repeat: boolean) => fireEvent.keyDown(target, { key: " ", repeat });
    expect(space(button("Send"), true)).toBe(false);
    expect(space(button("Send"), false)).toBe(true);
    // In a field it is a space.
    expect(space(screen.getByLabelText("Note"), true)).toBe(true);
  });

  it("doesn't send a form again from a field of one line, but makes new lines in a larger one", () => {
    render(<Dialog title="Report" onClose={() => {}}><input aria-label="Amount" /><textarea aria-label="Reason" /></Dialog>);
    expect(enter(screen.getByLabelText("Amount"), true)).toBe(false);
    expect(enter(screen.getByLabelText("Reason"), true)).toBe(true);
  });
});
