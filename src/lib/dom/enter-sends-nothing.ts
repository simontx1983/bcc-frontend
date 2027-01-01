import type { KeyboardEvent } from "react";

/**
 * For an `<input>` inside a form that isn't the last word on it: a search, a
 * title, one source of several, a tick box. Enter there makes the browser
 * submit the whole form, so the post or article went out half done. Only the
 * form's own button sends.
 */
export function enterSendsNothing(event: KeyboardEvent<HTMLInputElement>): void {
  if (event.key === "Enter") event.preventDefault();
}
