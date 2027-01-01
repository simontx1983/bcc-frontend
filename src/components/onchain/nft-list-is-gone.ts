import { BccApiError } from "@/lib/api/types";

/**
 * Whether a list of the member's NFTs that is on screen has to go: the server
 * says no. Any other failed re-read keeps the list the member is working in.
 *
 * Asked by status, not by code: these routes refuse before their own code
 * runs, so WordPress answers, with `rest_forbidden`.
 */
export function nftListIsGone(list: { isRefetchError: boolean; error: unknown }): boolean {
  return list.isRefetchError && list.error instanceof BccApiError && list.error.status === 403;
}
