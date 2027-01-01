/**
 * UI audit B-09: the auth forms after a failed submit.
 *
 * Before:
 * - focus fell to <body> after every failure: the submit button is disabled
 *   while the request runs, so the browser dropped focus from it;
 * - no field was ever marked invalid or tied to its error, except a
 *   breached password, and a fine password carried aria-invalid="false";
 * - a dropped connection read as "Sign-in failed … contact support" or
 *   "Something went wrong";
 * - sign-up's handle hint was a live region (an alert when broken), read
 *   out on every keystroke, and Create account was disabled with only the
 *   hint to say why;
 * - the wallet chain's "SIGNS WITH …" line was a live region too;
 * - /reset-password sent people to /login?reset=1, which nothing read.
 *
 * Now focus goes to the first field an error is about, or to the error
 * itself; those fields are aria-invalid and described by it; a network
 * failure says so; the handle rule is the field's description, read once
 * on leaving the field; and the reset lands on /login with an authNotice.
 */

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { tickSignupAgreement } from "@/test-support/tick-signup-agreement";
import { rateLimited } from "@/test-support/rate-limited";

// These tests are about sign-in / linking, not GET /chains: give the picker
// the whole signing catalog, as it has before (or without) the server list.
vi.mock("@/hooks/useWalletChainGroups", async () => {
  const { groupedWalletChains } = await import("@/lib/wallet/chain-catalog");
  const data = groupedWalletChains();
  return { useWalletChainGroups: () => ({ data, isLoading: false, error: null, isFallback: true }) };
});

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/analytics/posthog", () => ({
  captureAnalyticsEvent: vi.fn(),
  noteSignupCompleted: vi.fn(),
}));

const h = vi.hoisted(() => ({
  login: vi.fn(),
  signup: vi.fn(),
  requestPasswordReset: vi.fn(),
  confirmPasswordReset: vi.fn(),
  resendVerification: vi.fn(),
  replace: vi.fn(),
}));

vi.mock("@/lib/api/auth-endpoints", () => ({
  loginWithIdentifier: (...a: unknown[]) => h.login(...a),
  signup: (...a: unknown[]) => h.signup(...a),
  requestPasswordReset: (...a: unknown[]) => h.requestPasswordReset(...a),
  confirmPasswordReset: (...a: unknown[]) => h.confirmPasswordReset(...a),
  resendVerification: (...a: unknown[]) => h.resendVerification(...a),
  getPublicWalletNonce: vi.fn(),
  walletSignup: vi.fn(),
}));
vi.mock("next-auth/react", () => ({
  signIn: vi.fn(),
  useSession: () => ({ data: null, status: "unauthenticated" }),
}));
vi.mock("@/components/auth/WalletSignupPrompt", () => ({ WalletSignupPrompt: () => null }));

const searchParams = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: h.replace, push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => searchParams,
  usePathname: () => "/login",
}));

const { BccApiError } = await import("@/lib/api/types");
const { NETWORK_ERROR_COPY, authErrorCode } = await import("@/lib/auth/form-errors");
const { LoginPageClient } = await import("@/app/(auth)/login/LoginPageClient");
const { SignupPageClient } = await import("@/app/(auth)/signup/SignupPageClient");
const { ForgotPasswordPageClient } = await import("@/app/(auth)/forgot-password/ForgotPasswordPageClient");
const ResetPasswordPage = (await import("@/app/(auth)/reset-password/page")).default;
const { AuthRedirectNotice } = await import("@/components/auth/AuthRedirectNotice");

const api = (code: string, status = 400) => new BccApiError(code, "RAW SERVER TEXT", status, null);
/** What fetch itself rejects with when the request never reaches a server. */
const offline = () => new TypeError("Failed to fetch");

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
  vi.clearAllMocks();
  for (const k of [...searchParams.keys()]) searchParams.delete(k);
});
afterEach(cleanup);

