"use client";

/** The operator's own read and save of their description. */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  getMeOperatorProfileAsClient,
  updateMeOperatorBioAsClient,
  type MeOperatorProfileResponse,
} from "@/lib/api/me-operator-profile-endpoints";
import type { BccApiError } from "@/lib/api/types";

export const ME_OPERATOR_PROFILE_QUERY_KEY = ["me", "operator-profile"] as const;

export function useOperatorProfile() {
  return useQuery<MeOperatorProfileResponse, BccApiError>({
    queryKey: ME_OPERATOR_PROFILE_QUERY_KEY,
    queryFn: ({ signal }) => getMeOperatorProfileAsClient(signal),
    // A refetch under a half-written description must not move the form.
    refetchOnWindowFocus: false,
    retry: false,
  });
}

export function useSaveOperatorBio() {
  const queryClient = useQueryClient();
  return useMutation<MeOperatorProfileResponse, BccApiError, string>({
    mutationFn: updateMeOperatorBioAsClient,
    // The answer is the GET shape: what the server actually kept.
    onSuccess: (data) => queryClient.setQueryData(ME_OPERATOR_PROFILE_QUERY_KEY, data),
  });
}
