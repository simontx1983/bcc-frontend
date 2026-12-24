import type { Query, QueryClient } from "@tanstack/react-query";

/**
 * Write a changed list back without calling it freshly read. Changing one
 * post is not a read of the list, but React Query takes any write for one:
 * it sets the list's age to now and drops its mark for a fresh read. Both
 * are put back here. Without that, a Stoke every few minutes would keep a
 * list from ever being read again.
 */
export function writeFeedListKeepingAge(queryClient: QueryClient, query: Query, next: unknown): void {
  const { dataUpdatedAt, isInvalidated } = query.state;
  queryClient.setQueryData(query.queryKey, next, { updatedAt: dataUpdatedAt });
  // Sets the mark only; it starts no read.
  if (isInvalidated) query.invalidate();
}
