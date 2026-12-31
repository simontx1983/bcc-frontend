/**
 * /verify-email says what happened (E-744). A link the server never looked
 * at isn't "expired", a refusal that follows an unanswered try may be about
 * that try, and a code nobody checked isn't wrong.
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const h = vi.hoisted(() => ({
  replace: vi.fn(),
  verifyEmail: vi.fn(),
  resendVerification: vi.fn(),
  signIn: vi.fn(),
  params: new URLSearchParams(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: h.replace, push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => h.params,
}));
vi.mock("next-auth/react", () => ({
  signIn: (...a: unknown[]) => h.signIn(...a),
  getSession: () => Promise.resolve(null),
}));
vi.mock("@/lib/analytics/posthog", () => ({ captureAnalyticsEvent: vi.fn(), noteSignupCompleted: vi.fn() }));
vi.mock("@/lib/api/auth-endpoints", () => ({
  verifyEmail: (...a: unknown[]) => h.verifyEmail(...a),
  resendVerification: (...a: unknown[]) => h.resendVerification(...a),
}));

const { default: VerifyEmailPage } = await import("@/app/(auth)/verify-email/page");
const { BccApiError } = await import("@/lib/api/types");
const { StaleViewerError } = await import("@/lib/api/client");
const { stashPendingVerificationEmail } = await import("@/lib/auth/pending-verification-email");

const api = (code: string, status: number, wait?: number) =>
  new BccApiError(code, "RAW SERVER TEXT", status, wait === undefined ? null : {
    error: { code, message: "x", status, data: { retry_after_seconds: wait } }, _meta: { version: "v1" },
  } as never);
const dropped = () => new TypeError("Failed to fetch");
const errorPage = () => api("bcc_invalid_response", 500);
const usedOrOld = () => api("bcc_invalid_verify_token", 400);
const verified = { token: "t", user_id: 7, handle: "jo", expires_in: 9, in_good_standing: true, linked_wallet_count: 0 };

beforeAll(() => {
  window.matchMedia = vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
});
beforeEach(() => {
  vi.useFakeTimers();
  for (const f of [h.replace, h.verifyEmail, h.resendVerification, h.signIn]) f.mockReset();
  h.signIn.mockResolvedValue({ ok: true });
  h.params = new URLSearchParams();
  window.sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const settle = () => act(async () => { await vi.advanceTimersByTimeAsync(3000); });
const heading = () => screen.getByRole("heading").textContent;
const button = (name: string | RegExp) => screen.queryByRole("button", { name });

async function openLink(...answers: unknown[]) {
  h.params = new URLSearchParams({ token: "link-1" });
  for (const a of answers) {
    if (a instanceof Error) h.verifyEmail.mockRejectedValueOnce(a);
    else h.verifyEmail.mockResolvedValueOnce(a);
  }
  render(<VerifyEmailPage />);
  await settle();
}

describe("the link", () => {
  it.each([["the connection failed", dropped], ["the host's error page", errorPage]])(
    "%s once: one more try, and the member is in",
    async (_l, err) => {
      await openLink(err(), verified);
      expect(h.verifyEmail).toHaveBeenCalledTimes(2);
      expect(h.verifyEmail).toHaveBeenLastCalledWith({ token: "link-1" });
      expect(h.replace).toHaveBeenCalledWith("/onboarding");
    },
  );

  it("nobody answers twice: not called expired, and no third try", async () => {
    await openLink(dropped(), errorPage());
    expect(h.verifyEmail).toHaveBeenCalledTimes(2);
    expect(heading()).toBe("We couldn't check your link");
    expect(document.body.textContent).toContain(
      "We couldn't reach BCC just now. Try again, or open the link in your email again later.");
    expect(document.body.textContent).not.toMatch(/expired|used/i);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
  });

  it("'Try again' asks about the same link once, with no extra try of its own", async () => {
    await openLink(dropped(), dropped());
    h.verifyEmail.mockRejectedValueOnce(dropped());
    fireEvent.click(button("Try again")!);
    expect(heading()).toBe("Verifying your email…");
    await settle();
    expect(h.verifyEmail).toHaveBeenCalledTimes(3);
    expect(heading()).toBe("We couldn't check your link");

    h.verifyEmail.mockResolvedValueOnce(verified);
    fireEvent.click(button("Try again")!);
    await settle();
    expect(h.verifyEmail).toHaveBeenLastCalledWith({ token: "link-1" });
    expect(h.replace).toHaveBeenCalledWith("/onboarding");
  });

  it("the first answer got lost and the second says used: offers Sign in, claims nothing", async () => {
    await openLink(dropped(), usedOrOld());
    expect(heading()).toBe("Try signing in");
    expect(document.body.textContent).toContain(
      "The connection dropped while we checked your link, so your email may be confirmed already. Sign in to find out.");
    expect(document.body.textContent).not.toMatch(/expired/i);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    fireEvent.click(button("Get a new code")!);
    expect(screen.getByLabelText("Verification code")).toBeInTheDocument();
  });

  it("the same when the lost answer was that of 'Try again'", async () => {
    await openLink(dropped(), dropped());
    h.verifyEmail.mockRejectedValueOnce(usedOrOld());
    fireEvent.click(button("Try again")!);
    await settle();
    expect(heading()).toBe("Try signing in");
  });

  it("too many tries first, then 'Try again' loses its answer, then used: still offers Sign in", async () => {
    await openLink(api("bcc_rate_limited", 429));
    h.verifyEmail.mockRejectedValueOnce(dropped());
    fireEvent.click(button("Try again")!);
    await settle();
    expect(heading()).toBe("We couldn't check your link");
    h.verifyEmail.mockRejectedValueOnce(usedOrOld());
    fireEvent.click(button("Try again")!);
    await settle();
    expect(heading()).toBe("Try signing in");
  });

  it("a link that is simply old stays 'Link expired', after one try, said once", async () => {
    await openLink(usedOrOld());
    expect(h.verifyEmail).toHaveBeenCalledTimes(1);
    expect(heading()).toBe("Link expired");
    expect(document.body.textContent?.match(/expired or/g)).toHaveLength(1);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("too many tries: says the link wasn't checked, and rests for the server's time", async () => {
    await openLink(api("bcc_rate_limited", 429, 720));
    expect(h.verifyEmail).toHaveBeenCalledTimes(1);
    expect(heading()).toBe("Too many tries");
    expect(document.body.textContent).toContain(
      "There were too many tries from your network just now, so your link wasn't checked. Try again in 12 minutes.");
    expect(document.body.textContent).not.toMatch(/expired/i);
    expect(button("Try again")).toBeDisabled();
    await act(async () => { await vi.advanceTimersByTimeAsync(721_000); });
    expect(button("Try again")).toBeEnabled();
    // The wait is over: nothing says "later" beside a button that is ready.
    expect(document.body.textContent).toContain("so your link wasn't checked.");
    expect(document.body.textContent).not.toMatch(/try again (in|later)/i);
  });

  it("too many tries after a lost answer: doesn't say the link wasn't checked", async () => {
    await openLink(dropped(), api("bcc_rate_limited", 429, 720));
    expect(h.verifyEmail).toHaveBeenCalledTimes(2);
    expect(heading()).toBe("Too many tries");
    expect(document.body.textContent).toContain(
      "There were too many tries from your network just now. Try again in 12 minutes.");
    expect(document.body.textContent).not.toMatch(/checked/i);
    expect(screen.getByRole("link", { name: "Sign in" })).toBeInTheDocument();
  });

  it("too many tries without a time: 'later', and the button works", async () => {
    await openLink(api("bcc_rate_limited", 429));
    expect(document.body.textContent).toContain("so your link wasn't checked. Try again later.");
    expect(button("Try again")).toBeEnabled();
  });

  it("the server couldn't save it: no 'expired', and a way to a new code", async () => {
    await openLink(api("bcc_internal_error", 500));
    expect(h.verifyEmail).toHaveBeenCalledTimes(1);
    expect(heading()).toBe("We couldn't confirm your email");
    expect(document.body.textContent).toContain("Something went wrong on our side. Get a new code to finish.");
    expect(button("Get a new code")).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("RAW SERVER TEXT");
  });

  it.each([
    ["nobody answers", [dropped(), dropped()]],
    ["too many tries", [api("bcc_rate_limited", 429, 720)]],
    ["used after a lost answer", [dropped(), usedOrOld()]],
    ["old", [usedOrOld()]],
    ["not saved", [api("bcc_internal_error", 500)]],
    ["the email went to another account", [api("bcc_conflict", 409)]],
  ])("%s: focus goes to the heading, so a screen reader says it", async (_l, answers) => {
    await openLink(...answers);
    expect(document.activeElement).toBe(screen.getByRole("heading"));
    // Focused for screen readers only: no ring that makes it look like a button.
    expect(screen.getByRole("heading")).toHaveClass("bcc-auth-heading", "outline-none");
  });

  it("focus stays put while the link is checked, and comes back after 'Try again' fails", async () => {
    h.params = new URLSearchParams({ token: "link-1" });
    h.verifyEmail.mockReturnValueOnce(new Promise(() => {}));
    render(<VerifyEmailPage />);
    await settle();
    expect(document.activeElement).toBe(document.body);
    expect(screen.getByRole("heading")).not.toHaveAttribute("tabindex");
    expect(screen.getByRole("heading").className).toBe("bcc-auth-heading");
    cleanup();

    await openLink(dropped(), dropped());
    h.verifyEmail.mockRejectedValueOnce(dropped());
    button("Try again")!.focus();
    fireEvent.click(button("Try again")!);
    expect(document.activeElement).toBe(document.body);
    await settle();
    expect(heading()).toBe("We couldn't check your link");
    expect(document.activeElement).toBe(screen.getByRole("heading"));
  });

  it("no second try once the page is gone", async () => {
    h.params = new URLSearchParams({ token: "link-1" });
    h.verifyEmail.mockRejectedValue(dropped());
    const page = render(<VerifyEmailPage />);
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    page.unmount();
    await settle();
    expect(h.verifyEmail).toHaveBeenCalledTimes(1);
  });
});

describe("the code", () => {
  async function openForm() {
    stashPendingVerificationEmail("jo@example.com");
    render(<VerifyEmailPage />);
    await settle();
  }
  async function send(code: string, ...answers: unknown[]) {
    for (const a of answers) {
      if (a instanceof Error) h.verifyEmail.mockRejectedValueOnce(a);
      else h.verifyEmail.mockResolvedValueOnce(a);
    }
    fireEvent.change(screen.getByLabelText("Verification code"), { target: { value: code } });
    fireEvent.click(button("Verify email")!);
    await settle();
  }
  const WRONG = "That code is wrong or has expired. Try again, or press Resend code.";
  const MAYBE = "The connection dropped while we checked your code, so it may be used up. Press Resend code, or sign in if your email is confirmed already.";

  it("nobody answers twice: about the connection, not the code", async () => {
    await openForm();
    await send("123456", dropped(), errorPage());
    expect(h.verifyEmail).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("alert").textContent).toBe("Couldn't reach BCC. Check your connection and try again.");
    expect(screen.getByLabelText("Verification code")).toHaveValue("123456");
  });

  it("the first answer got lost and the second calls it wrong: not called wrong", async () => {
    await openForm();
    await send("123456", dropped(), api("bcc_invalid_otp", 400));
    expect(screen.getByRole("alert").textContent).toBe(MAYBE);
  });

  it("the code was right but couldn't be saved: points to a new one", async () => {
    await openForm();
    await send("123456", api("bcc_internal_error", 500));
    expect(h.verifyEmail).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert").textContent).toBe(
      "Something went wrong on our side. Press Resend code to get a new one.");
    expect(button("Resend code")).toBeEnabled();
  });

  it("the host refused the first try and the server the next: may be used up, not wrong", async () => {
    await openForm();
    await send("123456", api("bcc_invalid_response", 403));
    expect(h.verifyEmail).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert").textContent).toBe("Couldn't reach BCC. Check your connection and try again.");
    await send("123456", api("bcc_invalid_otp", 400));
    expect(screen.getByRole("alert").textContent).toBe(MAYBE);
  });

  it("the sign-in changed meanwhile: not the connection, no second try, and the code may be used", async () => {
    await openForm();
    await send("123456", new StaleViewerError("auth/verify-email"));
    expect(h.verifyEmail).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert").textContent).toBe("Verification failed. Try again.");
    await send("123456", api("bcc_invalid_otp", 400));
    expect(screen.getByRole("alert").textContent).toBe(MAYBE);
  });

  it("no second try of a code once the page is gone", async () => {
    await openForm();
    h.verifyEmail.mockRejectedValue(dropped());
    fireEvent.change(screen.getByLabelText("Verification code"), { target: { value: "123456" } });
    fireEvent.click(button("Verify email")!);
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    cleanup();
    await settle();
    expect(h.verifyEmail).toHaveBeenCalledTimes(1);
  });

  it("another code after that is judged on its own", async () => {
    await openForm();
    await send("123456", dropped(), errorPage());
    await send("654321", api("bcc_invalid_otp", 400));
    expect(screen.getByRole("alert").textContent).toBe(WRONG);
  });

  it("the first answer got lost and the email is confirmed: the card with Sign in", async () => {
    await openForm();
    await send("123456", dropped(), api("bcc_already_verified", 409));
    expect(heading()).toBe("Already verified");
    expect(screen.getByRole("link", { name: "Sign in" })).toBeInTheDocument();
  });

  it.each([
    ["wrong", api("bcc_invalid_otp", 400), WRONG],
    ["too many tries", api("bcc_rate_limited", 429, 720), "Too many attempts. Try again in 12 minutes."],
    ["spent", api("bcc_otp_exhausted", 400), "Too many attempts. Request a new code."],
  ])("%s: one try, the sentence as before", async (_l, err, sentence) => {
    await openForm();
    await send("123456", err);
    expect(h.verifyEmail).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert").textContent).toBe(sentence);
  });
});
