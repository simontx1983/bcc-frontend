/**
 * A deleted post or comment takes the button that had the focus with it, and
 * the next Tab would start at the top of the page.
 */

/**
 * The elements like `el` around it, the nearest after it first, then those
 * before it. Ask while `el` is still on the page.
 */
export function placesAround(el: HTMLElement | null, selector: string, within: ParentNode = document): HTMLElement[] {
  if (el === null) return [];
  const all = Array.from(within.querySelectorAll<HTMLElement>(selector));
  const at = all.indexOf(el);
  return at < 0 ? [] : [...all.slice(at + 1), ...all.slice(0, at).reverse()];
}

/**
 * Gives the focus to the first of `places` that is still on the page, or to
 * `container` when none is. Only when nothing has it: whoever has gone
 * elsewhere stays there.
 */
export function focusWhatIsLeft(places: readonly HTMLElement[], container: HTMLElement | null | undefined): void {
  if (document.activeElement !== null && document.activeElement !== document.body) return;
  const place = places.find((el) => el.isConnected);
  if (place !== undefined) place.focus();
  else container?.focus({ preventScroll: true });
}
