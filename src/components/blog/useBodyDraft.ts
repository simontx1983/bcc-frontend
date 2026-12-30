"use client";

/**
 * The saved draft of a new article's body, in the viewer's own storage.
 *
 * Saved every 5 seconds while the text changes, and once more when the page
 * is hidden or closed, when the editor goes away, and when a post is about to
 * be added to the draft (long-form-handoff). The interval doesn't
 * restart with the typing: a timer that did would save nothing until the
 * writer paused.
 *
 * Only a change since the last save is written, so a second tab that merely
 * has the form open never puts its older text over the newer one.
 *
 * A null key means "nothing to save here": the viewer isn't known yet, or an
 * existing article is being edited. The change from a key to null saves
 * nothing either, because by then nobody can say whose text it is.
 */

import { useCallback, useEffect, useReducer, useRef, useState } from "react";

import { isPrivateRenderBlocked } from "@/lib/auth/session-boundary";
import { SAVE_ARTICLE_DRAFT_EVENT } from "@/lib/blog/long-form-handoff";

export const BODY_DRAFT_SAVE_MS = 5000;

export interface BodyDraft {
  /** When the text was last saved, or null before the first save. */
  savedAt: number | null;
  /** The saved text, or null when there is none. */
  restore: () => string | null;
  /** Forget the draft: the article has been published. */
  clear: () => void;
}

export function useBodyDraft(autosaveKey: string | null, body: string): BodyDraft {
  const [savedAt, setSavedAt] = useState<number | null>(null);
  // "Auto-saved 5s ago" has to go on counting when nothing changes.
  const [, refresh] = useReducer((n: number) => n + 1, 0);

  const keyRef = useRef(autosaveKey);
  keyRef.current = autosaveKey;
  const bodyRef = useRef(body);
  bodyRef.current = body;
  const storedRef = useRef("");

  const save = useCallback(() => {
    const key = keyRef.current;
    const text = bodyRef.current;
    if (key === null || text === storedRef.current) return;
    // Signing out clears the drafts, and may do so just before this editor
    // is taken away. Saving then would put the text back.
    if (isPrivateRenderBlocked()) return;
    try {
      window.localStorage.setItem(key, text);
      storedRef.current = text;
      setSavedAt(Date.now());
    } catch {
      // Storage full or switched off: the writer can still publish.
    }
  }, []);

  useEffect(() => {
    if (autosaveKey === null) return;
    const id = window.setInterval(() => {
      save();
      refresh();
    }, BODY_DRAFT_SAVE_MS);
    return () => window.clearInterval(id);
  }, [autosaveKey, save]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") save();
    };
    window.addEventListener("pagehide", save);
    window.addEventListener(SAVE_ARTICLE_DRAFT_EVENT, save);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pagehide", save);
      window.removeEventListener(SAVE_ARTICLE_DRAFT_EVENT, save);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      save();
    };
  }, [save]);

  const restore = useCallback((): string | null => {
    if (keyRef.current === null) return null;
    try {
      const saved = window.localStorage.getItem(keyRef.current);
      if (saved === null || saved === "") return null;
      storedRef.current = saved;
      // The text is on its way into `body`. A save before it has arrived there
      // would write the empty text over the draft.
      bodyRef.current = saved;
      return saved;
    } catch {
      return null;
    }
  }, []);

  const clear = useCallback(() => {
    // What is on screen counts as saved, so leaving doesn't write it back.
    storedRef.current = bodyRef.current;
    if (keyRef.current === null) return;
    try {
      window.localStorage.removeItem(keyRef.current);
    } catch {
      // Storage switched off: there was no draft to clear.
    }
  }, []);

  return { savedAt, restore, clear };
}
