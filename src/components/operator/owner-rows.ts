/**
 * The rows the member owns. Team-member rows (contract v1.NEXT) are left out
 * of the owner dashboard until a screen renders them: a team page is not the
 * member's claim, and the dashboard's counts and labels must not include it.
 * A row from an older server has no `relationship` and is an owner row.
 */

import type { MeValidatorPageRow } from "@/lib/api/me-validator-pages-endpoints";

export function ownerRows(items: readonly MeValidatorPageRow[]): MeValidatorPageRow[] {
  return items.filter((row) => row.relationship !== "team_member");
}
