/**
 * Which celebrations this member has already been shown on this device.
 *
 * Kept in localStorage because two tabs can both read the same celebration
 * before one of them has told the server. The page's own memory stands in
 * where storage can't be written, so one page never shows it twice.
 *
 * Scoped by viewer and cleared at sign-out (`lib/auth/viewer-storage`).
 */

import { scopedKey, type ViewerScope } from "@/lib/auth/viewer-scope";

export const CELEBRATIONS_SHOWN_KEY = "bcc.celebrations.shown";

/** The server holds one celebration at a time, so a few ids are plenty. */
const KEEP = 5;

const shownOnThisPage = new Map<string, readonly string[]>();

function readShown(key: string): readonly string[] {
  const here = shownOnThisPage.get(key) ?? [];
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(parsed)) return here;
    return [...new Set([...here, ...parsed.filter((x): x is string => typeof x === "string")])];
  } catch {
    return here;
  }
}

export function wasCelebrationShown(scope: ViewerScope, id: string): boolean {
  const key = scopedKey(CELEBRATIONS_SHOWN_KEY, scope);
  return key !== null && readShown(key).includes(id);
}

export function markCelebrationShown(scope: ViewerScope, id: string): void {
  const key = scopedKey(CELEBRATIONS_SHOWN_KEY, scope);
  if (key === null) return;
  const next = [...readShown(key).filter((x) => x !== id), id].slice(-KEEP);
  shownOnThisPage.set(key, next);
  try {
    window.localStorage.setItem(key, JSON.stringify(next));
  } catch {
    // Storage is blocked or full: this page still remembers.
  }
}
