/**
 * Only a provider-verified email reaches the OAuth bridge (/auth/oauth).
 *
 * The backend links accounts by email and treats an email it receives
 * there as provider-verified. NextAuth's signIn/jwt used to forward
 * user.email from the Google profile without checking email_verified,
 * so an unverified address could be linked to its real owner's account.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
  serverEnv: { BCC_OAUTH_BRIDGE_SECRET: "test-secret" },
}));

const { authOptions, verifiedOAuthEmail } = await import("@/lib/auth");

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const handleRequired = (email: string) =>
  new Response(
    JSON.stringify({ data: { status: "handle_required", provider_token: "pt", email }, _meta: { version: "v1" } }),
    { status: 200 },
  );

type Cb = (a: Record<string, unknown>) => Promise<unknown>;
const signIn = () => authOptions.callbacks?.signIn as unknown as Cb;
const jwt = () => authOptions.callbacks?.jwt as unknown as Cb;
const sentEmail = () => {
  const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
  return (JSON.parse(String(init.body)) as { email: string }).email;
};

describe("verifiedOAuthEmail — deny by default", () => {
  it.each([
    ["google, verified", "google", "a@x.io", { email: "a@x.io", email_verified: true }, "a@x.io"],
    ["google, unverified", "google", "a@x.io", { email: "a@x.io", email_verified: false }, ""],
    ["google, string 'true'", "google", "a@x.io", { email: "a@x.io", email_verified: "true" }, ""],
    ["google, no flag", "google", "a@x.io", { email: "a@x.io" }, ""],
    ["google, no profile", "google", "a@x.io", undefined, ""],
    ["google, no email", "google", null, { email: "a@x.io", email_verified: true }, ""],
    ["twitter", "twitter", "a@x.io", { email: "a@x.io", email_verified: true }, ""],
    ["github, verified", "github", "a@x.io", { email: "a@x.io", email_verified: true }, "a@x.io"],
    ["github, unverified", "github", "a@x.io", { email: "a@x.io", email_verified: false }, ""],
    ["github, string 'true'", "github", "a@x.io", { email: "a@x.io", email_verified: "true" }, ""],
    ["github, no flag", "github", "a@x.io", { email: "a@x.io" }, ""],
    ["github, no email", "github", "", { email: "a@x.io", email_verified: true }, ""],
    ["a provider that is not on the list, flag set", "gitlab", "a@x.io", { email: "a@x.io", email_verified: true }, ""],
  ])("%s", (_l, provider, email, profile, expected) => {
    expect(verifiedOAuthEmail(provider, email, profile)).toBe(expected);
  });
});

/** As NextAuth hands it over: `user.email` in lower case, the profile as the provider sent it. */
const confirmedByProvider = (provider: string, email: string) =>
  verifiedOAuthEmail(provider, email.toLowerCase(), { email, email_verified: true });

