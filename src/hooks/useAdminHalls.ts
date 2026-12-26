"use client";

/**
 * Admin Halls hooks (F-597 topic Halls).
 *
 * - `useAdminHalls(filters)` — the page-numbered list, keyed by
 *   `{kind, chain, q, page}`. `keepPreviousData` keeps the rows on screen
 *   while the next filter set or page loads.
 * - `useCreateAdminHall()` — create a topic Hall.
 * - `useUpdateAdminHall()` — edit a Hall (only the changed fields).
 * - `useOwnerlessCommunities()` — communities without an owner, cursor-paged.
 * - `useAppointCommunityOwner()` — give one an owner. Never sent twice by
 *   itself, and it leaves the mutation cache at once: it carries a password.
 *
 * Retry: the validator admin rule (`retryAdminRead`) — an admin denial or
 * a route the server doesn't have yet is never retried, a rate limit
 * waits and retries, anything else keeps the app-wide single retry.
 *
 * Both writes refresh the list on success and on a 409 (something
 * changed under the admin); an edit refreshes on a 404 too (the Hall is
 * gone) and on a 400 `not_editable` (its `editable` was stale). That
 * lives in the hook's options so it runs even when the form that asked
 * has unmounted. A PATCH is idempotent, so resending after a 503 is safe.
 */

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query";

import { retryAdminRead } from "@/hooks/useAdminValidators";
import {
  appointCommunityOwner,
  createAdminHall,
  listAdminHalls,
  listOwnerlessCommunities,
  updateAdminHall,
  type AdminHallListParams,
} from "@/lib/api/admin-halls-endpoints";
import { invalidReason, isAdminIdNotFound } from "@/lib/api/admin-errors";
import { isCode, rateLimitedRetryDelay } from "@/lib/api/errors";
import type {
  AdminHallKind,
  AdminHallListResponse,
  AppointCommunityOwnerRequest,
  AppointCommunityOwnerResponse,
  BccApiError,
  CreateAdminHallRequest,
  CreateAdminHallResponse,
  OwnerlessCommunitiesResponse,
  UpdateAdminHallRequest,
  UpdateAdminHallResponse,
} from "@/lib/api/types";

/** Rows per page (server max 50); the validator admin lists' 25. */
export const ADMIN_HALLS_PAGE_SIZE = 25;

export const ADMIN_HALLS_QUERY_KEY_ROOT = ["admin", "halls"] as const;

/** `null` / "" are the "no filter" sentinels; they are not sent. */
export interface AdminHallListFilters {
  kind: AdminHallKind | null;
  chain: string | null;
  q: string;
  /** 1-based. */
  page: number;
}

export function adminHallListQueryKey(filters: AdminHallListFilters): QueryKey {
  return [
    ...ADMIN_HALLS_QUERY_KEY_ROOT,
    "list",
    { kind: filters.kind, chain: filters.chain, q: filters.q, page: filters.page },
  ];
}

export function useAdminHalls(filters: AdminHallListFilters) {
  return useQuery<AdminHallListResponse, BccApiError>({
    queryKey: adminHallListQueryKey(filters),
    queryFn: ({ signal }) => {
      const params: AdminHallListParams = { page: filters.page, page_size: ADMIN_HALLS_PAGE_SIZE };
      if (filters.kind !== null) params.kind = filters.kind;
      if (filters.chain !== null && filters.chain !== "") params.chain = filters.chain;
      if (filters.q !== "") params.q = filters.q;
      return listAdminHalls(params, signal);
    },
    placeholderData: keepPreviousData,
    // Hall edits are rare staff actions, and this screen's own writes
    // invalidate the list; the window only affects other admins' edits.
    staleTime: 30_000,
    retry: retryAdminRead,
    retryDelay: rateLimitedRetryDelay,
  });
}

function refreshHallList(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ queryKey: [...ADMIN_HALLS_QUERY_KEY_ROOT, "list"] });
}

export function useCreateAdminHall() {
  const queryClient = useQueryClient();
  return useMutation<CreateAdminHallResponse, BccApiError, CreateAdminHallRequest>({
    mutationFn: (body) => createAdminHall(body),
    // `incomplete` is a 201 too: the Hall exists, so the list moves either way.
    onSuccess: () => refreshHallList(queryClient),
    onError: (err) => {
      if (isCode(err, "bcc_conflict")) refreshHallList(queryClient);
    },
  });
}

export interface UpdateAdminHallVariables {
  id: number;
  body: UpdateAdminHallRequest;
}

export function useUpdateAdminHall() {
  const queryClient = useQueryClient();
  return useMutation<UpdateAdminHallResponse, BccApiError, UpdateAdminHallVariables>({
    mutationFn: ({ id, body }) => updateAdminHall(id, body),
    onSuccess: () => refreshHallList(queryClient),
    onError: (err) => {
      // A 400 `not_editable` means the row's `editable` was stale.
      if (
        isCode(err, "bcc_conflict") ||
        isAdminIdNotFound(err) ||
        invalidReason(err) === "not_editable"
      ) {
        refreshHallList(queryClient);
      }
    },
  });
}

const OWNERLESS_QUERY_KEY: QueryKey = [...ADMIN_HALLS_QUERY_KEY_ROOT, "without-owner"];

export function useOwnerlessCommunities() {
  return useInfiniteQuery<
    OwnerlessCommunitiesResponse,
    BccApiError,
    InfiniteData<OwnerlessCommunitiesResponse>,
    QueryKey,
    number | null
  >({
    queryKey: OWNERLESS_QUERY_KEY,
    initialPageParam: null,
    queryFn: ({ pageParam, signal }) => listOwnerlessCommunities(pageParam, signal),
    getNextPageParam: (page) =>
      page.pagination.has_more ? (page.pagination.next_cursor ?? undefined) : undefined,
    staleTime: 30_000,
    retry: retryAdminRead,
    retryDelay: rateLimitedRetryDelay,
  });
}

export interface AppointCommunityOwnerVariables {
  id: number;
  body: AppointCommunityOwnerRequest;
}

/** Whether both lists refresh is the caller's: it knows which failures mean "look again". */
export function useAppointCommunityOwner() {
  return useMutation<AppointCommunityOwnerResponse, BccApiError, AppointCommunityOwnerVariables>({
    mutationFn: ({ id, body }) => appointCommunityOwner(id, body),
    gcTime: 0,
  });
}

/** The communities without an owner, and the Halls list with its owners. */
export function useRefreshCommunityOwners(): () => void {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: OWNERLESS_QUERY_KEY });
    refreshHallList(queryClient);
  };
}
