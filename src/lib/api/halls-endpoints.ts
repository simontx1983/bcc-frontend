/**
 * Typed wrapper for /halls (per §E3 + §4.7 of the contract).
 *
 * Server-safe (uses `bccFetch` directly) so the /halls server
 * component can fetch during SSR. Anonymous reads are explicitly
 * supported by the backend — pass `null` for the token when no
 * session is present and the response's `viewer_membership` blocks
 * come back null.
 *
 * Mutations (join / leave / set-primary) go through `bccFetchAsClient`
 * from interactive client components, not through the server-safe path.
 */

import { bccFetch, bccFetchAsClient } from "@/lib/api/client";
import type {
  ClearPrimaryHallResponse,
  JoinHallResponse,
  LeaveHallResponse,
  HallDetailResponse,
  HallsResponse,
  SetPrimaryHallResponse,
} from "@/lib/api/types";

export interface HallsQueryParams {
  /** Name search, at most 100 characters (contract §4.7, v1.239). */
  q?: string;
  /** 1-based page index. Defaults server-side to 1. */
  page?: number;
  /** Items per page. Server caps at 50; default 20. */
  page_size?: number;
  /** Optional chain filter (e.g. "cosmos"). Matched on name keyword. */
  chain?: string;
}

/**
 * GET /halls. `revalidate` keeps a signed-out answer in the shared guest
 * copy (`anon-read-cache.ts`); `bccFetch` ignores it when there is a token.
 */
export function getHalls(
  params: HallsQueryParams = {},
  token: string | null,
  opts?: { signal?: AbortSignal; revalidate?: number }
): Promise<HallsResponse> {
  return bccFetch<HallsResponse>(hallsListPath(params), {
    method: "GET",
    token,
    ...(opts?.signal !== undefined ? { signal: opts.signal } : {}),
    ...(opts?.revalidate !== undefined ? { revalidate: opts.revalidate } : {}),
  });
}

/**
 * The same list from the browser, with the viewer's own session: the
 * Communities name search (useHallsSearch). A search is rate-limited per
 * viewer, and the server's requests all come from the frontend's host,
 * so signed-out searches made there would share one limit.
 */
export function getHallsAsClient(
  params: HallsQueryParams = {},
  signal?: AbortSignal
): Promise<HallsResponse> {
  return bccFetchAsClient<HallsResponse>(hallsListPath(params), {
    method: "GET",
    ...(signal !== undefined ? { signal } : {}),
  });
}

function hallsListPath(params: HallsQueryParams): string {
  const search = new URLSearchParams();
  if (params.q !== undefined && params.q !== "") {
    search.set("q", params.q);
  }
  if (params.page !== undefined) {
    search.set("page", String(params.page));
  }
  if (params.page_size !== undefined) {
    search.set("page_size", String(params.page_size));
  }
  if (params.chain !== undefined && params.chain !== "") {
    search.set("chain", params.chain);
  }
  const qs = search.toString();
  return qs === "" ? "halls" : `halls?${qs}`;
}

/**
 * GET /halls/:slug — single Hall detail. Server-safe (uses bccFetch
 * directly) so the /halls/[slug] server component can fetch during
 * SSR. 404 surfaces as a typed BccApiError with status 404 — callers
 * map to Next's `notFound()`. `revalidate` works as in `getHalls`.
 */
export function getHall(
  slug: string,
  token: string | null,
  opts?: { signal?: AbortSignal; revalidate?: number }
): Promise<HallDetailResponse> {
  return bccFetch<HallDetailResponse>(`halls/${encodeURIComponent(slug)}`, {
    method: "GET",
    token,
    ...(opts?.signal !== undefined ? { signal: opts.signal } : {}),
    ...(opts?.revalidate !== undefined ? { revalidate: opts.revalidate } : {}),
  });
}

/**
 * POST /me/halls/:id/primary — mark a group as the viewer's primary
 * Hall. Server gates on actual membership (403 `bcc_forbidden`
 * otherwise — UI should disable the toggle in that branch per §N7).
 *
 * Errors:
 *   - bcc_unauthorized — no session
 *   - bcc_forbidden    — not a member, not a published non-secret Hall,
 *                        or the account is suspended
 *   - bcc_rate_limited — the per-account limit on self-scoped writes
 *   - bcc_unavailable  — the Hall check could not be read; nothing was
 *                        written, retry
 */
export function setPrimaryHall(groupId: number): Promise<SetPrimaryHallResponse> {
  return bccFetchAsClient<SetPrimaryHallResponse>(
    `me/halls/${groupId}/primary`,
    { method: "POST" }
  );
}

/**
 * DELETE /me/halls/primary — clear the primary-Hall pointer.
 * Idempotent; succeeds even when nothing was set.
 *
 * Errors: bcc_unauthorized (no session), bcc_forbidden (the account is
 * suspended), bcc_rate_limited (the per-account limit on self-scoped
 * writes).
 */
export function clearPrimaryHall(): Promise<ClearPrimaryHallResponse> {
  return bccFetchAsClient<ClearPrimaryHallResponse>("me/halls/primary", {
    method: "DELETE",
  });
}

/**
 * POST /me/halls/:id/membership — join the Hall via PeepSo's
 * canonical group write API (§C2 single-graph rule). Idempotent —
 * re-joining as an active member returns success with the existing
 * viewer_membership block.
 *
 * Errors:
 *   - bcc_unauthorized — no session
 *   - bcc_not_found    — group id doesn't match a published BCC Hall
 *   - bcc_forbidden    — the Hall doesn't accept open membership, a
 *                        moderator removed the viewer from it, or the
 *                        account is suspended
 *   - bcc_rate_limited — 10 joins per 60 seconds per member
 *   - bcc_unavailable  — the membership write failed (e.g. PeepSo
 *                        deactivated server-side); retry
 */
export function joinHall(groupId: number): Promise<JoinHallResponse> {
  return bccFetchAsClient<JoinHallResponse>(
    `me/halls/${groupId}/membership`,
    { method: "POST" }
  );
}

/**
 * DELETE /me/halls/:id/membership — leave the Hall. If the user is
 * leaving their primary Hall the server atomically clears the
 * `bcc_primary_hall_group_id` pointer (`primary_cleared: true` in
 * the response). Idempotent — leaving as a non-member is a successful
 * no-op.
 *
 * Errors:
 *   - bcc_unauthorized — no session
 *   - bcc_not_found    — group id doesn't match a published BCC Hall
 *   - bcc_forbidden    — the account is suspended
 *   - bcc_unavailable  — the membership write failed; the Hall's owner
 *                        also gets this today (F-667)
 */
export function leaveHall(groupId: number): Promise<LeaveHallResponse> {
  return bccFetchAsClient<LeaveHallResponse>(
    `me/halls/${groupId}/membership`,
    { method: "DELETE" }
  );
}
