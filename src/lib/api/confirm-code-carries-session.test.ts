/**
 * A code and a resend are about the signed-in member's own account, so they
 * go out with the session when there is one. Runs the real client; only the
 * network and the session are stand-ins.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const getSession = vi.fn();
vi.mock("next-auth/react", () => ({
  getSession: () => getSession(),
  signOut: vi.fn(),
}));

const { resendVerification, verifyEmail } = await import("@/lib/api/auth-endpoints");

const fetchMock = vi.fn();

function sent(): { url: string; bearer: string | null; body: unknown } {
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
  return {
    url: String(url),
    bearer: new Headers(init.headers).get("authorization"),
    body: JSON.parse(String(init.body)) as unknown,
  };
}

function signedIn(): void {
  getSession.mockResolvedValue({ user: { id: "7" }, bccToken: "session-bearer" });
}

beforeEach(() => {
  getSession.mockReset().mockResolvedValue(null);
  fetchMock.mockReset().mockImplementation(async () =>
    new Response(JSON.stringify({ data: { ok: true }, _meta: {} }), {
      status: 200,
      headers: { "content-type": "application/json" },
    }),
  );
  vi.stubGlobal("fetch", fetchMock);
});

describe("a code", () => {
  it("goes out with the session of a signed-in member", async () => {
    signedIn();
    await verifyEmail({ email: "jo@example.com", code: "123456" });
    expect(sent()).toEqual({
      url: expect.stringContaining("/auth/verify-email") as string,
      bearer: "Bearer session-bearer",
      body: { email: "jo@example.com", code: "123456" },
    });
  });

  it("goes out without one when nobody is signed in", async () => {
    await verifyEmail({ email: "jo@example.com", code: "123456" });
    expect(sent().bearer).toBeNull();
  });
});

describe("a link", () => {
  it("names its account itself, so it never carries a session", async () => {
    signedIn();
    await verifyEmail({ token: "one-shot" });
    expect(sent()).toMatchObject({ bearer: null, body: { token: "one-shot" } });
    expect(getSession).not.toHaveBeenCalled();
  });
});

describe("a resend", () => {
  it("to an address goes out with the session of a signed-in member", async () => {
    signedIn();
    await resendVerification("jo@example.com");
    expect(sent()).toEqual({
      url: expect.stringContaining("/auth/resend-verification") as string,
      bearer: "Bearer session-bearer",
      body: { email: "jo@example.com" },
    });
  });

  it("to an address goes out without one when nobody is signed in", async () => {
    await resendVerification("jo@example.com");
    expect(sent().bearer).toBeNull();
  });

  it("by handle never carries a session", async () => {
    signedIn();
    await resendVerification({ identifier: "anvil" });
    expect(sent()).toMatchObject({ bearer: null, body: { identifier: "anvil" } });
  });
});
