/**
 * Private messages the server no longer lets the reader see.
 *
 * A read that fails for another reason (no connection, a busy server) leaves
 * on screen what was read before. A REFUSED read takes it away, and it stays
 * away until a read succeeds: the copy in the query cache goes, so neither a
 * later network error nor coming back to the page can bring it up again.
 *
 * `lib/api/resource-denial` does this for public lists. That one doesn't fit
 * here: it knows only the permission codes, and it keeps the earlier pages
 * when a further page is refused. Here every refusal is about the whole
 * conversation, so it goes by status: 401, 403 and 404, whatever the code.
 *
 * One gap, accepted: the app tries a 401 once more after a short pause.
 * Leaving the page in that pause makes React Query put back what was there
 * before the read. A session that has really ended clears the whole cache.
 */

import type { QueryClient, QueryKey } from "@tanstack/react-query";

import { BccApiError } from "@/lib/api/types";

export function isRefusedRead(error: unknown): boolean {
  return error instanceof BccApiError && [401, 403, 404].includes(error.status);
}

/** Take away what was read under `queryKey` and every longer key. */
export function forgetRead(queryClient: QueryClient, queryKey: QueryKey): void {
  for (const query of queryClient.getQueryCache().findAll({ queryKey })) {
    query.setState({ data: undefined, status: "pending" });
  }
}

/** For a `queryFn`: a refusal takes the earlier answer away with it. */
export async function readOrForget<T>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  read: () => Promise<T>,
): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if (isRefusedRead(error)) forgetRead(queryClient, queryKey);
    throw error;
  }
}
