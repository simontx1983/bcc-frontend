/**
 * The sign-up box ("I'm 18 or older, and I agree to the Terms of Service.")
 * on every way to create an account: email, Google, X, GitHub, a wallet on
 * /signup, and a wallet from the sign-in page.
 *
 * Each way is asked once, on the screen that creates the account. Without
 * the tick nothing is sent and no wallet opens; the message is on the box
 * and focus goes there. With it, the sign-up carries the answer. Signing in
 * never asks.
 *
 * The real screens; only the wallet and the network are mocked.
 */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import {
  PROVIDER_TOKEN_COOKIE,
  PROVIDER_TOKEN_COOKIE_PATH,
  providerHandoffCookieValue,
} from "@/lib/auth/provider-token-handoff";
import { BccApiError } from "@/lib/api/types";
import { LEGAL } from "@/lib/legal/config";
import type * as DispatchModule from "@/lib/wallet/dispatch";

vi.mock("@/hooks/useWalletChainGroups", async () => {
  const { groupedWalletChains } = await import("@/lib/wallet/chain-catalog");
  const data = groupedWalletChains();
  return { useWalletChainGroups: () => ({ data, isLoading: false, error: null, isFallback: true }) };
});
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const h = vi.hoisted(() => ({
  signup: vi.fn(),
  oauthComplete: vi.fn(),
  walletSignup: vi.fn(),
  connect: vi.fn(),
  started: vi.fn(),
  signIn: vi.fn(),
  search: new URLSearchParams(),
}));
vi.mock("@/lib/analytics/posthog", () => ({
  captureAnalyticsEvent: (...a: unknown[]) => h.started(...a),
  noteSignupCompleted: vi.fn(),
  signupMethodForProvider: () => null,
}));
vi.mock("@/lib/api/auth-endpoints", () => ({
  signup: (...a: unknown[]) => h.signup(...a),
  oauthComplete: (...a: unknown[]) => h.oauthComplete(...a),
  walletSignup: (...a: unknown[]) => h.walletSignup(...a),
  getPublicWalletNonce: async () => ({ message: "sign this", nonce: "n", expires_at: "" }),
  loginWithIdentifier: vi.fn(),
  resendVerification: vi.fn(),
}));
vi.mock("@/lib/wallet/dispatch", async (importActual) => ({
  ...(await importActual<typeof DispatchModule>()),
  connectWallet: (...a: unknown[]) => h.connect(...a),
  signWalletChallenge: async () => ({ signature: "sig", extra: {} }),
}));
vi.mock("next-auth/react", () => ({
  signIn: (...a: unknown[]) => h.signIn(...a),
  getSession: async () => null,
  useSession: () => ({ data: null, status: "unauthenticated" }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => h.search,
  usePathname: () => "/signup",
}));

const { SignupPageClient } = await import("@/app/(auth)/signup/SignupPageClient");
const CompleteProfilePage = (await import("@/app/(auth)/signup/complete-profile/page")).default;
const { LoginPageClient } = await import("@/app/(auth)/login/LoginPageClient");
const { WalletAuthButton } = await import("@/components/auth/WalletAuthButton");
const { WalletSignupPrompt } = await import("@/components/auth/WalletSignupPrompt");

const MESSAGE = "Please confirm that you're 18 or older and agree to the Terms.";
const LABEL = /^I'm 18 or older, and I agree to the Terms of Service\s?\(opens in a new tab\)\.$/;
const box = () => screen.getByRole("checkbox", { name: LABEL });
const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
beforeEach(() => {
  vi.clearAllMocks();
  window.sessionStorage.clear();
  h.search = new URLSearchParams();
  // Each account is "created" and then the flow stops: what follows isn't this test's.
  const stop = new Error("stop here");
  h.signup.mockRejectedValue(stop);
  h.oauthComplete.mockRejectedValue(stop);
  h.walletSignup.mockRejectedValue(stop);
  h.connect.mockResolvedValue({ address: "0xabc", chainId: "" });
});
afterEach(cleanup);

async function completeProfile(provider: string) {
  h.search = new URLSearchParams({ provider });
  window.history.replaceState(null, "", `${PROVIDER_TOKEN_COOKIE_PATH}?provider=${provider}`);
  const value = encodeURIComponent(providerHandoffCookieValue({ pt: "token", collectEmail: false }));
  document.cookie = `${PROVIDER_TOKEN_COOKIE}=${value}; Path=${PROVIDER_TOKEN_COOKIE_PATH}`;
  render(<CompleteProfilePage />);
  fireEvent.change(await screen.findByLabelText("Handle"), { target: { value: "jo-welds" } });
}

interface Way {
  way: string;
  fill: () => Promise<void> | void;
  button: string;
  creates: () => ReturnType<typeof vi.fn>;
}

const WAYS: Way[] = [
  {
    way: "email",
    fill: () => {
      render(<SignupPageClient />);
      type(/^Email/, "jo@example.com");
      type(/^Password/, "correct horse battery");
      type(/^Handle/, "jo-welds");
    },
    button: "Create account",
    creates: () => h.signup,
  },
  ...["google", "twitter", "github"].map((provider) => ({
    way: provider,
    fill: () => completeProfile(provider),
    button: "Join the floor",
    creates: () => h.oauthComplete,
  })),
  {
    way: "wallet on /signup",
    fill: () => {
      render(<SignupPageClient />);
      type(/^Handle/, "jo-welds");
    },
    button: "Sign up with wallet",
    creates: () => h.walletSignup,
  },
  {
    way: "wallet from the sign-in page",
    fill: () => {
      render(<WalletSignupPrompt onSuccess={() => {}} onDismiss={() => {}} />);
      type(/^Handle/, "jo-welds");
    },
    button: "Sign up with wallet",
    creates: () => h.walletSignup,
  },
];

describe.each(WAYS)("creating an account with $way", ({ fill, button, creates }) => {
  it("without the tick: nothing is sent, the box says why and has focus", async () => {
    await fill();
    expect(box()).not.toBeChecked();
    expect(box()).toBeRequired();
    expect(screen.queryByText(MESSAGE)).toBeNull();

    press(button);

    expect(await screen.findByText(MESSAGE)).toHaveAttribute("role", "alert");
    expect(box()).toHaveFocus();
    expect(box()).toBeInvalid();
    expect(box()).toHaveAccessibleDescription(MESSAGE);
    expect(creates()).not.toHaveBeenCalled();
    expect(h.connect).not.toHaveBeenCalled();
    expect(h.started).not.toHaveBeenCalled();
  });

  it("with the tick: the message goes, and the sign-up carries the answer", async () => {
    await fill();
    press(button);
    await screen.findByText(MESSAGE);

    fireEvent.click(box());
    expect(screen.queryByText(MESSAGE)).toBeNull();
    expect(box()).toBeValid();

    press(button);
    await waitFor(() => expect(creates()).toHaveBeenCalledTimes(1));
    // The versions are the dates on the two pages, in the form the server compares.
    expect(creates().mock.calls[0]?.[0]).toMatchObject({
      age_and_terms_confirmed: true,
      terms_version: LEGAL.effectiveDate.terms,
      privacy_version: LEGAL.effectiveDate.privacy,
    });
  });

  it("taking the tick away again asks again", async () => {
    await fill();
    fireEvent.click(box());
    fireEvent.click(box());
    press(button);
    expect(await screen.findByText(MESSAGE)).toBeInTheDocument();
    expect(creates()).not.toHaveBeenCalled();
  });

  it.each([
    ["misses the answer", "bcc_age_not_confirmed", 400, MESSAGE],
    ["knows a newer text", "bcc_terms_changed", 409, "Our Terms have changed. Please reload the page."],
  ])("the server %s: it says so, and what was typed stays", async (_what, code, status, line) => {
    creates().mockRejectedValue(new BccApiError(code, "RAW", status, null));
    await fill();
    fireEvent.click(box());
    press(button);
    expect(await screen.findByText(line)).toHaveAttribute("role", "alert");
    expect(screen.getByLabelText(/^Handle/)).toHaveValue("jo-welds");
    expect(screen.queryByText("RAW")).toBeNull();
  });

  it("both documents open beside the form, and opening one doesn't tick the box", async () => {
    await fill();
    for (const [name, href] of [["Terms of Service", "/terms"], ["Privacy Policy", "/privacy"]] as const) {
      const link = screen.getByRole("link", { name: new RegExp(`^${name}\\s?\\(opens in a new tab\\)$`) });
      expect(link).toHaveAttribute("href", href);
      expect(link).toHaveAttribute("target", "_blank");
      link.addEventListener("click", (e) => e.preventDefault());
      fireEvent.click(link);
    }
    expect(box()).not.toBeChecked();
  });
});

describe("the wallet button without a box", () => {
  it("creates nothing: a missing answer isn't a yes", () => {
    render(<WalletAuthButton mode="signup" handle="jo-welds" onSuccess={() => {}} />);
    press("Sign up with wallet");
    expect(h.connect).not.toHaveBeenCalled();
    expect(h.walletSignup).not.toHaveBeenCalled();
  });
});

it("both versions are dates the server can compare", () => {
  for (const day of [LEGAL.effectiveDate.terms, LEGAL.effectiveDate.privacy]) expect(day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});

describe("who isn't asked", () => {
  it("signing in: no box on the sign-in page", () => {
    render(<LoginPageClient />);
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it.each([["Google", "google"], ["X", "twitter"]])(
    "%s on /signup goes straight on: a member signs in, a new person is asked on the next screen",
    (name, provider) => {
      render(<SignupPageClient />);
      press(`Sign up with ${name}`);
      expect(h.signIn).toHaveBeenCalledWith(provider, expect.anything());
      expect(screen.queryByText(MESSAGE)).toBeNull();
    },
  );
});
