/**
 * Saving a name, a bio or a picture has to reach the places that read the
 * member through `useUser`: the header and the phone menu. That entry stays
 * fresh for five minutes and `router.refresh()` does not touch it, so each
 * save marks it out of date.
 *
 * The transport is mocked, the cache and the mutations are real.
 */

import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));
vi.mock("@/lib/images/prepare-image", () => ({
  prepareImage: async (file: File) => file,
}));

const send = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/profile-endpoints", () => ({
  patchProfile: send,
  uploadAvatar: send,
  deleteAvatar: send,
  uploadCover: send,
  deleteCover: send,
  patchCoverPosition: send,
}));

import {
  useDeleteAvatar,
  useDeleteCover,
  useUpdateBio,
  useUpdateCoverPosition,
  useUploadAvatar,
  useUploadCover,
} from "@/hooks/useUpdateProfile";
import { userQueryKey } from "@/hooks/useUser";
import type { MemberProfile } from "@/lib/api/types";

const SAVED = { handle: "dana", display_name: "Dana" } as unknown as MemberProfile;
const PICTURE = new File(["x"], "me.png", { type: "image/png" });

interface Callbacks {
  onSuccess: (...args: unknown[]) => void;
  onError: (...args: unknown[]) => void;
}

/** Each save, called the way its screen calls it. */
const SAVES: ReadonlyArray<[string, (cb: Callbacks) => () => Promise<unknown>]> = [
  ["name or bio", (cb) => {
    const m = useUpdateBio(cb);
    return () => m.mutateAsync({ display_name: "Dana" });
  }],
  ["new photo", (cb) => {
    const m = useUploadAvatar(cb);
    return () => m.mutateAsync(PICTURE);
  }],
  ["photo removed", (cb) => {
    const m = useDeleteAvatar(cb);
    return () => m.mutateAsync();
  }],
  ["new cover", (cb) => {
    const m = useUploadCover(cb);
    return () => m.mutateAsync(PICTURE);
  }],
  ["cover removed", (cb) => {
    const m = useDeleteCover(cb);
    return () => m.mutateAsync();
  }],
  ["cover moved", (cb) => {
    const m = useUpdateCoverPosition(cb);
    return () => m.mutateAsync({ x: 10, y: 20 });
  }],
];

function setup(useSave: (cb: Callbacks) => () => Promise<unknown>) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  client.setQueryData(userQueryKey("dana"), SAVED);
  const cb = { onSuccess: vi.fn(), onError: vi.fn() };
  const { result } = renderHook(() => useSave(cb), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  return {
    cb,
    save: () => act(async () => { await result.current().catch(() => undefined); }),
    outOfDate: () => client.getQueryState(userQueryKey("dana"))?.isInvalidated ?? false,
  };
}

beforeEach(() => {
  send.mockReset();
});

describe("a saved profile reaches the header and the phone menu", () => {
  it.each(SAVES)("%s: the cached member is read again", async (_name, useSave) => {
    send.mockResolvedValue(SAVED);
    const { save, outOfDate } = setup(useSave);
    expect(outOfDate()).toBe(false);
    await save();
    expect(outOfDate()).toBe(true);
  });

  it.each(SAVES)("%s: the screen's own handler still gets the answer", async (_name, useSave) => {
    send.mockResolvedValue(SAVED);
    const { save, cb } = setup(useSave);
    await save();
    expect(cb.onSuccess).toHaveBeenCalledTimes(1);
    expect(cb.onSuccess.mock.calls[0]?.[0]).toBe(SAVED);
    expect(cb.onError).not.toHaveBeenCalled();
  });

  it.each(SAVES)("%s: a failed save reads nothing again", async (_name, useSave) => {
    send.mockRejectedValue(new Error("network"));
    const { save, cb, outOfDate } = setup(useSave);
    await save();
    expect(outOfDate()).toBe(false);
    expect(cb.onSuccess).not.toHaveBeenCalled();
    expect(cb.onError).toHaveBeenCalledTimes(1);
  });
});