/** The text of every element an input's aria-describedby names, joined. */
function describedText(input: HTMLElement): string {
  return (input.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .filter((id) => id !== "")
    .map((id) => document.getElementById(id)?.textContent ?? "")
    .join(" ");
}

/** Submit as a keyboard user does: focus on the button, then press it. */
function submit(name: string) {
  const button = screen.getByRole("button", { name });
  button.focus();
  fireEvent.click(button);
}

const focusedId = () => document.activeElement?.id ?? "";

// ── The code a failure is keyed on ────────────────────────────────────

describe("authErrorCode", () => {
  it("a server answer keeps its code; fetch's own rejection is a network failure; anything else is unknown", () => {
    expect(authErrorCode(api("bcc_rate_limited", 429))).toBe("bcc_rate_limited");
    expect(authErrorCode(new TypeError("Failed to fetch"))).toBe("bcc_network_error");
    expect(authErrorCode(new TypeError("Load failed"))).toBe("bcc_network_error");
    expect(authErrorCode(new DOMException("aborted", "AbortError"))).toBe("bcc_unknown");
    expect(authErrorCode(new Error("x"))).toBe("bcc_unknown");
  });
});

// ── Login ─────────────────────────────────────────────────────────────

describe("login", () => {
  function fill() {
    fireEvent.change(screen.getByLabelText("Email or handle"), { target: { value: "jo" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "hunter22" } });
  }

  it("a dropped connection says so, and focus goes to the message", async () => {
    h.login.mockRejectedValue(offline());
    render(<LoginPageClient />);
    fill();
    submit("Sign in");

    expect(await screen.findByRole("alert")).toHaveTextContent(NETWORK_ERROR_COPY);
    await waitFor(() => expect(focusedId()).toBe("login-error"));
    // Not a refusal of what was typed.
    expect(screen.getByLabelText("Email or handle")).not.toHaveAttribute("aria-invalid");
    expect(screen.getByLabelText("Password")).not.toHaveAttribute("aria-invalid");
  });

  it("refused credentials mark both fields, describe them by the message, and focus the first", async () => {
    h.login.mockRejectedValue(api("bcc_invalid_credentials", 401));
    render(<LoginPageClient />);
    fill();
    submit("Sign in");

    await screen.findByRole("alert");
    const id = screen.getByLabelText("Email or handle");
    const pw = screen.getByLabelText("Password");
    for (const field of [id, pw]) {
      expect(field).toHaveAttribute("aria-invalid", "true");
      expect(describedText(field)).toBe("Invalid email/handle or password.");
    }
    await waitFor(() => expect(focusedId()).toBe("identifier"));

    // Editing either one clears the mark from both; the message stays until the next submit.
    fireEvent.change(pw, { target: { value: "another-one" } });
    expect(id).not.toHaveAttribute("aria-invalid");
    expect(pw).not.toHaveAttribute("aria-describedby");
    expect(screen.getByRole("alert")).toBeTruthy();
  });

  it("any other refusal focuses the message, and a second failure focuses it again", async () => {
    h.login.mockRejectedValue(api("bcc_rate_limited", 429));
    render(<LoginPageClient />);
    fill();
    submit("Sign in");
    await waitFor(() => expect(focusedId()).toBe("login-error"));
    expect(screen.getByRole("alert")).toHaveTextContent("Too many sign-in attempts. Try again later.");

    submit("Sign in");
    expect(focusedId()).toBe(""); // the button, which has no id
    await waitFor(() => expect(focusedId()).toBe("login-error"));
    expect(h.login).toHaveBeenCalledTimes(2);
  });
});

// ── Sign-up ───────────────────────────────────────────────────────────

describe("sign-up", () => {
  function fill(handle = "jo-welds") {
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "jo@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "a-fresh-one-9" } });
    fireEvent.change(screen.getByLabelText("Handle"), { target: { value: handle } });
  }

  it("Create account stays enabled; a handle the rule refuses is caught on submit, with focus on it", async () => {
    render(<SignupPageClient />);
    fill("jo--welds");
    const button = screen.getByRole("button", { name: "Create account" });
    expect(button).toBeEnabled();
    tickSignupAgreement();
    submit("Create account");

    await waitFor(() => expect(focusedId()).toBe("handle"));
    const handle = screen.getByLabelText("Handle");
    expect(handle).toHaveAttribute("aria-invalid", "true");
    expect(describedText(handle)).toMatch(/No leading, trailing, or double hyphens/);
    expect(h.signup).not.toHaveBeenCalled();
  });

  it("the handle hint is the field's description, not a live region, and is read out once on leaving the field", () => {
    render(<SignupPageClient />);
    const handle = screen.getByLabelText("Handle");
    const hint = document.getElementById("handle-hint");
    expect(hint).not.toBeNull();
    expect(hint).not.toHaveAttribute("role");
    expect(hint).not.toHaveAttribute("aria-live");
    expect(describedText(handle)).toBe(hint?.textContent);

    const status = () => document.querySelector("#handle-hint ~ [role='status']");
    fireEvent.change(handle, { target: { value: "j" } });
    expect(status()?.textContent).toBe("");
    fireEvent.blur(handle);
    expect(status()?.textContent).toBe("Need at least 3 characters (1 so far).");
    fireEvent.change(handle, { target: { value: "jo-welds" } });
    expect(status()?.textContent).toBe("");
    fireEvent.blur(handle);
    expect(status()?.textContent).toBe("");
  });

  it("a handle the server refuses is shown on the handle field, focused, with no form-level message", async () => {
    h.signup.mockRejectedValue(api("bcc_handle_reserved", 422));
    render(<SignupPageClient />);
    fill();
    tickSignupAgreement();
    submit("Create account");

    await waitFor(() => expect(focusedId()).toBe("handle"));
    const handle = screen.getByLabelText("Handle");
    expect(handle).toHaveAttribute("aria-invalid", "true");
    expect(describedText(handle)).toMatch(/^That handle is reserved\./);
    expect(screen.queryByRole("alert")).toBeNull();

    fireEvent.change(handle, { target: { value: "jo-welds-2" } });
    expect(handle).not.toHaveAttribute("aria-invalid");
  });

  it("'handle or email already taken' marks both, described by the message, and focuses the email", async () => {
    h.signup.mockRejectedValue(api("bcc_conflict", 409));
    render(<SignupPageClient />);
    fill();
    tickSignupAgreement();
    submit("Create account");

    expect(await screen.findByRole("alert")).toHaveTextContent("That handle or email is already taken.");
    await waitFor(() => expect(focusedId()).toBe("email"));
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
    expect(describedText(screen.getByLabelText("Email"))).toBe("That handle or email is already taken.");
    expect(screen.getByLabelText("Handle")).toHaveAttribute("aria-invalid", "true");
    expect(describedText(screen.getByLabelText("Handle"))).toMatch(/^That handle or email is already taken\./);
    expect(screen.getByLabelText("Password")).not.toHaveAttribute("aria-invalid");
  });

  it("an email without a full domain is caught before anything is sent, on its field", async () => {
    render(<SignupPageClient />);
    fill();
    const email = screen.getByLabelText("Email");
    fireEvent.change(email, { target: { value: "jo@example" } });
    tickSignupAgreement();
    submit("Create account");

    await waitFor(() => expect(focusedId()).toBe("email"));
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(describedText(email)).toBe("Enter a full email address, like you@example.com.");
    expect(h.signup).not.toHaveBeenCalled();

    // Correcting it clears the message, and the form goes out.
    fireEvent.change(email, { target: { value: "jo@example.com" } });
    expect(email).not.toHaveAttribute("aria-invalid");
    expect(screen.queryByRole("alert")).toBeNull();
    tickSignupAgreement();
    submit("Create account");
    await waitFor(() => expect(h.signup).toHaveBeenCalledTimes(1));
  });

  it("an email the server refuses is shown on the email field, focused, with no form-level message", async () => {
    h.signup.mockRejectedValue(api("bcc_invalid_request", 400));
    render(<SignupPageClient />);
    fill();
    tickSignupAgreement();
    submit("Create account");

    await waitFor(() => expect(focusedId()).toBe("email"));
    expect(describedText(screen.getByLabelText("Email"))).toBe(
      "We can't use that email address. Check it, or enter a different one.",
    );
    expect(document.getElementById("signup-error")).toBeNull();
    expect(screen.getByLabelText("Handle")).not.toHaveAttribute("aria-invalid");
  });

  it.each([
    ["a minute", rateLimited(41), "Too many sign-ups right now. Try again in a minute."],
    ["no time", api("bcc_rate_limited", 429), "Too many sign-ups right now. Try again later."],
  ])("too many sign-ups names the wait (%s)", async (_name, refusal, words) => {
    h.signup.mockRejectedValue(refusal);
    render(<SignupPageClient />);
    fill();
    tickSignupAgreement();
    submit("Create account");
    expect(await screen.findByRole("alert")).toHaveTextContent(words);
  });

  it("a dropped connection says so, and focus goes to the message", async () => {
    h.signup.mockRejectedValue(offline());
    render(<SignupPageClient />);
    fill();
    tickSignupAgreement();
    submit("Create account");

    expect(await screen.findByRole("alert")).toHaveTextContent(NETWORK_ERROR_COPY);
    await waitFor(() => expect(focusedId()).toBe("signup-error"));
  });

  it("the password is described by its rule, and not marked invalid while nothing refused it", () => {
    render(<SignupPageClient />);
    const pw = screen.getByLabelText("Password");
    expect(pw).not.toHaveAttribute("aria-invalid");
    expect(describedText(pw)).toBe("8+ characters");
  });

  it("a password that is too short without the spaces around it is caught before the request", async () => {
    h.signup.mockResolvedValue({});
    render(<SignupPageClient />);
    fill();
    const pw = screen.getByLabelText("Password");
    fireEvent.change(pw, { target: { value: " 7-chars " } });
    expect(screen.getByText("Too short")).toBeInTheDocument();
    tickSignupAgreement();
    submit("Create account");
    await waitFor(() => expect(focusedId()).toBe("password"));
    expect(pw).toHaveAttribute("aria-invalid", "true");
    expect(describedText(pw)).toContain("Password must be at least 8 characters.");
    expect(h.signup).not.toHaveBeenCalled();

    // Long enough without them: sent as typed.
    fireEvent.change(pw, { target: { value: " 8-chars! " } });
    expect(pw).not.toHaveAttribute("aria-invalid");
    tickSignupAgreement();
    submit("Create account");
    await waitFor(() => expect(h.signup).toHaveBeenCalledWith(expect.objectContaining({ password: " 8-chars! " })));
  });
});

// ── Forgot password ───────────────────────────────────────────────────

describe("forgot password", () => {
  it("a dropped connection says so, with focus on the message", async () => {
    h.requestPasswordReset.mockRejectedValue(offline());
    render(<ForgotPasswordPageClient signedIn={false} />);
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "jo@example.com" } });
    submit("Send reset link");

    expect(await screen.findByRole("alert")).toHaveTextContent(NETWORK_ERROR_COPY);
    await waitFor(() => expect(focusedId()).toBe("forgot-error"));
  });

  it("other failures keep their copy, also with focus on the message", async () => {
    h.requestPasswordReset.mockRejectedValue(api("bcc_rate_limited", 429));
    render(<ForgotPasswordPageClient signedIn={false} />);
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "jo@example.com" } });
    submit("Send reset link");

    expect(await screen.findByRole("alert")).toHaveTextContent("Too many password-reset requests. Try again later.");
    await waitFor(() => expect(focusedId()).toBe("forgot-error"));
  });

  it("after a send, focus goes to the 'Check your inbox' panel that replaced the form", async () => {
    h.requestPasswordReset.mockResolvedValue(undefined);
    render(<ForgotPasswordPageClient signedIn={false} />);
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "jo@example.com" } });
    submit("Send reset link");

    await waitFor(() => expect(focusedId()).toBe("forgot-sent"));
    expect(within(document.getElementById("forgot-sent")!).getByText("Check your inbox")).toBeTruthy();
  });
});

