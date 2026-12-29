/**
 * useMenuButton's own contract, for what no current consumer can reach
 * through the DOM: a disabled <button> receives no pointer events, but a
 * future menu with aria-disabled items would, and the pointer must still
 * never make an inert item the active one (it would take the tab stop).
 */

import { act, renderHook } from "@testing-library/react";
import type { KeyboardEvent } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TYPEAHEAD_RESET_MS, useMenuButton } from "@/hooks/useMenuButton";

describe("useMenuButton hover", () => {
  it("makes an enabled item active, and leaves a disabled one alone", () => {
    const { result } = renderHook(() => useMenuButton({ itemCount: 3, isDisabled: (i) => i === 1 }));
    expect(result.current.activeIndex).toBe(0);
    act(() => result.current.hover(1));
    expect(result.current.activeIndex).toBe(0);
    act(() => result.current.hover(2));
    expect(result.current.activeIndex).toBe(2);
  });
});

describe("useMenuButton held keys", () => {
  const key = (name: string, repeat: boolean) => ({ key: name, repeat, preventDefault: vi.fn(), stopPropagation: vi.fn() });
  type Trigger = KeyboardEvent<HTMLButtonElement>;

  it.each(["Enter", " "])("%j held since before the trigger had the focus opens nothing; a new press does", (name) => {
    const { result } = renderHook(() => useMenuButton({ itemCount: 2 }));
    const held = key(name, true);
    act(() => result.current.onTriggerKeyDown(held as unknown as Trigger));
    expect(result.current.open).toBe(false);
    // Or the browser would click the button.
    expect(held.preventDefault).toHaveBeenCalled();
    act(() => result.current.onTriggerKeyDown(key(name, false) as unknown as Trigger));
    expect(result.current.open).toBe(true);
  });

  it.each(["Enter", " "])("%j still held once the menu is open presses no item; a new press does", (name) => {
    const { result } = renderHook(() => useMenuButton({ itemCount: 2 }));
    act(() => result.current.toggle());
    const held = key(name, true);
    act(() => result.current.onMenuKeyDown(held as unknown as KeyboardEvent<HTMLElement>));
    expect(held.preventDefault).toHaveBeenCalled();
    expect(result.current.open).toBe(true);
    const fresh = key(name, false);
    act(() => result.current.onMenuKeyDown(fresh as unknown as KeyboardEvent<HTMLElement>));
    expect(fresh.preventDefault).not.toHaveBeenCalled();
  });

  it("held arrow keys still open the menu and move in it", () => {
    const { result } = renderHook(() => useMenuButton({ itemCount: 3 }));
    act(() => result.current.onTriggerKeyDown(key("ArrowDown", true) as unknown as Trigger));
    expect(result.current.open).toBe(true);
    act(() => result.current.onMenuKeyDown(key("ArrowDown", true) as unknown as KeyboardEvent<HTMLElement>));
    expect(result.current.activeIndex).toBe(1);
  });
});

describe("useMenuButton typeahead", () => {
  afterEach(() => vi.useRealTimers());

  /** An open menu over these labels; `disabledAt` items are reported disabled. */
  function menu(labels: string[], disabledAt: number[] = []) {
    const hook = renderHook(() =>
      useMenuButton({ itemCount: labels.length, isDisabled: (i) => disabledAt.includes(i) }),
    );
    labels.forEach((label, i) => {
      const el = document.createElement("button");
      el.textContent = `  ${label}  `;
      hook.result.current.itemRef(i)(el);
    });
    act(() => hook.result.current.toggle());
    expect(hook.result.current.open).toBe(true);
    return hook;
  }

  function press(hook: ReturnType<typeof menu>, key: string, chord: Partial<Record<"ctrlKey" | "altKey" | "metaKey", boolean>> = {}) {
    const e = { key, ctrlKey: false, altKey: false, metaKey: false, ...chord, preventDefault: vi.fn(), stopPropagation: vi.fn() };
    act(() => hook.result.current.onMenuKeyDown(e as unknown as KeyboardEvent<HTMLElement>));
    return e;
  }

  it("a letter moves to the next enabled item starting with it, wrapping; repeating it cycles", () => {
    vi.useFakeTimers();
    const hook = menu(["Remove photo", "Reposition photo", "Rename (soon)", "Change photo"], [2]);
    expect(hook.result.current.activeIndex).toBe(0);
    press(hook, "r");
    expect(hook.result.current.activeIndex).toBe(1);
    // "rr" cycles the R items: past the disabled Rename, around to Remove.
    press(hook, "r");
    expect(hook.result.current.activeIndex).toBe(0);
    // Once the prefix has lapsed, an upper-case letter matches too.
    act(() => vi.advanceTimersByTime(TYPEAHEAD_RESET_MS));
    press(hook, "C");
    expect(hook.result.current.activeIndex).toBe(3);
  });

  it("letters typed in quick succession narrow by prefix", () => {
    const hook = menu(["Report", "Remove", "Reposition"]);
    press(hook, "r");
    expect(hook.result.current.activeIndex).toBe(1); // past Report, to Remove
    press(hook, "e");
    expect(hook.result.current.activeIndex).toBe(1); // "re" still matches Remove: stay
    press(hook, "p");
    expect(hook.result.current.activeIndex).toBe(2); // "rep": Reposition, the next match
  });

  it("the prefix resets after TYPEAHEAD_RESET_MS", () => {
    vi.useFakeTimers();
    const hook = menu(["Change", "Remove", "Report"]);
    press(hook, "r");
    expect(hook.result.current.activeIndex).toBe(1);
    act(() => vi.advanceTimersByTime(TYPEAHEAD_RESET_MS));
    // A fresh "c", not "rc" (which matches nothing).
    press(hook, "c");
    expect(hook.result.current.activeIndex).toBe(0);
  });

  it("a disabled item is never a typeahead target", () => {
    const hook = menu(["Change", "Delete"], [1]);
    press(hook, "d");
    expect(hook.result.current.activeIndex).toBe(0);
  });

  it("Space and Ctrl/Alt/Meta chords are not typeahead (Space still activates the item)", () => {
    const hook = menu(["Change", "Remove"]);
    const space = press(hook, " ");
    const ctrl = press(hook, "r", { ctrlKey: true });
    const alt = press(hook, "r", { altKey: true });
    const meta = press(hook, "r", { metaKey: true });
    expect(hook.result.current.activeIndex).toBe(0);
    for (const e of [space, ctrl, alt, meta]) expect(e.preventDefault).not.toHaveBeenCalled();
  });

  it("a consumed letter is not stopped (only Escape is held back from window)", () => {
    const hook = menu(["Change", "Remove"]);
    const e = press(hook, "r");
    expect(e.preventDefault).toHaveBeenCalled();
    expect(e.stopPropagation).not.toHaveBeenCalled();
  });

  it("closing the menu clears the prefix: the next open starts fresh", () => {
    const hook = menu(["Remove", "Change", "Report"]);
    press(hook, "r");
    expect(hook.result.current.activeIndex).toBe(2); // past Remove, to Report
    act(() => hook.result.current.close(false));
    act(() => hook.result.current.toggle());
    expect(hook.result.current.activeIndex).toBe(0);
    // Within the reset window, but a new menu: "c" finds Change; a leftover
    // "rc" would match nothing and stay on Remove.
    press(hook, "c");
    expect(hook.result.current.activeIndex).toBe(1);
  });
});
