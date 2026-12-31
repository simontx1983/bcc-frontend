// @vitest-environment node
/**
 * Coming back from Google, X or GitHub, our server is asked once, and its
 * answer becomes the session. The real NextAuth runs every step here, so an
 * update that no longer hands the same `account` to both callbacks shows up
 * as a failure; only the visit to the provider is replaced by its answer.
 */
import type { NextAuthOptions } from "next-auth";
import type { OAuthConfig } from "next-auth/providers/oauth";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { nextAuthBrowser } from "@/test-support/next-auth-server";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
  serverEnv: { BCC_OAUTH_BRIDGE_SECRET: "test-secret", ANALYTICS_ID_SECRET: null },
}));
const cookieSet = vi.fn();
vi.mock("next/headers", () => ({ cookies: async () => ({ set: cookieSet }) }));

const { authOptions } = await import("@/lib/auth");

const US = "http://localhost:3000";
const ANSWER = { expires_in: 604_800, token_type: "Bearer", in_good_standing: true };
const ofMember = (id: string) => ({ ...ANSWER, user_id: Number(id), handle: `member-${id}`, token: `key-of-${id}` });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** Our server. Each test says what it answers to a question about a provider account. */
const bridge = vi.fn<(providerId: string) => Promise<Response>>();
const logged = vi.fn();

/** The person's id at the provider is the code they come back with. */
interface Person { sub: string; email: string; email_verified: boolean }
const provider: OAuthConfig<Person> = {
  id: "google", name: "Google", type: "oauth", clientId: "id", clientSecret: "s", checks: ["state"],
  authorization: "https://provider.example/authorize",
  token: { url: "https://provider.example/token", request: async ({ params }) => ({ tokens: { access_token: String(params.code) } }) },
  userinfo: {
    url: "https://provider.example/me",
    request: async ({ tokens }) => ({ sub: String(tokens.access_token), email: `p${tokens.access_token}@example.com`, email_verified: true }),
  },
  profile: (person) => ({ id: person.sub, email: person.email }) as never,
};
const OPTIONS: NextAuthOptions = {
  ...authOptions,
  secret: "test",
  debug: true,
  logger: { error: logged, warn: logged, debug: logged },
  providers: [provider],
};

/** One person, from the button to the page they end on, and the session they then have. */
async function signInAs(id: string) {
  const { request: go, cookies } = nextAuthBrowser(OPTIONS);
  const { csrfToken } = (await go("GET", "/api/auth/csrf")).json as { csrfToken: string };
  const atProvider = new URL((await go("POST", "/api/auth/signin/google", { csrfToken, callbackUrl: "/halls" })).to);
  const state = atProvider.searchParams.get("state") ?? "";
  const visited: string[] = [];
  let { to } = await go("GET", `/api/auth/callback/google?code=${id}&state=${encodeURIComponent(state)}`);
  visited.push(to);
  while (to.includes("/api/auth/") && visited.length < 5) {
    ({ to } = await go("GET", to));
    visited.push(to);
  }
  const page = new URL(to, US);
  const { json: session } = await go("GET", "/api/auth/session");
  return { page: `${page.pathname}${page.search}`, visited, cookies, session: session as Record<string, unknown> };
}
const hasSession = (cookies: Record<string, string>) =>
  Object.entries(cookies).some(([name, value]) => name.includes("session-token") && value !== "");

beforeEach(() => {
  process.env["NEXTAUTH_URL"] = US;
  bridge.mockReset().mockImplementation(async (id) => json({ data: ofMember(id) }));
  logged.mockReset();
  cookieSet.mockReset();
  // The test browser asks it for our address. NextAuth's encryption doesn't run in jsdom.
  vi.stubGlobal("window", { location: { origin: US } });
  vi.stubGlobal("fetch", (_url: string, init: RequestInit) =>
    bridge((JSON.parse(String(init.body)) as { provider_id: string }).provider_id));
});
afterEach(() => vi.unstubAllGlobals());

