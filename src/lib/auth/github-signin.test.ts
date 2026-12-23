/**
 * GitHub sign-in: only a primary, verified, non-noreply address is ever
 * forwarded to the OAuth bridge, the provider id is the numeric GitHub id,
 * and the provider exists only when both settings are present.
 */

import { createRequire } from "node:module";
import { resolve } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
  serverEnv: { BCC_OAUTH_BRIDGE_SECRET: "test-secret" },
}));

const { fetchGitHubProfile, githubSignInConfigured, githubSignInProvider, verifiedPrimaryGitHubEmail } =
  await import("@/lib/auth/github-signin");

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const email = (over: Record<string, unknown> = {}) => ({
  email: "me@example.com",
  primary: true,
  verified: true,
  ...over,
});

/** `/user` then `/user/emails`, by path, whatever the call order. */
function githubSays(user: unknown, emails: unknown | Error, userStatus = 200, emailsStatus = 200) {
  fetchMock.mockImplementation((url: string) => {
    if (url.endsWith("/user/emails")) {
      return emails instanceof Error ? Promise.reject(emails) : Promise.resolve(json(emails, emailsStatus));
    }
    return Promise.resolve(json(user, userStatus));
  });
}

describe("verifiedPrimaryGitHubEmail", () => {
  it("keeps the entry that is both primary and verified", () => {
    expect(verifiedPrimaryGitHubEmail([email()])).toBe("me@example.com");
  });

  it("picks the primary one out of several", () => {
    expect(
      verifiedPrimaryGitHubEmail([
        email({ email: "old@example.com", primary: false }),
        email({ email: "main@example.com" }),
      ]),
    ).toBe("main@example.com");
  });

  it.each([
    ["not verified", [email({ verified: false })]],
    ["not primary", [email({ primary: false })]],
    ["primary and verified only as strings", [email({ primary: "true", verified: "true" })]],
    ["a verified one that is not primary, and a primary one that is not verified", [
      email({ email: "a@example.com", primary: false }),
      email({ email: "b@example.com", verified: false }),
    ]],
    ["a noreply address", [email({ email: "123+me@users.noreply.github.com" })]],
    ["a noreply address in other case", [email({ email: "ME@Users.NoReply.GitHub.com" })]],
    ["no address on the entry", [email({ email: undefined })]],
    ["an empty address", [email({ email: "" })]],
    ["an empty list", []],
    ["not a list", { email: "me@example.com", primary: true, verified: true }],
    ["null", null],
    ["entries that are not objects", ["me@example.com", 7, null]],
  ])("gives nothing for %s", (_label, emails) => {
    expect(verifiedPrimaryGitHubEmail(emails)).toBe("");
  });
});

describe("fetchGitHubProfile", () => {
  it("sets email_verified only for a primary, verified address", async () => {
    githubSays({ id: 42, login: "x" }, [email()]);
    expect(await fetchGitHubProfile("tok")).toMatchObject({ id: 42, email: "me@example.com", email_verified: true });
  });

  it("never uses the public profile email, only /user/emails", async () => {
    githubSays({ id: 42, login: "x", email: "public@example.com" }, [email({ verified: false })]);
    const profile = await fetchGitHubProfile("tok");
    expect(profile.email).toBe("");
    expect(profile.email_verified).toBe(false);
  });

  it("gives an empty address when /user/emails fails (status or network)", async () => {
    githubSays({ id: 42, login: "x", email: "public@example.com" }, [email()], 200, 403);
    expect((await fetchGitHubProfile("tok")).email).toBe("");
    githubSays({ id: 42, login: "x" }, new Error("offline"));
    expect(await fetchGitHubProfile("tok")).toMatchObject({ email: "", email_verified: false });
  });

  it("fails when /user fails, so there is no identity to sign in", async () => {
    githubSays({ message: "Bad credentials" }, [email()], 401);
    await expect(fetchGitHubProfile("tok")).rejects.toThrow();
    githubSays({ login: "x" }, [email()]);
    await expect(fetchGitHubProfile("tok")).rejects.toThrow();
  });

  it("sends the access token as a bearer, to GitHub's API only", async () => {
    githubSays({ id: 42 }, [email()]);
    await fetchGitHubProfile("tok-123");
    const urls = fetchMock.mock.calls.map((c) => c[0] as string).sort();
    expect(urls).toEqual(["https://api.github.com/user", "https://api.github.com/user/emails"]);
    for (const [, init] of fetchMock.mock.calls as [string, RequestInit][]) {
      expect((init.headers as Record<string, string>)["Authorization"]).toBe("Bearer tok-123");
    }
  });
});

