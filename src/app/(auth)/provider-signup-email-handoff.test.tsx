/**
 * /signup/complete-profile → onboarding: the email typed at a provider
 * sign-up (X, or any provider that confirmed none) reaches the "Secure your
 * account" step, under the new member's own key.
 *
 * Before, the address was sent to the server and then forgotten, so the step
 * could not say where the code went or take it.
 *
 * The address is personal data: this tab's sessionStorage only, never the
 * URL, localStorage or a log.
 */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { tickSignupAgreement } from "@/test-support/tick-signup-agreement";

import { BccApiError } from "@/lib/api/types";
import {
  PROVIDER_TOKEN_COOKIE,
  PROVIDER_TOKEN_COOKIE_PATH,
  providerHandoffCookieValue,
} from "@/lib/auth/provider-token-handoff";
import { readPendingRecoveryEmail } from "@/lib/onboarding/pending-recovery-email";
import { readSignupProvider, SIGNUP_PROVIDER_KEY } from "@/lib/onboarding/signup-provider";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/analytics/posthog", () => ({
  noteSignupCompleted: vi.fn(),
  signupMethodForProvider: () => null,
}));

const h = vi.hoisted(() => ({
  oauthComplete: vi.fn(),
  signIn: vi.fn(),
  getSession: vi.fn(),
  replace: vi.fn(),
  /** What was in this tab's storage at the moment the page moved on. */
  atRedirect: null as string | null,
}));
vi.mock("@/lib/api/auth-endpoints", () => ({
  oauthComplete: (...a: unknown[]) => h.oauthComplete(...a),
}));
vi.mock("next-auth/react", () => ({
  signIn: (...a: unknown[]) => h.signIn(...a),
  getSession: () => h.getSession(),
}));
const searchParams = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: h.replace, push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => searchParams,
}));

const CompleteProfilePage = (await import("@/app/(auth)/signup/complete-profile/page")).default;

const NEW_MEMBER = "4242";
const EMAIL = "jo@example.com";
const CREATED = {
  user_id: 4242,
  handle: "jo-welds",
  token: "jwt",
  expires_in: 3600,
  token_type: "Bearer",
  in_good_standing: true,
};

/** Land on the page as the callback's redirect leaves it. */
async function arriveFrom(provider: string | null, collectEmail: boolean) {
  searchParams.delete("provider");
  if (provider !== null) searchParams.set("provider", provider);
  const query = searchParams.toString();
  window.history.replaceState(
    null,
    "",
    `${PROVIDER_TOKEN_COOKIE_PATH}${query === "" ? "" : `?${query}`}`,
  );
  const value = encodeURIComponent(providerHandoffCookieValue({ pt: "token", collectEmail }));
  document.cookie = `${PROVIDER_TOKEN_COOKIE}=${value}; Path=${PROVIDER_TOKEN_COOKIE_PATH}`;
  render(<CompleteProfilePage />);
  fireEvent.change(await screen.findByLabelText("Handle"), { target: { value: "jo-welds" } });
}
const typeEmail = (value: string) =>
  fireEvent.change(screen.getByLabelText("Email"), { target: { value } });
const submit = () => {
  tickSignupAgreement();
  fireEvent.click(screen.getByRole("button", { name: "Join the floor" }));
};
const movedOn = () => waitFor(() => expect(h.replace).toHaveBeenCalledWith("/onboarding"));

/** Not the whole store: the page's theme settings are in there too. */
const providerKeys = () =>
  Object.keys(window.localStorage).filter((k) => k.startsWith(SIGNUP_PROVIDER_KEY));

const logs = () =>
  (["log", "info", "warn", "error", "debug"] as const).map((m) => vi.spyOn(console, m));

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
  window.localStorage.clear();
  h.atRedirect = null;
  h.oauthComplete.mockResolvedValue(CREATED);
  h.signIn.mockResolvedValue({ ok: true });
  h.getSession.mockResolvedValue({ user: { id: NEW_MEMBER } });
  h.replace.mockImplementation(() => {
    h.atRedirect = readPendingRecoveryEmail(NEW_MEMBER);
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.cookie = `${PROVIDER_TOKEN_COOKIE}=; Path=${PROVIDER_TOKEN_COOKIE_PATH}; Max-Age=0`;
  window.history.replaceState(null, "", "/");
});

describe("a typed email reaches the step", () => {
  it.each(["twitter", "google", "github"])(
    "%s without a confirmed email: handed over, with the provider, before the page moves on",
    async (provider) => {
      await arriveFrom(provider, true);
      typeEmail(`  ${EMAIL} `);
      submit();
      await movedOn();
      expect(h.atRedirect).toBe(EMAIL);
      expect(readSignupProvider(NEW_MEMBER)).toBe(provider);
    },
  );

  it("is this member's only, and nowhere but this tab's storage", async () => {
    const spies = logs();
    await arriveFrom("twitter", true);
    typeEmail(EMAIL);
    submit();
    await movedOn();

    expect(Object.keys(window.sessionStorage)).toEqual([
      `bcc:pending-recovery-email::${NEW_MEMBER}`,
    ]);
    expect(readPendingRecoveryEmail("9999")).toBeNull();
    expect(JSON.stringify({ ...window.localStorage })).not.toContain("example.com");
    expect(window.location.href).not.toContain("example");
    expect(JSON.stringify(h.replace.mock.calls)).not.toContain("example");
    for (const spy of spies) expect(JSON.stringify(spy.mock.calls)).not.toContain("example.com");
  });

  it("an unknown ?provider= is not stored; the address still is", async () => {
    await arriveFrom("<b>bank</b>", true);
    typeEmail(EMAIL);
    submit();
    await movedOn();
    expect(h.atRedirect).toBe(EMAIL);
    expect(providerKeys()).toEqual([]);
  });
});

describe("nothing is handed over", () => {
  it.each(["google", "github"])("%s with a confirmed email", async (provider) => {
    await arriveFrom(provider, false);
    submit();
    await movedOn();
    expect(window.sessionStorage.length).toBe(0);
    expect(providerKeys()).toEqual([]);
  });

  it("an address another account uses: no account was made, and the form says so", async () => {
    h.oauthComplete.mockRejectedValue(new BccApiError("bcc_conflict", "RAW", 409, null));
    await arriveFrom("twitter", true);
    typeEmail(EMAIL);
    submit();
    expect((await screen.findByRole("alert")).textContent).toBe(
      "That handle or email is already taken. Try a different one.",
    );
    expect(h.replace).not.toHaveBeenCalled();
    expect(window.sessionStorage.length).toBe(0);
  });

  it("a session that cannot be read names no owner, so nothing is stored", async () => {
    h.getSession.mockRejectedValue(new Error("offline"));
    await arriveFrom("twitter", true);
    typeEmail(EMAIL);
    submit();
    await movedOn();
    expect(window.sessionStorage.length).toBe(0);
    expect(providerKeys()).toEqual([]);
  });
});

describe("only the sign-in failed, after the account was made", () => {
  it("a retry hands over the address the code was mailed to, not one edited since", async () => {
    h.signIn.mockResolvedValueOnce({ ok: false });
    await arriveFrom("twitter", true);
    typeEmail(EMAIL);
    submit();
    await screen.findByText("Sign-in failed. Please try again.");
    expect(window.sessionStorage.length).toBe(0);

    typeEmail("edited@example.com");
    submit();
    await movedOn();
    expect(h.atRedirect).toBe(EMAIL);
  });
});
