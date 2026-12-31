/**
 * A cancelled or failed sign-in with Google, X or GitHub comes back to
 * /login?error=<Code>. The page says why, in our own words: the value in the
 * address only picks a sentence and never shows up on the page.
 */

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { NextApiRequest, NextApiResponse } from "next";
import NextAuth from "next-auth";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const h = vi.hoisted(() => ({ login: vi.fn(), query: "" }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(h.query),
}));
vi.mock("next-auth/react", () => ({ signIn: vi.fn() }));
vi.mock("@/components/auth/WalletAuthButton", () => ({ WalletAuthButton: () => null }));
vi.mock("@/components/auth/WalletSignupPrompt", () => ({ WalletSignupPrompt: () => null }));
vi.mock("@/lib/api/auth-endpoints", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  loginWithIdentifier: (...a: unknown[]) => h.login(...a),
}));

const { LoginPageClient } = await import("@/app/(auth)/login/LoginPageClient");
const AuthErrorPage = (await import("@/app/(auth)/auth-error/page")).default;

const GENERAL = "Something went wrong signing you in. Please try again.";

/** Every code NextAuth sends to the sign-in page, and what it says there. */
const CODES: ReadonlyArray<[string, string]> = [
  ["OAuthSignin", "Something went wrong starting that sign-in. Please try again."],
  ["OAuthCallback", "Something went wrong completing that sign-in. Please try again."],
  ["OAuthCreateAccount", "We couldn't create your account from that sign-in. Please try again."],
  ["OAuthAccountNotLinked", "An account already exists with that email. Sign in with your original method first."],
  ["SessionRequired", "Please sign in to continue."],
  ["Signin", GENERAL],
  ["Callback", GENERAL],
  ["EmailCreateAccount", GENERAL],
  ["EmailSignin", GENERAL],
  ["CredentialsSignin", GENERAL],
];

/** Where the real NextAuth sends the browser, with our two pages set. */
async function nextAuthRedirect(action: string, code: string): Promise<string> {
  let to = "";
  const res = {
    status: () => res,
    setHeader: (name: string, value: string) => { if (name === "Location") to = value; },
    getHeader: () => undefined,
    redirect: (url: string) => { to = url; },
    json: () => undefined, send: () => undefined, end: () => undefined,
  };
  const req = { method: "GET", headers: {}, cookies: {}, query: { nextauth: [action], error: code } };
  await NextAuth(req as unknown as NextApiRequest, res as unknown as NextApiResponse, {
    providers: [], secret: "test", pages: { signIn: "/login", error: "/auth-error" },
  });
  return to;
}

function openLogin(query: string) {
  h.query = query;
  return render(<LoginPageClient />);
}

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
beforeEach(() => {
  h.login.mockReset();
  h.query = "";
});
afterEach(cleanup);

describe("a failed sign-in with another service says why", () => {
  it.each(CODES)("%s", (code, sentence) => {
    openLogin(`callbackUrl=%2Fhalls&error=${code}`);
    expect(screen.getByRole("alert").textContent).toBe(sentence);
  });

  it.each(CODES)("NextAuth itself sends %s to this page", async (code) => {
    expect(await nextAuthRedirect("error", code)).toMatch(new RegExp(`/signin\\?error=${code}$`));
    expect(await nextAuthRedirect("signin", code)).toMatch(new RegExp(`^/login\\?.*error=${code}$`));
  });

  it("focuses the reason, which sits below the buttons", () => {
    openLogin("error=OAuthCallback");
    expect(document.activeElement).toBe(screen.getByRole("alert"));
  });

  it.each(["", "callbackUrl=%2Fhalls", "error="])("an ordinary visit shows nothing: '%s'", (query) => {
    openLogin(query);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(document.activeElement).toBe(document.body);
  });

  it.each(["Google", "X"])("goes away when another try starts with %s", (name) => {
    openLogin("error=OAuthCallback");
    fireEvent.click(screen.getByRole("button", { name: `Continue with ${name}` }));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("the next sign-in clears it", async () => {
    h.login.mockReturnValue(new Promise(() => {}));
    openLogin("error=OAuthCallback");
    fireEvent.change(screen.getByLabelText("Email or handle"), { target: { value: "jo" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "correct-horse" } });
    await act(async () => {
      fireEvent.submit(screen.getByLabelText("Password").closest("form")!);
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("text in the address never reaches the page", () => {
  const WRITTEN = [
    "Call this number to unlock your account",
    "<b>pay here</b>",
    "oauthcallback",
    "constructor",
    "toString",
    "__proto__",
  ];

  it.each(WRITTEN)("the sign-in page shows the general sentence for '%s'", (value) => {
    const { container } = openLogin(new URLSearchParams({ error: value }).toString());
    expect(screen.getByRole("alert").textContent).toBe(GENERAL);
    expect(container.textContent).not.toContain(value);
  });

  it.each(WRITTEN)("so does the error page for '%s'", (value) => {
    h.query = new URLSearchParams({ error: value }).toString();
    const { container } = render(<AuthErrorPage />);
    expect(container.textContent).toContain(GENERAL);
    expect(container.textContent).not.toContain(value);
  });

  it("the error page keeps its own sentence for a refused account", () => {
    h.query = "error=AccessDenied";
    const { container } = render(<AuthErrorPage />);
    expect(container.textContent).toContain("Access denied");
    expect(container.textContent).toContain("We couldn't sign you in with that account.");
  });
});
