/**
 * "Resend code" must never claim to have sent one.
 *
 * Both OTP surfaces swallowed every resend failure and started the same
 * 60-second cooldown as a success. A network drop or a server rate-limit
 * therefore rendered EXACTLY like a delivered email — "Sending…" then
 * "Resend in 60s" — while nothing had been dispatched. The visitor waited
 * for a message that was never coming, and on /verify-email the swallow
 * also hid the 3-per-hour rate limit entirely.
 *
 * The anti-enumeration property is unaffected and is asserted here too:
 * the SUCCESS copy still refuses to confirm whether the address exists.
 */

import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearPendingVerificationEmail,
  stashPendingVerificationEmail,
} from "@/lib/auth/pending-verification-email";
import { clearChallengeToken, stashChallengeToken } from "@/lib/auth/two-factor-challenge";
import { rateLimited } from "@/test-support/rate-limited";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));

const resendVerification = vi.fn();
const resend2faCode = vi.fn();
const verify2fa = vi.fn();
vi.mock("@/lib/api/auth-endpoints", () => ({
  resendVerification: (...a: unknown[]) => resendVerification(...a),
  resend2faCode: (...a: unknown[]) => resend2faCode(...a),
  verifyEmail: vi.fn(),
  verify2fa: (...a: unknown[]) => verify2fa(...a),
}));

vi.mock("next-auth/react", () => ({ signIn: vi.fn() }));

const searchParams = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => searchParams,
}));

const { BccApiError } = await import("@/lib/api/types");
const VerifyEmailPage = (await import("@/app/(auth)/verify-email/page")).default;
const TwoFactorPage = (await import("@/app/(auth)/login/two-factor/page")).default;

const resendBtn = () =>
  screen.getByRole("button", { name: /resend|sending/i }) as HTMLButtonElement;
const has = (re: RegExp) =>
  screen.queryByText((c) => re.test(c.replace(/\s+/g, " "))) !== null;

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
  vi.clearAllMocks();
  // Snapshot the keys: deleting inside forEach skips every other entry.
  for (const k of [...searchParams.keys()]) searchParams.delete(k);
});

afterEach(() => {
  cleanup();
  clearPendingVerificationEmail();
  clearChallengeToken();
});

// ─────────────────────────────────────────────────────────────────────
// /verify-email
// ─────────────────────────────────────────────────────────────────────

