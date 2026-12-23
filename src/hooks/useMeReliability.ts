"use client";

import { useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";

import { getMeReliabilityAsClient } from "@/lib/api/me-reliability-endpoints";
import type { BccApiError, MeReliabilityResponse } from "@/lib/api/types";

/** Mounted only by the owner's Reliability tab; session teardown clears it. */
export function useMeReliability() {
  const session = useSession();
  return useQuery<MeReliabilityResponse, BccApiError>({
    queryKey: ["me", "reliability"],
    queryFn: ({ signal }) => getMeReliabilityAsClient(signal),
    enabled: session.status === "authenticated",
    staleTime: 60_000,
  });
}
