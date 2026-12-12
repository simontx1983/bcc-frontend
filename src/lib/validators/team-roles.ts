/**
 * Display names for the validator page team roles (TEAM ROLES V1).
 *
 * The one shared table: the public team list and the "Posted by" byline
 * read it, and the owner-side team screen moves onto it when that lands.
 * Pure lookups — the server decides every role; this only names it.
 */

import type { TeamPostedBy } from "@/lib/api/types";

export const ROLE_LABEL: Readonly<Record<TeamPostedBy["role"], string>> = {
  administrator: "Administrator",
  representative: "Representative",
};

/** The role's display name, or null for a role this build doesn't know. */
export function roleLabel(role: unknown): string | null {
  // Own keys only: "constructor" must not resolve through the prototype.
  if (typeof role !== "string" || !Object.prototype.hasOwnProperty.call(ROLE_LABEL, role)) {
    return null;
  }
  return ROLE_LABEL[role as TeamPostedBy["role"]];
}
