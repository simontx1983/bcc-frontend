/**
 * The GitHub button: one on /login ("Continue with GitHub"), one on /signup
 * ("Sign up with GitHub"), shown only when the server found both GitHub
 * settings, and nowhere else (the home page does not change).
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

// These tests are about the buttons, not GET /chains: give the wallet picker the signing catalog.
vi.mock("@/hooks/useWalletChainGroups", async () => {
  const { groupedWalletChains } = await import("@/lib/wallet/chain-catalog");
  const data = groupedWalletChains();
  return { useWalletChainGroups: () => ({ data, isLoading: false, error: null, isFallback: true }) };
});

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));

const h = vi.hoisted(() => ({
  signIn: vi.fn(),
  capture: vi.fn(),
}));

vi.mock("next-auth/react", () => ({ signIn: (...a: unknown[]) => h.signIn(...a), getSession: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/analytics/posthog", () => ({
  captureAnalyticsEvent: (...a: unknown[]) => h.capture(...a),
  noteSignupCompleted: vi.fn(),
}));

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false,
    media: q,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  h.signIn.mockReset();
  h.capture.mockReset();
});

const { LoginPageClient } = await import("@/app/(auth)/login/LoginPageClient");
const { SignupPageClient } = await import("@/app/(auth)/signup/SignupPageClient");

describe("/login", () => {
  it("shows 'Continue with GitHub' beside Google and X when GitHub is set up", () => {
    render(<LoginPageClient githubEnabled />);
    expect(screen.getAllByRole("button", { name: "Continue with GitHub" })).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Continue with X" })).toBeTruthy();
  });

  it("shows no GitHub button otherwise, and Google and X are untouched", () => {
    render(<LoginPageClient />);
    expect(screen.queryByRole("button", { name: /GitHub/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Continue with X" })).toBeTruthy();
  });

  it("starts the github provider, returning to the Floor", () => {
    render(<LoginPageClient githubEnabled />);
    fireEvent.click(screen.getByRole("button", { name: "Continue with GitHub" }));
    expect(h.signIn).toHaveBeenCalledWith("github", { callbackUrl: "/" });
  });
});

describe("/signup", () => {
  it("shows 'Sign up with GitHub' beside Google and X when GitHub is set up", () => {
    render(<SignupPageClient githubEnabled />);
    expect(screen.getAllByRole("button", { name: "Sign up with GitHub" })).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Sign up with Google" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sign up with X" })).toBeTruthy();
  });

  it("shows no GitHub button otherwise, and Google and X are untouched", () => {
    render(<SignupPageClient />);
    expect(screen.queryByRole("button", { name: /GitHub/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Sign up with Google" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sign up with X" })).toBeTruthy();
  });

  it("starts the github provider and records the method", () => {
    render(<SignupPageClient githubEnabled />);
    fireEvent.click(screen.getByRole("button", { name: "Sign up with GitHub" }));
    expect(h.capture).toHaveBeenCalledWith("signup_started", { method: "github" });
    expect(h.signIn).toHaveBeenCalledWith("github", { callbackUrl: "/onboarding" });
  });
});

describe("nowhere else", () => {
  function sources(dir: string, out: string[] = []): string[] {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) sources(full, out);
      else if (/\.tsx?$/.test(name) && !/\.test\./.test(name)) out.push(full);
    }
    return out;
  }

  it("only the two pages render a GitHub SSO button, and the home page does not", () => {
    const users = sources(join(process.cwd(), "src"))
      .filter((f) => /provider=["']github["']/.test(readFileSync(f, "utf8")))
      .map((f) => f.replace(/\\/g, "/").split("/src/")[1]);
    expect(users.sort()).toEqual(["app/(auth)/login/LoginPageClient.tsx", "app/(auth)/signup/SignupPageClient.tsx"]);
    // Reads every source file, so it needs room when other suites run alongside it.
  }, 60_000);
});
