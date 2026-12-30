/**
 * A new OAuth member leaves NextAuth's callback with the provider token in
 * a cookie, and with no token and no email address in the URL
 * (lib/auth/provider-token-handoff.ts says why).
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
/** /auth/oauth for a new member. X never supplies an email, so the backend returns "". */
const handleRequired = (email: string) =>
  bridge({ status: "handle_required", provider_token: "pt-secret+/=", email });

type Cb = (a: Record<string, unknown>) => Promise<unknown>;
const signIn = (provider: "google" | "twitter") =>
  (authOptions.callbacks?.signIn as unknown as Cb)({
    account: { type: "oauth", provider, providerAccountId: `${provider}-1` },
    user: { email: provider === "google" ? "me@example.com" : null, name: "Me" },
    profile: provider === "google" ? { email: "me@example.com", email_verified: true } : {},
  });

// {"pt":"pt-secret+/=","collect_email":false|true}, URI-encoded by Next.
const GOOGLE_VALUE = "%7B%22pt%22%3A%22pt-secret%2B%2F%3D%22%2C%22collect_email%22%3Afalse%7D";
const X_VALUE = "%7B%22pt%22%3A%22pt-secret%2B%2F%3D%22%2C%22collect_email%22%3Atrue%7D";
const ATTRS = "Path=/signup/complete-profile; Expires=Thu, 01 Jan 2026 00:05:00 GMT; Max-Age=300";

describe("signIn: a new OAuth member", () => {
  it("redirects with neither the token nor the email address in the URL", async () => {
    vi.stubEnv("NEXTAUTH_URL", "https://bluecollarcrypto.io");
    fetchMock.mockResolvedValue(handleRequired("me@example.com"));
    const redirect = String(await signIn("google"));
    expect(redirect).toBe("/signup/complete-profile?provider=google");
    expect(redirect).not.toContain("pt-secret");
    expect(redirect).not.toContain("example.com");
    expect(redirect).not.toContain("email");
  });

  it("sets the cookie on the response: this path only, 5 minutes, Lax, Secure, readable by script", async () => {
    vi.stubEnv("NEXTAUTH_URL", "https://bluecollarcrypto.io");
    fetchMock.mockResolvedValue(handleRequired("me@example.com"));
    await signIn("google");
    expect(jar.headers.getSetCookie()).toEqual([
      `bcc_oauth_pt=${GOOGLE_VALUE}; ${ATTRS}; Secure; SameSite=lax`,
    ]);
  });

  it("the cookie says whether to ask for an email, never the address", async () => {
    vi.stubEnv("NEXTAUTH_URL", "https://bluecollarcrypto.io");
    fetchMock.mockResolvedValue(handleRequired("me@example.com"));
    await signIn("google");
    const line = jar.headers.getSetCookie().join("\n");
    expect(line).not.toContain("example.com");
    expect(line).not.toContain("%40");
  });

  it("X (no email from the provider): the cookie says to ask for one, the URL names only the provider", async () => {
    vi.stubEnv("NEXTAUTH_URL", "https://bluecollarcrypto.io");
    fetchMock.mockResolvedValue(handleRequired(""));
    expect(await signIn("twitter")).toBe("/signup/complete-profile?provider=twitter");
    expect(jar.headers.getSetCookie()).toEqual([
      `bcc_oauth_pt=${X_VALUE}; ${ATTRS}; Secure; SameSite=lax`,
    ]);
  });

  it("is not Secure when the app runs on http (local dev)", async () => {
    vi.stubEnv("NEXTAUTH_URL", "http://localhost:3000");
    fetchMock.mockResolvedValue(handleRequired("me@example.com"));
    await signIn("google");
    expect(jar.headers.getSetCookie()).toEqual([`bcc_oauth_pt=${GOOGLE_VALUE}; ${ATTRS}; SameSite=lax`]);
  });

  it("if the cookie cannot be set, sign-in fails instead of falling back to the URL", async () => {
    vi.stubEnv("NEXTAUTH_URL", "https://bluecollarcrypto.io");
    fetchMock.mockResolvedValue(handleRequired("me@example.com"));
    jar.fail = true;
    expect(await signIn("google")).toBe(false);
  });
});

describe("signIn: an existing member", () => {
  it("signs straight in and sets no cookie", async () => {
    vi.stubEnv("NEXTAUTH_URL", "https://bluecollarcrypto.io");
    fetchMock.mockResolvedValue(
      bridge({ token: "jwt", user_id: 7, handle: "jo", expires_in: 3600, in_good_standing: true }),
    );
    expect(await signIn("google")).toBe(true);
    expect(jar.headers.getSetCookie()).toEqual([]);
  });
});
