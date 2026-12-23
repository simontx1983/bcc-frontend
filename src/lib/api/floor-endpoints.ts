/**
 * Typed wrapper for GET /floor/ledger (contract §4.36), the landing page's
 * reputation ledger.
 *
 * Server-side only, through `bccFetch` with no token: the answer is the
 * anonymous one whoever asks, so the Next Data Cache entry is shared by
 * every reader, exactly as the endpoint's own `Cache-Control` is.
 */

import { bccFetch } from "@/lib/api/client";
import type { FloorLedgerResponse } from "@/lib/api/types";

export function getFloorLedger(
  limit: number,
  opts?: { revalidate?: number }
): Promise<FloorLedgerResponse> {
  return bccFetch<FloorLedgerResponse>(`floor/ledger?limit=${limit}`, {
    method: "GET",
    token: null,
    ...(opts?.revalidate !== undefined ? { revalidate: opts.revalidate } : {}),
  });
}
