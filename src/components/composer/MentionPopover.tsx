"use client";

/**
 * MentionPopover — composer @-mention autocomplete dropdown.
 *
 * Anchored under the composer textarea. Driven by the textarea's
 * caret position: when the user types `@<prefix>`, the Composer
 * computes the prefix and feeds it to this popover via the `query`
 * prop. Selection produces the wire-format token (which the Composer
 * splices into the textarea + tracks in its atomic-token range list).
 *
 * Architectural rules honored:
 *   - No business logic. All ranking + privacy filtering is server-
 *     side via `useMentionSearch` → /users/mention-search.
 *   - No raw fetch. Goes through the typed bccFetchAsClient wrapper.
 *   - ARIA combobox primitive — role/aria-expanded/aria-controls/
 *     aria-autocomplete=list/aria-activedescendant + role=listbox +
 *     role=option. Mirrors GlobalSearch.tsx's idiom (V1's reference
 *     combobox in this codebase).
 *   - Keyboard navigation: ↓/↑ cycle, Enter selects, Esc closes. The list
 *     is a short pause behind the typing: until it has caught up, Enter
 *     picks nobody, or it would mention somebody from the text before.
 *     The popover registers a window-level keydown listener while
 *     open so the textarea can keep focus during navigation.
 *   - Outside-click close (hold textarea focus on close — the
 *     Composer keeps owning input).
 *   - Reduced-motion respect: no animated transitions on the
 *     dropdown (nothing animated by default; we don't add any).
 *
 * V1d shape decisions:
 *   - 8 candidate cap mirrors the server.
 *   - Empty query → no fetch, no dropdown (avoids "type @ to see
 *     everyone" enumeration UX). The Composer should keep the
 *     popover closed until query.length >= 1.
 *   - Avatars ride client-side; fallback emits an empty <img alt="">
 *     on null avatar URL (decorative).
 */

import { useEffect, useState } from "react";

import { Avatar } from "@/components/identity/Avatar";
import { useMentionSearch } from "@/hooks/useMentionSearch";
import type { MentionSearchCandidate } from "@/lib/api/types";

export interface MentionPopoverProps {
  /** Active prefix typed after `@`. Empty string = popover hidden. */
  query: string;
  /** Whether the popover is currently visible (Composer-controlled). */
  open: boolean;
  /** Fires when a candidate is picked (click or Enter). */
  onSelect: (candidate: MentionSearchCandidate) => void;
  /** Fires on Escape, outside-click, or empty-result dismiss. */
  onClose: () => void;
  /**
   * Element the dropdown should consider "inside" for outside-click
   * detection. Typically the composer surface — clicking the textarea
   * to keep typing must NOT close the popover.
   */
  anchorRef: React.RefObject<HTMLElement | null>;
  /**
   * DOM id stamped on the listbox element. Composer pairs this with
   * `aria-controls` on the textarea so the ARIA combobox relationship
   * resolves correctly for screen readers.
   */
  listboxId: string;
  /**
   * Reports the active option's DOM id (or null) so the Composer can
   * mirror it as `aria-activedescendant` on the textarea — the
   * canonical ARIA combobox primitive for "this is the focused row
   * inside the listbox while focus stays on the input."
   */
  onActiveOptionChange?: (optionId: string | null) => void;
}

/**
 * False when the name is only the handle: the server sends "@handle" for a
 * member who hides the name. The row then shows the handle once.
 */
function hasOwnName({ display_name, handle }: MentionSearchCandidate): boolean {
  const name = display_name.trim().replace(/^@/, "");
  return name !== "" && name !== handle;
}

