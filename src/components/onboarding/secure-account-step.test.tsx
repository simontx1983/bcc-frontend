/**
 * SecureAccountStep — onboarding's "Secure your account" (F-332).
 *
 * Pins the shapes the step can take and the one promise that holds across
 * all of them: "Skip for now" writes nothing.
 *
 *   Case 1 — the sign-up left an email in sessionStorage; the server already
 *            mailed a code to it. Verify / resend / switch.
 *   Case 2 — a wallet member, no pending email: the settings recovery-email
 *            form, open from the start, gated on the server's
 *            recovery.available_at / available_reason.
 *   Case 3 — a member who signs in with a provider that confirmed no email
 *            (X, or another): the code for the address typed at sign-up, in
 *            that provider's words, whether or not this tab knows the address.
 *
 * Leaf modules are mocked at their boundary (the house idiom). The
 * settings form is stubbed — it has its own coverage in settings/; here
 * we only need to see that the step hands it the verified wallets.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { rateLimited } from "@/test-support/rate-limited";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({
  usePrefersReducedMotion: () => true,
}));

const h = vi.hoisted(() => ({
  verifyEmail: vi.fn(),
  resendVerification: vi.fn(),
  updateSessionBearer: vi.fn(),
  walletsState: {
    data: undefined as unknown,
    isPending: false,
    refetch: vi.fn(),
  },
  // Who is signed in, and the session-boundary epoch (F-332 review H1/M2).
  sessionUserId: "7" as string | null,
  scope: "7" as string | null,
  epoch: 1,
}));

vi.mock("next-auth/react", () => ({
  useSession: () => ({
    data: h.sessionUserId === null ? null : { user: { id: h.sessionUserId } },
    status: h.sessionUserId === null ? "unauthenticated" : "authenticated",
  }),
}));
vi.mock("@/hooks/useViewerScope", () => ({
  useViewerScope: () => h.scope,
}));
vi.mock("@/lib/auth/session-boundary", () => ({
  currentViewerEpoch: () => h.epoch,
  isStaleEpoch: (e: number) => e !== h.epoch,
}));

vi.mock("@/lib/api/auth-endpoints", () => ({
  verifyEmail: (b: unknown) => h.verifyEmail(b),
  resendVerification: (e: unknown) => h.resendVerification(e),
}));
vi.mock("@/lib/auth/session-update", () => ({
  updateSessionBearer: (u: unknown) => h.updateSessionBearer(u),
}));
vi.mock("@/hooks/useWallets", () => ({
  MY_WALLETS_QUERY_KEY: ["me", "wallets"],
  useMyWallets: () => h.walletsState,
}));
vi.mock("@/components/settings/RecoveryEmail", () => ({
  RecoveryEmailForm: ({
    verifiedWallets,
    onClose,
  }: {
    verifiedWallets: Array<{ id: number }>;
    onClose?: () => void;
  }) => (
    <div data-testid="recovery-form">
      wallets:{verifiedWallets.map((w) => w.id).join(",")}
      {onClose !== undefined && (
        <button type="button" onClick={onClose}>
          Stub cancel
        </button>
      )}
    </div>
  ),
  // Which wallets the form can sign with: not those on a chain it has no
  // signing flow for.
  recoveryChainOptions: (wallets: Array<{ chain_slug: string }>) =>
    wallets.filter((w) => w.chain_slug !== "unsupported"),
}));

const { SecureAccountStep } = await import("@/components/onboarding/SecureAccountStep");
const { BccApiError } = await import("@/lib/api/types");
const { PENDING_RECOVERY_EMAIL_KEY: BASE_KEY } = await import(
  "@/lib/onboarding/pending-recovery-email"
);
const { SIGNUP_PROVIDER_KEY } = await import("@/lib/onboarding/signup-provider");
/** The signed-in member's (id 7) scoped key. */
const PENDING_RECOVERY_EMAIL_KEY = `${BASE_KEY}::7`;

/** A verify response naming user `id`, with a fresh bearer. */
function verifiedAs(id: number) {
  return {
    user_id: id,
    handle: "tester",
    token: "fresh-jwt",
    expires_in: 3600,
    token_type: "Bearer",
    in_good_standing: false,
  };
}

function wallet(id: number, verified: boolean) {
  return {
    id,
    wallet_address: `0x${String(id).padStart(40, "0")}`,
    chain_slug: "ethereum",
    chain_name: "Ethereum",
    chain_type: "evm",
    explorer_url: "",
    wallet_type: "user",
    label: "",
    is_primary: id === 1,
    verified,
    created_at: null,
  };
}