// ── Reset password ────────────────────────────────────────────────────

describe("reset password", () => {
  beforeEach(() => {
    searchParams.set("key", "k");
    searchParams.set("login", "jo");
  });

  function fill(password: string, confirm = password) {
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: password } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: confirm } });
  }

  it("passwords that don't match: the confirmation is marked, described and focused", async () => {
    render(<ResetPasswordPage />);
    fill("a-fresh-one-9", "a-fresh-one-8");
    submit("Set new password");

    await waitFor(() => expect(focusedId()).toBe("confirm"));
    const confirm = screen.getByLabelText("Confirm new password");
    expect(confirm).toHaveAttribute("aria-invalid", "true");
    expect(describedText(confirm)).toBe("Passwords don't match.");
    expect(screen.getByLabelText("New password")).not.toHaveAttribute("aria-invalid");
    expect(h.confirmPasswordReset).not.toHaveBeenCalled();

    fireEvent.change(confirm, { target: { value: "a-fresh-one-9" } });
    expect(confirm).not.toHaveAttribute("aria-invalid");
  });

  it("too short, here or from the server: the new password is marked, described and focused", async () => {
    render(<ResetPasswordPage />);
    fill("short");
    submit("Set new password");
    await waitFor(() => expect(focusedId()).toBe("password"));
    expect(screen.getByLabelText("New password")).toHaveAttribute("aria-invalid", "true");
    expect(describedText(screen.getByLabelText("New password"))).toBe("Password must be at least 8 characters.");

    h.confirmPasswordReset.mockRejectedValue(api("bcc_weak_password", 422));
    fill("long-enough-1");
    submit("Set new password");
    await waitFor(() => expect(h.confirmPasswordReset).toHaveBeenCalled());
    await waitFor(() => expect(focusedId()).toBe("password"));
    expect(screen.getByLabelText("New password")).toHaveAttribute("aria-invalid", "true");
  });

  it("spaces around the new password don't count, and it is sent as typed", async () => {
    render(<ResetPasswordPage />);
    fill(" 7-chars ");
    submit("Set new password");
    await waitFor(() => expect(focusedId()).toBe("password"));
    expect(h.confirmPasswordReset).not.toHaveBeenCalled();

    h.confirmPasswordReset.mockRejectedValue(offline());
    fill(" 8-chars! ");
    submit("Set new password");
    await waitFor(() => expect(h.confirmPasswordReset).toHaveBeenCalledWith("k", "jo", " 8-chars! "));
  });

  it("an expired link or a dropped connection: the message is focused and no field is marked", async () => {
    h.confirmPasswordReset.mockRejectedValueOnce(api("bcc_invalid_reset_token", 400)).mockRejectedValueOnce(offline());
    render(<ResetPasswordPage />);
    fill("a-fresh-one-9");
    submit("Set new password");
    expect(await screen.findByRole("alert")).toHaveTextContent("This link doesn't work.");
    await waitFor(() => expect(focusedId()).toBe("reset-error"));
    expect(screen.getByLabelText("New password")).not.toHaveAttribute("aria-invalid");

    submit("Set new password");
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(NETWORK_ERROR_COPY));
    await waitFor(() => expect(focusedId()).toBe("reset-error"));
  });

  it("success loads sign-in with a notice that says the password was reset", async () => {
    // A document load, not router.replace: /login shares the (auth) layout,
    // whose AuthRedirectNotice reads the slug only when it mounts, so a
    // client navigation showed nothing (seen in the browser, not in jsdom).
    const realLocation = window.location;
    const locationReplace = vi.fn();
    Object.defineProperty(window, "location", {
      value: { ...realLocation, replace: locationReplace },
      writable: true,
      configurable: true,
    });
    try {
      h.confirmPasswordReset.mockResolvedValue(undefined);
      render(<ResetPasswordPage />);
      fill("a-fresh-one-9");
      submit("Set new password");
      await waitFor(() => expect(locationReplace).toHaveBeenCalledWith("/login?authNotice=password-reset"));
      expect(h.replace).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(window, "location", { value: realLocation, writable: true, configurable: true });
    }
  });

  it("the sign-in page shows that notice", async () => {
    cleanup();
    for (const k of [...searchParams.keys()]) searchParams.delete(k);
    searchParams.set("authNotice", "password-reset");
    render(<AuthRedirectNotice />);
    await act(async () => {});
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Your password has been reset. Sign in with your new password.",
    );
  });
});

// ── The wallet chain's line ───────────────────────────────────────────

describe("the wallet chain's 'SIGNS WITH …' line", () => {
  it("describes the chain select and is not a live region", () => {
    render(<LoginPageClient />);
    const select = screen.getByLabelText("Wallet chain");
    const line = document.getElementById(select.getAttribute("aria-describedby") ?? "");
    expect(line?.textContent).toMatch(/^SIGNS WITH /);
    expect(line).not.toHaveAttribute("aria-live");
    expect(document.querySelector("[aria-live]")?.textContent ?? "").not.toMatch(/SIGNS WITH/);
  });
});
