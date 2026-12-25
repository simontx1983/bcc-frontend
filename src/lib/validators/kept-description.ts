/**
 * An operator's unsaved description, kept in this browser tab while they
 * look at another page. The box used to forget it.
 *
 * sessionStorage, not localStorage: the text is unpublished and should not
 * outlive the tab. Kept per viewer (`lib/auth/viewer-scope`) and cleared at
 * sign-out (`lib/auth/viewer-storage`). Unknown and anonymous scopes neither
 * read nor write. Storage errors are swallowed: the worst case is that
 * nothing is kept.
 */

import { ANON_SCOPE, scopedKey, type ViewerScope } from "@/lib/auth/viewer-scope";

export const DESCRIPTION_DRAFT_KEY = "bcc.validator.description";

function keyFor(scope: ViewerScope): string | null {
  return scope === ANON_SCOPE ? null : scopedKey(DESCRIPTION_DRAFT_KEY, scope);
}

/** What was kept; null when nothing was. An empty text is an edit too. */
export function readKeptDescription(scope: ViewerScope): string | null {
  const key = keyFor(scope);
  if (key === null) return null;
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Replaces what is kept; null forgets it. */
export function keepDescription(scope: ViewerScope, text: string | null): void {
  const key = keyFor(scope);
  if (key === null) return;
  try {
    if (text === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, text);
  } catch {
    // Not kept. The text is still on the page.
  }
}
