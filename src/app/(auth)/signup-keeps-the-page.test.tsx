/**
 * Someone presses "Sign in to join" on a Hall, then "Create an account".
 * When the new account's first steps are done they are back at that Hall,
 * whichever way they signed up. The real pages run one after the other; the
 * server, the provider and the wallet are replaced by their answers.
 */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { tickSignupAgreement } from "@/test-support/tick-signup-agreement";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

/** The query while there is no window, as on the server. */
let query: string | null = null;

const h = vi.hoisted(() => ({
  signup: vi.fn(),
  login: vi.fn(),
  verifyEmail: vi.fn(),
  oauthComplete: vi.fn(),
  signIn: vi.fn(),
  getSession: vi.fn(),
  replace: vi.fn(),
}));
vi.mock("@/lib/api/auth-endpoints", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  signup: (...a: unknown[]) => h.signup(...a),
  loginWithIdentifier: (...a: unknown[]) => h.login(...a),
  verifyEmail: (...a: unknown[]) => h.verifyEmail(...a),
  oauthComplete: (...a: unknown[]) => h.oauthComplete(...a),
}));
vi.mock("next-auth", () => ({ getServerSession: () => Promise.resolve(null) }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("next-auth/react", () => ({
  signIn: (...a: unknown[]) => h.signIn(...a),
  getSession: () => h.getSession(),
}));
vi.mock("@/lib/analytics/posthog", () => ({
  captureAnalyticsEvent: vi.fn(),
  noteSignupCompleted: vi.fn(),
  signupMethodForProvider: () => null,
}));
vi.mock("@/components/auth/WalletAuthButton", () => ({
  WalletAuthButton: ({ mode, onSuccess }: { mode: string; onSuccess: () => void }) =>
    mode === "signup" ? <button onClick={onSuccess}>Wallet sign-up</button> : null,
}));
vi.mock("@/components/auth/WalletSignupPrompt", () => ({ WalletSignupPrompt: () => null }));
vi.mock("@/components/auth/WalletOwnershipPrompt", () => ({
  WalletOwnershipPrompt: ({ onDone }: { onDone: () => void }) => <button onClick={onDone}>It is mine</button>,
}));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  useRouter: () => ({ replace: h.replace, push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(query ?? window.location.search),
}));

const { BccApiError } = await import("@/lib/api/types");
const { LoginPageClient } = await import("@/app/(auth)/login/LoginPageClient");
const SignupPage = (await import("@/app/(auth)/signup/page")).default;
const VerifyEmailPage = (await import("@/app/(auth)/verify-email/page")).default;
const CompleteProfilePage = (await import("@/app/(auth)/signup/complete-profile/page")).default;
const { PROVIDER_TOKEN_COOKIE, PROVIDER_TOKEN_COOKIE_PATH, providerHandoffCookieValue } = await import(
  "@/lib/auth/provider-token-handoff"
);
const { takeOnboardingReturnTo } = await import("@/lib/onboarding/return-to");
const { clearCrossViewerStorage } = await import("@/lib/auth/viewer-storage");
const { readSignupProvider } = await import("@/lib/onboarding/signup-provider");

const HALL = "/communities/cosmos-hall?tab=members";
const FROM_HALL = `?callbackUrl=${encodeURIComponent(HALL)}`;
const NEW_MEMBER = "4242";
const JWT = {
  user_id: 4242, handle: "jo-welds", token: "jwt", expires_in: 3600, token_type: "Bearer",
  in_good_standing: true, linked_wallet_count: 0,
};

/** A new page in the same tab. */
function arriveAt(path: string): void {
  cleanup();
  h.replace.mockReset();
  window.history.replaceState(null, "", path);
}
async function openSignup(query: string) {
  arriveAt(`/signup${query}`);
  const callbackUrl = new URLSearchParams(query).get("callbackUrl");
  render(await SignupPage({ searchParams: Promise.resolve(callbackUrl === null ? {} : { callbackUrl }) }));
}
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const movedTo = (path: string) => waitFor(() => expect(h.replace).toHaveBeenCalledWith(path));

async function signUpByEmail() {
  type("Email", "jo@example.com");
  type("Password", "a-long-password");
  type("Handle", "jo-welds");
  tickSignupAgreement();
  press("Create account");
  await movedTo("/verify-email");
}
async function confirmEmail() {
  arriveAt("/verify-email");
  render(<VerifyEmailPage />);
  type("Verification code", "123456");
  press("Verify email");
}
/** The link in the email opens another tab, which starts with an empty sessionStorage. */
function openEmailLink() {
  window.sessionStorage.clear();
  arriveAt("/verify-email?token=from-the-email");
  render(<VerifyEmailPage />);
}
async function returnFromProvider() {
  arriveAt(`${PROVIDER_TOKEN_COOKIE_PATH}?provider=google`);
  const value = encodeURIComponent(providerHandoffCookieValue({ pt: "token", collectEmail: false }));
  document.cookie = `${PROVIDER_TOKEN_COOKIE}=${value}; Path=${PROVIDER_TOKEN_COOKIE_PATH}`;
  render(<CompleteProfilePage />);
  fireEvent.change(await screen.findByLabelText("Handle"), { target: { value: "jo-welds" } });
}

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("GITHUB_CLIENT_ID", "id");
  vi.stubEnv("GITHUB_CLIENT_SECRET", "secret");
  window.sessionStorage.clear();
  window.localStorage.clear();
  h.signup.mockResolvedValue({ ok: true });
  h.verifyEmail.mockResolvedValue(JWT);
  h.oauthComplete.mockResolvedValue(JWT);
  h.signIn.mockResolvedValue({ ok: true });
  h.getSession.mockResolvedValue({ user: { id: NEW_MEMBER } });
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  document.cookie = `${PROVIDER_TOKEN_COOKIE}=; Path=${PROVIDER_TOKEN_COOKIE_PATH}; Max-Age=0`;
  window.history.replaceState(null, "", "/");
});

