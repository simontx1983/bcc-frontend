/**
 * "n / m fields filled" is the server's count, so the fields are read again
 * after a save. The read must never bring back a value or a visibility from
 * before another save that is still under way.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ read: vi.fn(), value: vi.fn(), visibility: vi.fn() }));
vi.mock("@/lib/api/profile-fields-endpoints", () => ({
  getProfileFields: (signal?: AbortSignal) => api.read(signal),
  patchProfileFieldValue: (key: string, value: string) => api.value(key, value),
  patchProfileFieldVisibility: (key: string, visibility: string) => api.visibility(key, visibility),
}));

import { useProfileFields, useUpdateProfileFieldValue, useUpdateProfileFieldVisibility } from "@/hooks/useProfileFields";

/** The server: what is saved, and what a read answers at that moment. */
let saved: { value: string; visibility: string };
const field = () => ({ key: "trade", ...saved });
const answer = () => ({ fields: [field()], stats: { filled: saved.value === "" ? 0 : 1, total: 1, completeness: saved.value === "" ? 0 : 100 } });

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

let client: QueryClient;
beforeEach(() => {
  saved = { value: "", visibility: "private" };
  api.read.mockReset().mockImplementation(async () => answer());
  api.value.mockReset().mockImplementation(async (_key, value) => { saved.value = value; return field(); });
  api.visibility.mockReset().mockImplementation(async (_key, visibility) => { saved.visibility = visibility; return field(); });
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
});
afterEach(() => client.clear());

async function open() {
  const view = renderHook(
    () => ({ list: useProfileFields(), value: useUpdateProfileFieldValue(), visibility: useUpdateProfileFieldVisibility() }),
    { wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> },
  );
  await waitFor(() => expect(view.result.current.list.data?.stats.filled).toBe(0));
  return view.result;
}

it("the count moves after a field is saved", async () => {
  const page = await open();
  act(() => page.current.value.mutate({ key: "trade", value: "Welder" }));
  await waitFor(() => expect(page.current.list.data?.stats).toEqual({ filled: 1, total: 1, completeness: 100 }));
  expect(api.read).toHaveBeenCalledTimes(2);
});

it("two saves at once cost one read, after the last one has ended", async () => {
  const page = await open();
  const slow = deferred<void>();
  api.visibility.mockImplementation(async (_key, visibility) => { await slow.promise; saved.visibility = visibility; return field(); });
  act(() => {
    page.current.value.mutate({ key: "trade", value: "Welder" });
    page.current.visibility.mutate({ key: "trade", visibility: "public" });
  });
  await waitFor(() => expect(page.current.value.isSuccess).toBe(true));
  expect(api.read).toHaveBeenCalledTimes(1);

  await act(async () => slow.resolve());
  await waitFor(() => expect(page.current.list.data?.stats.filled).toBe(1));
  expect(page.current.list.data?.fields[0]).toMatchObject({ value: "Welder", visibility: "public" });
  expect(api.read).toHaveBeenCalledTimes(2);
});

it("a save stops a read under way, so its older answer can't put anything back", async () => {
  const page = await open();
  const late = deferred<ReturnType<typeof answer>>();
  api.read.mockImplementationOnce(() => late.promise);
  act(() => page.current.value.mutate({ key: "trade", value: "Welder" }));
  await waitFor(() => expect(api.read).toHaveBeenCalledTimes(2));
  const old = answer();

  // Two saves: the visibility is saved at once, the other one is still under way.
  const slow = deferred<void>();
  api.value.mockImplementation(async (_key, value) => { await slow.promise; saved.value = value; return field(); });
  act(() => {
    page.current.value.mutate({ key: "trade", value: "Rigger" });
    page.current.visibility.mutate({ key: "trade", visibility: "public" });
  });
  await waitFor(() => expect(page.current.visibility.isSuccess).toBe(true));
  await act(async () => {
    late.resolve(old);
    // A drawing of its own, so an answer that is let through would show here.
    await new Promise((done) => setTimeout(done, 20));
  });
  expect(page.current.list.data?.fields[0]).toMatchObject({ value: "Welder", visibility: "public" });

  await act(async () => slow.resolve());
  await waitFor(() => expect(page.current.list.data?.stats.filled).toBe(1));
  expect(page.current.list.data?.fields[0]).toMatchObject({ value: "Rigger", visibility: "public" });
  expect(api.read).toHaveBeenCalledTimes(3);
});

it.each(["value", "visibility"] as const)("a save of the %s alone stops a read under way before it is sent", async (kind) => {
  const page = await open();
  api.read.mockImplementationOnce(() => new Promise(() => undefined));
  act(() => void page.current.list.refetch());
  await waitFor(() => expect(api.read).toHaveBeenCalledTimes(2));
  const underWay = api.read.mock.calls[1]?.[0] as AbortSignal;
  expect(underWay.aborted).toBe(false);

  let stoppedWhenSent = false;
  api[kind].mockImplementation(async () => { stoppedWhenSent = underWay.aborted; return field(); });
  act(() => {
    if (kind === "value") page.current.value.mutate({ key: "trade", value: "Welder" });
    else page.current.visibility.mutate({ key: "trade", visibility: "public" });
  });
  await waitFor(() => expect(page.current[kind].isSuccess).toBe(true));
  expect(stoppedWhenSent).toBe(true);
});
