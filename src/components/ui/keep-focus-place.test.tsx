/**
 * The page's focus rule: a control that is disabled while something is saved
 * gets the focus back, and until then Tab goes on from where it stands.
 *
 * jsdom neither takes the focus off a disabled control nor moves it on Tab.
 * `focusLeaves` does the first; for the second these tests look at where the
 * focus stands at the moment a browser starts from it.
 */

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const path = vi.hoisted(() => ({ now: "/settings" }));
vi.mock("next/navigation", () => ({ usePathname: () => path.now }));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));

import { Dialog } from "@/components/ui/Dialog";
import { KeepFocusPlace } from "@/components/ui/KeepFocusPlace";
import { keepPlaceOf } from "@/lib/dom/keep-focus-place";

beforeEach(() => {
  vi.useFakeTimers();
  path.now = "/settings";
  document.body.tabIndex = -1;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  document.body.removeAttribute("tabindex");
});

const pass = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const focusLeaves = () => { document.body.focus(); };
const button = (name: string) => screen.getByRole("button", { name });
const box = (name: string) => screen.getByRole("textbox", { name });

interface PageProps { saving?: boolean; gone?: boolean; group?: boolean; window?: boolean; confirm?: boolean }

function Page({ saving = false, gone = false, group = false, window = false, confirm = false }: PageProps) {
  return (
    <>
      <main tabIndex={-1} aria-label="Page">
        <input aria-label="Before" />
        <section aria-label="Form">
          <fieldset disabled={group && saving}>
            <input aria-label="Name" disabled={!group && saving} />
            {!gone && <button type="button" disabled={!group && saving}>Save</button>}
          </fieldset>
          <p>Saved forms stay here.</p>
        </section>
        <input aria-label="After" />
      </main>
      {(window || confirm) && (
        <Dialog title="Sure?" onClose={() => {}}><button type="button">Yes</button></Dialog>
      )}
      <KeepFocusPlace />
    </>
  );
}

/** The member presses `name` with the keyboard and the form starts to save. */
async function save(props: PageProps = {}, el: () => HTMLElement = () => button("Save")) {
  const { rerender } = render(<Page {...props} />);
  const show = async (next: PageProps) => {
    rerender(<Page {...props} {...next} />);
    await pass(0);
  };
  act(() => el().focus());
  fireEvent.keyDown(el(), { key: "Enter" });
  await show({ saving: true });
  focusLeaves();
  fireEvent.keyUp(document.body, { key: "Enter" });
  expect(document.body).toHaveFocus();
  return show;
}

