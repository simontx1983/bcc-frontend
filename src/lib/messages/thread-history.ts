/**
 * Puts the pages of one conversation together.
 *
 * The server pages by offset, counted from the newest message. A message
 * that arrives between two reads moves every older one along, so the next
 * page repeats some. That is harmless here: messages are joined by id.
 *
 * What must never happen is a hidden hole. So a page is only joined on when
 * it shares at least one message with what is already there. Both sides are
 * an unbroken run in the server's order, and two runs that share a message
 * are one run.
 */

import type { ConversationThreadResponse, MessageItem } from "@/lib/api/types";

export const THREAD_PAGE_SIZE = 30;

/** Oldest first, without a gap. */
export interface ThreadHistory {
  items: MessageItem[];
  hasEarlier: boolean;
}

type ThreadPage = Pick<ConversationThreadResponse, "items" | "pagination">;

const idsOf = (items: readonly MessageItem[]) => new Set(items.map((m) => m.id));

const fromPage = (page: ThreadPage): ThreadHistory => ({
  items: page.items,
  hasEarlier: page.pagination.has_more,
});

/**
 * The reader blocked or unblocked somebody since the older pages were read.
 * The server swaps the text of a blocked member's messages, so older ones
 * can't be put right here; they have to be read again. It shows by what the
 * newest page says about each author, so older messages of somebody who
 * wrote none of the newest ones stay as they were read.
 */
function blockChanged(older: readonly MessageItem[], latest: readonly MessageItem[]): boolean {
  const blocked = new Map(latest.map((m) => [m.author?.id, m.sender_blocked_by_viewer]));
  blocked.delete(undefined);
  return older.some(
    (m) => blocked.has(m.author?.id) && blocked.get(m.author?.id) !== m.sender_blocked_by_viewer,
  );
}

/**
 * A fresh read of the newest page. Within its range it is the truth, so a
 * message it no longer has is gone. When it shares nothing with the history
 * (more than a page arrived meanwhile), the history starts again from it.
 */
export function foldLatest(history: ThreadHistory | null, latest: ThreadPage): ThreadHistory {
  if (history === null) return fromPage(latest);
  const known = idsOf(history.items);
  if (!latest.items.some((m) => known.has(m.id))) return fromPage(latest);
  if (blockChanged(history.items, latest.items)) return fromPage(latest);

  const oldestInPage = Math.min(...latest.items.map((m) => m.id));
  const earlier = history.items.filter((m) => m.id < oldestInPage);
  return {
    items: [...earlier, ...latest.items],
    hasEarlier: earlier.length === 0 ? latest.pagination.has_more : history.hasEarlier,
  };
}

/** An older page, or null when it doesn't reach the messages already there. */
export function foldEarlier(history: ThreadHistory, page: ThreadPage): ThreadHistory | null {
  const known = idsOf(history.items);
  if (!page.items.some((m) => known.has(m.id))) return null;
  const oldest = Math.min(...known);
  const earlier = page.items.filter((m) => m.id < oldest);
  return {
    items: [...earlier, ...history.items],
    hasEarlier: page.pagination.has_more,
  };
}

/** The sizes a page may have, about THREAD_PAGE_SIZE. */
const SMALLEST_PAGE = 20;
const LARGEST_PAGE = 45;

/**
 * The page to ask for next. It begins at least one message before the end of
 * the `count` messages already loaded; the page size is chosen so that it
 * repeats as few as possible.
 */
export function earlierWindow(count: number): { page: number; perPage: number } {
  const offset = Math.max(1, count - 1);
  let perPage = Math.min(offset, LARGEST_PAGE);
  for (let size = perPage; size >= SMALLEST_PAGE; size--) {
    if (offset % size < offset % perPage) perPage = size;
  }
  return { page: Math.floor(offset / perPage) + 1, perPage };
}

/** Enough to step past odd pages; each step is one request. */
const MAX_STEPS = 5;

/**
 * Reads the next older part. Steps back when a page missed the messages
 * already there (the reader deleted some elsewhere), and on when a page
 * brought nothing new.
 */
export async function readEarlier(
  history: ThreadHistory,
  read: (window: { page: number; perPage: number }) => Promise<ThreadPage>,
): Promise<ThreadPage> {
  const window = earlierWindow(history.items.length);
  let { page } = window;
  let result = await read(window);
  for (let step = 1; step < MAX_STEPS; step++) {
    const joined = foldEarlier(history, result);
    if (joined === null) {
      if (page === 1) return result;
      page -= 1;
      result = await read({ page, perPage: window.perPage });
    } else {
      if (joined.items.length > history.items.length || !joined.hasEarlier) return result;
      // The next page begins where this one ends, so together they still
      // reach the messages already there.
      page += 1;
      const next = await read({ page, perPage: window.perPage });
      result = { pagination: next.pagination, items: [...next.items, ...result.items] };
    }
  }
  return result;
}
