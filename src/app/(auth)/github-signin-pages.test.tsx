/**
 * /login and /signup pass the client form whether GitHub is set up, decided
 * on the server from the same two settings the provider needs. One without
 * the other is not set up.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
  serverEnv: { BCC_OAUTH_BRIDGE_SECRET: "test-secret" },
}));

const h = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  redirect: vi.fn(),
  login: [] as unknown[],
  signup: [] as unknown[],
}));

vi.mock("next-auth", () => ({ getServerSession: (...a: unknown[]) => h.getServerSession(...a) }));
vi.mock("next/navigation", () => ({ redirect: (...a: unknown[]) => h.redirect(...a) }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/app/(auth)/login/LoginPageClient", () => ({
  LoginPageClient: (p: unknown) => {
    h.login.push(p);
    return null;
  },
}));
vi.mock("@/app/(auth)/signup/SignupPageClient", () => ({
  SignupPageClient: (p: unknown) => {
    h.signup.push(p);
    return null;
  },
}));

const { default: LoginPage } = await import("@/app/(auth)/login/page");
const { default: SignupPage } = await import("@/app/(auth)/signup/page");

afterEach(() => {
  vi.unstubAllEnvs();
  h.getServerSession.mockReset();
  h.redirect.mockReset();
});

/** What the page asked the client form to render, from its element. */
async function propsOf(page: (props: unknown) => Promise<{ props: unknown }>) {
  h.getServerSession.mockResolvedValue(null);
  return (await page({ searchParams: Promise.resolve({}) })).props;
}

describe.each([
  ["/login", LoginPage],
  ["/signup", SignupPage],
])("%s", (_path, Page) => {
  it("is enabled with both settings", async () => {
    vi.stubEnv("GITHUB_CLIENT_ID", "id");
    vi.stubEnv("GITHUB_CLIENT_SECRET", "secret");
    expect(await propsOf(Page as never)).toMatchObject({ githubEnabled: true });
  });

  it.each([
    ["neither setting", "", ""],
    ["only the id", "id", ""],
    ["only the secret", "", "secret"],
  ])("is not enabled with %s", async (_label, id, secret) => {
    vi.stubEnv("GITHUB_CLIENT_ID", id);
    vi.stubEnv("GITHUB_CLIENT_SECRET", secret);
    expect(await propsOf(Page as never)).toMatchObject({ githubEnabled: false });
  });
});
