import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ status: "unauthenticated", read: vi.fn() }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: state.status }) }));
vi.mock("@/lib/api/me-reliability-endpoints", () => ({ getMeReliabilityAsClient: state.read }));
import { useMeReliability } from "./useMeReliability";

afterEach(() => { cleanup(); state.read.mockReset(); state.status = "unauthenticated"; });

it("waits for an authenticated session and forwards cancellation to the typed client", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const data = { marker: "self-only" };
  state.read.mockResolvedValue(data);
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const view = renderHook(() => useMeReliability(), { wrapper });
  expect(state.read).not.toHaveBeenCalled();
  state.status = "authenticated";
  view.rerender();
  await waitFor(() => expect(view.result.current.data).toEqual(data));
  expect(state.read).toHaveBeenCalledTimes(1);
  expect(state.read.mock.calls[0]?.[0]).toBeInstanceOf(AbortSignal);
  view.unmount();
  client.clear();
});
