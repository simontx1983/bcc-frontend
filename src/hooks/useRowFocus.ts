import { useCallback, useEffect, useRef } from "react";

/**
 * Keeps a keyboard user's place in a list whose rows leave when their button
 * has done its work (approve, deny, revoke).
 *
 * The row goes on the re-read, some time after the press, and its button takes
 * the focus with it. The focus then goes to the row now in its place, or to
 * the heading when the list is empty. To the row and not to its button: a
 * second press of Enter must not decide about the next person.
 *
 * Only when the focus was really lost: whoever has gone elsewhere stays there.
 *
 * Call `pressed(id)` when the button is pressed. Put `listRef` on the element
 * that holds the rows (each an `<li tabIndex={-1}>`) and `headingRef` on the
 * heading, with `tabIndex={-1}`.
 */
export function useRowFocus<H extends HTMLElement, Id extends string | number = number>(ids: readonly Id[]) {
  const listRef = useRef<HTMLUListElement>(null);
  const headingRef = useRef<H>(null);
  const acted = useRef<{ id: Id; before: readonly Id[] } | null>(null);

  const latest = useRef(ids);
  latest.current = ids;

  const pressed = useCallback((id: Id) => {
    acted.current = { id, before: latest.current.slice(0, latest.current.indexOf(id)) };
  }, []);

  const key = ids.join(",");
  useEffect(() => {
    const row = acted.current;
    if (row === null || latest.current.includes(row.id)) return;
    acted.current = null;
    if (document.activeElement !== null && document.activeElement !== document.body) return;
    const rows = listRef.current?.children;
    // Counted now: a row above it may have left since the press.
    const index = row.before.filter((id) => latest.current.includes(id)).length;
    const target = rows?.[Math.min(index, rows.length - 1)] ?? headingRef.current;
    if (target instanceof HTMLElement) target.focus({ preventScroll: true });
  }, [key]);

  return { listRef, headingRef, pressed };
}
