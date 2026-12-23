/**
 * The app-wide React Query retry (app/providers.tsx): one retry, and only
 * for a failure a second try can pass. Every request starts a WordPress
 * request with its own database connection, so a retry that cannot
 * succeed is pure load, landing hardest on a server already refusing
 * connections.
 */

import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

// providers.tsx brings in the app's components, which read the API URL.
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));

import { createQueryClient } from "@/app/providers";
import {
  rateLimitedRetryDelay,
  retryRateLimitedRead,
  retryTransientRead,
  retryUnlessProfilePrivate,
  transientRetryDelay,
} from "@/lib/api/errors";
import { BccApiError, type ApiErrorBody } from "@/lib/api/types";

function apiError(code: string, status: number, data?: Record<string, unknown>): BccApiError {
  const body: ApiErrorBody = {
    error: { code, message: "x", status, ...(data !== undefined ? { data } : {}) },
    _meta: {} as ApiErrorBody["_meta"],
  };
  return new BccApiError(code, "x", status, body);
}

const rateLimited = (seconds?: number) =>
  apiError("bcc_rate_limited", 429, seconds === undefined ? undefined : { retry_after_seconds: seconds });

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("retryTransientRead: never retried", () => {
  it.each<[string, unknown]>([
    ["404 bcc_not_found", apiError("bcc_not_found", 404)],
    ["403 bcc_forbidden", apiError("bcc_forbidden", 403)],
    ["403 bcc_permission_denied", apiError("bcc_permission_denied", 403)],
    ["403 bcc_blocked", apiError("bcc_blocked", 403)],
    ["403 profile_private", apiError("bcc_forbidden", 403, { reason: "profile_private" })],
    ["400 bcc_invalid_request", apiError("bcc_invalid_request", 400)],
    // No refusing code, so only the status rule can stop it: pins `>= 400`.
    ["400 WordPress's own rest_invalid_param", apiError("rest_invalid_param", 400)],
    ["409 bcc_conflict", apiError("bcc_conflict", 409)],
    ["422, a code this client does not know", apiError("bcc_future_code", 422)],
    ["403 from the host (HTML page)", apiError("bcc_invalid_response", 403)],
    ["429 from the host (no API code, no wait)", apiError("bcc_invalid_response", 429)],
    ["503 bcc_push_not_configured (configuration)", apiError("bcc_push_not_configured", 503)],
    ["503 x_not_configured", apiError("x_not_configured", 503)],
    ["503 github_not_configured", apiError("github_not_configured", 503)],
    ["429 whose wait outlasts the cap", rateLimited(60)],
  ])("%s", (_name, err) => {
    expect(retryTransientRead(0, err)).toBe(false);
  });
});

describe("retryTransientRead: retried exactly once", () => {
  it.each<[string, unknown]>([
    ["500 host database-error page", apiError("bcc_invalid_response", 500)],
    ["500 bcc_internal_error", apiError("bcc_internal_error", 500)],
    ["502 JSON without the envelope", apiError("bcc_unexpected_status", 502)],
    ["503 bcc_unavailable", apiError("bcc_unavailable", 503)],
    ["508 host resource limit", apiError("bcc_invalid_response", 508)],
    ["network failure", new TypeError("Failed to fetch")],
    ["401 bcc_unauthorized", apiError("bcc_unauthorized", 401)],
    ["401 bcc_token_expired", apiError("bcc_token_expired", 401)],
    // Also the answer for a token superseded by another tab's refresh; the
    // API client, not this retry, decides when to sign out.
    ["401 bcc_token_invalid", apiError("bcc_token_invalid", 401)],
    ["408 request timeout", apiError("bcc_unexpected_status", 408)],
    ["429 with a wait inside the cap", rateLimited(5)],
    ["429 with no wait given", rateLimited()],
  ])("%s", (_name, err) => {
    expect(retryTransientRead(0, err)).toBe(true);
    expect(retryTransientRead(1, err)).toBe(false);
  });
});

