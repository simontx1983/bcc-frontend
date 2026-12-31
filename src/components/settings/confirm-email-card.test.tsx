/**
 * "Confirm your email" (Settings → Account).
 *
 * Shown only for `recovery.email_confirmed === false`. The code step is
 * inline: the code goes out through the resend route, is checked by the
 * verify route, and the replacement bearer that comes back is swapped into
 * the session — no trip to /verify-email, which would sign the member in
 * again and start onboarding.
 */

import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as AuthEndpointsModule from "@/lib/api/auth-endpoints";
import type * as SessionBoundaryModule from "@/lib/auth/session-boundary";
import type * as WalletsModule from "@/hooks/useWallets";

let emailConfirmed: boolean | null | undefined = false;
let walletsLoaded = true;
const refetch = vi.fn();
vi.mock("@/hooks/useWallets", async (importOriginal) => ({
  ...(await importOriginal<typeof WalletsModule>()),
  useMyWallets: () => ({
    data: walletsLoaded
      ? {
          items: [],
          recovery: {
            has_recovery_email: false,
            verified_wallet_count: 0,
            ...(emailConfirmed !== undefined ? { email_confirmed: emailConfirmed } : {}),
          },
        }
      : undefined,
    isLoading: !walletsLoaded,
    refetch,
  }),
}));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const resendVerification = vi.fn();
const verifyEmail = vi.fn();
vi.mock("@/lib/api/auth-endpoints", async (importOriginal) => ({
  ...(await importOriginal<typeof AuthEndpointsModule>()),
  resendVerification: (target: unknown) => resendVerification(target),
  verifyEmail: (input: unknown) => verifyEmail(input),
}));

const updateSessionBearer = vi.fn<
  (u: { token: string; expiresIn: number }) => Promise<boolean>
>();
vi.mock("@/lib/auth/session-update", () => ({
  updateSessionBearer: (u: { token: string; expiresIn: number }) => updateSessionBearer(u),
}));

const endSession = vi.fn<(reason: string, opts?: unknown) => Promise<unknown>>();
vi.mock("@/lib/auth/session-boundary", async (importOriginal) => ({
  ...(await importOriginal<typeof SessionBoundaryModule>()),
  endSession: (reason: string, opts?: unknown) => endSession(reason, opts),
}));

import { ConfirmEmailCard } from "@/components/settings/profile/ConfirmEmailCard";
import { MY_WALLETS_QUERY_KEY } from "@/hooks/useWallets";
import { BccApiError } from "@/lib/api/types";
import { rateLimited } from "@/test-support/rate-limited";

const EMAIL = "member@example.test";
const VERIFIED = {
  user_id: 7,
  handle: "someone",
  token: "replacement-bearer-jwt",
  expires_in: 604800,
  token_type: "Bearer" as const,
  in_good_standing: true,
};
const apiError = (code: string, status: number) =>
  new BccApiError(code, "RAW SERVER DETAIL", status, null);

function mount(email = EMAIL) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const invalidate = vi.spyOn(qc, "invalidateQueries");
  const view = render(
    <QueryClientProvider client={qc}>
      <ConfirmEmailCard currentEmail={email} />
    </QueryClientProvider>,
  );
  return { invalidate, view };
}

async function openCodeStep() {
  fireEvent.click(screen.getByRole("button", { name: "Send code" }));
  await screen.findByText(/We sent a 6-digit code to/);
}

function enterCode(code: string) {
  fireEvent.change(screen.getByLabelText(/6-digit code/i), { target: { value: code } });
}

