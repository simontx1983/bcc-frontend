/** A changed handle is read into the session, one writer of the session at a time. */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, expect, it, vi } from "vitest";

const update = vi.fn();
vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
  serverEnv: {},
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "1", handle: "old" } }, status: "authenticated", update }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), replace: vi.fn() }) }));
vi.mock("@/lib/api/onboarding-endpoints", () => ({
  updateHandle: async () => ({ handle: "new", next_change_at: "2027-01-10T00:00:00Z" }),
}));

import { useUpdateHandle } from "@/hooks/useUpdateHandle";
import { __resetSessionLockForTests, acquireSessionLock } from "@/lib/auth/session-lock";

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

beforeEach(() => {
  __resetSessionLockForTests();
  update.mockReset().mockResolvedValue({ user: { handle: "new" } });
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
