import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), archive: vi.fn(), pin: vi.fn(), publish: vi.fn() }));
vi.mock("@/hooks/useViewerScope", () => ({ useViewerScope: () => "fixture-viewer" }));
vi.mock("@/lib/api/announcement-endpoints", () => ({
  createAnnouncement: api.create, updateAnnouncement: api.update, archiveAnnouncement: api.archive,
  setAnnouncementPin: api.pin, publishAnnouncement: api.publish,
  createAnnouncementComment: vi.fn(), getAnnouncementAsClient: vi.fn(), getAnnouncementRotator: vi.fn(),
  listAnnouncementComments: vi.fn(), listAnnouncements: vi.fn(), listOwnerAnnouncements: vi.fn(), removeAnnouncementComment: vi.fn(),
}));

import { useArchiveAnnouncement, useCreateAnnouncement, usePublishAnnouncement, useSetAnnouncementPin, useUpdateAnnouncement } from "@/hooks/useAnnouncements";
import { BccApiError } from "@/lib/api/types";

function useWriters() {
  return { create: useCreateAnnouncement(40), update: useUpdateAnnouncement(40, "ann_4"), archive: useArchiveAnnouncement(40, "ann_4"), pin: useSetAnnouncementPin(40), publish: usePublishAnnouncement(40) };
}

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe("announcement mutation result boundaries", () => {
  it.each(["create", "update", "archive", "pin", "publish"] as const)("refreshes uncertain %s results without caching a response or retrying the write", async (operation) => {
    const error = new BccApiError("bcc_unavailable", "RAW", 503, { error: { code: "bcc_unavailable", message: "RAW", status: 503, data: { reason: "result_unavailable", committed: true } }, _meta: { version: "v1" } });
    api[operation].mockRejectedValue(error);
    const client = new QueryClient({ defaultOptions: { mutations: { retry: 2, retryDelay: 0 } } });
    const confirmed = { title: "Last confirmed response" };
    client.setQueryData(["announcement", "ann_4", "fixture-viewer"], confirmed);
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const { result } = renderHook(useWriters, { wrapper });
    await act(async () => {
      const writers = result.current;
      const call = operation === "create" ? writers.create.mutateAsync({ title: "Draft", summary: "Summary", body: "Body", mode: "draft", comments_enabled: false })
        : operation === "update" ? writers.update.mutateAsync({ body: "New body" })
          : operation === "archive" ? writers.archive.mutateAsync()
            : operation === "pin" ? writers.pin.mutateAsync({ announcementId: "ann_4", pinned: true })
              : writers.publish.mutateAsync({ announcementId: "ann_4" });
      await expect(call).rejects.toBe(error);
    });
    expect(api[operation]).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["announcements", 40] });
    expect(client.getQueryData(["announcement", "ann_4", "fixture-viewer"])).toEqual(confirmed);
    if (operation !== "create") {
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ["announcement", "ann_4"] });
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ["announcement-comments", "ann_4"] });
    }
    client.clear();
  });
});