describe("the helpers fall through to the app-wide rule", () => {
  it("retryUnlessProfilePrivate: a private profile and any other 403 are final", () => {
    expect(retryUnlessProfilePrivate(0, apiError("bcc_forbidden", 403, { reason: "profile_private" }))).toBe(false);
    expect(retryUnlessProfilePrivate(0, apiError("bcc_permission_denied", 403))).toBe(false);
    expect(retryUnlessProfilePrivate(0, apiError("bcc_not_found", 404))).toBe(false);
  });

  it("retryUnlessProfilePrivate: a 5xx, a 401 or a network failure gets one retry", () => {
    for (const err of [apiError("bcc_unavailable", 503), apiError("bcc_token_expired", 401), new TypeError("x")]) {
      expect(retryUnlessProfilePrivate(0, err)).toBe(true);
      expect(retryUnlessProfilePrivate(1, err)).toBe(false);
    }
  });

  it("retryRateLimitedRead: keeps its three 429 retries", () => {
    expect(retryRateLimitedRead(2, rateLimited())).toBe(true);
    expect(retryRateLimitedRead(3, rateLimited())).toBe(false);
    expect(retryRateLimitedRead(0, rateLimited(60))).toBe(false);
  });

  it("retryRateLimitedRead: a 4xx is final, a 5xx gets one retry", () => {
    expect(retryRateLimitedRead(0, apiError("bcc_invalid_request", 400))).toBe(false);
    expect(retryRateLimitedRead(0, apiError("bcc_forbidden", 403))).toBe(false);
    expect(retryRateLimitedRead(0, apiError("bcc_internal_error", 500))).toBe(true);
    expect(retryRateLimitedRead(1, apiError("bcc_internal_error", 500))).toBe(false);
  });
});

describe("the retry delay", () => {
  it("is one function under both names", () => {
    expect(transientRetryDelay).toBe(rateLimitedRetryDelay);
  });

  it("spreads React Query's backoff over 0.5×–1.5×", () => {
    const err = apiError("bcc_unavailable", 503);
    const random = vi.spyOn(Math, "random");
    random.mockReturnValue(0);
    expect(transientRetryDelay(0, err)).toBe(500);
    random.mockReturnValue(0.5);
    expect(transientRetryDelay(0, err)).toBe(1_000);
    expect(transientRetryDelay(1, err)).toBe(2_000);
    random.mockReturnValue(0.999);
    expect(transientRetryDelay(0, err)).toBe(1_499);
  });

  it("never waits past the cap", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.999);
    expect(transientRetryDelay(10, new TypeError("x"))).toBe(30_000);
  });

  it("a rate limit waits what the server says, never spread", () => {
    const random = vi.spyOn(Math, "random");
    for (const r of [0, 0.999]) {
      random.mockReturnValue(r);
      expect(transientRetryDelay(0, rateLimited(3))).toBe(3_250);
      expect(transientRetryDelay(0, rateLimited())).toBe(2_000);
    }
  });
});

describe("app/providers.tsx", () => {
  it("makes this the QueryClient's default", () => {
    const queries = createQueryClient().getDefaultOptions().queries;
    expect(queries?.retry).toBe(retryTransientRead);
    expect(queries?.retryDelay).toBe(transientRetryDelay);
    expect(queries).toMatchObject({ staleTime: 30_000, gcTime: 120_000, refetchOnWindowFocus: false });
  });

  function run(err: unknown) {
    // Math.random 0: the shortest spread delay (500 ms), so the test is quick.
    vi.spyOn(Math, "random").mockReturnValue(0);
    const client = createQueryClient();
    const fetcher = vi.fn().mockRejectedValue(err);
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children);
    const { result } = renderHook(() => useQuery({ queryKey: ["probe"], queryFn: fetcher }), { wrapper });
    return { result, fetcher };
  }

  it("a 404 costs one request", async () => {
    const { result, fetcher } = run(apiError("bcc_not_found", 404));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("a 503 costs two", async () => {
    const { result, fetcher } = run(apiError("bcc_unavailable", 503));
    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 3_000 });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
