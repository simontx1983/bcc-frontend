/**
 * The four pages that finish a sign-in with signIn("bcc-verified"):
 * /login, /login/two-factor, /verify-email (code and link) and
 * /signup/complete-profile.
 *
 *   - Each hands over the token and nothing else. Who the member is and the
 *     display flags come from the server (lib/auth.ts).
 *   - When that sign-in fails, the page doesn't move on, and the member
 *     keeps a way in.
 *
 * The last block finds call sites by search, so a new page is checked too.
 */

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import {
  PROVIDER_TOKEN_COOKIE,
  PROVIDER_TOKEN_COOKIE_PATH,
  providerHandoffCookieValue,
} from "@/lib/auth/provider-token-handoff";
import { tickSignupAgreement } from "@/test-support/tick-signup-agreement";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/analytics/posthog", () => ({
  captureAnalyticsEvent: vi.fn(),
  noteSignupCompleted: vi.fn(),
  signupMethodForProvider: () => null,
}));
vi.mock("@/components/auth/WalletAuthButton", () => ({ WalletAuthButton: () => null }));
vi.mock("@/components/auth/WalletSignupPrompt", () => ({ WalletSignupPrompt: () => null }));

const h = vi.hoisted(() => ({
  login: vi.fn(),
  verify2fa: vi.fn(),
  verifyEmail: vi.fn(),
  oauthComplete: vi.fn(),
  signIn: vi.fn(),
  replace: vi.fn(),
}));
vi.mock("@/lib/api/auth-endpoints", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  loginWithIdentifier: (...a: unknown[]) => h.login(...a),
  verify2fa: (...a: unknown[]) => h.verify2fa(...a),
  verifyEmail: (...a: unknown[]) => h.verifyEmail(...a),
  oauthComplete: (...a: unknown[]) => h.oauthComplete(...a),
}));
vi.mock("next-auth/react", () => ({
  signIn: (...a: unknown[]) => h.signIn(...a),
  getSession: () => Promise.resolve(null),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: h.replace, push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

const { BccApiError } = await import("@/lib/api/types");
const { LoginPageClient } = await import("@/app/(auth)/login/LoginPageClient");
const TwoFactorPage = (await import("@/app/(auth)/login/two-factor/page")).default;
const VerifyEmailPage = (await import("@/app/(auth)/verify-email/page")).default;
const CompleteProfilePage = (await import("@/app/(auth)/signup/complete-profile/page")).default;
const { stashChallengeToken } = await import("@/lib/auth/two-factor-challenge");
const { stashPendingVerificationEmail } = await import("@/lib/auth/pending-verification-email");

/** What every one of these server routes answers with, flags included. */
const AUTH = {
  user_id: 7, handle: "jo", token: "minted-token", expires_in: 3600, token_type: "Bearer",
  in_good_standing: true, can_moderate: true, suspended: true, linked_wallet_count: 0,
};

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
beforeEach(() => {
  vi.resetAllMocks();
  window.sessionStorage.clear();
  h.login.mockResolvedValue(AUTH);
  h.verify2fa.mockResolvedValue(AUTH);
  h.verifyEmail.mockResolvedValue(AUTH);
  h.oauthComplete.mockResolvedValue(AUTH);
  h.signIn.mockResolvedValue({ ok: true, error: null });
});
afterEach(() => {
  cleanup();
  document.cookie = `${PROVIDER_TOKEN_COOKIE}=; Path=${PROVIDER_TOKEN_COOKIE_PATH}; Max-Age=0`;
  window.history.replaceState(null, "", "/");
});

const at = (path: string) => window.history.replaceState(null, "", path);
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

const PAGES = {
  "/login": async () => {
    at("/login");
    render(<LoginPageClient />);
    fireEvent.change(screen.getByLabelText("Email or handle"), { target: { value: "jo" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "correct-horse" } });
    press("Sign in");
  },
  "/login/two-factor": async () => {
    at("/login/two-factor");
    stashChallengeToken("challenge");
    render(<TwoFactorPage />);
    fireEvent.change(await screen.findByLabelText("Verification code"), { target: { value: "123456" } });
    fireEvent.submit(screen.getByLabelText("Verification code").closest("form") as HTMLFormElement);
  },
  "/verify-email by code": async () => {
    at("/verify-email");
    stashPendingVerificationEmail("jo@example.com");
    render(<VerifyEmailPage />);
    await screen.findByText(/6-digit code from our email to/);
    fireEvent.change(screen.getByLabelText("Verification code"), { target: { value: "123456" } });
    press("Verify email");
  },
  "/verify-email by link": async () => {
    at("/verify-email?token=link-token");
    render(<VerifyEmailPage />);
  },
  "/signup/complete-profile": async () => {
    at(PROVIDER_TOKEN_COOKIE_PATH);
    const value = encodeURIComponent(providerHandoffCookieValue({ pt: "provider-token", collectEmail: false }));
    document.cookie = `${PROVIDER_TOKEN_COOKIE}=${value}; Path=${PROVIDER_TOKEN_COOKIE_PATH}`;
    render(<CompleteProfilePage />);
    fireEvent.change(await screen.findByLabelText("Handle"), { target: { value: "jo-welds" } });
    tickSignupAgreement();
    press("Join the floor");
  },
} as const;

describe("the token is all a page hands over", () => {
  it.each([
    ["/login", "/"],
    ["/login/two-factor", "/"],
    ["/verify-email by code", "/onboarding"],
    ["/verify-email by link", "/onboarding"],
    ["/signup/complete-profile", "/onboarding"],
  ] as const)("%s, then it moves on to %s", async (page, target) => {
    await PAGES[page]();
    await waitFor(() => expect(h.replace).toHaveBeenCalledWith(target));
    expect(h.signIn).toHaveBeenCalledTimes(1);
    expect(h.signIn).toHaveBeenCalledWith("bcc-verified", { token: "minted-token", redirect: false });
  });
});

describe.each([
  ["the server refuses it", () => h.signIn.mockResolvedValue({ ok: false, error: "bcc_network_error" })],
  // signIn() itself rejects when the page's own request is lost, or its
  // answer isn't JSON (a gateway's error page).
  ["the request is lost", () => h.signIn.mockRejectedValue(new TypeError("Failed to fetch"))],
] as const)("the sign-in fails (%s): the page stays, with a way in", (how, arrange) => {
  beforeEach(() => {
    arrange();
  });

  it("/login: says so, and the same form can be sent again", async () => {
    await PAGES["/login"]();
    expect(
      await screen.findByText(
        how === "the request is lost"
          ? "Couldn't reach BCC. Check your connection and try again."
          : "Sign-in failed. Try again.",
      ),
    ).toBeInTheDocument();
    expect(h.replace).not.toHaveBeenCalled();

    h.signIn.mockResolvedValue({ ok: true, error: null });
    await waitFor(() => expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled());
    press("Sign in");
    await waitFor(() => expect(h.replace).toHaveBeenCalledWith("/"));
  });

  it("/login/two-factor: says so; the used code then leads back to sign-in", async () => {
    await PAGES["/login/two-factor"]();
    expect(await screen.findByText("Sign-in failed. Please try again.")).toBeInTheDocument();
    expect(h.replace).not.toHaveBeenCalled();

    // The server spent the challenge on the first, accepted code.
    h.verify2fa.mockRejectedValue(new BccApiError("bcc_invalid_2fa_token", "RAW", 401, null));
    fireEvent.submit(screen.getByLabelText("Verification code").closest("form") as HTMLFormElement);
    expect(await screen.findByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", "/login");
  });

  it.each(["/verify-email by code", "/verify-email by link"] as const)(
    "%s: the address is confirmed, and there is a link to sign in",
    async (page) => {
      await PAGES[page]();
      expect(await screen.findByRole("link", { name: "Sign in now" })).toHaveAttribute("href", "/login");
      expect(screen.getByText("Email verified")).toBeInTheDocument();
      expect(h.replace).not.toHaveBeenCalled();
    },
  );

  it("/signup/complete-profile: says so, and the same form can be sent again", async () => {
    await PAGES["/signup/complete-profile"]();
    expect(await screen.findByText("Sign-in failed. Please try again.")).toBeInTheDocument();
    expect(h.replace).not.toHaveBeenCalled();

    h.signIn.mockResolvedValue({ ok: true, error: null });
    press("Join the floor");
    await waitFor(() => expect(h.replace).toHaveBeenCalledWith("/onboarding"));
  });
});

describe("every call site, found by search", () => {
  const files = execFileSync("git", ["grep", "-l", "--untracked", 'signIn("bcc-verified", {', "--", "src"], {
    encoding: "utf-8",
    cwd: process.cwd(),
  })
    .split(/\r?\n/)
    .filter((f) => f !== "" && !f.includes(".test."));

  it("finds the sign-in pages at all", () => {
    expect(files.length).toBeGreaterThanOrEqual(4);
  });

  it.each(files)("%s passes token and redirect, nothing else", (file) => {
    const src = readFileSync(resolve(process.cwd(), file), "utf-8");
    const calls = [...src.matchAll(/signIn\("bcc-verified", \{([^}]*)\}/g)];
    expect(calls.length).toBeGreaterThan(0);
    for (const [, body = ""] of calls) {
      const keys = body.split(",").map((part) => part.trim().split(":")[0]).filter((key) => key !== "");
      expect(keys).toEqual(["token", "redirect"]);
    }
  });
});
