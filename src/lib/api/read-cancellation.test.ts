/**
 * Reads that nothing waits for any more are aborted, not left running.
 *
 * Mention search fires per term, the comments list per drawer open and
 * sort, the Giphy config per composer. Their endpoints took no signal, so a
 * superseded term or a closed drawer kept its request going (the comments
 * hook even took React Query's signal and dropped it). Each endpoint now
 * forwards the signal to the fetch, and each hook passes React Query's.
 *
 * Mention search and the Giphy config also lost their own `retry: 1`, which
 * retried even a refusal: they follow the app's default rule now.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const bccFetchAsClient = vi.hoisted(() => vi.fn());

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example/wp-json/bcc/v1" } }));
vi.mock("@/lib/api/client", () => ({ bccFetchAsClient }));

const { searchMentions } = await import("@/lib/api/mentions-endpoints");
const { listComments } = await import("@/lib/api/comment-endpoints");
const { getGiphyIntegration } = await import("@/lib/api/integrations-endpoints");
const { useMentionSearch } = await import("@/hooks/useMentionSearch");
const { useComments } = await import("@/hooks/useComments");
const { useGiphyIntegration } = await import("@/hooks/useGiphyIntegration");

function wrapper(qc: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client: qc }, children);
  };
}

function client() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

/** The signal each call to the API client carried, in order. */
function signals(): Array<AbortSignal | undefined> {
  return bccFetchAsClient.mock.calls.map((call) => (call[1] as { signal?: AbortSignal }).signal);
}

beforeEach(() => {
  bccFetchAsClient.mockReset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the endpoints forward the signal to the fetch", () => {
  it.each([
    ["searchMentions", (s?: AbortSignal) => searchMentions("ab", 8, s), "users/mention-search?q=ab&limit=8"],
    ["listComments", (s?: AbortSignal) => listComments({ feedId: "feed_1", limit: 20 }, s), "posts/feed_1/comments?limit=20"],
    ["getGiphyIntegration", (s?: AbortSignal) => getGiphyIntegration(s), "integrations/giphy"],
  ] as const)("%s", async (_name, call, path) => {
    bccFetchAsClient.mockResolvedValue({});
    const controller = new AbortController();
    await call(controller.signal);
    expect(bccFetchAsClient).toHaveBeenLastCalledWith(path, { method: "GET", signal: controller.signal });

    await call();
    expect(bccFetchAsClient).toHaveBeenLastCalledWith(path, { method: "GET" });
  });
});

describe("the hooks abort a read nothing waits for", () => {
  it("mention search: the next term aborts the previous term's request", async () => {
    vi.useFakeTimers();
    bccFetchAsClient.mockReturnValue(new Promise(() => {}));
    const { rerender } = renderHook(
      ({ query }) => useMentionSearch({ query, enabled: true }),
      { initialProps: { query: "ab" }, wrapper: wrapper(client()) },
    );
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    expect(bccFetchAsClient).toHaveBeenCalledTimes(1);
    const first = signals()[0];
    expect(first?.aborted).toBe(false);

    rerender({ query: "abc" });
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    expect(bccFetchAsClient).toHaveBeenCalledTimes(2);
    expect(first?.aborted).toBe(true);
    expect(signals()[1]?.aborted).toBe(false);
  });

  it("comments: closing the drawer aborts the page still loading", async () => {
    bccFetchAsClient.mockReturnValue(new Promise(() => {}));
    const { unmount } = renderHook(() => useComments("feed_1"), { wrapper: wrapper(client()) });
    await waitFor(() => expect(bccFetchAsClient).toHaveBeenCalledTimes(1));
    const signal = signals()[0];
    expect(signal?.aborted).toBe(false);
    unmount();
    expect(signal?.aborted).toBe(true);
  });

  it("Giphy config: a composer that unmounts aborts the read", async () => {
    bccFetchAsClient.mockReturnValue(new Promise(() => {}));
    const { unmount } = renderHook(() => useGiphyIntegration(), { wrapper: wrapper(client()) });
    await waitFor(() => expect(bccFetchAsClient).toHaveBeenCalledTimes(1));
    const signal = signals()[0];
    expect(signal?.aborted).toBe(false);
    unmount();
    expect(signal?.aborted).toBe(true);
  });
});

describe("retries follow the app default, not a hook's own", () => {
  // The client's default here is no retry, so a hook that still set its own
  // `retry: 1` would sit in a second attempt instead of failing.
  it("mention search fails after one request", async () => {
    vi.useFakeTimers();
    bccFetchAsClient.mockRejectedValue(new Error("refused"));
    const { result } = renderHook(() => useMentionSearch({ query: "ab", enabled: true }), {
      wrapper: wrapper(client()),
    });
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.isError).toBe(true);
    expect(bccFetchAsClient).toHaveBeenCalledTimes(1);
  });

  it("the Giphy config fails after one request", async () => {
    bccFetchAsClient.mockRejectedValue(new Error("refused"));
    const { result } = renderHook(() => useGiphyIntegration(), { wrapper: wrapper(client()) });
    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 500 });
    expect(bccFetchAsClient).toHaveBeenCalledTimes(1);
  });
});