function setRecovery(recovery: Record<string, unknown>) {
  h.walletsState.data = {
    items: [wallet(1, true), wallet(2, false), wallet(3, true)],
    recovery: { has_recovery_email: false, verified_wallet_count: 2, ...recovery },
  };
}

let queryClient: QueryClient;
let invalidateSpy: ReturnType<typeof vi.spyOn>;
const onDone = vi.fn();
const onBack = vi.fn();

function renderStep() {
  return render(
    <QueryClientProvider client={queryClient}>
      <SecureAccountStep handle="tester" onBack={onBack} onDone={onDone} />
    </QueryClientProvider>,
  );
}

const btn = (name: RegExp) => screen.getByRole("button", { name }) as HTMLButtonElement;

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false,
    media: q,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
  vi.clearAllMocks();
  window.sessionStorage.clear();
  window.localStorage.clear();
  h.walletsState.isPending = false;
  h.sessionUserId = "7";
  h.scope = "7";
  h.epoch = 1;
  setRecovery({});
  h.walletsState.refetch.mockImplementation(() => Promise.resolve({ data: h.walletsState.data }));
  h.updateSessionBearer.mockResolvedValue(true);
  h.resendVerification.mockResolvedValue(undefined);
  queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("chrome", () => {
  it("names the step and the account, with no handle editor", () => {
    renderStep();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Secure your account");
    expect(screen.getByText(/You.re @tester/)).toBeTruthy();
    expect(screen.queryByLabelText(/handle/i)).toBeNull();
  });
});

