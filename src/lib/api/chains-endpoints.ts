/**
 * GET /chains (contract §4): the server's list of enabled chains.
 * Public (anonymous-readable), rate limited 30/min/IP and sent
 * `no-store`, so it is fetched from the browser (a server-side fetch from
 * the shared Vercel egress IP would share one bucket) and cached by React
 * Query (hooks/useChains.ts).
 */

import { bccFetchAsClient } from "@/lib/api/client";
import type { ChainsResponse } from "@/lib/api/types";

export function getChains(signal?: AbortSignal): Promise<ChainsResponse> {
  return bccFetchAsClient<ChainsResponse>("chains", {
    method: "GET",
    signal,
  });
}