describe("the control can be used again", () => {
  it("has the focus back, also at the next save", async () => {
    const show = await save();
    await show({});
    await pass(100);
    expect(button("Save")).toHaveFocus();
    await show({ saving: true });
    focusLeaves();
    await show({});
    await pass(100);
    expect(button("Save")).toHaveFocus();
  });

  it("also when the browser takes the focus away before anything here can see it there", async () => {
    const { rerender } = render(<Page />);
    act(() => button("Save").focus());
    rerender(<Page saving />);
    focusLeaves();
    await pass(0);
    rerender(<Page />);
    await pass(100);
    expect(button("Save")).toHaveFocus();
  });

  it("also in a browser that takes the focus away without telling", async () => {
    const quiet = (e: Event) => e.stopImmediatePropagation();
    window.addEventListener("focusout", quiet, true);
    const show = await save();
    window.removeEventListener("focusout", quiet, true);
    await show({});
    await pass(100);
    expect(button("Save")).toHaveFocus();
  });

  it("also when a whole group was disabled", async () => {
    const show = await save({ group: true });
    await show({});
    await pass(100);
    expect(button("Save")).toHaveFocus();
  });

  it("without scrolling", async () => {
    const show = await save();
    const focus = vi.spyOn(button("Save"), "focus");
    await show({});
    await pass(100);
    expect(focus.mock.calls).toEqual([[{ preventScroll: true }]]);
  });

  it("not before whatever moves the focus itself had its turn, and not after it did", async () => {
    const show = await save();
    await show({});
    await pass(60);
    expect(document.body).toHaveFocus();
    act(() => box("After").focus());
    await pass(100);
    expect(box("After")).toHaveFocus();
  });

  it("not when it is disabled again by then", async () => {
    const show = await save();
    await show({});
    await pass(60);
    await show({ saving: true });
    await pass(100);
    expect(document.body).toHaveFocus();
    await show({});
    await pass(100);
    expect(button("Save")).toHaveFocus();
  });

  it("not once the member has been elsewhere, also when they left that place again", async () => {
    const show = await save();
    act(() => box("After").focus());
    focusLeaves();
    await show({});
    await pass(100);
    expect(document.body).toHaveFocus();
  });

  it("not when the form put the focus on what is around it", async () => {
    const show = await save();
    act(() => screen.getByRole("main").focus());
    await show({});
    await pass(100);
    expect(screen.getByRole("main")).toHaveFocus();
  });

  it("not after ten seconds", async () => {
    const show = await save();
    await pass(10_001);
    await show({});
    await pass(100);
    expect(document.body).toHaveFocus();
    // But Tab goes to it.
    fireEvent.keyDown(document.body, { key: "Tab" });
    expect(document.activeElement?.nextElementSibling).toBe(button("Save"));
  });

  it("not while a window is open", async () => {
    const show = await save();
    await show({ saving: true, window: true });
    act(() => (document.activeElement as HTMLElement).blur());
    await show({ window: true });
    await pass(100);
    expect(button("Save")).not.toHaveFocus();
  });

  it("not on a new page", async () => {
    const show = await save();
    path.now = "/members";
    await show({ saving: true });
    await show({});
    await pass(100);
    expect(document.body).toHaveFocus();
  });

  it.each([
    ["a phone", true],
    ["a computer", false],
  ])("a text field on %s", async (_name, coarse) => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: coarse && query === "(pointer: coarse)" }));
    const show = await save({}, () => box("Name"));
    await show({});
    await pass(100);
    // On a phone the focus would open the keyboard.
    if (coarse) expect(document.body).toHaveFocus();
    else expect(box("Name")).toHaveFocus();
  });
});

describe("who pressed it", () => {
  it("somebody who used the mouse before and now the keyboard", async () => {
    fireEvent.pointerDown(document.body);
    const { rerender } = render(<Page />);
    fireEvent.pointerDown(box("Before"));
    act(() => button("Save").focus());
    fireEvent.keyDown(button("Save"), { key: "Enter" });
    rerender(<Page saving />);
    await pass(0);
    focusLeaves();
    rerender(<Page />);
    await pass(100);
    expect(button("Save")).toHaveFocus();
  });

  it("a mouse or a finger: nothing changes", async () => {
    const { rerender } = render(<Page />);
    fireEvent.pointerDown(button("Save"));
    act(() => button("Save").focus());
    fireEvent.click(button("Save"), { detail: 1 });
    rerender(<Page saving />);
    await pass(0);
    focusLeaves();
    rerender(<Page />);
    await pass(100);
    expect(document.body).toHaveFocus();
  });

  it("a click beside it while it saves: nothing is given back", async () => {
    const show = await save();
    fireEvent.pointerDown(document.body);
    await show({});
    await pass(100);
    expect(document.body).toHaveFocus();
  });

  it("a screen reader, whose press is a bare click, also after the mouse was used", async () => {
    const { rerender } = render(<Page />);
    fireEvent.pointerDown(box("After"));
    act(() => button("Save").focus());
    fireEvent.click(button("Save"), { detail: 0 });
    rerender(<Page saving />);
    await pass(0);
    focusLeaves();
    rerender(<Page />);
    await pass(100);
    expect(button("Save")).toHaveFocus();
  });

  it("a held Enter doesn't press the button that got the focus back, the next press does", async () => {
    const show = await save();
    await show({});
    await pass(100);
    expect(fireEvent.keyDown(button("Save"), { key: "Enter", repeat: true })).toBe(false);
    expect(fireEvent.keyDown(button("Save"), { key: "a", repeat: true })).toBe(true);
    fireEvent.keyUp(button("Save"), { key: "Enter" });
    expect(fireEvent.keyDown(button("Save"), { key: "Enter", repeat: true })).toBe(true);
  });
});

