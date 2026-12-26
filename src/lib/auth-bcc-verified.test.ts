/**
 * The "bcc-verified" sign-in builds the session from GET /auth/session.
 *
 * The page posts one thing, the token. Whose session it is, its expiry and
 * the display flags are the server's answer; any other posted field is
 * ignored, which is also what lets a tab from an earlier deployment (it
 * still posts them) sign in as before. A failure gives no session at all.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
  serverEnv: { BCC_OAUTH_BRIDGE_SECRET: "test-secret", ANALYTICS_ID_SECRET: null },
}));

const { authOptions, resolveBccSession } = await import("@/lib/auth");

const fetchMock = vi.fn();
const NOW = Date.UTC(2026, 11, 22, 0, 0, 0);
const EXP = NOW / 1000 + 3600;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const ok = (data: unknown) => new Response(JSON.stringify({ data, _meta: { version: "v1" } }), { status: 200 });
const refused = (status: number, code: string) =>
  new Response(JSON.stringify({ error: { code, message: "RAW" } }), { status });

const ANSWER = {
  user_id: 42,
  handle: "real-handle",
  in_good_standing: true,
  suspended: false,
  can_moderate: false,
  expires_at: EXP,
};
const USER = {
  id: "42",
  handle: "real-handle",
  bccToken: "tok-1",
  bccTokenExpiresAt: EXP * 1000,
  inGoodStanding: true,
  suspended: false,
  canModerate: false,
};

/** The provider as NextAuth holds it. */
function verified() {
  type Provider = {
    options?: {
      id?: string;
      credentials: Record<string, unknown>;
      authorize: (c: Record<string, string>) => Promise<unknown>;
    };
  };
  const options = (authOptions.providers as unknown as Provider[]).find((p) => p.options?.id === "bcc-verified")?.options;
  if (options === undefined) throw new Error("bcc-verified provider not found");
  return options;
}

describe("resolveBccSession", () => {
  it("asks GET /auth/session with the token as Bearer, uncached, and maps the answer", async () => {
    fetchMock.mockResolvedValue(ok(ANSWER));
    expect(await resolveBccSession("tok-1")).toEqual(USER);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://wp.example/wp-json/bcc/v1/auth/session");
    expect(init.method).toBe("GET");
    expect((init.headers as Record<string, string>)["Authorization"]).toBe("Bearer tok-1");
    expect(init.cache).toBe("no-store");
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it.each([["absent", undefined], ["a string", "true"], ["null", null]])("good standing %s counts as false", async (_l, value) => {
    fetchMock.mockResolvedValue(ok({ ...ANSWER, in_good_standing: value }));
    expect((await resolveBccSession("tok-1")).inGoodStanding).toBe(false);
  });

  it.each([
    [401, "bcc_unauthorized"],
    [409, "bcc_invalid_state"],
    [429, "bcc_rate_limited"],
    [503, "bcc_unavailable"],
  ])("a %i gives no session: throws %s", async (status, code) => {
    fetchMock.mockResolvedValue(refused(status, code));
    await expect(resolveBccSession("tok-1")).rejects.toThrow(code);
  });

  it("an error page with no code is bcc_unknown", async () => {
    fetchMock.mockResolvedValue(new Response("<html>", { status: 502 }));
    await expect(resolveBccSession("tok-1")).rejects.toThrow("bcc_unknown");
  });

  it("a request that never arrives, or times out, is bcc_network_error", async () => {
    fetchMock.mockRejectedValue(new DOMException("timed out", "TimeoutError"));
    await expect(resolveBccSession("tok-1")).rejects.toThrow("bcc_network_error");
  });

  it.each([
    ["no body", undefined],
    ["a user_id that isn't a number", { ...ANSWER, user_id: "42" }],
    ["user_id 0", { ...ANSWER, user_id: 0 }],
    ["a fractional user_id", { ...ANSWER, user_id: 4.2 }],
    ["an empty handle", { ...ANSWER, handle: "" }],
    ["no handle", { ...ANSWER, handle: null }],
    ["no expiry", { ...ANSWER, expires_at: undefined }],
    ["an expiry that isn't a number", { ...ANSWER, expires_at: String(EXP) }],
    ["an expiry that is reached", { ...ANSWER, expires_at: NOW / 1000 }],
  ])("%s gives no session", async (_label, data) => {
    fetchMock.mockResolvedValue(ok(data));
    await expect(resolveBccSession("tok-1")).rejects.toThrow("bcc_invalid_envelope");
  });
});

describe("the bcc-verified provider", () => {
  it("takes one credential: the token", () => {
    expect(Object.keys(verified().credentials)).toEqual(["token"]);
  });

  it("a tab from an earlier deployment signs in; everything but its token is ignored", async () => {
    fetchMock.mockResolvedValue(ok(ANSWER));
    const user = await verified().authorize({
      token: "tok-1",
      user_id: "7",
      handle: "someone-else",
      expires_in: "999999999",
      in_good_standing: "false",
      can_moderate: "true",
      suspended: "true",
    });
    expect(user).toEqual(USER);
  });

  it("the server's refusal is final, whatever else is posted", async () => {
    fetchMock.mockResolvedValue(refused(401, "bcc_unauthorized"));
    await expect(
      verified().authorize({ token: "tok-1", user_id: "42", handle: "real-handle", expires_in: "3600" }),
    ).rejects.toThrow("bcc_unauthorized");
  });

  it.each([[{}], [{ token: "" }]])("no token (%o) is bcc_invalid_request, with no request", async (body) => {
    await expect(verified().authorize(body)).rejects.toThrow("bcc_invalid_request");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
