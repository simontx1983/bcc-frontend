/**
 * Unsaved Edit About changes, kept in this browser tab while the member
 * looks at another page.
 *
 * The page has links that lead away (reconnect X, add a community, see all
 * reviews), and following one used to drop what was typed. sessionStorage,
 * not localStorage: the text is unpublished and should not outlive the tab.
 * It survives the full page load of a sign-in with X or GitHub.
 *
 * Kept per viewer (`lib/auth/viewer-scope`) and cleared at sign-out
 * (`lib/auth/viewer-storage`). Unknown and anonymous scopes neither read nor
 * write. Storage errors are swallowed: the worst case is that nothing is kept.
 */

import { ANON_SCOPE, scopedKey, type ViewerScope } from "@/lib/auth/viewer-scope";
import type { SectionPrefKey } from "@/lib/profile/profile-sections";

export const ABOUT_EDITS_KEY = "bcc.about.edits";

/** Only what the member changed. */
export interface AboutEdits {
  overrides: Partial<Record<SectionPrefKey, boolean>>;
  /** null = untouched. */
  bioDraft: string | null;
}

export const NO_ABOUT_EDITS: AboutEdits = { overrides: {}, bioDraft: null };

export const hasAboutEdits = (edits: AboutEdits) =>
  edits.bioDraft !== null || Object.keys(edits.overrides).length > 0;

/** The switches the form has. A key from an older version is not taken back. */
const SWITCHES: Record<SectionPrefKey, true> = {
  show_about_on_profile: true,
  show_verifications_on_profile: true,
  show_groups_on_profile: true,
  show_operator_on_profile: true,
  show_blogs_on_profile: true,
  show_reviews_on_profile: true,
  show_disputes_on_profile: true,
};

function keyFor(scope: ViewerScope): string | null {
  return scope === ANON_SCOPE ? null : scopedKey(ABOUT_EDITS_KEY, scope);
}

/** What was kept, or null when there is nothing usable. */
export function readAboutEdits(scope: ViewerScope): AboutEdits | null {
  const key = keyFor(scope);
  if (key === null) return null;
  try {
    const raw: unknown = JSON.parse(window.sessionStorage.getItem(key) ?? "null");
    if (typeof raw !== "object" || raw === null) return null;
    const { overrides, bioDraft } = raw as { overrides?: unknown; bioDraft?: unknown };
    const edits: AboutEdits = { overrides: {}, bioDraft: typeof bioDraft === "string" ? bioDraft : null };
    for (const [name, value] of Object.entries(overrides ?? {})) {
      if (name in SWITCHES && typeof value === "boolean") edits.overrides[name as SectionPrefKey] = value;
    }
    return hasAboutEdits(edits) ? edits : null;
  } catch {
    return null;
  }
}

/** Replaces what is kept; without any edit, nothing is kept. */
export function keepAboutEdits(scope: ViewerScope, edits: AboutEdits): void {
  const key = keyFor(scope);
  if (key === null) return;
  try {
    if (hasAboutEdits(edits)) window.sessionStorage.setItem(key, JSON.stringify(edits));
    else window.sessionStorage.removeItem(key);
  } catch {
    // Not kept. The edits are still on the page.
  }
}
