/**
 * After a block, the other open windows of this browser empty their feed
 * lists too: each window keeps its own lists in memory, for up to ten
 * minutes (useFeed), and hears nothing of a change made in another one.
 *
 * The message says only "empty them": no member, no account, and nothing is
 * stored. A browser without BroadcastChannel, or one whose privacy settings
 * refuse it, sends and hears nothing; its other windows then read again when
 * their lists run out.
 */

const CHANNEL_NAME = "bcc-feed-lists";
const EMPTY = "empty";

let channel: BroadcastChannel | null = null;

/** One per window, so a window never hears its own message. */
function openChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") return null;
  try {
    channel ??= new BroadcastChannel(CHANNEL_NAME);
  } catch {
    // Refused. The block itself and the page must go on without it.
    return null;
  }
  return channel;
}

export function askOtherWindowsToEmptyFeeds(): void {
  openChannel()?.postMessage(EMPTY);
}

/** Calls `empty` when another window asks for it. Returns the way to stop. */
export function onAskedToEmptyFeeds(empty: () => void): () => void {
  const open = openChannel();
  if (open === null) return () => {};
  const onMessage = (event: MessageEvent<unknown>) => {
    if (event.data === EMPTY) empty();
  };
  open.addEventListener("message", onMessage);
  return () => open.removeEventListener("message", onMessage);
}
