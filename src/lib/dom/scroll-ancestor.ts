/**
 * The element that scrolls `el`. In the app that is the middle column
 * (`.bcc-col-center`), not the window: `.bcc-body` hides its overflow.
 *
 * Stops before body, as PostBackButton does (see its doc comment): body has
 * `overflow: auto` set for CSS-propagation reasons on the mobile bare
 * shells, but body.scrollTop never actually reflects viewport scroll, so it
 * has to be excluded explicitly rather than trusted as a hit.
 */
export function findScrollAncestor(el: HTMLElement | null): HTMLElement | Window {
  let parent = el?.parentElement ?? null;
  while (parent !== null && parent !== document.body) {
    const overflowY = getComputedStyle(parent).overflowY;
    if (overflowY === "auto" || overflowY === "scroll") return parent;
    parent = parent.parentElement;
  }
  return window;
}

export function readScrollTop(scroller: HTMLElement | Window): number {
  return scroller === window ? window.scrollY : (scroller as HTMLElement).scrollTop;
}

/**
 * Moves at once. "auto" would follow the page's own `scroll-behavior: smooth`,
 * so the window would only start to glide, and whoever reads a position right
 * after this would still get the old one.
 */
export function setScrollTop(scroller: HTMLElement | Window, top: number): void {
  if (scroller === window) window.scrollTo({ top, behavior: "instant" });
  else (scroller as HTMLElement).scrollTop = top;
}

/** How many px of content are still below the visible part. */
export function distanceToBottom(scroller: HTMLElement | Window): number {
  if (scroller === window) {
    return document.documentElement.scrollHeight - (window.scrollY + window.innerHeight);
  }
  const el = scroller as HTMLElement;
  return el.scrollHeight - (el.scrollTop + el.clientHeight);
}
