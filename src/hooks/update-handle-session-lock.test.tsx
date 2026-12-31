/**
 * A changed handle is read into the session, one writer of the session at a
 * time, and the profile page is read again.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const update = vi.fn();
const { refresh, save } = vi.hoisted(() => ({ refresh: vi.fn(), save: vi.fn() }));
vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
  serverEnv: {},
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "1", handle: "old" } }, status: "authenticated", update }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, replace: vi.fn() }) }));
vi.mock("@/lib/api/onboarding-endpoints", () => ({
  updateHandle: save,
}));

import { ProfilePageRefreshProvider } from "@/components/profile/profile-page-refresh";
import { useUpdateHandle } from "@/hooks/useUpdateHandle";
import { __resetSessionLockForTests, acquireSessionLock } from "@/lib/auth/session-lock";

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

beforeEach(() => {
  __resetSessionLockForTests();
  update.mockReset().mockResolvedValue({ user: { handle: "new" } });
  refresh.mockReset();
  save.mockReset().mockResolvedValue({ handle: "new", next_change_at: "2027-01-10T00:00:00Z" });
});

it("waits for a renewal that is writing the session, then reads the handle", async () => {
  const release = await acquireSessionLock(1_000);
  const { result } = renderHook(() => useUpdateHandle(), { wrapper });
  let saved: Promise<unknown> = Promise.resolve();
  await act(async () => {
    saved = result.current.mutateAsync("new");
    await new Promise((done) => setTimeout(done, 20));
  });
  expect(update).not.toHaveBeenCalled();
  await act(async () => {
    release?.();
    await expect(saved).resolves.toMatchObject({ handle: "new", sessionRefreshed: true });
  });
  expect(update).toHaveBeenCalledExactlyOnceWith({ refreshHandle: true });
});

describe("the profile page after a new handle", () => {
  const keep = vi.fn((again: () => void) => again());
  const inTheTabs = ({ children }: { children: ReactNode }) =>
    wrapper({ children: <ProfilePageRefreshProvider value={keep}>{children}</ProfilePageRefreshProvider> });
  beforeEach(() => {
    keep.mockClear();
  });

  it("is read again through the tabs, which keep the refresh over a click", async () => {
    const { result } = renderHook(() => useUpdateHandle(), { wrapper: inTheTabs });
    await act(async () => { await result.current.mutateAsync("new"); });
    expect(keep).toHaveBeenCalledOnce();
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("is left alone when the handle was already the same", async () => {
    save.mockResolvedValue({ handle: "old", next_change_at: null });
    const { result } = renderHook(() => useUpdateHandle(), { wrapper: inTheTabs });
    await act(async () => { await result.current.mutateAsync("old"); });
    expect(keep).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });
});