export function MentionPopover({
  query,
  open,
  onSelect,
  onClose,
  anchorRef,
  listboxId,
  onActiveOptionChange,
}: MentionPopoverProps) {
  const [activeIndex, setActiveIndex] = useState<number>(0);

  const search = useMentionSearch({ query, enabled: open });
  const items: MentionSearchCandidate[] = search.data ?? [];
  const { isCurrent } = search;

  // Mirror the active option's id back to the parent so the textarea
  // can stamp `aria-activedescendant`. Empty / loading / error → null.
  useEffect(() => {
    if (onActiveOptionChange === undefined) return;
    if (!open || items.length === 0) {
      onActiveOptionChange(null);
      return;
    }
    const target = items[activeIndex];
    if (target === undefined) {
      onActiveOptionChange(null);
      return;
    }
    onActiveOptionChange(`${listboxId}-opt-${target.user_id}`);
  }, [open, items, activeIndex, listboxId, onActiveOptionChange]);

  // Reset the active index whenever the result list shifts so an
  // out-of-bounds index never renders an invisible focus state.
  // Default to 0 (first row) so Enter is meaningful immediately. A list that
  // has caught up with the typing is a new list, even at the same length.
  useEffect(() => {
    setActiveIndex(0);
  }, [items.length, query, isCurrent]);

  // Window-level keyboard handler. Capture-phase so we beat the
  // textarea's default behavior on the navigation keys.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "ArrowDown") {
        if (items.length === 0) return;
        event.preventDefault();
        setActiveIndex((prev) => (prev + 1) % items.length);
        return;
      }
      if (event.key === "ArrowUp") {
        if (items.length === 0) return;
        event.preventDefault();
        setActiveIndex((prev) =>
          prev <= 0 ? items.length - 1 : prev - 1
        );
        return;
      }
      if (event.key === "Enter") {
        if (items.length === 0) return;
        const target = items[activeIndex];
        if (target === undefined) return;
        event.preventDefault();
        if (!isCurrent) return;
        onSelect(target);
        return;
      }
      if (event.key === "Escape") {
        // H3: Esc closes the LIST only. This listener runs in the capture
        // phase on window, ahead of the Dialog's and the composer's own
        // Escape handlers (both bubble-phase on window); stopping here
        // keeps one Esc from also closing the New Post dialog.
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, items, isCurrent, activeIndex, onSelect, onClose]);

  // Outside-click close. The anchor element (composer surface)
  // counts as "inside" so clicking back into the textarea preserves
  // the popover. Clicking outside the composer entirely closes.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const anchor = anchorRef.current;
      if (anchor === null) return;
      if (!(event.target instanceof Node)) return;
      if (anchor.contains(event.target)) return;
      onClose();
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [open, onClose, anchorRef]);

  if (!open) return null;

  const isEmpty =
    !search.isLoading && !search.isError && items.length === 0 && query !== "";

  return (
    <div
      role="listbox"
      id={listboxId}
      aria-label="Mention suggestions"
      className="flex flex-col overflow-hidden rounded-bcc-lg border border-bcc-border bg-bcc-surface-raised"
    >
      {search.isLoading && (
        <p className="bcc-mono px-3 py-3 text-[11px] text-bcc-text-secondary">
          Searching…
        </p>
      )}
      {search.isError && (
        <p className="bcc-mono px-3 py-3 text-[11px] text-bcc-text-error">
          Couldn&apos;t load suggestions. Try again.
        </p>
      )}
      {isEmpty && (
        <p className="bcc-mono px-3 py-3 text-[11px] text-bcc-text-secondary">
          No matches for &ldquo;{query}&rdquo;.
        </p>
      )}
      {items.length > 0 && (
        <ul className="flex flex-col" aria-label="People">
          {items.map((c, idx) => {
            const isActive = idx === activeIndex;
            return (
              <li key={c.user_id} role="presentation">
                <button
                  type="button"
                  role="option"
                  id={`${listboxId}-opt-${c.user_id}`}
                  aria-selected={isActive}
                  onClick={() => onSelect(c)}
                  // Hover tracks active index — same pattern as GlobalSearch,
                  // keeps mouse and keyboard navigation coherent.
                  onMouseEnter={() => setActiveIndex(idx)}
                  // No transition on the active-state toggle — the popover
                  // is "temporary expressive enhancement" per the same
                  // product call as the GIF picker; animated row highlight
                  // would fight reduced-motion users. The focus ring is
                  // inset (UI audit B-15): the rows are stacked edge to
                  // edge, so the global ring's 2px offset would draw over
                  // the neighbouring rows.
                  className={`flex min-h-[44px] w-full items-center gap-2 px-3 py-2 text-left focus-visible:outline-offset-[-2px] ${
                    isActive ? "bg-blueprint/10" : "hover:bg-blueprint/5"
                  }`}
                >
                  {/*
                    Sprint 1 Identity Grammar — adopting the shared
                    Avatar at xs (20px) here would be too tight in a
                    24px-tall row; xs is for reaction stacks. Using
                    sm (28px) with initials fallback gives the popover
                    a faces-first feel; previously only candidates with
                    avatars rendered a chip, which silently hid identity.
                  */}
                  {/* Hidden from screen readers: the picture's description is the name, which the row says already. */}
                  <span aria-hidden className="inline-flex shrink-0">
                    <Avatar
                      avatarUrl={c.avatar_url === "" ? null : c.avatar_url}
                      handle={c.handle}
                      displayName={c.display_name}
                      size="xs"
                      variant="rounded"
                    />
                  </span>
                  <span className="flex flex-col">
                    {hasOwnName(c) && (
                      <span className="text-[12px] text-bcc-text">
                        {c.display_name}
                      </span>
                    )}
                    <span
                      className={
                        hasOwnName(c)
                          ? "bcc-mono text-[10px] tracking-[0.06em] text-bcc-text-secondary"
                          : "text-[12px] text-bcc-text"
                      }
                    >
                      @{c.handle}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}