describe("one sign-in, one question", () => {
  it("the answer to it becomes the session", async () => {
    const { page, session } = await signInAs("7");
    expect(page).toBe("/halls");
    expect(session).toMatchObject({ user: { id: "7", handle: "member-7" }, bccToken: "key-of-7", bccSignIn: "live" });
    expect(bridge).toHaveBeenCalledTimes(1);
  });

  it("a second question that would be refused is never asked", async () => {
    bridge.mockImplementationOnce(async (id) => json({ data: ofMember(id) }))
      .mockImplementation(async () => json({ error: { code: "bcc_rate_limited" } }, 429));
    expect((await signInAs("7")).session["bccSignIn"]).toBe("live");
  });

  it("two members at the same moment each get their own, whoever is answered first", async () => {
    const waiting: Array<() => void> = [];
    bridge.mockImplementation((id) => new Promise((resolve) => {
      waiting.push(() => resolve(json({ data: ofMember(id) })));
      if (waiting.length === 2) waiting.reverse().forEach((answer) => answer());
    }));
    const [seven, eight] = await Promise.all([signInAs("7"), signInAs("8")]);
    expect(seven.session).toMatchObject({ user: { id: "7" }, bccToken: "key-of-7" });
    expect(eight.session).toMatchObject({ user: { id: "8" }, bccToken: "key-of-8" });
  });

  it("the same person signing in again is asked about again", async () => {
    await signInAs("7");
    bridge.mockImplementation(async (id) => json({ data: { ...ofMember(id), token: "newer-key" } }));
    expect((await signInAs("7")).session["bccToken"]).toBe("newer-key");
    expect(bridge).toHaveBeenCalledTimes(2);
  });

  it("a new person still goes on to pick a handle, without a session", async () => {
    bridge.mockImplementation(async () => json({ data: { status: "handle_required", provider_token: "pt", email: "" } }));
    const { page, cookies } = await signInAs("9");
    expect(page).toBe("/signup/complete-profile?provider=google");
    expect(hasSession(cookies)).toBe(false);
  });

  it("the key is in no address and no log line", async () => {
    const { visited, session } = await signInAs("7");
    expect(session["bccToken"]).toBe("key-of-7");
    expect(logged).toHaveBeenCalledWith("OAUTH_CALLBACK_RESPONSE", expect.anything());
    expect(`${visited.join()}${JSON.stringify(logged.mock.calls)}`).not.toContain("key-of-7");
  });
});

describe("an answer without a key", () => {
  it.each([
    ["no key", {}],
    ["an empty key", { ...ANSWER, user_id: 7, handle: "member-7", token: "" }],
    ["a status we don't know", { status: "brand_new" }],
  ])("%s: no session, and the sign-in page says it went wrong", async (_name, data) => {
    bridge.mockImplementation(async () => json({ data }));
    const { page, cookies, session } = await signInAs("7");
    expect(page).toMatch(/^\/login\?.*error=Callback$/);
    expect(hasSession(cookies)).toBe(false);
    expect(session).toEqual({});
    expect(bridge).toHaveBeenCalledTimes(1);
  });
});

describe("the jwt callback by itself", () => {
  type Callback = (args: Record<string, unknown>) => Promise<unknown>;
  const { signIn, jwt } = authOptions.callbacks as unknown as { signIn: Callback; jwt: Callback };
  const account = () => ({ type: "oauth", provider: "google", providerAccountId: "7" });
  const person = { user: { email: "p7@example.com" }, profile: { email: "p7@example.com", email_verified: true } };

  it("makes nothing without an answer, and doesn't ask", async () => {
    await expect(jwt({ token: {}, account: account(), ...person })).rejects.toThrow("bcc_oauth_answer_missing");
    expect(bridge).not.toHaveBeenCalled();
  });

  it("an answer is for that request only, and used once", async () => {
    const mine = account();
    expect(await signIn({ account: mine, ...person })).toBe(true);
    await expect(jwt({ token: {}, account: account(), ...person })).rejects.toThrow("bcc_oauth_answer_missing");
    expect(await jwt({ token: {}, account: mine, ...person })).toMatchObject({ bccToken: "key-of-7" });
    await expect(jwt({ token: {}, account: mine, ...person })).rejects.toThrow("bcc_oauth_answer_missing");
    expect(JSON.stringify(mine)).not.toContain("key-of-7");
  });
});
