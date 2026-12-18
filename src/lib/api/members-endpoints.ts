/**
 * Typed wrapper for GET /bcc/v1/members — paginated member directory.
 *
 * Sibling to /bcc/v1/cards (entity directory: validator/project/creator).
 * Returns full member `Card` view-models (each with a `member_dossier`
 * block) so the directory renders the canonical CardFactory trading card.
 *
 * Pagination is offset-style (page + per_page), matching reviews/disputes
 * — the directory needs `total_pages` for the count chip the panel
 * renders, which is the directory-style call per §V1.5.
 */

import type { AnonSeed } from "@/lib/api/anon-seed";
import { bccFetch, bccFetchAnonSeed, bccFetchAsClient } from "@/lib/api/client";
import type {
  MembersResponse,
  MembersTypeFilter,
  MembersVerifiedAxis,
} from "@/lib/api/types";

export interface MembersQueryParams {
  page?: number;
  perPage?: number;
  /** Search across handle, display_name, user_login. Server caps at 64 chars. */
  q?: string;
  /**
   * Restrict to users who own ≥1 page of the given canonical type.
   * Maps to the §4.4 `type` query param. `null` means "no filter".
   */
  type?: MembersTypeFilter | null;
  /**
   * Restrict to users with all listed verifications active. AND
   * semantics — `["x", "github"]` means "X verified AND GitHub
   * verified." Empty array (or undefined) means "no filter".
   */
  verified?: MembersVerifiedAxis[];
  /**
   * §21.4 (v1.62) — restrict to actively listed mentors (opt-in AND
   * live eligibility). Rows returned under this filter carry
   * `is_mentor: true`. Pre-Phase-7 backends IGNORE the param and
   * return plain members with no `is_mentor` — callers with mentor
   * semantics must gate on the per-row field, never on the filter.
   */
  mentors?: boolean;
}

function membersPath(params: MembersQueryParams): string {
  const search = new URLSearchParams();
  if (params.page !== undefined) {
    search.set("page", String(params.page));
  }
  if (params.perPage !== undefined) {
    search.set("per_page", String(params.perPage));
  }
  if (params.q !== undefined && params.q !== "") {
    search.set("q", params.q);
  }
  if (params.type !== undefined && params.type !== null) {
    search.set("type", params.type);
  }
  if (params.verified !== undefined && params.verified.length > 0) {
    // CSV form keeps the URL compact and matches the server-side
    // normaliseVerifiedAxes parser. Sorted to keep query-key cache
    // identity stable regardless of the user's click order.
    search.set("verified", [...params.verified].sort().join(","));
  }
  if (params.mentors === true) {
    search.set("mentors", "1");
  }
  const qs = search.toString();
  return `members${qs !== "" ? `?${qs}` : ""}`;
}

export function getMembers(
  params: MembersQueryParams = {},
  signal?: AbortSignal,
): Promise<MembersResponse> {
  return bccFetchAsClient<MembersResponse>(membersPath(params), { method: "GET", signal });
}

/**
 * ANONYMOUS server-side read of the same directory. It takes no token: the
 * answer goes into a Data Cache entry every signed-out reader shares. Never
 * pass `q` here: a search is throttled per caller, and the server is one.
 */
export function getMembersAnon(
  params: Omit<MembersQueryParams, "q">,
  revalidate: number,
): Promise<MembersResponse> {
  return bccFetch<MembersResponse>(membersPath(params), { method: "GET", token: null, revalidate });
}

/** The same read as a seed (`anon-seed.ts`): the page, with how old the shared copy is. */
export function getMembersAnonSeed(
  params: Omit<MembersQueryParams, "q">,
  revalidate: number,
): Promise<AnonSeed<MembersResponse>> {
  return bccFetchAnonSeed<MembersResponse>(membersPath(params), revalidate);
}
