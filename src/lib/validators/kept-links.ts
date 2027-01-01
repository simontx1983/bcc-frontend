/**
 * An operator's unsaved links, kept in this browser tab like their unsaved
 * description (`kept-description`): sessionStorage, per viewer, cleared at
 * sign-out (`lib/auth/viewer-storage`). Unknown and anonymous scopes neither
 * read nor write. Storage errors are swallowed: the worst case is that
 * nothing is kept.
 */

import { ANON_SCOPE, scopedKey, type ViewerScope } from "@/lib/auth/viewer-scope";
import type { OperatorLink } from "@/lib/api/types";
import { OPERATOR_LINKS, type OperatorLinkValues } from "@/lib/validators/operator-links";

export const LINKS_DRAFT_KEY = "bcc.validator.links";

/** Only the boxes that were changed. Their own links are one list: all of them, or none. */
export type OperatorLinksDraft = Partial<OperatorLinkValues>;

function keyFor(scope: ViewerScope): string | null {
  return scope === ANON_SCOPE ? null : scopedKey(LINKS_DRAFT_KEY, scope);
}

const isOwnLink = (row: unknown): row is OperatorLink =>
  typeof row === "object" &&
  row !== null &&
  typeof (row as Partial<OperatorLink>).label === "string" &&
  typeof (row as Partial<OperatorLink>).url === "string";

/** What was kept; null when nothing usable was. An emptied box is a change too. */
export function readKeptLinks(scope: ViewerScope): OperatorLinksDraft | null {
  const key = keyFor(scope);
  if (key === null) return null;
  try {
    const raw: unknown = JSON.parse(window.sessionStorage.getItem(key) ?? "null");
    if (typeof raw !== "object" || raw === null) return null;
    const draft: OperatorLinksDraft = {};
    for (const { field } of OPERATOR_LINKS) {
      const value = (raw as Record<string, unknown>)[field];
      if (typeof value === "string") draft[field] = value;
    }
    const { links } = raw as { links?: unknown };
    if (Array.isArray(links) && links.every(isOwnLink)) {
      draft.links = links.map(({ label, url }) => ({ label, url }));
    }
    return Object.keys(draft).length > 0 ? draft : null;
  } catch {
    return null;
  }
}

/** Replaces what is kept; null forgets it. */
export function keepLinks(scope: ViewerScope, draft: OperatorLinksDraft | null): void {
  const key = keyFor(scope);
  if (key === null) return;
  try {
    if (draft === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // Not kept. The links are still on the page.
  }
}
