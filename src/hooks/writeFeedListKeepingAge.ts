import type { Query, QueryClient } from "@tanstack/react-query";

/**
 * Write a changed list back without calling it freshly read. Changing one
 * post is not a read of the list, but React Query takes any write for one:
 * it sets the list's age to now and drops its mark for a fresh read. Both
 * are put back here. Without that, a Stoke every few minutes would keep a
 * list from ever being read again.
 *
 * A marked list also gets age 0, which says the same: due for a read. When
 * a later action cancels a read under way, React Query goes back to the
 * state of this write, and that has the age but not yet the mark.
 */
export function writeFeedListKeepingAge(queryClient: QueryClient, query: Query, next: unknown): void {
  const { dataUpdatedAt, isInvalidated } = query.state;
  queryClient.setQueryData(query.queryKey, next, { updatedAt: isInvalidated ? 0 : dataUpdatedAt });
  // Sets the mark only; it starts no read.
  if (isInvalidated) query.invalidate();
}
