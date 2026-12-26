"use client";

/**
 * Hooks for /me/privacy (§K2 settings).
 *
 * - `useMyPrivacy` — query hook reading all 8 flags. Server is the
 *   source of truth; we don't mirror in localStorage.
 * - `useUpdateMyPrivacy` — mutation hook for partial PATCH updates.
 *   On success, seeds the query cache with the server's post-write
 *   state so the form re-renders without a refetch.
 *
 * The cache only ever holds what the server answered. The form shows a
 * switch's new position itself while its own write runs, so one failed
 * write can't touch the other switches.
 */

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { PROFILE_PREFS_QUERY_KEY } from "@/hooks/useProfilePrefs";
import { getMyPrivacy, updateMyPrivacy } from "@/lib/api/privacy-endpoints";
import type {
  BccApiError,
  MyPrivacyPatch,
  MyPrivacySettings,
} from "@/lib/api/types";

/**
 * Exported so a writer of the SAME flags through another endpoint can
 * invalidate it: `/me/profile-prefs` `show_reviews_on_profile` /
 * `show_disputes_on_profile` are inverted views of `reviews_hidden` /
 * `disputes_hidden` (Edit About).
 */
export const MY_PRIVACY_QUERY_KEY = ["me", "privacy"] as const;
const QUERY_KEY = MY_PRIVACY_QUERY_KEY;

export function useMyPrivacy() {
  return useQuery<MyPrivacySettings, BccApiError>({
    queryKey: QUERY_KEY,
    queryFn: ({ signal }) => getMyPrivacy(signal),
    // Fresh-on-focus is fine here — privacy state changes rarely and
    // the form is only on /settings/privacy. Default staleTime keeps
    // it out of the inflight queue when the tab is hidden.
    staleTime: 30_000,
  });
}

export function useUpdateMyPrivacy() {
  const queryClient = useQueryClient();

  return useMutation<MyPrivacySettings, BccApiError, MyPrivacyPatch>({
    mutationFn: (patch) => updateMyPrivacy(patch),
    // One write at a time, in the order they were made. Each answer lists
    // ALL flags, so two answers that cross could put an old value back.
    scope: { id: "me-privacy" },
    onSuccess: async (data) => {
      // A read that started before this write may still be on its way.
      await queryClient.cancelQueries({ queryKey: QUERY_KEY });
      queryClient.setQueryData<MyPrivacySettings>(QUERY_KEY, data);
    },
    // A failed answer doesn't say whether the write landed (it may have
    // been lost on the way back), so ask the server.
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    },
    // Edit About shows two of these flags from its own read. It reads again
    // when it is opened next; nothing on this page needs that now.
    onSettled: (_data, _error, patch) => {
      if (!("reviews_hidden" in patch || "disputes_hidden" in patch)) return;
      void queryClient.invalidateQueries({ queryKey: PROFILE_PREFS_QUERY_KEY, refetchType: "none" });
    },
  });
}