describe("between sign-in and sign-up", () => {
  it("goes along both ways", async () => {
    arriveAt(`/login${FROM_HALL}`);
    render(<LoginPageClient />);
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", `/signup${FROM_HALL}`);
    await openSignup(FROM_HALL);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", `/login${FROM_HALL}`);
  });

  it("also after a cancelled sign-in, which comes back with a full address; the server draws the same first page", async () => {
    const full = `?callbackUrl=${encodeURIComponent(window.location.origin + HALL)}`;
    arriveAt(`/login${full}`);
    vi.stubGlobal("window", undefined);
    query = full;
    let html: string;
    try { html = renderToString(<LoginPageClient />); } finally { vi.unstubAllGlobals(); }
    const root = document.body.appendChild(document.createElement("div"));
    root.innerHTML = html;
    const complaints: unknown[] = [];
    render(<LoginPageClient />, { container: root, hydrate: true, onRecoverableError: (e) => { complaints.push(e); } });
    expect(complaints).toEqual([]);
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", `/signup${FROM_HALL}`));
    query = null;
  });

  it.each(["", "?callbackUrl=https%3A%2F%2Fevil.example%2Fx", "?callbackUrl=%2F%2Fevil.example"])(
    "stays plain without one of our own pages (%s)",
    async (query) => {
      arriveAt(`/login${query}`);
      render(<LoginPageClient />);
      expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/signup");
      await openSignup(query);
      expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
      press("Sign up with Google");
      expect(h.signIn).toHaveBeenCalledWith("google", { callbackUrl: "/onboarding" });
    },
  );
});

describe("onboarding ends where the visitor came from", () => {
  it("by email", async () => {
    await openSignup(FROM_HALL);
    await signUpByEmail();
    await confirmEmail();
    await movedTo("/onboarding");
    expect(takeOnboardingReturnTo(NEW_MEMBER)).toBe(HALL);
  });

  it("by email, with the link that opens another tab", async () => {
    await openSignup(FROM_HALL);
    await signUpByEmail();
    openEmailLink();
    await movedTo("/onboarding");
    expect(takeOnboardingReturnTo(NEW_MEMBER)).toBe(HALL);
  });

  it("the storage is read before the sign-in, which clears it", async () => {
    // What the arrival sweep does the moment there is a session.
    h.signIn.mockImplementation(async () => { clearCrossViewerStorage(); return { ok: true }; });
    await openSignup(FROM_HALL);
    await signUpByEmail();
    openEmailLink();
    await movedTo("/onboarding");
    expect(takeOnboardingReturnTo(NEW_MEMBER)).toBe(HALL);
    await openSignup(FROM_HALL);
    h.signIn.mockResolvedValueOnce(undefined);
    press("Sign up with X");
    await returnFromProvider();
    tickSignupAgreement();
    press("Join the floor");
    await movedTo("/onboarding");
    expect(takeOnboardingReturnTo(NEW_MEMBER)).toBe(HALL);
  });

  it("by email, when only the sign-in after it failed: Sign in keeps the page", async () => {
    h.signIn.mockResolvedValue({ ok: false });
    await openSignup(FROM_HALL);
    await signUpByEmail();
    openEmailLink();
    expect(await screen.findByRole("link", { name: "Sign in now" })).toHaveAttribute("href", `/login${FROM_HALL}`);
  });

  it("by email, when a linked wallet is asked about first", async () => {
    h.verifyEmail.mockResolvedValue({ ...JWT, linked_wallet_count: 1 });
    await openSignup(FROM_HALL);
    await signUpByEmail();
    await confirmEmail();
    fireEvent.click(await screen.findByRole("button", { name: "It is mine" }));
    await movedTo("/onboarding");
    expect(takeOnboardingReturnTo(NEW_MEMBER)).toBe(HALL);
  });

  it("by wallet", async () => {
    await openSignup(FROM_HALL);
    type("Handle", "jo-welds");
    press("Wallet sign-up");
    await movedTo("/onboarding");
    expect(takeOnboardingReturnTo(NEW_MEMBER)).toBe(HALL);
  });

  it.each(["Sign up with Google", "Sign up with X", "Sign up with GitHub"])("%s", async (name) => {
    await openSignup(FROM_HALL);
    press(name);
    // A member who already has an account goes straight there.
    expect(h.signIn).toHaveBeenCalledWith(expect.any(String), { callbackUrl: HALL });
    await returnFromProvider();
    tickSignupAgreement();
    press("Join the floor");
    await movedTo("/onboarding");
    expect(takeOnboardingReturnTo(NEW_MEMBER)).toBe(HALL);
    // The provider confirmed the email, so onboarding has none to ask about.
    expect(readSignupProvider(NEW_MEMBER)).toBeNull();
  });

  it.each(["Continue with Google", "Continue with X", "Continue with GitHub"])(
    "%s on the sign-in page, for someone who has no account yet",
    async (name) => {
      arriveAt(`/login${FROM_HALL}`);
      render(<LoginPageClient githubEnabled />);
      press(name);
      await returnFromProvider();
      tickSignupAgreement();
      press("Join the floor");
      await movedTo("/onboarding");
      expect(takeOnboardingReturnTo(NEW_MEMBER)).toBe(HALL);
    },
  );

  it.each([
    ["the sign-in page came from there", () => Promise.resolve(), FROM_HALL],
    ["the sign-up before it did", async () => { await openSignup(FROM_HALL); await signUpByEmail(); }, ""],
  ])("after a sign-in that asks to confirm the email first, when %s", async (_name, before, query) => {
    await before();
    h.login.mockRejectedValue(new BccApiError("bcc_email_not_verified", "x", 403, null));
    arriveAt(`/login${query}`);
    render(<LoginPageClient />);
    type("Email or handle", "jo@example.com");
    type("Password", "a-long-password");
    press("Sign in");
    fireEvent.click(await screen.findByRole("link", { name: /Verify your email/ }));
    await confirmEmail();
    await movedTo("/onboarding");
    expect(takeOnboardingReturnTo(NEW_MEMBER)).toBe(HALL);
  });
});

