"use client";

/**
 * useMenuButton — the WAI-ARIA menu-button keyboard and focus contract,
 * kept in one place for every menu button: ActionMenu (a labelled trigger
 * with groups) and PostOverflowMenu (the feed's "⋯"). Each component keeps
 * its own markup; this hook owns only the open state, the refs and the
 * handlers it wires onto that markup.
 *
 * ## Keyboard contract (APG menu button)
 *
 *   Trigger  Enter / Space / ArrowDown → open, focus FIRST item
 *            ArrowUp                   → open, focus LAST item
 *            click / tap               → open, focus first item
 *            a held Enter / Space      → nothing after the first press, here
 *                                          and on an item: the key may still
 *                                          be down from what came before
 *   Menu     ArrowDown / ArrowUp       → move, wrapping
 *            Home / End                → first / last
 *            Escape                    → close, focus returns to trigger;
 *                                          the key goes no further, so a
 *                                          dialog around the menu stays open
 *                                          (the innermost thing closes first)
 *            Tab                       → close (focus proceeds naturally)
 *            a printable character     → typeahead: the next enabled item
 *                                          whose label starts with it,
 *                                          wrapping. Keys typed within
 *                                          TYPEAHEAD_RESET_MS build a prefix
 *                                          ("re" → "Remove…"), and repeating
 *                                          one letter cycles its matches.
 *                                          Space keeps activating the item;
 *                                          Ctrl/Alt/Meta chords are ignored.
 *            outside press             → close
 *
 * Typeahead reads each item's text from the DOM (the refs it already holds),
 * so every menu on this hook gets it without passing labels in.
 *
 * Disabled items (`isDisabled`) are skipped by arrow navigation rather than
 * focused and then refused, so a keyboard user never lands somewhere inert.
 * A menu that wants an inert item reachable (ARIA allows a focusable
 * aria-disabled item) simply doesn't report it as disabled. Moving the
 * pointer over an enabled item makes it the active one. Items may be any
 * element (a <button>, or a <span role="menuitem">).
 *
 * Choosing an item goes through `closeThen`: the menu closes first, then
 * the action runs. Focus goes back to the trigger only when asked
 * (`returnFocus`), e.g. before opening a dialog, which then restores focus
 * to the trigger when it closes; otherwise the action owns focus.
 */

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";

export interface UseMenuButtonOptions {
  /** How many items the menu renders, in DOM order. */
  itemCount: number;
  /** Whether the item at this index is disabled (skipped by the keys). */
  isDisabled?: (index: number) => boolean;
  /** A disabled trigger opens nothing. */
  disabled?: boolean;
}

export interface MenuButton {
  /** For the menu's `id` and the trigger's `aria-controls`. */
  menuId: string;
  open: boolean;
  /** The item that holds the roving tabindex (0); the rest get -1. */
  activeIndex: number;
  triggerRef: RefObject<HTMLButtonElement | null>;
  menuRef: RefObject<HTMLDivElement | null>;
  /** A ref callback for the item at `index`. */
  itemRef: (index: number) => (el: HTMLElement | null) => void;
  /** The trigger's click: open at the first item, or close. */
  toggle: () => void;
  close: (returnFocus: boolean) => void;
  onTriggerKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => void;
  onMenuKeyDown: (e: KeyboardEvent<HTMLElement>) => void;
  /** The item's pointer-enter: make it active, unless it is disabled. */
  hover: (index: number) => void;
  /** Close the menu, then run the chosen item's action. */
  closeThen: (action: () => void, options?: { returnFocus?: boolean }) => void;
}

/** How long typed characters keep building one typeahead prefix. */
export const TYPEAHEAD_RESET_MS = 1000;

/** Enter or Space sent again because the key is still down. */
function isHeldPress(e: KeyboardEvent): boolean {
  return e.repeat && (e.key === "Enter" || e.key === " ");
}

