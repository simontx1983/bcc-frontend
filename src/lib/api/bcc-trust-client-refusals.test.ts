/**
 * What a refused /bcc-trust/v1/ request says. The server wraps every error of
 * this namespace as `{error: {code, message, status, data?}, _meta}`, the
 * same as /bcc/v1/. The reason (code and data) must reach the caller, and a
 * 401 must still go through the shared classifier.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://bcc.test" } }));

const getSession = vi.fn();
vi.mock("next-auth/react", () => ({ getSession: () => getSession(), signOut: vi.fn() }));

const endSession = vi.fn();
vi.mock("@/lib/auth/session-boundary", () => ({
  endSession: (reason: string, options?: unknown) => {
    endSession(reason, options);
    return Promise.resolve({});
  },
  currentViewerEpoch: () => 0,
  isPrivateRenderBlocked: () => false,
  isStaleEpoch: () => false,
}));

import { bccTrustFetch } from "@/lib/api/bcc-trust-client";
import { isAccountSuspended, retryAfterSeconds, retryTransientRead } from "@/lib/api/errors";
import { BccApiError } from "@/lib/api/types";
import { __resetPendingBearerForTests } from "@/lib/auth/current-bearer";

const BEARER = `h.${Buffer.from(JSON.stringify({ sub: "7", user_id: 7, tv: 1 })).toString("base64url")}.s`;

const refusal = (code: string, status: number, data?: Record<string, unknown>) => ({
  error: { code, message: "For the log.", status, ...(data !== undefined ? { data } : {}) },
  _meta: { version: "v1" },
});

let refreshes: number;

function serverAnswers(body: unknown, status: number) {
  vi.stubGlobal("fetch", async (url: string) => {
    if (String(url).includes("/auth/refresh")) {
      refreshes += 1;
      return Response.json(refusal("bcc_unauthorized", 401), { status: 401 });
    }
    return Response.json(body, { status });
  });
}

async function failureOf(path: string): Promise<BccApiError> {
  const err = await bccTrustFetch(path, { method: "POST" }).then(
    () => null,
    (reason: unknown) => reason,
  );
  expect(err).toBeInstanceOf(BccApiError);
  return err as BccApiError;
}

beforeEach(() => {
  refreshes = 0;
  endSession.mockClear();
  __resetPendingBearerForTests();
  getSession.mockResolvedValue({
    bccToken: BEARER,
    bccTokenExpiresAt: Date.now() + 60_000,
    user: { id: "7", handle: "a" },
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("a refused /bcc-trust/v1/ request keeps its reason", () => {
  it("a suspended account", async () => {
    serverAnswers(refusal("bcc_forbidden", 403, { reason_code: "account_suspended" }), 403);
    const err = await failureOf("/endorse");
    expect(isAccountSuspended(err)).toBe(true);
    expect(err.status).toBe(403);
  });

  it("too many requests, with the server's wait", async () => {
    serverAnswers(refusal("bcc_rate_limited", 429, { retry_after_seconds: 12 }), 429);
    const err = await failureOf("/x/verify-share");
    expect(err.code).toBe("bcc_rate_limited");
    expect(retryAfterSeconds(err)).toBe(12);
  });

  it.each([
    ["/x/auth", "x_not_configured", 500],
    ["/x/verify-share", "share_not_found", 404],
    ["/github/auth", "github_not_configured", 500],
    ["/github/complete", "bcc_no_pending_link", 400],
  ])("%s refused with %s", async (path, code, status) => {
    serverAnswers(refusal(code, status), status);
    const err = await failureOf(path);
    expect([err.code, err.status]).toEqual([code, status]);
  });

  it("a read that can't succeed is not asked again", async () => {
    serverAnswers(refusal("github_not_configured", 500), 500);
    expect(retryTransientRead(0, await failureOf("/github/status"))).toBe(false);
  });

  it("only a 401 asks for a new session, and keeps its code", async () => {
    serverAnswers(refusal("bcc_token_expired", 401), 401);
    expect((await failureOf("/endorse")).code).toBe("bcc_token_expired");
    expect(refreshes).toBe(1);
    expect(endSession).toHaveBeenCalledWith("expired", { notice: "signed-out" });
  });

  it("a refusal other than a 401 leaves the session alone", async () => {
    serverAnswers(refusal("bcc_forbidden", 403, { reason_code: "account_suspended" }), 403);
    await failureOf("/endorse");
    expect(refreshes).toBe(0);
    expect(endSession).not.toHaveBeenCalled();
  });
});

describe("an answer without the envelope", () => {
  it("reads WordPress's own flat error", async () => {
    serverAnswers({ code: "rest_no_route", message: "No route.", data: { status: 404 } }, 404);
    expect((await failureOf("/endorse")).code).toBe("rest_no_route");
  });

  it.each([[null], [{ hello: 1 }], [[]]])("names JSON it doesn't know (%j) an unexpected status", async (body) => {
    serverAnswers(body, 502);
    const err = await failureOf("/endorse");
    expect([err.code, err.status, err.data]).toEqual(["bcc_unexpected_status", 502, null]);
  });
});