it("a sign-in that is too early leaves the link in the email working", async () => {
  await openSignup(FROM_HALL);
  await signUpByEmail();
  h.login.mockRejectedValue(new BccApiError("bcc_email_not_verified", "x", 403, null));
  arriveAt(`/login${FROM_HALL}`);
  render(<LoginPageClient />);
  type("Email or handle", "jo@example.com");
  type("Password", "a-long-password");
  press("Sign in");
  await screen.findByRole("link", { name: /Verify your email/ });
  openEmailLink();
  await movedTo("/onboarding");
  expect(takeOnboardingReturnTo(NEW_MEMBER)).toBe(HALL);
});

describe("an earlier page is not followed", () => {
  it.each([
    ["by email", async () => { await signUpByEmail(); await confirmEmail(); }],
    ["with Google", async () => { press("Sign up with Google"); await returnFromProvider(); tickSignupAgreement(); press("Join the floor"); }],
  ])("a plain sign-up %s ends on the Floor", async (_name, signUp) => {
    await openSignup(FROM_HALL);
    press("Sign up with Google");
    await openSignup("");
    await signUp();
    await movedTo("/onboarding");
    expect(takeOnboardingReturnTo(NEW_MEMBER)).toBeNull();
  });

  it("somebody else confirms their email first, on the same browser: nobody is sent there", async () => {
    await openSignup(FROM_HALL);
    await signUpByEmail();
    h.verifyEmail.mockResolvedValueOnce({ ...JWT, user_id: 5000, handle: "sam" });
    h.getSession.mockResolvedValueOnce({ user: { id: "5000" } });
    openEmailLink();
    await movedTo("/onboarding");
    expect(takeOnboardingReturnTo("5000")).toBeNull();
    openEmailLink();
    await movedTo("/onboarding");
    expect(takeOnboardingReturnTo(NEW_MEMBER)).toBeNull();
  });
});

describe("back to sign-in from the steps in between", () => {
  it("from confirming the email", async () => {
    await openSignup(FROM_HALL);
    await signUpByEmail();
    h.verifyEmail.mockRejectedValue(new BccApiError("bcc_already_verified", "x", 409, null));
    await confirmEmail();
    await screen.findByRole("heading", { name: "Already verified" });
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", `/login${FROM_HALL}`);
  });

  it("from choosing a handle, also when it took too long", async () => {
    await openSignup(FROM_HALL);
    press("Sign up with Google");
    await returnFromProvider();
    expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", `/login${FROM_HALL}`);
    h.oauthComplete.mockRejectedValue(new BccApiError("bcc_invalid_oauth_token", "x", 400, null));
    tickSignupAgreement();
    press("Join the floor");
    await screen.findByRole("heading", { name: "Session expired" });
    expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", `/login${FROM_HALL}`);
  });
});
