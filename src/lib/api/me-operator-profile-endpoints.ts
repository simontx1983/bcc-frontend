/**
 * The signed-in operator's public profile (contract: "GET /bcc/v1/me/
 * operator-profile" and the routes below it). Only the description (`bio`)
 * is written from here; the server takes links, a brand name and a logo too.
 *
 * One profile per account: a PATCH here shows on every page the account
 * operates.
 */

import { bccFetchAsClient } from "@/lib/api/client";
import type { CardPermissionEntry } from "@/lib/api/types";

export interface MeOperatorProfile {
  brand_name: string;
  /** Stored text: may carry HTML entities. "" when there is none. */
  bio: string;
}

export interface MeOperatorProfileResponse {
  /** null until the operator has saved something. */
  profile: MeOperatorProfile | null;
  /**
   * When staff hid what the operator wrote; null when it shows. Saving does
   * not clear it: only staff do. `profile` still holds the saved values.
   */
  hidden_at?: string | null;
  /** Absent on a backend without the take-down half. */
  permissions?: { can_edit?: CardPermissionEntry };
}

export function getMeOperatorProfileAsClient(signal?: AbortSignal): Promise<MeOperatorProfileResponse> {
  return bccFetchAsClient<MeOperatorProfileResponse>("me/operator-profile", { method: "GET", signal });
}

export function updateMeOperatorBioAsClient(bio: string): Promise<MeOperatorProfileResponse> {
  return bccFetchAsClient<MeOperatorProfileResponse>("me/operator-profile", {
    method: "PATCH",
    body: { bio },
    onlyAsShownMember: true,
  });
}
