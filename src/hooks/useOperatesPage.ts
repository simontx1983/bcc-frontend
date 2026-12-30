"use client";

/**
 * Whether the signed-in member operates this validator page. The card does
 * not say, so it comes from the member's own claims (the nav's query). Only
 * an owner row counts: a team helper does not operate the page.
 */

import { ownerRows } from "@/components/operator/owner-rows";
import { useMyValidatorClaims } from "@/hooks/useValidatorTeamsEntry";

export function useOperatesPage(pageId: number): boolean {
  const claims = useMyValidatorClaims(true);
  return ownerRows(claims.data?.items ?? []).some((row) => row.page_id === pageId);
}