describe.each(["google", "github"])("%s: only a plain email address is passed on", (provider) => {
  it.each([
    "me@example.com",
    "me+news@example.com",
    "first.last@mail.example.co.uk",
    "o'neil_{x}~`|=?^!#$%&*/-@example.com",
    "me@my-company.example",
    "me@xn--bcher-kva.example",
    "123@456.example",
    "a@b.cd",
  ])("%s passes unchanged", (email) => {
    expect(confirmedByProvider(provider, email)).toBe(email);
  });

  it("capitals pass, in the form NextAuth hands over", () => {
    expect(confirmedByProvider(provider, "First.Last@Example.COM")).toBe("first.last@example.com");
    expect(verifiedOAuthEmail(provider, "Me@Example.com", { email: "Me@Example.com", email_verified: true })).toBe(
      "Me@Example.com",
    );
  });

  it.each([
    ["an accented letter in the domain", "me@ex\u00e4mple.com"],
    ["an accented letter in the name", "m\u00e9@example.com"],
    ["a letter with a separate accent", "me@exa\u0308mple.com"],
    ["a letter from another alphabet", "me@ex\u0430mple.com"],
    ["full-width letters", "\uff4de@example.com"],
    ["a full-width dot in the domain", "me@example\uff0ecom"],
    ["a Kelvin sign in the domain", "me@\u212aelvin.example"],
    ["a Kelvin sign in the name", "\u212aelvin@example.com"],
    ["a capital I with a dot", "me@\u0130.example.com"],
    ["a zero-width space", "me@exam\u200bple.com"],
    ["a soft hyphen", "m\u00ade@example.com"],
    ["a byte order mark in front", "\ufeffme@example.com"],
    ["a null byte", "me@example.com\u0000"],
    ["a space in front", " me@example.com"],
    ["a space behind", "me@example.com "],
    ["a line break behind", "me@example.com\n"],
    ["a line break in the name", "me\n@example.com"],
    ["a space inside", "me @example.com"],
    ["a dot at the start of the domain", "me@.example.com"],
    ["a dot at the end", "me@example.com."],
    ["two dots in the domain", "me@example..com"],
    ["a hyphen at the start of a part", "me@-example.com"],
    ["a hyphen at the end of a part", "me@example-.com"],
    ["an underscore in the domain", "me@exam_ple.com"],
    ["a second @", "me@other@example.com"],
    ["a quoted name", '"me"@example.com'],
    ["a comment", "me(x)@example.com"],
    ["a display name", "Me <me@example.com>"],
    ["a domain in brackets", "me@[127.0.0.1]"],
    ["no dot in the domain", "me@localhost"],
    ["no name", "@example.com"],
    ["no @", "example.com"],
    ["too short", "a@b.c"],
  ])("%s: nothing is passed on", (_l, email) => {
    expect(confirmedByProvider(provider, email)).toBe("");
    expect(verifiedOAuthEmail(provider, email, { email, email_verified: true })).toBe("");
  });

  it.each([
    ["the profile has no address", { email_verified: true }],
    ["the profile's address is not a string", { email: ["me@example.com"], email_verified: true }],
    ["the profile has another address", { email: "you@example.com", email_verified: true }],
  ])("%s: nothing is passed on", (_l, profile) => {
    expect(verifiedOAuthEmail(provider, "me@example.com", profile)).toBe("");
  });

  it("the profile's address is plain but `email` is not: nothing is passed on", () => {
    const profile = { email: "me@kelvin.example", email_verified: true };
    expect(verifiedOAuthEmail(provider, "me@\u212aelvin.example", profile)).toBe("");
  });
});

describe("the callbacks send only a verified email to /auth/oauth", () => {
  it.each(["google", "github"])("%s: an address that is not plain goes out empty and without the flag, from both", async (provider) => {
    fetchMock.mockImplementation(async () => handleRequired(""));
    const signedInWith = {
      account: { type: "oauth", provider, providerAccountId: "p-1" },
      user: { email: "me@kelvin.example", name: "Me" },
      profile: { email: "me@\u212aelvin.example", email_verified: true },
    };
    await signIn()(signedInWith);
    await jwt()({ token: {}, ...signedInWith });

    const bodies = fetchMock.mock.calls.map(
      ([, init]) => JSON.parse(String((init as RequestInit).body)) as Record<string, unknown>,
    );
    expect(bodies).toHaveLength(2);
    for (const body of bodies) {
      expect(body["email"]).toBe("");
      expect("email_verified" in body).toBe(false);
    }
  });

  it("signIn: an unverified Google address is sent as empty", async () => {
    fetchMock.mockResolvedValue(handleRequired(""));
    await signIn()({
      account: { type: "oauth", provider: "google", providerAccountId: "g-1" },
      user: { email: "victim@example.com", name: "X" },
      profile: { email: "victim@example.com", email_verified: false },
    });
    expect(sentEmail()).toBe("");
  });

  it("signIn: a verified Google address is forwarded", async () => {
    fetchMock.mockResolvedValue(handleRequired("me@example.com"));
    await signIn()({
      account: { type: "oauth", provider: "google", providerAccountId: "g-2" },
      user: { email: "me@example.com", name: "Me" },
      profile: { email: "me@example.com", email_verified: true },
    });
    expect(sentEmail()).toBe("me@example.com");
  });

  it("jwt: an unverified Google address is sent as empty", async () => {
    fetchMock.mockResolvedValue(handleRequired(""));
    await jwt()({
      token: {},
      account: { type: "oauth", provider: "google", providerAccountId: "g-3" },
      user: { email: "victim@example.com", name: "X" },
      profile: { email: "victim@example.com", email_verified: false },
    });
    expect(sentEmail()).toBe("");
  });

  it("X (twitter) sends no email, as before", async () => {
    fetchMock.mockResolvedValue(handleRequired(""));
    await signIn()({
      account: { type: "oauth", provider: "twitter", providerAccountId: "t-1" },
      user: { email: null, name: "X user" },
      profile: {},
    });
    expect(sentEmail()).toBe("");
  });
});