beforeEach(() => {
  emailConfirmed = false;
  walletsLoaded = true;
  resendVerification.mockResolvedValue(undefined);
  verifyEmail.mockResolvedValue(VERIFIED);
  updateSessionBearer.mockResolvedValue(true);
  endSession.mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("when the card shows", () => {
  it.each([
    ["confirmed (true)", true],
    ["nothing to confirm (null)", null],
    ["an older server (no field)", undefined],
  ] as const)("renders nothing for %s", (_label, value) => {
    emailConfirmed = value;
    const { view } = mount();
    expect(view.container).toBeEmptyDOMElement();
  });

  it("renders nothing while the wallets read has not answered", () => {
    walletsLoaded = false;
    const { view } = mount();
    expect(view.container).toBeEmptyDOMElement();
  });

  it("renders nothing without an address, even when the field says false", () => {
    const { view } = mount("");
    expect(view.container).toBeEmptyDOMElement();
  });

  it("shows the explanation and the address for false", () => {
    mount();
    expect(screen.getByRole("heading", { name: "Confirm your email" })).toBeTruthy();
    expect(screen.getByText(/isn't confirmed yet/)).toBeTruthy();
    expect(screen.getByText(`We'll send the code to ${EMAIL}.`)).toBeTruthy();
  });
});

describe("sending the code", () => {
  it("asks the resend route for the account's own address and opens the code step", async () => {
    mount();
    await openCodeStep();
    expect(resendVerification).toHaveBeenCalledTimes(1);
    expect(resendVerification).toHaveBeenCalledWith(EMAIL);
    expect(screen.getByText(`We sent a 6-digit code to ${EMAIL}. Enter it below to confirm.`)).toBeTruthy();
    // Said BEFORE the member confirms.
    expect(screen.getByText("Confirming signs you out on your other devices.")).toBeTruthy();
    expect(verifyEmail).not.toHaveBeenCalled();
  });

  it("holds the resend for a minute after a send", async () => {
    mount();
    await openCodeStep();
    const resend = screen.getByRole("button", { name: /Resend in 60s/ });
    expect((resend as HTMLButtonElement).disabled).toBe(true);
  });

  it.each([
    ["bcc_rate_limited", 429, "We can't send another code yet. Check your spam folder, or try again later."],
    ["bcc_internal_error", 500, "Couldn't send a code just now. Check your connection and try again."],
  ])("a failed send (%s) stays on the first step with fixed words", async (code, status, words) => {
    resendVerification.mockRejectedValue(apiError(code, status));
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    expect((await screen.findByRole("alert")).textContent).toBe(words);
    expect(screen.queryByText(/RAW SERVER DETAIL/)).toBeNull();
    expect(screen.queryByText(/We sent a 6-digit code/)).toBeNull();
  });
});

describe("a limit that names its wait", () => {
  it("on the first code: the words name it, and Send code rests", async () => {
    resendVerification.mockRejectedValue(rateLimited(700));
    mount();
    const send = screen.getByRole("button", { name: "Send code" }) as HTMLButtonElement;
    fireEvent.click(send);
    expect((await screen.findByRole("alert")).textContent).toBe(
      "We can't send another code yet. Check your spam folder, or try again in 12 minutes.",
    );
    expect(send.disabled).toBe(true);
    fireEvent.click(send);
    expect(resendVerification).toHaveBeenCalledTimes(1);
  });

  it("on a code: the words name it, and Confirm stays usable", async () => {
    verifyEmail.mockRejectedValue(rateLimited(700));
    mount();
    await openCodeStep();
    enterCode("123456");
    fireEvent.click(screen.getByRole("button", { name: "Confirm email" }));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe("Too many attempts. Try again in 12 minutes."),
    );
    expect((screen.getByRole("button", { name: "Confirm email" }) as HTMLButtonElement).disabled).toBe(false);
  });
});

describe("confirming", () => {
  it("verifies the address and code, swaps the bearer, then refreshes the wallets read", async () => {
    const { invalidate } = mount();
    await openCodeStep();
    enterCode("123456");
    fireEvent.click(screen.getByRole("button", { name: "Confirm email" }));

    await screen.findByText(
      `Your email is confirmed. Notices about changes to your account will go to ${EMAIL}.`,
    );
    expect(verifyEmail).toHaveBeenCalledWith({ email: EMAIL, code: "123456" });
    expect(updateSessionBearer).toHaveBeenCalledWith({
      token: "replacement-bearer-jwt",
      expiresIn: 604800,
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: MY_WALLETS_QUERY_KEY });
    // The write happened first, so the refetch carries the new bearer.
    expect(updateSessionBearer.mock.invocationCallOrder[0]).toBeLessThan(
      invalidate.mock.invocationCallOrder[0] ?? 0,
    );
    expect(endSession).not.toHaveBeenCalled();
  });

  it("keeps the confirmation on screen once the read flips to confirmed", async () => {
    const { view } = mount();
    await openCodeStep();
    enterCode("123456");
    fireEvent.click(screen.getByRole("button", { name: "Confirm email" }));
    await screen.findByText(/Your email is confirmed\./);
    emailConfirmed = true;
    act(() => {
      view.rerender(
        <QueryClientProvider client={new QueryClient()}>
          <ConfirmEmailCard currentEmail={EMAIL} />
        </QueryClientProvider>,
      );
    });
    expect(screen.getByText(/Your email is confirmed\./)).toBeTruthy();
  });

  it("does not confirm a short code", async () => {
    mount();
    await openCodeStep();
    enterCode("12345");
    expect((screen.getByRole("button", { name: "Confirm email" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("when the new bearer did not land, says so and offers to sign in again", async () => {
    updateSessionBearer.mockResolvedValue(false);
    mount();
    await openCodeStep();
    enterCode("123456");
    fireEvent.click(screen.getByRole("button", { name: "Confirm email" }));
    await screen.findByText(/We couldn't keep this device signed in/);
    fireEvent.click(screen.getByRole("button", { name: "Sign in again" }));
    expect(endSession).toHaveBeenCalledWith("user", { callbackUrl: "/login" });
  });

  it.each([
    ["bcc_invalid_otp", 400, "That code is wrong or has expired. Try again, or press Resend code."],
    ["bcc_otp_exhausted", 429, "Too many attempts. Request a new code."],
    ["bcc_rate_limited", 429, "Too many attempts. Try again later."],
    ["bcc_conflict", 409, "Another account has this email now, so it can't be confirmed here. Change it below."],
    ["bcc_something_new", 500, "Verification failed. Try again."],
  ])("a refused code (%s) keeps the code form open with fixed words", async (code, status, words) => {
    verifyEmail.mockRejectedValue(apiError(code, status));
    mount();
    await openCodeStep();
    enterCode("123456");
    fireEvent.click(screen.getByRole("button", { name: "Confirm email" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe(words));
    expect(screen.queryByText(/RAW SERVER DETAIL/)).toBeNull();
    expect(updateSessionBearer).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/6-digit code/i)).toBeTruthy();
  });

  it("an address that is already confirmed says so and asks for a fresh read", async () => {
    verifyEmail.mockRejectedValue(apiError("bcc_already_verified", 409));
    mount();
    await openCodeStep();
    enterCode("123456");
    fireEvent.click(screen.getByRole("button", { name: "Confirm email" }));
    await screen.findByText("This email is already confirmed.");
    expect(refetch).toHaveBeenCalled();
    expect(updateSessionBearer).not.toHaveBeenCalled();
  });
});
