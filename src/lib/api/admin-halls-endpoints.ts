/**
 * Typed wrappers for the admin Halls endpoints (F-597 topic Halls): the
 * list, creating a topic Hall, and editing one; and for the communities
 * without an owner (§4.34.1): the list, and appointing an owner.
 *
 * Every route is capability-gated server-side (`manage_options`). These
 * wrappers don't pre-validate — the server is the authority, and a 403
 * renders the "Admin access required" panel. Only the keys that are set
 * are sent.
 */

import { bccFetchAsClient } from "@/lib/api/client";
import type {
  AdminHallKind,
  AdminHallListResponse,
  AppointCommunityOwnerRequest,
  AppointCommunityOwnerResponse,
  CreateAdminHallRequest,
  CreateAdminHallResponse,
  OwnerlessCommunitiesResponse,
  UpdateAdminHallRequest,
  UpdateAdminHallResponse,
} from "@/lib/api/types";

export interface AdminHallListParams {
  /** 1-based. */
  page?: number;
  /** Server max 50. */
  page_size?: number;
  kind?: AdminHallKind;
  /** Chain slug. */
  chain?: string;
  /** Free-text search, ≤100. Empty string is the "no filter" sentinel. */
  q?: string;
}

export function listAdminHalls(
  params: AdminHallListParams = {},
  signal?: AbortSignal,
): Promise<AdminHallListResponse> {
  const search = new URLSearchParams();
  if (params.page !== undefined) {
    search.set("page", String(params.page));
  }
  if (params.page_size !== undefined) {
    search.set("page_size", String(params.page_size));
  }
  if (params.kind !== undefined) {
    search.set("kind", params.kind);
  }
  if (params.chain !== undefined && params.chain !== "") {
    search.set("chain", params.chain);
  }
  if (params.q !== undefined && params.q !== "") {
    search.set("q", params.q);
  }
  const qs = search.toString();
  const path = `admin/halls${qs !== "" ? `?${qs}` : ""}`;
  return bccFetchAsClient<AdminHallListResponse>(path, { method: "GET", signal });
}

/** Create a topic Hall. Chain Halls are still created in wp-admin. */
export function createAdminHall(body: CreateAdminHallRequest): Promise<CreateAdminHallResponse> {
  return bccFetchAsClient<CreateAdminHallResponse>("admin/halls", { method: "POST", body });
}

/** Edit a Hall: send only the fields that change (all-or-nothing server-side). */
export function updateAdminHall(
  id: number,
  body: UpdateAdminHallRequest,
): Promise<UpdateAdminHallResponse> {
  return bccFetchAsClient<UpdateAdminHallResponse>(`admin/halls/${id}`, {
    method: "PATCH",
    body,
  });
}

/** Communities of every kind without an owner. `cursor` is the page before's `next_cursor`. */
export function listOwnerlessCommunities(
  cursor: number | null,
  signal?: AbortSignal,
): Promise<OwnerlessCommunitiesResponse> {
  const qs = cursor !== null ? `?cursor=${cursor}` : "";
  return bccFetchAsClient<OwnerlessCommunitiesResponse>(
    `admin/communities/without-owner${qs}`,
    { method: "GET", signal },
  );
}

/** Make a member the owner of a community that has none. */
export function appointCommunityOwner(
  id: number,
  body: AppointCommunityOwnerRequest,
): Promise<AppointCommunityOwnerResponse> {
  return bccFetchAsClient<AppointCommunityOwnerResponse>(`admin/communities/${id}/owner`, {
    method: "POST",
    body,
  });
}