describe("the provider", () => {
  // What NextAuth really runs: the stock GitHub provider with our options merged over it.
  type Merged = {
    id: string;
    authorization: { params: { scope: string } };
    profile: (p: unknown) => Record<string, unknown>;
    userinfo: { request: (c: unknown) => Promise<Record<string, unknown>> };
  };
  const merged = async (): Promise<Merged> => {
    // next-auth does not export this internal; read the file itself, as its own router does.
    const parseProviders = createRequire(import.meta.url)(
      resolve(process.cwd(), "node_modules/next-auth/core/lib/providers.js"),
    ).default as (p: { providers: unknown[]; url: URL }) => { providers: unknown[] };
    const { providers } = parseProviders({
      providers: [githubSignInProvider("id", "secret")],
      url: new URL("http://localhost:3000/api/auth"),
    });
    return providers[0] as unknown as Merged;
  };

  it("is the github provider, and asks for both scopes the address step needs", async () => {
    const provider = await merged();
    expect(provider.id).toBe("github");
    expect(provider.authorization.params.scope.split(" ").sort()).toEqual(["read:user", "user:email"]);
  });

  it("the provider id is the numeric GitHub id, never the login", async () => {
    const provider = await merged();
    expect(provider.profile({ id: 42, login: "x", email: "", email_verified: false })["id"]).toBe("42");
  });

  it("the userinfo step returns our profile, not the stock one", async () => {
    const provider = await merged();
    githubSays({ id: 42, login: "x" }, [email({ verified: false })]);
    const got = await provider.userinfo.request({ tokens: { access_token: "tok" } });
    expect(got).toMatchObject({ id: 42, email: "", email_verified: false });
  });

  it("the userinfo step refuses a missing access token", async () => {
    const provider = await merged();
    await expect(provider.userinfo.request({ tokens: {} })).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("githubSignInConfigured", () => {
  it.each([
    [{ GITHUB_CLIENT_ID: "a", GITHUB_CLIENT_SECRET: "b" }, true],
    [{ GITHUB_CLIENT_ID: "a" }, false],
    [{ GITHUB_CLIENT_SECRET: "b" }, false],
    [{ GITHUB_CLIENT_ID: "", GITHUB_CLIENT_SECRET: "b" }, false],
    [{ GITHUB_CLIENT_ID: "a", GITHUB_CLIENT_SECRET: "" }, false],
    [{}, false],
  ])("%j → %s", (env, expected) => {
    expect(githubSignInConfigured(env)).toBe(expected);
  });
});

describe("authOptions.providers", () => {
  const ids = async () => {
    vi.resetModules();
    const { authOptions } = await import("@/lib/auth");
    return authOptions.providers.map((p) => p.id);
  };

  it("has no GitHub provider without the settings, and Google and X still work", async () => {
    vi.stubEnv("GITHUB_CLIENT_ID", "");
    vi.stubEnv("GITHUB_CLIENT_SECRET", "");
    const got = await ids();
    expect(got).not.toContain("github");
    expect(got).toEqual(expect.arrayContaining(["google", "twitter"]));
  });

  it("has no GitHub provider with only one of the two settings", async () => {
    vi.stubEnv("GITHUB_CLIENT_ID", "id");
    vi.stubEnv("GITHUB_CLIENT_SECRET", "");
    expect(await ids()).not.toContain("github");
  });

  it("has the GitHub provider with both", async () => {
    vi.stubEnv("GITHUB_CLIENT_ID", "id");
    vi.stubEnv("GITHUB_CLIENT_SECRET", "secret");
    const got = await ids();
    expect(got).toContain("github");
    expect(got).toEqual(expect.arrayContaining(["google", "twitter"]));
  });
});

describe("the bridge body for a GitHub sign-in", () => {
  const sentBody = () => {
    const [, init] = fetchMock.mock.calls.find((c) => String(c[0]).endsWith("/auth/oauth")) as [string, RequestInit];
    return JSON.parse(String(init.body)) as Record<string, unknown>;
  };
  const bridgeAnswer = () =>
    json({ data: { status: "handle_required", provider_token: "pt", email: "" }, _meta: { version: "v1" } });

  async function signInWith(provider: string, user: Record<string, unknown>, profile: Record<string, unknown>) {
    const { authOptions } = await import("@/lib/auth");
    const signIn = authOptions.callbacks?.signIn as unknown as (a: Record<string, unknown>) => Promise<unknown>;
    fetchMock.mockResolvedValue(bridgeAnswer());
    // handOffToCompleteProfile() needs a request scope; the body is what is under test.
    await signIn({
      account: { type: "oauth", provider, providerAccountId: String(profile["id"]) },
      user,
      profile,
    }).catch(() => undefined);
    return sentBody();
  }

  it("sends the numeric id and a verified primary address with the flag", async () => {
    githubSays({ id: 42, login: "x" }, [email()]);
    const profile = await fetchGitHubProfile("tok");
    fetchMock.mockReset();
    const body = await signInWith("github", { email: profile.email, name: "x" }, profile);
    expect(body).toMatchObject({ provider: "github", provider_id: "42", email: "me@example.com", email_verified: true });
  });

  it("sends no address and no flag when GitHub does not vouch for one", async () => {
    githubSays({ id: 42, login: "x", email: "public@example.com" }, [email({ verified: false })]);
    const profile = await fetchGitHubProfile("tok");
    fetchMock.mockReset();
    const body = await signInWith("github", { email: profile.email, name: "x" }, profile);
    expect(body["email"]).toBe("");
    expect("email_verified" in body).toBe(false);
  });

  it("ignores a forged flag from a provider that is not on the list", async () => {
    const body = await signInWith(
      "twitter",
      { email: "victim@example.com", name: "x" },
      { id: "t-1", email_verified: true },
    );
    expect(body["email"]).toBe("");
    expect("email_verified" in body).toBe(false);
  });
});
