import type { Route } from "next";

import type { MessageUserMini } from "@/lib/api/types";

/**
 * The profile of somebody in a conversation, or null when there is none to
 * open: a deleted account (the server sends no person at all), or no handle.
 */
export function personRoute(person: Pick<MessageUserMini, "handle"> | null): Route | null {
  const handle = person?.handle.trim() ?? "";
  return handle === "" ? null : (`/u/${encodeURIComponent(handle)}` as Route);
}