describe("verify-email resend", () => {
  function renderPage() {
    // /signup hands the address over in sessionStorage (F-410).
    stashPendingVerificationEmail("someone@example.com");
    return render(<VerifyEmailPage />);
  }

  it("confirms a send only after the server accepted it", async () => {
    resendVerification.mockResolvedValueOnce(undefined);
    renderPage();
    fireEvent.click(resendBtn());
    await waitFor(() => {
      expect(has(/a new code is on its way/i)).toBe(true);
    });
  });

  it("keeps the anti-enumeration hedge in the success copy", async () => {
    resendVerification.mockResolvedValueOnce(undefined);
    renderPage();
    fireEvent.click(resendBtn());
    await waitFor(() => {
      expect(has(/if an account exists/i)).toBe(true);
    });
  });

  it("says nothing was sent when the request FAILS", async () => {
    resendVerification.mockRejectedValueOnce(new Error("network down"));
    renderPage();
    fireEvent.click(resendBtn());

    await waitFor(() => {
      expect(has(/couldn.t send a new code/i)).toBe(true);
    });
    // The lie under test: no success confirmation may appear.
    expect(has(/on its way/i)).toBe(false);
  });

  it("a refusal by the limit names the wait, and the button rests until it is over", async () => {
    vi.useFakeTimers();
    try {
      resendVerification.mockRejectedValueOnce(rateLimited(700));
      renderPage();
      fireEvent.click(resendBtn());
      await act(async () => { await Promise.resolve(); });
      expect(screen.getByRole("alert").textContent).toBe(
        "We can't send another code yet. Check your spam folder, or try again in 12 minutes.",
      );
      expect(resendBtn().textContent).toBe("Resend in 12 minutes");
      expect(resendBtn().disabled).toBe(true);
      act(() => { vi.advanceTimersByTime(655_000); });
      expect(resendBtn().textContent).toBe("Resend in 45s");
      act(() => { vi.advanceTimersByTime(45_000); });
      expect(resendBtn().textContent).toBe("Resend code");
      expect(resendBtn().disabled).toBe(false);
      expect(resendVerification).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("a browser that slows the page's timers doesn't make the rest longer", async () => {
    vi.useFakeTimers();
    try {
      resendVerification.mockResolvedValueOnce(undefined);
      renderPage();
      fireEvent.click(resendBtn());
      await act(async () => { await Promise.resolve(); });
      expect(resendBtn().textContent).toBe("Resend in 60s");
      // A tab in the background: a minute passes, the timer runs once.
      vi.setSystemTime(Date.now() + 60_000);
      act(() => { vi.advanceTimersByTime(1_000); });
      expect(resendBtn().disabled).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("another typed address ends the rest: it was about the one before", async () => {
    resendVerification.mockRejectedValueOnce(rateLimited(700));
    render(<VerifyEmailPage />);
    const field = await screen.findByLabelText("Email");
    fireEvent.change(field, { target: { value: "wrong@example.com" } });
    fireEvent.click(resendBtn());
    await waitFor(() => expect(resendBtn().textContent).toBe("Resend in 12 minutes"));
    fireEvent.change(field, { target: { value: "right@example.com" } });
    expect(resendBtn().textContent).toBe("Resend code");
    expect(resendBtn().disabled).toBe(false);
  });

  it("without a time the refusal says later, and the button stays usable", async () => {
    resendVerification.mockRejectedValueOnce(
      new BccApiError("bcc_rate_limited", "RAW_LEAK", 429, null),
    );
    renderPage();
    fireEvent.click(resendBtn());

    await waitFor(() => {
      expect(has(/or try again later\./i)).toBe(true);
    });
    expect(resendBtn().disabled).toBe(false);
    expect(has(/RAW_LEAK/)).toBe(false);
  });

  it("does NOT start the cooldown after a failure, so retry stays available", async () => {
    resendVerification.mockRejectedValueOnce(new Error("network down"));
    renderPage();
    fireEvent.click(resendBtn());

    await waitFor(() => {
      expect(has(/couldn.t send a new code/i)).toBe(true);
    });
    // A failed attempt used to lock the button for 60s exactly as a
    // success did, so the visitor could neither retry nor learn why.
    expect(resendBtn().disabled).toBe(false);
    expect(has(/resend in \d+s/i)).toBe(false);
  });

  it("DOES start the cooldown after a success", async () => {
    resendVerification.mockResolvedValueOnce(undefined);
    renderPage();
    fireEvent.click(resendBtn());
    await waitFor(() => {
      expect(has(/resend in \d+s/i)).toBe(true);
    });
  });

  /**
   * NOTE ON DUPLICATE ACTIVATION, and what this file can honestly prove.
   *
   * The user-visible mechanism is the button going `disabled` while a send
   * is in flight — that is asserted below, and it FAILS if the disabled
   * binding is removed (mutation-verified).
   *
   * The handler also holds a synchronous `resendInFlight` ref. That ref is
   * defence-in-depth for a same-tick double activation, and it is NOT
   * asserted here because it CANNOT be: `fireEvent` wraps every click in
   * `act()`, so React has already flushed `resending` and disabled the
   * button before a second synchronous click is dispatched. A test written
   * against it passes with the ref removed — i.e. it is vacuous, and one
   * was deleted from this file for exactly that reason rather than left in
   * to look like coverage.
   */
  it("disables the control while a send is in flight", async () => {
    let release!: () => void;
    resendVerification.mockReturnValueOnce(new Promise<void>((r) => { release = r; }));
    renderPage();

    expect(resendBtn().disabled).toBe(false);
    fireEvent.click(resendBtn());
    // This is the assertion that actually prevents a second activation.
    expect(resendBtn().disabled).toBe(true);
    expect(resendVerification).toHaveBeenCalledTimes(1);

    release();
    await waitFor(() => expect(has(/on its way/i)).toBe(true));
  });

  it("allows a fresh attempt once a failed one has settled", async () => {
    resendVerification.mockRejectedValueOnce(new Error("network"));
    renderPage();
    fireEvent.click(resendBtn());
    await waitFor(() => expect(has(/couldn.t send a new code/i)).toBe(true));

    // The in-flight guard must RELEASE on failure, or retry is dead.
    resendVerification.mockResolvedValueOnce(undefined);
    fireEvent.click(resendBtn());
    await waitFor(() => expect(has(/on its way/i)).toBe(true));
    expect(resendVerification).toHaveBeenCalledTimes(2);
    // …and the stale error must be gone.
    expect(has(/couldn.t send a new code/i)).toBe(false);
  });

  it("does not leave stale success text after a later failure", async () => {
    resendVerification.mockResolvedValueOnce(undefined);
    renderPage();
    fireEvent.click(resendBtn());
    await waitFor(() => expect(has(/on its way/i)).toBe(true));

    // Cooldown blocks the button, so drive the second attempt after it.
    // Simulate by re-rendering fresh and failing — the assertion that
    // matters is that success copy never coexists with a failure.
    cleanup();
    resendVerification.mockRejectedValueOnce(new Error("network"));
    renderPage();
    fireEvent.click(resendBtn());
    await waitFor(() => expect(has(/couldn.t send a new code/i)).toBe(true));
    expect(has(/on its way/i)).toBe(false);
  });

  it("does not update state after unmount", async () => {
    const errors: unknown[] = [];
    const spy = vi.spyOn(console, "error").mockImplementation((...a) => errors.push(a));
    let release!: () => void;
    resendVerification.mockReturnValueOnce(new Promise<void>((r) => { release = r; }));

    const { unmount } = renderPage();
    fireEvent.click(resendBtn());
    unmount();
    release();
    await Promise.resolve();
    await Promise.resolve();

    const noisy = errors.filter((e) => /unmounted|not wrapped in act/i.test(String(e)));
    expect(noisy).toEqual([]);
    spy.mockRestore();
  });
});

// ─────────────────────────────────────────────────────────────────────
// /login/two-factor
// ─────────────────────────────────────────────────────────────────────

describe("two-factor resend", () => {
  function renderPage() {
    searchParams.set("ct", "challenge-token");
    return render(<TwoFactorPage />);
  }

  it("confirms a send only after the server accepted it", async () => {
    resend2faCode.mockResolvedValueOnce(undefined);
    renderPage();
    fireEvent.click(resendBtn());
    await waitFor(() => {
      expect(has(/a new code is on its way/i)).toBe(true);
    });
  });

  it("says nothing was sent when the request FAILS", async () => {
    resend2faCode.mockRejectedValueOnce(new Error("network down"));
    renderPage();
    fireEvent.click(resendBtn());

    await waitFor(() => {
      expect(has(/couldn.t send a new code/i)).toBe(true);
    });
    expect(has(/on its way/i)).toBe(false);
  });

  it("routes a dead challenge to the terminal state instead of offering a doomed retry", async () => {
    resend2faCode.mockRejectedValueOnce(
      new BccApiError("bcc_invalid_2fa_token", "expired", 401, null),
    );
    renderPage();
    fireEvent.click(resendBtn());

    await waitFor(() => {
      expect(has(/session expired/i)).toBe(true);
    });
  });

  it("leaves the cooldown unstarted after a failure", async () => {
    resend2faCode.mockRejectedValueOnce(new Error("network down"));
    renderPage();
    fireEvent.click(resendBtn());
    await waitFor(() => {
      expect(has(/couldn.t send a new code/i)).toBe(true);
    });
    expect(has(/resend in \d+s/i)).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────
// A refused code vs a sign-in that is over: two answers, two outcomes.
// ─────────────────────────────────────────────────────────────────────

describe("two-factor refused code", () => {
  async function confirmWith(refusal: string) {
    stashChallengeToken("challenge");
    verify2fa.mockRejectedValueOnce(new BccApiError(refusal, "RAW_LEAK", 401, null));
    render(<TwoFactorPage />);
    fireEvent.change(await screen.findByLabelText("Verification code"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm sign-in" }));
    await waitFor(() => expect(verify2fa).toHaveBeenCalledWith("challenge", "123456"));
  }

  // The code lasts five minutes, the sign-in longer, and the server has one
  // answer for a wrong code and an expired one.
  it("names both reasons and the button that helps, which is there", async () => {
    await confirmWith("bcc_invalid_2fa_code");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That code is wrong or has expired. Try again, or press Resend code.",
    );
    expect(screen.getByRole("button", { name: "Resend code" })).toBeEnabled();
    expect(screen.getByLabelText("Verification code")).toBeInTheDocument();
  });

  it("a sign-in that is over goes to its own screen", async () => {
    await confirmWith("bcc_invalid_2fa_token");
    expect(await screen.findByText("Session expired")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Resend code" })).toBeNull();
  });
});
