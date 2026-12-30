/**
 * Coming back from Google, X or GitHub: "Access denied" is for an account
 * the server refused. When it never looked, the page says that instead, and
 * only a fixed word travels in the address.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
  serverEnv: { BCC_OAUTH_BRIDGE_SECRET: "test-secret" },
}));
const cookieSet = vi.fn();
vi.mock("next/headers", () => ({ cookies: async () => ({ set: cookieSet }) }));

const { authOptions } = await import("@/lib/auth");
const { signInErrorCopy } = await import("@/lib/auth/sign-in-errors");

const fetchMock = vi.fn();
beforeEach(() => {
  vi.useFakeTimers();
  fetchMock.mockReset();
  cookieSet.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const refusal = (code: string, status: number) => () =>
  Promise.resolve(new Response(JSON.stringify({
    error: { code, message: "Server text about jo@example.com", status, data: { retry_after_seconds: 42 } }, _meta: {},
  }), { status }));
const errorPage = (status: number) => () =>
  Promise.resolve(new Response("<h1>Error establishing a database connection</h1>", { status }));
const dropped = () => Promise.reject(new TypeError("fetch failed"));
const member = () =>
  Promise.resolve(new Response(JSON.stringify({ data: { token: "t", user_id: 7, handle: "jo", expires_in: 9 }, _meta: {} })));
const newcomer = () =>
  Promise.resolve(new Response(JSON.stringify({ data: { status: "handle_required", provider_token: "pt", email: "" }, _meta: {} })));

async function comeBack(provider = "google"): Promise<unknown> {
  const signIn = authOptions.callbacks?.signIn as unknown as (a: Record<string, unknown>) => Promise<unknown>;
  const outcome = signIn({
    account: { type: "oauth", provider, providerAccountId: "p-secret-1" },
    user: { email: "jo@example.com", name: "Jo" },
    profile: { email: "jo@example.com", email_verified: true },
  });
  await vi.runAllTimersAsync();
  return outcome;
}

describe("the account was never looked at", () => {
  it.each([
    ["the connection failed", dropped],
    ["the host's database error page", errorPage(500)],
    ["a 502", errorPage(502)],
    ["an answer that isn't ours", () => Promise.resolve(new Response('{"hello":1}'))],
    ["the server says it is unavailable", refusal("bcc_unavailable", 503)],
  ])("%s, twice: two tries, then the page that says so", async (_l, answer) => {
    fetchMock.mockImplementation(answer);
    expect(await comeBack()).toBe("/auth-error?error=NoAnswer");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["before any answer", () => Promise.reject(new DOMException("timed out", "TimeoutError"))],
    ["in the middle of the answer", () => Promise.resolve({
      ok: true, status: 200, json: () => Promise.reject(new DOMException("timed out", "TimeoutError")),
    })],
  ])("the time is up %s: one try, then the page that says so", async (_l, answer) => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    fetchMock.mockImplementation(answer);
    expect(await comeBack()).toBe("/auth-error?error=NoAnswer");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(timeout).toHaveBeenCalledExactlyOnceWith(8_000);
    expect((fetchMock.mock.calls[0]?.[1] as RequestInit).signal).toBe(timeout.mock.results[0]?.value);
    timeout.mockRestore();
  });

  it("the question that fetches the session is asked once more too", async () => {
    fetchMock.mockImplementationOnce(dropped).mockImplementationOnce(member);
    const jwt = authOptions.callbacks?.jwt as unknown as (a: Record<string, unknown>) => Promise<Record<string, unknown>>;
    const outcome = jwt({
      token: {},
      account: { type: "oauth", provider: "google", providerAccountId: "p-secret-1" },
      user: { email: "jo@example.com" },
      profile: { email: "jo@example.com", email_verified: true },
    });
    await vi.runAllTimersAsync();
    expect(await outcome).toMatchObject({ id: "7", handle: "jo", bccToken: "t" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("the second try signs a member in, and is signed anew", async () => {
    fetchMock.mockImplementationOnce(dropped).mockImplementationOnce(member);
    expect(await comeBack()).toBe(true);
    const [first, second] = fetchMock.mock.calls.map(([, init]) => (init as RequestInit).headers as Record<string, string>);
    expect(first?.["X-Bcc-Oauth-Nonce"]).toBeTruthy();
    expect(second?.["X-Bcc-Oauth-Nonce"]).not.toBe(first?.["X-Bcc-Oauth-Nonce"]);
    expect(second?.["X-Bcc-Oauth-Signature"]).not.toBe(first?.["X-Bcc-Oauth-Signature"]);
  });

  it("the second try sends a newcomer on to pick a handle", async () => {
    fetchMock.mockImplementationOnce(errorPage(500)).mockImplementationOnce(newcomer);
    expect(await comeBack()).toBe("/signup/complete-profile?provider=google");
  });

  it("too many tries: one try, and its own word", async () => {
    fetchMock.mockImplementation(refusal("bcc_rate_limited", 429));
    expect(await comeBack("twitter")).toBe("/auth-error?error=TooManySignIns");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("the server refused the account, or we can't tell", () => {
  it.each([
    ["belongs to another member", refusal("bcc_conflict", 409)],
    ["can't be used", refusal("bcc_invalid_state", 409)],
    ["bridge refused", refusal("bcc_unauthorized", 401)],
    ["a fault it reported", refusal("bcc_internal_error", 500)],
    ["a code we don't know", refusal("bcc_brand_new", 400)],
  ])("%s: Access denied, after one try", async (_l, answer) => {
    fetchMock.mockImplementation(answer);
    expect(await comeBack()).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("a cookie that can't be set isn't blamed on the connection", async () => {
    fetchMock.mockImplementation(newcomer);
    cookieSet.mockImplementation(() => { throw new TypeError("no cookies here"); });
    expect(await comeBack()).toBe(false);
  });
});

describe("what the page then says", () => {
  it("names no account in either sentence", () => {
    expect(signInErrorCopy("NoAnswer")).toEqual({
      heading: "We couldn't sign you in",
      subheading: "We couldn't reach BCC, so your account wasn't checked. Try again in a moment.",
    });
    expect(signInErrorCopy("TooManySignIns")).toEqual({
      heading: "Too many sign-ins",
      subheading: "Wait a minute, then try again.",
    });
  });

  it.each(["noanswer", "NoAnswer ", "bcc_conflict", "suspended", "NoAnswer&x=1"])("'%s' in the address picks the general sentence", (value) => {
    expect(signInErrorCopy(value).heading).toBe("Sign-in error");
  });
});
