"use client";

/**
 * §V2 Phase 2 — React Query mutations for /me/profile.
 *
 * Six mutations covering the Profile + account settings surface:
 *   - useUpdateBio       — PATCH bio (text)
 *   - useUploadAvatar    — POST multipart avatar
 *   - useDeleteAvatar    — DELETE avatar (revert to default)
 *   - useUploadCover     — POST multipart cover
 *   - useDeleteCover     — DELETE cover
 *   - useUpdateCoverPosition — PATCH which part of the cover shows
 *
 * Each mutation returns the full updated `MemberProfile` so the caller
 * can swap its local state directly without a separate refetch. The rest of
 * the profile page is server-rendered; callers bring it up to date with
 * `router.refresh()`. A refresh does not touch what the tab holds in its query
 * cache, so every mutation here brings that up to date itself: the header's and
 * the side menu's picture and name (`lib/viewer-card`), and `useUser`.
 */

import { useMutation, useQueryClient, type UseMutationOptions } from "@tanstack/react-query";

import {
  patchProfile,
  uploadAvatar,
  deleteAvatar,
  uploadCover,
  deleteCover,
  patchCoverPosition,
  type CoverPosition,
  type PatchProfileBody,
} from "@/lib/api/profile-endpoints";
import type { BccApiError, MemberProfile } from "@/lib/api/types";
import { prepareImage } from "@/lib/images/prepare-image";
import { noteSavedCard } from "@/lib/viewer-card";

type SaveOptions<TVariables> = Omit<
  UseMutationOptions<MemberProfile, BccApiError | Error, TVariables>,
  "mutationFn"
>;

function useProfileSave<TVariables>(
  mutationFn: (variables: TVariables) => Promise<MemberProfile>,
  { onSuccess, ...rest }: SaveOptions<TVariables>,
) {
  const queryClient = useQueryClient();
  return useMutation<MemberProfile, BccApiError | Error, TVariables>({
    ...rest,
    mutationFn,
    onSuccess: (...args) => {
      // The header and the side menu show it at once.
      noteSavedCard(queryClient, args[0]);
      // Not awaited: the save is done, an open author card catches up by itself.
      void queryClient.invalidateQueries({ queryKey: ["user"] });
      return onSuccess?.(...args);
    },
  });
}

export function useUpdateBio(options: SaveOptions<PatchProfileBody> = {}) {
  return useProfileSave((body: PatchProfileBody) => patchProfile(body), options);
}

export function useUploadAvatar(options: SaveOptions<File> = {}) {
  // Preparing is part of the save, so `isPending` covers it.
  return useProfileSave(
    async (file: File) => uploadAvatar(await prepareImage(file, "avatar")),
    options,
  );
}

export function useDeleteAvatar(options: SaveOptions<void> = {}) {
  return useProfileSave<void>(() => deleteAvatar(), options);
}

export function useUploadCover(options: SaveOptions<File> = {}) {
  return useProfileSave(
    async (file: File) => uploadCover(await prepareImage(file, "cover")),
    options,
  );
}

export function useDeleteCover(options: SaveOptions<void> = {}) {
  return useProfileSave<void>(() => deleteCover(), options);
}

export function useUpdateCoverPosition(options: SaveOptions<CoverPosition> = {}) {
  return useProfileSave((position: CoverPosition) => patchCoverPosition(position), options);
}