export function useMenuButton({
  itemCount,
  isDisabled,
  disabled = false,
}: UseMenuButtonOptions): MenuButton {
  const menuId = useId();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<(HTMLElement | null)[]>([]);
  const typed = useRef<{ prefix: string; timer: ReturnType<typeof setTimeout> | undefined }>({
    prefix: "",
    timer: undefined,
  });

  const enabledIndexes: number[] = [];
  for (let i = 0; i < itemCount; i += 1) {
    if (isDisabled?.(i) !== true) enabledIndexes.push(i);
  }

  const close = useCallback((returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }, []);

  function openAt(where: "first" | "last") {
    if (disabled || enabledIndexes.length === 0) return;
    const next =
      where === "first" ? enabledIndexes[0] : enabledIndexes[enabledIndexes.length - 1];
    setActiveIndex(next ?? 0);
    setOpen(true);
  }

  // Move DOM focus to the active item whenever it changes while open.
  useEffect(() => {
    if (!open) return;
    itemRefs.current[activeIndex]?.focus();
  }, [open, activeIndex]);

  // Outside press. Pointerdown rather than click so a press that starts
  // outside cannot select an item that moves under the cursor.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (menuRef.current?.contains(t) === true) return;
      if (triggerRef.current?.contains(t) === true) return;
      close(false);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [open, close]);

  // An open menu whose items all became disabled (a save started) has
  // nothing left to operate on.
  useEffect(() => {
    if (open && enabledIndexes.length === 0) close(true);
  }, [open, enabledIndexes.length, close]);

  // A closed menu starts its next typeahead from scratch; nothing outlives it.
  useEffect(() => {
    const t = typed.current;
    if (!open) {
      clearTimeout(t.timer);
      t.prefix = "";
    }
    return () => clearTimeout(t.timer);
  }, [open]);

  function typeahead(char: string) {
    const t = typed.current;
    clearTimeout(t.timer);
    t.prefix += char.toLowerCase();
    t.timer = setTimeout(() => {
      t.prefix = "";
    }, TYPEAHEAD_RESET_MS);

    // "rr" cycles the R items; "re" narrows to the items starting "re".
    const first = t.prefix[0] ?? "";
    const search = [...t.prefix].every((c) => c === first) ? first : t.prefix;
    const n = enabledIndexes.length;
    if (n === 0 || search === "") return;
    // A single letter moves PAST the active item (to cycle); a longer
    // prefix may stay on it while it still matches.
    const pos = enabledIndexes.indexOf(activeIndex);
    const start = pos === -1 ? 0 : pos + (search.length === 1 ? 1 : 0);
    for (let k = 0; k < n; k += 1) {
      const index = enabledIndexes[(start + k) % n] ?? 0;
      const label = (itemRefs.current[index]?.textContent ?? "").trim().toLowerCase();
      if (label.startsWith(search)) {
        setActiveIndex(index);
        return;
      }
    }
  }

  function step(delta: number) {
    if (enabledIndexes.length === 0) return;
    const pos = enabledIndexes.indexOf(activeIndex);
    const nextPos =
      pos === -1 ? 0 : (pos + delta + enabledIndexes.length) % enabledIndexes.length;
    setActiveIndex(enabledIndexes[nextPos] ?? 0);
  }

  function onTriggerKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    if (isHeldPress(e)) {
      e.preventDefault();
    } else if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openAt("first");
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      openAt("last");
    }
  }

  function onMenuKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (isHeldPress(e)) {
      e.preventDefault();
      return;
    }
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        step(1);
        break;
      case "ArrowUp":
        e.preventDefault();
        step(-1);
        break;
      case "Home":
        e.preventDefault();
        setActiveIndex(enabledIndexes[0] ?? 0);
        break;
      case "End":
        e.preventDefault();
        setActiveIndex(enabledIndexes[enabledIndexes.length - 1] ?? 0);
        break;
      case "Escape":
        e.preventDefault();
        // The open menu handled it: a dialog or drawer around the menu
        // must not close on the same key (they listen on window).
        e.stopPropagation();
        close(true);
        break;
      case "Tab":
        // Let focus proceed; just don't leave an orphaned open menu.
        close(false);
        break;
      default:
        // One printable character, no chord. Not stopped: like every key
        // but Escape, it still reaches listeners on window.
        if (e.key.length === 1 && e.key !== " " && !e.ctrlKey && !e.altKey && !e.metaKey) {
          e.preventDefault();
          typeahead(e.key);
        }
        break;
    }
  }

  function closeThen(action: () => void, options: { returnFocus?: boolean } = {}) {
    // Close BEFORE the action runs, so a file picker, a panel or a dialog
    // never opens behind a menu that is still painted.
    //
    // `flushSync` is load-bearing, not defensive. A bare `setOpen(false)`
    // is batched, so the action ran while the menu was still mounted: the
    // file dialog opened over an open menu, and a confirmation dialog took
    // focus with the menu still behind it. Flushing commits the close first
    // while staying inside the same user gesture, which a file input's
    // `.click()` requires.
    flushSync(() => setOpen(false));
    if (options.returnFocus === true) triggerRef.current?.focus();
    action();
  }

  return {
    menuId,
    open,
    activeIndex,
    triggerRef,
    menuRef,
    itemRef: (index) => (el) => {
      itemRefs.current[index] = el;
    },
    toggle: () => (open ? close(false) : openAt("first")),
    close,
    onTriggerKeyDown,
    onMenuKeyDown,
    hover: (index) => {
      if (isDisabled?.(index) !== true) setActiveIndex(index);
    },
    closeThen,
  };
}
