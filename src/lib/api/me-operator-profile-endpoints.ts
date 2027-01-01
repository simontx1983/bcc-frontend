/**
 * The signed-in operator's public profile (contract: "GET /bcc/v1/me/
 * operator-profile" and the routes below it). The description (`bio`) and the
 * links are written from here; the server takes a brand name and a logo too.
 *
 * One profile per account: a PATCH here shows on every page the account
 * operates.
 */

import { bccFetchAsClient } from "@/lib/api/client";
import type { CardPermissionEntry, OperatorLinkLimits } from "@/lib/api/types";
import type { OperatorLinkValues } from "@/lib/validators/operator-links";

/** The addresses are plain text, "" when there is none. */
export interface MeOperatorProfile extends OperatorLinkValues {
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
  /** Absent on a backend that can't store a YouTube address and links of the operator's own. */
  link_limits?: OperatorLinkLimits;
  /** Absent on a backend without the take-down half. */
  permissions?: { can_edit?: CardPermissionEntry };
}

export function getMeOperatorProfileAsClient(signal?: AbortSignal): Promise<MeOperatorProfileResponse> {
  return bccFetchAsClient<MeOperatorProfileResponse>("me/operator-profile", { method: "GET", signal });
}

/** Fields that are left out stay as they are. */
function save(body: Partial<MeOperatorProfile>): Promise<MeOperatorProfileResponse> {
  return bccFetchAsClient<MeOperatorProfileResponse>("me/operator-profile", {
    method: "PATCH",
    body,
  });
}

export const updateMeOperatorBioAsClient = (bio: string) => save({ bio });

export const updateMeOperatorLinksAsClient = (links: Partial<OperatorLinkValues>) => save(links);
