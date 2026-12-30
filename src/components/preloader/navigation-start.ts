/**
 * Tells <NavigationProgress> that a page change starts which no link was
 * pressed for: something that calls `router.push` itself, like a feed card.
 * Call it right before the push. Pressed links announce themselves.
 */

const NAVIGATION_START_EVENT = "bcc:navigation-start";

export function announceNavigation(href: string): void {
  window.dispatchEvent(new CustomEvent<string>(NAVIGATION_START_EVENT, { detail: href }));
}

/** Returns the function that stops listening. */
export function onNavigationAnnounced(listener: (href: string) => void): () => void {
  const handle = (event: Event) => listener((event as CustomEvent<string>).detail);
  window.addEventListener(NAVIGATION_START_EVENT, handle);
  return () => window.removeEventListener(NAVIGATION_START_EVENT, handle);
}
