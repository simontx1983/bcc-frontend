/**
 * Typed wrapper for POST /me/celebrations/consume (§O1.2).
 *
 * A waiting celebration is read with GET /me/badges (`celebration`); there
 * is no read of its own here. Auth-required, like the badges.
 */

import { bccFetchAsClient } from "@/lib/api/client";
import type { ConsumeCelebrationResponse } from "@/lib/api/types";

/**
 * Tell the server this celebration was shown. Only the named one is cleared,
 * so a newer one stays waiting. Idempotent.
 */
export function consumeCelebration(id: string): Promise<ConsumeCelebrationResponse> {
  return bccFetchAsClient<ConsumeCelebrationResponse>("me/celebrations/consume", {
    method: "POST",
    body: { id },
  });
}