describe("Case 1 — a code was mailed at signup", () => {
  beforeEach(() => {
    window.sessionStorage.setItem(PENDING_RECOVERY_EMAIL_KEY, "me@example.com");
  });

  it("says where the code went; Continue comes only once it verifies", async () => {
    renderStep();
    await screen.findByText(/We sent a 6-digit code to/);
    expect(screen.getByText("me@example.com")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^continue$/i })).toBeNull();
  });

  it("verifies the code, swaps the bearer, clears the hand-off and refreshes /wallets", async () => {
    h.verifyEmail.mockResolvedValue(verifiedAs(7));
    renderStep();
    const input = await screen.findByLabelText("Verification code");
    fireEvent.change(input, { target: { value: "12a3456" } });
    expect((input as HTMLInputElement).value).toBe("123456");
    fireEvent.click(btn(/^verify$/i));

    await screen.findByText(/Recovery email confirmed/);
    expect(h.verifyEmail).toHaveBeenCalledWith({ email: "me@example.com", code: "123456" });
    expect(h.updateSessionBearer).toHaveBeenCalledWith({ token: "fresh-jwt", expiresIn: 3600 });
    expect(window.sessionStorage.getItem(PENDING_RECOVERY_EMAIL_KEY)).toBeNull();
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["me", "wallets"] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["user"] });
    expect(btn(/^continue$/i).disabled).toBe(false);

    fireEvent.click(btn(/^continue$/i));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("takes a pasted code with a space whole: no cap that cuts it before the space is removed", async () => {
    renderStep();
    const input = await screen.findByLabelText<HTMLInputElement>("Verification code");
    // A browser cuts a paste at maxLength before the change event.
    const pasted = "123 456";
    fireEvent.change(input, {
      target: { value: input.maxLength >= 0 ? pasted.slice(0, input.maxLength) : pasted },
    });
    expect(input.value).toBe("123456");
  });

  it("does not fail the step when the session write does not land", async () => {
    h.verifyEmail.mockResolvedValue(verifiedAs(7));
    h.updateSessionBearer.mockResolvedValue(false);
    renderStep();
    fireEvent.change(await screen.findByLabelText("Verification code"), {
      target: { value: "123456" },
    });
    fireEvent.click(btn(/^verify$/i));
    await screen.findByText(/Recovery email confirmed/);
    expect(btn(/^continue$/i).disabled).toBe(false);
    // #288 review: the old bearer retires soon (#662), so say so.
    expect(screen.getByText(/couldn't keep this device signed in/i)).toBeInTheDocument();
  });

  it("a stored session write shows no sign-in-again notice", async () => {
    h.verifyEmail.mockResolvedValue(verifiedAs(7));
    h.updateSessionBearer.mockResolvedValue(true);
    renderStep();
    fireEvent.change(await screen.findByLabelText("Verification code"), {
      target: { value: "123456" },
    });
    fireEvent.click(btn(/^verify$/i));
    await screen.findByText(/Recovery email confirmed/);
    expect(screen.queryByText(/couldn't keep this device signed in/i)).toBeNull();
  });

  it("drops a bearer that names a different account: no session write, still verified", async () => {
    // A signed out and B signed in (another tab) while the verify was out:
    // the response names A, the session is now B.
    h.verifyEmail.mockResolvedValue(verifiedAs(99));
    renderStep();
    fireEvent.change(await screen.findByLabelText("Verification code"), {
      target: { value: "123456" },
    });
    fireEvent.click(btn(/^verify$/i));
    await screen.findByText(/Recovery email confirmed/);
    expect(h.updateSessionBearer).not.toHaveBeenCalled();
    // Not this member's session, so no "sign in again" notice either.
    expect(screen.queryByText(/couldn't keep this device signed in/i)).toBeNull();
    expect(btn(/^continue$/i).disabled).toBe(false);
  });

  it("drops the bearer when the session boundary moved after Verify was pressed", async () => {
    let resolveVerify: (v: unknown) => void = () => {};
    h.verifyEmail.mockReturnValue(
      new Promise((res) => {
        resolveVerify = res;
      }),
    );
    renderStep();
    fireEvent.change(await screen.findByLabelText("Verification code"), {
      target: { value: "123456" },
    });
    fireEvent.click(btn(/^verify$/i));
    // A sign-out / sign-in cycle while the request is out moves the epoch,
    // even when the id happens to match again.
    h.epoch = 2;
    await act(async () => {
      resolveVerify(verifiedAs(7));
      await Promise.resolve();
    });
    await screen.findByText(/Recovery email confirmed/);
    expect(h.updateSessionBearer).not.toHaveBeenCalled();
    expect(screen.queryByText(/couldn't keep this device signed in/i)).toBeNull();
  });

  it("reads the session at response time, not at render time", async () => {
    let resolveVerify: (v: unknown) => void = () => {};
    h.verifyEmail.mockReturnValue(
      new Promise((res) => {
        resolveVerify = res;
      }),
    );
    const view = renderStep();
    fireEvent.change(await screen.findByLabelText("Verification code"), {
      target: { value: "123456" },
    });
    fireEvent.click(btn(/^verify$/i));
    // The session now reports someone else; the scope stays put so the
    // step keeps rendering the same case.
    h.sessionUserId = "8";
    view.rerender(
      <QueryClientProvider client={queryClient}>
        <SecureAccountStep handle="tester" onBack={onBack} onDone={onDone} />
      </QueryClientProvider>,
    );
    await act(async () => {
      resolveVerify(verifiedAs(7));
      await Promise.resolve();
    });
    await screen.findByText(/Recovery email confirmed/);
    expect(h.updateSessionBearer).not.toHaveBeenCalled();
  });

  it("shows code-keyed copy for a wrong code, never the server message", async () => {
    h.verifyEmail.mockRejectedValue(
      new BccApiError("bcc_invalid_otp", "RAW SERVER TEXT", 400, null),
    );
    renderStep();
    fireEvent.change(await screen.findByLabelText("Verification code"), {
      target: { value: "000000" },
    });
    fireEvent.click(btn(/^verify$/i));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(
      "That code didn't match or has expired. Check the email or resend.",
    );
    expect(screen.queryByText(/RAW SERVER TEXT/)).toBeNull();
    expect(screen.queryByRole("button", { name: /^continue$/i })).toBeNull();
    expect(window.sessionStorage.getItem(PENDING_RECOVERY_EMAIL_KEY)).toBe("me@example.com");
  });

  it("a 409 bcc_conflict (another account took the address) drops the hand-off and moves to add-an-email", async () => {
    // F-294 (bcc-trust #717): the server dropped the pending address, so
    // the code form is a dead end: a resend answers ok and mails nothing.
    h.verifyEmail.mockRejectedValue(
      new BccApiError("bcc_conflict", "RAW SERVER TEXT", 409, null),
    );
    renderStep();
    fireEvent.change(await screen.findByLabelText("Verification code"), {
      target: { value: "123456" },
    });
    fireEvent.click(btn(/^verify$/i));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(
      "That email is already in use on another account, so it wasn’t added. You can add a different one.",
    );
    expect(window.sessionStorage.getItem(PENDING_RECOVERY_EMAIL_KEY)).toBeNull();
    expect(screen.queryByLabelText("Verification code")).toBeNull();
    expect(screen.queryByRole("button", { name: /resend/i })).toBeNull();
    expect(screen.getByTestId("recovery-form")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^continue$/i })).toBeNull();
    expect(screen.queryByText(/RAW SERVER TEXT/)).toBeNull();
  });

  it("treats bcc_already_verified as success", async () => {
    h.verifyEmail.mockRejectedValue(
      new BccApiError("bcc_already_verified", "x", 409, null),
    );
    renderStep();
    fireEvent.change(await screen.findByLabelText("Verification code"), {
      target: { value: "123456" },
    });
    fireEvent.click(btn(/^verify$/i));
    await screen.findByText(/Recovery email confirmed/);
    expect(h.updateSessionBearer).not.toHaveBeenCalled();
    expect(btn(/^continue$/i).disabled).toBe(false);
  });

  it("resends to the same address and starts a 60s cooldown", async () => {
    renderStep();
    await screen.findByText(/We sent a 6-digit code to/);
    vi.useFakeTimers();
    fireEvent.click(btn(/resend code/i));
    await act(async () => {
      await Promise.resolve();
    });
    expect(h.resendVerification).toHaveBeenCalledWith("me@example.com");
    const cooling = btn(/resend in 60s/i);
    expect(cooling.disabled).toBe(true);
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(btn(/resend in 59s/i)).toBeTruthy();
    // A second press during the cooldown sends nothing.
    fireEvent.click(btn(/resend in 59s/i));
    expect(h.resendVerification).toHaveBeenCalledTimes(1);
  });

  it("'Use a different email' drops the hand-off and shows the add-an-email path", async () => {
    renderStep();
    fireEvent.click(await screen.findByRole("button", { name: /use a different email/i }));
    expect(window.sessionStorage.getItem(PENDING_RECOVERY_EMAIL_KEY)).toBeNull();
    expect(screen.queryByLabelText("Verification code")).toBeNull();
    expect(screen.getByTestId("recovery-form")).toBeTruthy();
  });

  it("five wrong codes spend it: says to request a new one, not to try again", async () => {
    h.verifyEmail.mockRejectedValue(new BccApiError("bcc_otp_exhausted", "RAW", 400, null));
    renderStep();
    fireEvent.change(await screen.findByLabelText("Verification code"), {
      target: { value: "000000" },
    });
    fireEvent.click(btn(/^verify$/i));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Too many attempts. Request a new code.",
    );
    expect(btn(/resend code/i).disabled).toBe(false);
  });

  it("too many new codes: names the wait, and the button rests until it is over", async () => {
    h.resendVerification.mockRejectedValue(rateLimited(700));
    renderStep();
    fireEvent.click(await screen.findByRole("button", { name: /resend code/i }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "We can't send another code yet. Check your spam folder, or try again in 12 minutes.",
    );
    expect(btn(/^resend in 12 minutes$/i).disabled).toBe(true);
    fireEvent.click(btn(/^resend in 12 minutes$/i));
    expect(h.resendVerification).toHaveBeenCalledTimes(1);
  });

  it("too many tries: names the wait", async () => {
    h.verifyEmail.mockRejectedValue(rateLimited(700));
    renderStep();
    fireEvent.change(await screen.findByLabelText("Verification code"), {
      target: { value: "000000" },
    });
    fireEvent.click(btn(/^verify$/i));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Too many attempts. Try again in 12 minutes.",
    );
  });

  it("too many new codes without a time: says later, and starts no rest", async () => {
    h.resendVerification.mockRejectedValue(new BccApiError("bcc_rate_limited", "RAW", 429, null));
    renderStep();
    fireEvent.click(await screen.findByRole("button", { name: /resend code/i }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "We can't send another code yet. Check your spam folder, or try again later.",
    );
    expect(btn(/resend code/i).disabled).toBe(false);
  });
});

describe("Case 2 — no pending email", () => {
  it("shows the settings recovery-email form at once, with only the verified wallets", async () => {
    renderStep();
    expect((await screen.findByTestId("recovery-form")).textContent).toContain("wallets:1,3");
    expect(screen.getByText(/You.ll sign a message with your wallet/)).toBeTruthy();
    // No button in front of it, and nothing to cancel back to.
    expect(screen.queryByRole("button", { name: /add a recovery email/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /stub cancel/i })).toBeNull();
  });

  it("says how a wallet member signs in, in the wallet's words", async () => {
    renderStep();
    expect(await screen.findByText(/^Your wallet is how you sign in\./)).toBeTruthy();
    expect(screen.queryByText(/^Confirm your email/)).toBeNull();
  });

  it("signup_wallet opening now, or a few seconds ahead of this clock, shows the form", async () => {
    setRecovery({ available_at: new Date().toISOString(), available_reason: "signup_wallet" });
    renderStep();
    expect(await screen.findByTestId("recovery-form")).toBeTruthy();
    cleanup();
    setRecovery({
      available_at: new Date(Date.now() + 5_000).toISOString(),
      available_reason: "signup_wallet",
    });
    renderStep();
    expect(await screen.findByTestId("recovery-form")).toBeTruthy();
    expect(screen.queryByText(/You can add a recovery email from/)).toBeNull();
  });

  it("wallet_age within the 2-minute tolerance shows the form", async () => {
    setRecovery({
      available_at: new Date(Date.now() + 60_000).toISOString(),
      available_reason: "wallet_age",
    });
    renderStep();
    expect(await screen.findByTestId("recovery-form")).toBeTruthy();
  });

  it("wallet_age 10 minutes ahead says when it opens", async () => {
    setRecovery({
      available_at: new Date(Date.now() + 600_000).toISOString(),
      available_reason: "wallet_age",
    });
    renderStep();
    await screen.findByText(/You can add a recovery email from/);
    expect(screen.queryByTestId("recovery-form")).toBeNull();
  });

  it("keeps an open form mounted when a refetch flips availability to 'later'", async () => {
    const view = renderStep();
    expect(await screen.findByTestId("recovery-form")).toBeTruthy();
    setRecovery({ available_at: "2999-01-01T12:00:00Z", available_reason: "wallet_age" });
    view.rerender(
      <QueryClientProvider client={queryClient}>
        <SecureAccountStep handle="tester" onBack={onBack} onDone={onDone} />
      </QueryClientProvider>,
    );
    expect(screen.getByTestId("recovery-form")).toBeTruthy();
    expect(screen.queryByText(/You can add a recovery email from/)).toBeNull();
  });

  it("says when the path opens instead of showing the form while available_at is ahead", async () => {
    setRecovery({ available_at: "2999-01-01T12:00:00Z", available_reason: "wallet_age" });
    renderStep();
    await screen.findByText(/You can add a recovery email from/);
    expect(screen.getByText(/Settings → Account/)).toBeTruthy();
    expect(screen.queryByTestId("recovery-form")).toBeNull();
  });

  it("shows the form once available_at has passed", async () => {
    setRecovery({ available_at: "2000-01-01T00:00:00Z", available_reason: "signup_wallet" });
    renderStep();
    expect(await screen.findByTestId("recovery-form")).toBeTruthy();
  });

  it("asks for a fresh wallet sign-in when both availability fields are null", async () => {
    setRecovery({ available_at: null, available_reason: null });
    renderStep();
    await screen.findByText(/needs a recently signed-in wallet/);
    expect(screen.queryByTestId("recovery-form")).toBeNull();
  });

  it("shows the form when an older backend omits both fields", async () => {
    renderStep();
    expect(await screen.findByTestId("recovery-form")).toBeTruthy();
  });

  it("unlocks Continue once the server reports a recovery email", () => {
    setRecovery({ has_recovery_email: true });
    renderStep();
    expect(btn(/^continue$/i).disabled).toBe(false);
  });
});

describe("one clear button", () => {
  const LATER = { available_at: "2999-01-01T12:00:00Z", available_reason: "wallet_age" };
  const footer = () =>
    [...document.querySelectorAll<HTMLButtonElement>("footer button")].map((b) => ({
      label: b.textContent,
      disabled: b.disabled,
      main: b.classList.contains("bcc-onb-btn-primary"),
    }));
  const BACK = { label: "← Back", disabled: false, main: false };
  /** The main button is the form's own, above this row. */
  const NO_CONTINUE = [BACK, { label: "Skip for now", disabled: false, main: false }];

  it.each([
    ["the wallet is too new", LATER, /You can add a recovery email from/],
    ["it needs a fresh sign-in", { available_at: null, available_reason: null }, /needs a recently signed-in wallet/],
  ])("%s: 'Skip for now' is the main button and nothing is greyed out", async (_name, recovery, says) => {
    setRecovery(recovery);
    renderStep();
    await screen.findByText(says);
    expect(footer()).toEqual([BACK, { label: "Skip for now", disabled: false, main: true }]);
    fireEvent.click(btn(/skip for now/i));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("with the wallet form open its own button is the main one: no greyed-out Continue, Skip stays", async () => {
    renderStep();
    await screen.findByTestId("recovery-form");
    expect(footer()).toEqual(NO_CONTINUE);
    fireEvent.click(btn(/skip for now/i));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("Continue comes once the form has confirmed the email", async () => {
    const view = renderStep();
    await screen.findByTestId("recovery-form");
    setRecovery({ has_recovery_email: true });
    view.rerender(
      <QueryClientProvider client={queryClient}>
        <SecureAccountStep handle="tester" onBack={onBack} onDone={onDone} />
      </QueryClientProvider>,
    );
    expect(screen.queryByTestId("recovery-form")).toBeNull();
    expect(btn(/^continue$/i).disabled).toBe(false);
  });

  it("a wallet the form cannot sign with: it says so, and Skip is the main button", async () => {
    setRecovery({});
    for (const w of (h.walletsState.data as { items: Array<{ chain_slug: string }> }).items) {
      w.chain_slug = "unsupported";
    }
    renderStep();
    await screen.findByTestId("recovery-form");
    expect(screen.queryByText(/You.ll sign a message with your wallet/)).toBeNull();
    expect(footer()).toEqual([BACK, { label: "Skip for now", disabled: false, main: true }]);
  });

  it("with the code box, 'Verify' is the main button and 'Resend code' a quiet one; no greyed-out Continue", async () => {
    window.sessionStorage.setItem(PENDING_RECOVERY_EMAIL_KEY, "me@example.com");
    setRecovery(LATER); // a code on its way is something to do, whatever the wallet's age
    h.verifyEmail.mockResolvedValue(verifiedAs(7));
    renderStep();
    await screen.findByText(/We sent a 6-digit code to/);
    expect(footer()).toEqual(NO_CONTINUE);
    const main = [...document.querySelectorAll("button")].filter((b) =>
      /\b(?:bcc-btn-primary|bcc-onb-btn-primary)\b/.test(b.className),
    );
    expect(main.map((b) => b.textContent)).toEqual(["Verify"]);
    expect(btn(/resend code/i)).toHaveClass("bcc-onb-mini-btn");

    fireEvent.change(screen.getByLabelText("Verification code"), { target: { value: "123456" } });
    fireEvent.click(btn(/^verify$/i));
    await screen.findByText(/Recovery email confirmed/);
    expect(btn(/^continue$/i).disabled).toBe(false);
  });

  it("so is a form that is already open when the answer changes", async () => {
    const view = renderStep();
    await screen.findByTestId("recovery-form");
    setRecovery(LATER);
    view.rerender(
      <QueryClientProvider client={queryClient}>
        <SecureAccountStep handle="tester" onBack={onBack} onDone={onDone} />
      </QueryClientProvider>,
    );
    expect(footer()).toEqual(NO_CONTINUE);
  });

  it("while the account is still being checked, nothing is claimed yet", () => {
    h.walletsState.data = undefined;
    h.walletsState.isPending = true;
    renderStep();
    expect(screen.getByText("Checking your account…")).toBeInTheDocument();
    expect(footer()).toEqual(NO_CONTINUE);
  });
});

describe("Case 3 — a member who signs in with a provider", () => {
  const providerKey = (id = 7) => `${SIGNUP_PROVIDER_KEY}::${String(id)}`;
  const intro = () =>
    document.querySelector<HTMLElement>("h1 ~ .bcc-onb-lede")?.textContent ?? "";

  /** What GET /wallets answers for a provider sign-up whose email waits. */
  const UNCONFIRMED = {
    verified_wallet_count: 0,
    has_password: false,
    available_at: null,
    available_reason: null,
  };
  beforeEach(() => {
    setRecovery(UNCONFIRMED);
    (h.walletsState.data as { items: unknown[] }).items = [];
  });

  async function typeCode(value = "123456") {
    fireEvent.change(await screen.findByLabelText("Verification code"), { target: { value } });
    fireEvent.click(btn(/^verify$/i));
  }

  it.each([
    ["twitter", "X account"],
    ["github", "GitHub account"],
    ["google", "Google account"],
  ])("%s: names that account, and asks for the code mailed at sign-up", async (provider, account) => {
    window.localStorage.setItem(providerKey(), provider);
    window.sessionStorage.setItem(PENDING_RECOVERY_EMAIL_KEY, "me@example.com");
    renderStep();
    await screen.findByText(/We sent a 6-digit code to/);
    expect(intro()).toBe(
      `Confirm your email so you can get back in if you ever lose access to your ${account}.`,
    );
    expect(screen.getByText("me@example.com")).toBeTruthy();
    // Nothing about a wallet this member does not have.
    expect(document.body.textContent).not.toMatch(/wallet/i);
  });

  it("the right code confirms it, like a wallet sign-up's", async () => {
    window.localStorage.setItem(providerKey(), "twitter");
    window.sessionStorage.setItem(PENDING_RECOVERY_EMAIL_KEY, "me@example.com");
    h.verifyEmail.mockResolvedValue(verifiedAs(7));
    renderStep();
    await typeCode();
    await screen.findByText("Recovery email confirmed. You can continue.");
    expect(h.verifyEmail).toHaveBeenCalledWith({ email: "me@example.com", code: "123456" });
    expect(h.updateSessionBearer).toHaveBeenCalledWith({ token: "fresh-jwt", expiresIn: 3600 });
    expect(window.sessionStorage.getItem(PENDING_RECOVERY_EMAIL_KEY)).toBeNull();
    expect(btn(/^continue$/i).disabled).toBe(false);
  });

  it("offers no 'Use a different email': the server has no way to take one from this member", async () => {
    window.localStorage.setItem(providerKey(), "twitter");
    window.sessionStorage.setItem(PENDING_RECOVERY_EMAIL_KEY, "me@example.com");
    renderStep();
    await screen.findByText(/We sent a 6-digit code to/);
    expect(screen.queryByRole("button", { name: /use a different email/i })).toBeNull();
    expect(btn(/resend code/i)).toBeTruthy();
  });

  it("with a wallet the server accepts now, a different email can be added with it", async () => {
    window.localStorage.setItem(providerKey(), "twitter");
    window.sessionStorage.setItem(PENDING_RECOVERY_EMAIL_KEY, "me@example.com");
    setRecovery({ available_at: "2000-01-01T00:00:00Z", available_reason: "wallet_age" });
    renderStep();
    fireEvent.click(await screen.findByRole("button", { name: /use a different email/i }));
    expect(screen.getByTestId("recovery-form")).toBeTruthy();
  });

  it("a wallet linked since, not accepted yet, does not turn the step into the wallet message", async () => {
    window.localStorage.setItem(providerKey(), "twitter");
    setRecovery({ available_at: null, available_reason: null });
    renderStep();
    expect(await screen.findByLabelText("Email")).toBeTruthy();
    expect(screen.queryByText(/needs a recently signed-in wallet/)).toBeNull();
  });

  it("another member's provider is never read", async () => {
    window.localStorage.setItem(providerKey(8), "twitter");
    renderStep();
    await screen.findByLabelText("Email");
    expect(intro()).not.toContain("X account");
  });

  describe("coming back later: this tab does not know the address", () => {
    const typeEmail = async (value: string) => {
      fireEvent.change(await screen.findByLabelText("Email"), { target: { value } });
    };

    it("asks for it, and says nothing about a wallet", async () => {
      renderStep();
      await screen.findByLabelText("Email");
      expect(
        screen.getByText(
          "Enter the email you signed up with and the 6-digit code we sent. No code? Resend one below.",
        ),
      ).toBeTruthy();
      expect(intro()).toBe(
        "Confirm your email so you can get back in if you ever lose access to your account.",
      );
      expect(document.body.textContent).not.toMatch(/wallet/i);
      expect(screen.queryByRole("button", { name: /use a different email/i })).toBeNull();
      expect(document.activeElement).toBe(document.body);
    });

    it("a new code goes to the typed address, with words that promise nothing about it", async () => {
      renderStep();
      await typeEmail(" me@example.com ");
      fireEvent.click(btn(/resend code/i));
      expect((await screen.findByRole("status")).textContent).toBe(
        "If an account exists for that address, a new code is on its way.",
      );
      expect(h.resendVerification).toHaveBeenCalledWith("me@example.com");
      expect(btn(/resend in 60s/i).disabled).toBe(true);
    });

    it("another typed address ends the rest: it was about the one before", async () => {
      h.resendVerification.mockRejectedValue(rateLimited(700));
      renderStep();
      await typeEmail("wrong@example.com");
      fireEvent.click(btn(/resend code/i));
      await screen.findByRole("alert");
      expect(btn(/^resend in 12 minutes$/i).disabled).toBe(true);
      await typeEmail("right@example.com");
      expect(btn(/^resend code$/i).disabled).toBe(false);
    });

    it.each([["", "empty"], ["not-an-email", "not an address"]])(
      "sends nothing while the address is %j (%s)",
      async (value) => {
        renderStep();
        await typeEmail("x");
        await typeEmail(value);
        fireEvent.click(btn(/resend code/i));
        await act(async () => {
          await Promise.resolve();
        });
        expect(h.resendVerification).not.toHaveBeenCalled();
      },
    );

    it("the typed address and the code confirm this account", async () => {
      h.verifyEmail.mockResolvedValue(verifiedAs(7));
      renderStep();
      await typeEmail("me@example.com");
      await typeCode();
      await screen.findByText("Recovery email confirmed. You can continue.");
      expect(h.verifyEmail).toHaveBeenCalledWith({ email: "me@example.com", code: "123456" });
      expect(h.updateSessionBearer).toHaveBeenCalledTimes(1);
    });

    it("a code for another account of theirs confirms nothing here", async () => {
      h.verifyEmail.mockResolvedValue(verifiedAs(99));
      renderStep();
      await typeEmail("other@example.com");
      await typeCode();
      expect((await screen.findByRole("alert")).textContent).toBe(
        "That code didn't match or has expired. Check the email or resend.",
      );
      expect(screen.queryByText(/Recovery email confirmed/)).toBeNull();
      expect(h.updateSessionBearer).not.toHaveBeenCalled();
      expect(screen.queryByRole("button", { name: /^continue$/i })).toBeNull();
    });

    it("'already verified' counts only when the server says it of THIS account", async () => {
      h.verifyEmail.mockRejectedValue(new BccApiError("bcc_already_verified", "x", 409, null));
      renderStep();
      await typeEmail("me@example.com");
      await typeCode();
      await screen.findByRole("alert");
      expect(h.walletsState.refetch).toHaveBeenCalledTimes(1);
      expect(screen.queryByText(/Recovery email confirmed/)).toBeNull();

      h.walletsState.refetch.mockResolvedValue({ data: { recovery: { has_recovery_email: true } } });
      fireEvent.click(btn(/^verify$/i));
      await screen.findByText("Recovery email confirmed. You can continue.");
    });
  });

  it("the server is asked first: no code box while it has not answered", () => {
    window.localStorage.setItem(providerKey(), "twitter");
    window.sessionStorage.setItem(PENDING_RECOVERY_EMAIL_KEY, "me@example.com");
    h.walletsState.data = undefined;
    h.walletsState.isPending = true;
    renderStep();
    expect(screen.getByText("Checking your account…")).toBeInTheDocument();
    expect(screen.queryByLabelText("Verification code")).toBeNull();
  });

  it("confirmed meanwhile through the link in the email: nothing is asked again", async () => {
    window.localStorage.setItem(providerKey(), "twitter");
    window.sessionStorage.setItem(PENDING_RECOVERY_EMAIL_KEY, "me@example.com");
    const view = renderStep();
    await screen.findByLabelText("Verification code");
    setRecovery({ ...UNCONFIRMED, has_recovery_email: true });
    view.rerender(
      <QueryClientProvider client={queryClient}>
        <SecureAccountStep handle="tester" onBack={onBack} onDone={onDone} />
      </QueryClientProvider>,
    );
    expect(screen.queryByLabelText("Verification code")).toBeNull();
    expect(screen.getByText("Recovery email confirmed. You can continue.")).toBeTruthy();
    expect(btn(/^continue$/i).disabled).toBe(false);
  });
});

describe("the hand-off is the signed-in member's only (F-332 review M2)", () => {
  it("ignores an email stored under another member's id", async () => {
    window.sessionStorage.setItem(`${BASE_KEY}::8`, "someone-else@example.com");
    renderStep();
    expect(await screen.findByTestId("recovery-form")).toBeTruthy();
    expect(screen.queryByText(/someone-else@example.com/)).toBeNull();
    expect(screen.queryByRole("button", { name: /resend code/i })).toBeNull();
  });

  it("ignores an unscoped bare key", async () => {
    window.sessionStorage.setItem(BASE_KEY, "legacy@example.com");
    renderStep();
    expect(await screen.findByTestId("recovery-form")).toBeTruthy();
    expect(screen.queryByText(/legacy@example.com/)).toBeNull();
  });

  it("reads nothing while the viewer is unknown", () => {
    h.scope = null;
    window.sessionStorage.setItem(PENDING_RECOVERY_EMAIL_KEY, "me@example.com");
    renderStep();
    expect(screen.queryByText(/We sent a 6-digit code to/)).toBeNull();
  });
});

describe("Skip for now", () => {
  it("advances without calling any API", async () => {
    window.sessionStorage.setItem(PENDING_RECOVERY_EMAIL_KEY, "me@example.com");
    renderStep();
    await screen.findByText(/We sent a 6-digit code to/);
    fireEvent.click(btn(/skip for now/i));
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(h.verifyEmail).not.toHaveBeenCalled();
    expect(h.resendVerification).not.toHaveBeenCalled();
    expect(h.updateSessionBearer).not.toHaveBeenCalled();
    expect(invalidateSpy).not.toHaveBeenCalled();
    // Skipping drops the hand-off (F-332 review): the address does not
    // stay in storage for the rest of the tab.
    expect(window.sessionStorage.getItem(PENDING_RECOVERY_EMAIL_KEY)).toBeNull();
  });

  it("is not pressed by the second click of a double click on the screen before", async () => {
    window.sessionStorage.setItem(PENDING_RECOVERY_EMAIL_KEY, "me@example.com");
    renderStep();
    await screen.findByText(/We sent a 6-digit code to/);
    fireEvent.click(btn(/skip for now/i), { detail: 2 });
    expect(onDone).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem(PENDING_RECOVERY_EMAIL_KEY)).toBe("me@example.com");
    // A press of its own, by pointer or by key, still skips.
    fireEvent.click(btn(/skip for now/i), { detail: 1 });
    fireEvent.click(btn(/skip for now/i), { detail: 0 });
    expect(onDone).toHaveBeenCalledTimes(2);
  });

  it("Back goes back", () => {
    renderStep();
    fireEvent.click(btn(/back/i));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
