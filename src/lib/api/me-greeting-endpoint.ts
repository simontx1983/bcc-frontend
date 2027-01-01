/**
 * GET /me/greeting: what Home shows of the viewer themselves, the greeting
 * line and the post box's picture, name, tier and rank. Server-side only (Home
 * renders it), with the viewer's own token; `private, no-store`.
 */

import { bccFetch } from "@/lib/api/client";
import type { MeGreetingResponse } from "@/lib/api/types";

export function getGreeting(token: string): Promise<MeGreetingResponse> {
  return bccFetch<MeGreetingResponse>("me/greeting", { method: "GET", token });
}
