"use client";

/** The operator's own read of their profile, and the saves of its two forms. */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  getMeOperatorProfileAsClient,
  updateMeOperatorBioAsClient,
  updateMeOperatorLinksAsClient,
  type MeOperatorProfileResponse,
} from "@/lib/api/me-operator-profile-endpoints";
import type { BccApiError } from "@/lib/api/types";
import type { OperatorLinkValues } from "@/lib/validators/operator-links";

export const ME_OPERATOR_PROFILE_QUERY_KEY = ["me", "operator-profile"] as const;

export function useOperatorProfile() {
  return useQuery<MeOperatorProfileResponse, BccApiError>({
    queryKey: ME_OPERATOR_PROFILE_QUERY_KEY,
    queryFn: ({ signal }) => getMeOperatorProfileAsClient(signal),
    // A refetch under a half-written form must not move it.
    refetchOnWindowFocus: false,
    retry: false,
  });
}

/** `onSaved` gets what was sent, also when the form has gone by then. */
function useSave<T>(send: (value: T) => Promise<MeOperatorProfileResponse>, onSaved?: (sent: T) => void) {
  const queryClient = useQueryClient();
  return useMutation<MeOperatorProfileResponse, BccApiError, T>({
    mutationFn: send,
    // One save at a time. Each answer is the whole profile, so two answers
    // that cross could put the other form's old value back.
    scope: { id: "me-operator-profile" },
    // The answer is the GET shape: what the server actually kept.
    onSuccess: (data, sent) => {
      queryClient.setQueryData(ME_OPERATOR_PROFILE_QUERY_KEY, data);
      onSaved?.(sent);
    },
  });
}

export const useSaveOperatorBio = (onSaved?: (sent: string) => void) =>
  useSave<string>((bio) => updateMeOperatorBioAsClient(bio), onSaved);

/** Takes only the links that changed. */
export const useSaveOperatorLinks = (onSaved?: (sent: Partial<OperatorLinkValues>) => void) =>
  useSave<Partial<OperatorLinkValues>>((links) => updateMeOperatorLinksAsClient(links), onSaved);
