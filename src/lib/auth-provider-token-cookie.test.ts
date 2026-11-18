/**
 * The OAuth provider token leaves NextAuth's callback in a cookie, never
 * in the URL (lib/auth/provider-token-handoff.ts says why).
 *
 * The signIn callback runs inside NextAuth's App Router route handler, and
 * Next merges a cookie set there via cookies().set() into the handler's
 * response (app-route/module.js, "cookies were set in the handler"). Here
 * next/headers hands back Next's own ResponseCookies over a Headers object,
 * so the assertion is on the exact Set-Cookie line the 302 would carry.
 * That the browser stores it is proven by the real Google sign-up smoke.
 */

import { ResponseCookies } from "next/dist/server/web/spec-extension/cookies";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
  serverEnv: { BCC_OAUTH_BRIDGE_SECRET: "test-secret" },
}));

const jar = vi.hoisted(() => ({ headers: new Headers(), fail: false }));
vi.mock("next/headers", () => ({
  cookies: async () => {
    if (jar.fail) throw new Error("cookies() outside a request scope");
    return new ResponseCookies(jar.headers);
  },
}));

const { authOptions } = await import("@/lib/auth");

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  jar.headers = new Headers();
  jar.fail = false;
  // Next writes Expires alongside Max-Age; a fixed clock pins it.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const bridge = (data: Record<string, unknown>) =>
  new Response(JSON.stringify({ data, _meta: { version: "v1" } }), { status: 200 });
const handleRequired = () =>
  bridge({ status: "handle_required", provider_token: "pt-secret+/=", email: "me@example.com" });

type Cb = (a: Record<string, unknown>) => Promise<unknown>;
const signIn = () =>
  (authOptions.callbacks?.signIn as unknown as Cb)({
    account: { type: "oauth", provider: "google", providerAccountId: "g-1" },
    user: { email: "me@example.com", name: "Me" },
    profile: { email_verified: true },
  });

describe("signIn: a new OAuth member", () => {
  it("redirects with no token in the URL", async () => {
    vi.stubEnv("NEXTAUTH_URL", "https://bluecollarcrypto.io");
    fetchMock.mockResolvedValue(handleRequired());
    const redirect = await signIn();
    expect(redirect).toBe("/signup/complete-profile?email=me%40example.com&provider=google");
    expect(String(redirect)).not.toContain("pt-secret");
  });

  it("sets the token cookie on the response: this path only, 5 minutes, Lax, Secure, readable by script", async () => {
    vi.stubEnv("NEXTAUTH_URL", "https://bluecollarcrypto.io");
    fetchMock.mockResolvedValue(handleRequired());
    await signIn();
    expect(jar.headers.getSetCookie()).toEqual([
      "bcc_oauth_pt=pt-secret%2B%2F%3D; Path=/signup/complete-profile; Expires=Thu, 01 Jan 2026 00:05:00 GMT; Max-Age=300; Secure; SameSite=lax",
    ]);
  });

  it("is not Secure when the app runs on http (local dev)", async () => {
    vi.stubEnv("NEXTAUTH_URL", "http://localhost:3000");
    fetchMock.mockResolvedValue(handleRequired());
    await signIn();
    expect(jar.headers.getSetCookie()).toEqual([
      "bcc_oauth_pt=pt-secret%2B%2F%3D; Path=/signup/complete-profile; Expires=Thu, 01 Jan 2026 00:05:00 GMT; Max-Age=300; SameSite=lax",
    ]);
  });

  it("if the cookie cannot be set, sign-in fails instead of falling back to the URL", async () => {
    vi.stubEnv("NEXTAUTH_URL", "https://bluecollarcrypto.io");
    fetchMock.mockResolvedValue(handleRequired());
    jar.fail = true;
    expect(await signIn()).toBe(false);
  });
});

describe("signIn: an existing member", () => {
  it("signs straight in and sets no token cookie", async () => {
    vi.stubEnv("NEXTAUTH_URL", "https://bluecollarcrypto.io");
    fetchMock.mockResolvedValue(
      bridge({ token: "jwt", user_id: 7, handle: "jo", expires_in: 3600, in_good_standing: true }),
    );
    expect(await signIn()).toBe(true);
    expect(jar.headers.getSetCookie()).toEqual([]);
  });
});