describe("Tab goes on from where the control was", () => {
  /** Where a browser starts from: the element before it, and the one around it. */
  const start = () => {
    fireEvent.keyDown(document.body, { key: "Tab" });
    const at = document.activeElement as HTMLElement;
    return { at, next: at.nextElementSibling, around: at.parentElement };
  };

  it("while it stays disabled, and leaves nothing behind", async () => {
    await save();
    const { at, next } = start();
    expect(at).not.toBe(document.body);
    expect(next).toBe(button("Save"));
    await pass(0);
    expect(at.isConnected).toBe(false);
  });

  it("once: where nothing comes after it, the next Tab is the browser's own", async () => {
    await save();
    start();
    await pass(0);
    focusLeaves();
    expect(start().at).toBe(document.body);
  });

  it("when it is gone: the nearest that is left of what was around it", async () => {
    const show = await save();
    await show({ gone: true });
    const { at, around } = start();
    expect(around).toBe(screen.getByRole("group"));
    expect(around?.firstElementChild).toBe(at);
  });

  it("not once the member has been elsewhere, and not for another key", async () => {
    await save();
    fireEvent.keyDown(document.body, { key: "ArrowDown" });
    expect(document.body).toHaveFocus();
    act(() => box("After").focus());
    focusLeaves();
    expect(start().at).toBe(document.body);
  });

  it.each([
    ["Tab goes on from there", true],
    ["it gets the focus once it is enabled", false],
  ])("when a window closes and the button that opened it is disabled by then: %s", async (_name, tab) => {
    const { rerender } = render(<Page />);
    act(() => button("Save").focus());
    rerender(<Page confirm />);
    await pass(0);
    expect(screen.getByRole("dialog").contains(document.activeElement)).toBe(true);
    rerender(<Page saving />);
    focusLeaves();
    await pass(0);
    if (tab) {
      expect(start().next).toBe(button("Save"));
      return;
    }
    rerender(<Page />);
    await pass(100);
    expect(button("Save")).toHaveFocus();
  });
});

it("leaves a control in an open window to the window", async () => {
  const both = (sending: boolean) => (
    <>
      <Dialog title="Report" onClose={() => {}}><button type="button" disabled={sending}>Send</button></Dialog>
      <KeepFocusPlace />
    </>
  );
  const { rerender } = render(both(false));
  act(() => button("Send").focus());
  rerender(both(true));
  await pass(0);
  focusLeaves();
  fireEvent.keyDown(document.body, { key: "Tab" });
  expect(document.querySelector("span[tabindex]")).toBeNull();
});

it("watches only the control that has the focus", async () => {
  const observe = vi.spyOn(MutationObserver.prototype, "observe");
  const disconnect = vi.spyOn(MutationObserver.prototype, "disconnect");
  const { unmount } = render(<Page saving />);
  observe.mockClear();
  disconnect.mockClear();
  act(() => box("Before").focus());
  expect(disconnect).toHaveBeenCalledTimes(1);
  expect(observe.mock.calls.map(([el]) => el)).toEqual([box("Before")]);
  observe.mockClear();
  act(() => keepPlaceOf(button("Save")));
  expect(observe.mock.calls.map(([el, options]) => [(el as Element).tagName, options])).toEqual([
    ["BUTTON", { attributes: true, attributeFilter: ["disabled"] }],
    ["FIELDSET", { attributes: true, attributeFilter: ["disabled"] }],
  ]);
  // Nothing is watched any more once the page is gone.
  const save = button("Save");
  unmount();
  observe.mockClear();
  keepPlaceOf(save);
  expect(observe).not.toHaveBeenCalled();
  observe.mockRestore();
  disconnect.mockRestore();
});
