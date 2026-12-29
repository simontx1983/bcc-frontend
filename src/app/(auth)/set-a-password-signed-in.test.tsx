/**
 * An account made with X, Google, GitHub or a wallet has no password, and
 * Settings sends its member to /forgot-password to set the first one. So:
 *
 *   - /forgot-password lets a signed-in member in, with words that fit;
 *   - /reset-password ends the sign-in this browser still has, whoever's it
 *     is, but only once the new password is saved;
 *   - a refused link offers the way to a new one.
 */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  session: null as { user: { id: string } } | null,
  status: "unauthenticated",
  forgot: vi.fn(),
  confirm: vi.fn(),
}));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" }, serverEnv: {} }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("next-auth", () => ({ getServerSession: async () => h.session }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: h.session, status: h.status }) }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("key=k-1&login=jo"),
}));
vi.mock("@/lib/api/auth-endpoints", () => ({ requestPasswordReset: h.forgot, confirmPasswordReset: h.confirm }));

const ForgotPasswordPage = (await import("@/app/(auth)/forgot-password/page")).default;
const ResetPasswordPage = (await import("@/app/(auth)/reset-password/page")).default;
const { BccApiError } = await import("@/lib/api/types");
const { __resetSessionBoundaryForTests, isPrivateRenderBlocked, pendingAuthNotice, registerSessionTeardown } =
  await import("@/lib/auth/session-boundary");

const AFTER =
  "When you set the password, you'll be signed out on every device. Then sign in with your email and the new password.";

/** What happened, in order. */
let steps: string[];
const signOut = vi.fn<(url: string) => Promise<void>>();

beforeEach(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  __resetSessionBoundaryForTests();
  h.session = null;
  h.status = "unauthenticated";
  steps = [];
  h.forgot.mockReset().mockResolvedValue(undefined);
  h.confirm.mockReset().mockImplementation(async () => void steps.push("saved"));
  signOut.mockReset().mockImplementation(async (url) => void steps.push(`signed out to ${url}`));
  registerSessionTeardown({
    purgeArrivalStorage: () => "cleared",
    invalidateQueryCache: () => {},
    purgeQueryCache: () => {},
    purgeViewerStorage: () => {
      steps.push("cleared");
      return "cleared";
    },
    revokePush: async () => "not-subscribed",
    signOut,
  });
});
afterEach(() => {
  cleanup();
  __resetSessionBoundaryForTests();
});

describe("/forgot-password", () => {
  const send = async () => {
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "ada@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));
    await screen.findByText("Check your inbox");
  };

  it("lets a signed-in member set a password, and says what happens next", async () => {
    h.session = { user: { id: "7" } };
    render(await ForgotPasswordPage());
    expect(screen.getByRole("heading", { name: "Set a password" })).toBeInTheDocument();
    expect(screen.getByText("Enter your account's email address and we'll send you a link.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to settings" })).toHaveAttribute("href", "/u/me?tab=account");
    expect(screen.queryByRole("link", { name: "Back to sign in" })).toBeNull();
    expect(screen.queryByText(AFTER)).toBeNull();

    await send();
    expect(h.forgot).toHaveBeenCalledExactlyOnceWith("ada@example.com");
    expect(document.getElementById("forgot-sent")).toHaveTextContent(
      "If an account exists for ada@example.com, you'll receive a password reset link shortly.",
    );
    expect(screen.getByText(AFTER)).toBeInTheDocument();
  });

  it("is unchanged for a visitor who is signed out", async () => {
    render(await ForgotPasswordPage());
    expect(screen.getByRole("heading", { name: "Reset password" })).toBeInTheDocument();
    expect(screen.getByText("Enter your email and we'll send you a reset link.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", "/login");
    await send();
    expect(screen.queryByText(AFTER)).toBeNull();
  });
});

describe("/reset-password", () => {
  const save = () => {
    for (const label of ["New password", "Confirm new password"]) {
      fireEvent.change(screen.getByLabelText(label), { target: { value: "a-fresh-one-9" } });
    }
    fireEvent.click(screen.getByRole("button", { name: "Set new password" }));
  };

  it.each(["authenticated", "loading"])("ends the sign-in this browser has (%s), after the password is saved", async (status) => {
    h.session = { user: { id: "somebody else" } };
    h.status = status;
    render(<ResetPasswordPage />);
    save();
    await waitFor(() =>
      expect(steps).toEqual(["saved", "cleared", "signed out to /login?authNotice=password-reset"]),
    );
  });

  it("opening the link signs nobody out, nor does a password that wasn't saved", async () => {
    h.session = { user: { id: "7" } };
    h.status = "authenticated";
    h.confirm.mockRejectedValue(new BccApiError("bcc_rate_limited", "raw", 429, null));
    render(<ResetPasswordPage />);
    expect(steps).toEqual([]);
    save();
    await screen.findByRole("alert");
    expect(steps).toEqual([]);
    expect(isPrivateRenderBlocked()).toBe(false);
    expect(pendingAuthNotice()).toBeNull();
    expect(screen.getByRole("button", { name: "Set new password" })).toBeEnabled();
  });

  it("a sign-out that can't finish keeps the good news for the second try", async () => {
    h.session = { user: { id: "7" } };
    h.status = "authenticated";
    signOut.mockRejectedValue(new Error("offline"));
    render(<ResetPasswordPage />);
    save();
    await waitFor(() => expect(signOut).toHaveBeenCalled());
    await waitFor(() => expect(pendingAuthNotice()).toBe("password-reset"));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a refused link offers a new one; other refusals don't", async () => {
    h.confirm
      .mockRejectedValueOnce(new BccApiError("bcc_invalid_reset_token", "raw", 400, null))
      .mockRejectedValueOnce(new BccApiError("bcc_rate_limited", "raw", 429, null));
    render(<ResetPasswordPage />);
    save();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This link doesn't work. It may have expired, been used already, or been replaced by a newer email. Request a new link.",
    );
    expect(screen.getByRole("link", { name: "Request a new link" })).toHaveAttribute("href", "/forgot-password");

    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "another-one-9" } });
    fireEvent.click(screen.getByRole("button", { name: "Set new password" }));
    expect(await screen.findByText("Passwords don't match.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Request a new link" })).toBeNull();

    save();
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Too many attempts. Try again later."));
    expect(screen.queryByRole("link", { name: "Request a new link" })).toBeNull();
  });
});

