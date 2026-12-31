"use client";

/**
 * Unsaved changes of a form on the operator's dashboard, also kept in this
 * tab: an operator who opens another page and comes back finds them. The
 * description and the links share this.
 */

import { useEffect, useRef, useState, type RefObject } from "react";

import { useViewerScope } from "@/hooks/useViewerScope";
import { isPrivateRenderBlocked } from "@/lib/auth/session-boundary";
import type { ViewerScope } from "@/lib/auth/viewer-scope";

/** `store` must be a constant. */
export interface KeptDraftStore<T> {
  read: (scope: ViewerScope) => T | null;
  /** null forgets it. */
  keep: (scope: ViewerScope, draft: T | null) => void;
}

export function useKeptDraft<T>(store: KeptDraftStore<T>) {
  const scope = useViewerScope();
  // null = nothing typed: the form shows what the server holds.
  const [draft, setDraft] = useState<T | null>(null);
  const [cameBack, setCameBack] = useState(false);
  const restoredFor = useRef<string | null>(null);
  useEffect(() => {
    const before = restoredFor.current;
    if (scope === null || before === scope) return;
    restoredFor.current = scope;
    const kept = store.read(scope);
    if (kept === null && before === null) return;
    // Another account's text never stays on the page.
    setDraft(kept);
    setCameBack(kept !== null);
  }, [scope, store]);

  return {
    scope,
    draft,
    cameBack,
    /** Every change goes through here, so what is kept is what is in the form. */
    change: (next: T | null) => {
      setDraft(next);
      store.keep(scope, next);
      if (next === null) setCameBack(false);
    },
    /** After a save: the form shows the server's answer. What is kept is the save's own business. */
    drop: () => {
      setDraft(null);
      setCameBack(false);
    },
  };
}

/**
 * Closing or reloading the tab asks first while something is unsaved. While
 * it is being saved it still counts as unsaved.
 */
export function useClosingAsks(dirty: boolean): void {
  useEffect(() => {
    if (!dirty) return;
    const ask = (event: BeforeUnloadEvent) => {
      // The session ended, perhaps in another tab: the kept text is cleared
      // and this page reloads before the form is taken away. Nothing to ask.
      if (isPrivateRenderBlocked()) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [dirty]);
}

/**
 * Save disables itself, which drops a keyboard user's focus: put them back in
 * `box` once the answer is there. Set the returned ref when Save is pressed
 * without a pointer.
 */
export function useFocusAfterSave(
  status: "idle" | "pending" | "success" | "error",
  form: RefObject<HTMLElement | null>,
  box: RefObject<HTMLElement | null>,
): RefObject<boolean> {
  const byKeyboard = useRef(false);
  useEffect(() => {
    // Keyed on the status: a quick answer may never be drawn as pending.
    if ((status !== "success" && status !== "error") || !byKeyboard.current) return;
    byKeyboard.current = false;
    const at = document.activeElement;
    if (at === null || at === document.body || form.current?.contains(at) === true) box.current?.focus();
  }, [status, form, box]);
  return byKeyboard;
}
