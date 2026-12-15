import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const writes = vi.hoisted(() => ({ status: vi.fn(), photo: vi.fn(), gif: vi.fn() }));
vi.mock("@/hooks/useCreatePost", () => ({
  useCreatePostMutation: () => ({ mutate: writes.status, isPending: false }),
  useCreatePhotoPostMutation: () => ({ mutate: writes.photo, isPending: false }),
  useCreateGifPostMutation: () => ({ mutate: writes.gif, isPending: false }),
}));
vi.mock("@/hooks/useSetPhotoAlt", () => ({ useSetPhotoAltMutation: () => ({ mutate: vi.fn() }) }));
vi.mock("@/lib/analytics/posthog", () => ({ captureAnalyticsEvent: vi.fn() }));

import { useInlineComposerSubmit } from "@/components/composer/useComposerSubmit";

const gif = { id: "fixture", url: "https://media.example/fixture.gif", preview_url: "https://media.example/preview.gif", width: 100, height: 100, title: "Fixture" };
beforeEach(() => vi.clearAllMocks());

describe("page submit dispatch", () => {
  it.each(["photo", "gif"] as const)("rejects stale %s state before any page or personal write", (kind) => {
    const onError = vi.fn();
    const { result } = renderHook(() => useInlineComposerSubmit({
      groupId: undefined, visibility: "members_only", hallFeed: undefined, pageId: 40, altText: "",
      onStatusSuccess: vi.fn(), onPhotoSuccess: vi.fn(), onGifSuccess: vi.fn(), onError,
    }));
    act(() => result.current.submit({ trimmed: "Page update", attachedFile: kind === "photo" ? new File(["fixture"], "fixture.png", { type: "image/png" }) : null, selectedGif: kind === "gif" ? gif : null }));
    expect(onError).toHaveBeenCalledWith("Page posts support text only. Remove the attachment before posting.");
    expect(writes.status).not.toHaveBeenCalled();
    expect(writes.photo).not.toHaveBeenCalled();
    expect(writes.gif).not.toHaveBeenCalled();
  });

  it.each(["photo", "gif"] as const)("preserves the ordinary personal %s branch", (kind) => {
    const { result } = renderHook(() => useInlineComposerSubmit({
      groupId: undefined, visibility: "members_only", hallFeed: undefined, pageId: undefined, altText: "",
      onStatusSuccess: vi.fn(), onPhotoSuccess: vi.fn(), onGifSuccess: vi.fn(), onError: vi.fn(),
    }));
    act(() => result.current.submit({ trimmed: "Personal update", attachedFile: kind === "photo" ? new File(["fixture"], "fixture.png", { type: "image/png" }) : null, selectedGif: kind === "gif" ? gif : null }));
    expect(writes[kind]).toHaveBeenCalledTimes(1);
    expect(writes.status).not.toHaveBeenCalled();
  });
});
