import type { KeyboardEvent } from "react";

/**
 * For a one-line field that sits inside a form but isn't the last word on it:
 * a search, a title, one source of several. Enter in such a field makes the
 * browser submit the whole form, so the post or article went out half done.
 * Only the form's own button sends.
 */
export function enterSendsNothing(event: KeyboardEvent<HTMLInputElement>): void {
  if (event.key === "Enter") event.preventDefault();
}
