/**
 * A visitor opens /halls, is sent to sign in, cancels at GitHub and comes
 * back to /login. The page they came from is still the one they reach after
 * signing in. NextAuth itself runs every step here; only the visit to GitHub
 * is replaced by its answer "access_denied".
 */

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { NextApiRequest, NextApiResponse } from "next";
import NextAuth from "next-auth";
import GitHubProvider from "next-auth/providers/github";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const h = vi.hoisted(() => ({ signIn: vi.fn(), login: vi.fn(), replace: vi.fn(), query: "" }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: h.replace, push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(h.query),
}));
vi.mock("next-auth/react", () => ({ signIn: h.signIn }));
vi.mock("@/components/auth/WalletAuthButton", () => ({ WalletAuthButton: () => null }));
vi.mock("@/components/auth/WalletSignupPrompt", () => ({ WalletSignupPrompt: () => null }));
vi.mock("@/lib/api/auth-endpoints", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  loginWithIdentifier: h.login,
}));

import { LoginPageClient } from "@/app/(auth)/login/LoginPageClient";

const US = window.location.origin;

/** A browser's cookies, over several requests to the real NextAuth. */
function browser() {
  const jar: Record<string, string> = {};
  return async (method: string, path: string, body: Record<string, string> = {}) => {
    const url = new URL(path, US);
    const action = url.pathname.replace("/api/auth/", "").split("/");
    let to = "";
    let answer: unknown;
    const res = {
      status: () => res,
      getHeader: () => undefined,
      setHeader: (name: string, value: string | string[]) => {
        if (name === "Location") to = String(value);
        if (name !== "Set-Cookie") return;
        for (const line of [value].flat()) {
          const [pair = ""] = line.split(";");
          const at = pair.indexOf("=");
          jar[pair.slice(0, at)] = decodeURIComponent(pair.slice(at + 1));
        }
      },
      redirect: (next: string) => { to = next; },
      json: (value: unknown) => { answer = value; },
      send: () => undefined,
      end: () => undefined,
    };
    const req = {
      method, body, cookies: jar, headers: { host: url.host },
      query: { nextauth: action, ...Object.fromEntries(url.searchParams) },
    };
    await NextAuth(req as unknown as NextApiRequest, res as unknown as NextApiResponse, {
      providers: [GitHubProvider({ clientId: "id", clientSecret: "secret" })],
      secret: "test",
      pages: { signIn: "/login", error: "/auth-error" },
      logger: { error: () => {}, warn: () => {}, debug: () => {} },
    });
    return { to, answer };
  };
}

/** Starts at GitHub's button with `callbackUrl`, cancels there, and follows NextAuth back. */
async function cancelAtGitHub(callbackUrl: string): Promise<URL> {
  const go = browser();
  const { answer } = await go("GET", "/api/auth/csrf");
  const { csrfToken } = answer as { csrfToken: string };
  await go("POST", "/api/auth/signin/github", { csrfToken, callbackUrl });
  let { to } = await go("GET", "/api/auth/callback/github?error=access_denied");
  for (let step = 0; step < 3 && to.includes("/api/auth/"); step++) ({ to } = await go("GET", to));
  return new URL(to, US);
}

beforeAll(() => {
  process.env["NEXTAUTH_URL"] = US;
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
beforeEach(() => {
  h.signIn.mockReset().mockResolvedValue({ ok: true });
  h.login.mockReset();
  h.replace.mockReset();
});
afterEach(cleanup);

function openLogin(query: string) {
  h.query = query;
  return render(<LoginPageClient />);
}

function clickGoogle() {
  fireEvent.click(screen.getByRole("button", { name: /Google/ }));
  return h.signIn.mock.calls.at(-1);
}

async function signInWithPassword(answer: Record<string, unknown>) {
  h.login.mockResolvedValue(answer);
  fireEvent.change(screen.getByLabelText("Email or handle"), { target: { value: "jo" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "correct-horse" } });
  await act(async () => {
    fireEvent.submit(screen.getByLabelText("Password").closest("form")!);
  });
}

describe("the page a visitor came from survives a cancelled sign-in", () => {
  it("NextAuth writes it as a full address", async () => {
    const back = await cancelAtGitHub("/halls?view=all");
    expect(back.pathname).toBe("/login");
    expect(back.searchParams.get("error")).toBe("OAuthCallback");
    expect(back.searchParams.get("callbackUrl")).toBe(`${US}/halls?view=all`);
  });

  it("the next try with another service returns there", async () => {
    openLogin((await cancelAtGitHub("/halls?view=all")).search);
    expect(clickGoogle()).toEqual(["google", { callbackUrl: "/halls?view=all" }]);
  });

  it("so does a sign-in with a password", async () => {
    openLogin((await cancelAtGitHub("/halls?view=all")).search);
    await signInWithPassword({ user_id: 7, handle: "jo", token: "t", expires_in: 60, in_good_standing: true });
    expect(h.replace).toHaveBeenCalledWith("/halls?view=all");
  });

  it("and the step with the second factor gets the path", async () => {
    openLogin((await cancelAtGitHub("/halls?view=all")).search);
    await signInWithPassword({ status: "2fa_required", challenge_token: "c" });
    expect(h.replace).toHaveBeenCalledWith(`/login/two-factor?callbackUrl=${encodeURIComponent("/halls?view=all")}`);
  });

  it("another site's address in the link still leads home", () => {
    openLogin(new URLSearchParams({ callbackUrl: "https://evil.example/halls" }).toString());
    expect(clickGoogle()).toEqual(["google", { callbackUrl: "/" }]);
  });
});
