/**
 * The recovery-email form (Settings and the first steps):
 *   - both steps are real forms, so Enter and a phone keyboard's Go send them;
 *   - a failed "Send code" says what happened, never "Couldn't link the wallet."
 */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type LinkedWallet } from "@/lib/api/types";
import { formatAbsoluteDateTime } from "@/lib/format";
import { KeplrUserRejectedError } from "@/lib/wallet/keplr";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const h = vi.hoisted(() => ({
  request: vi.fn(),
  verify: vi.fn(),
  requestError: null as unknown,
}));
vi.mock("@/hooks/useRecoveryEmail", () => ({
  useRequestRecoveryEmail: (o: {
    onSuccess?: (d: { email_masked: string }) => void;
    onError?: (e: unknown) => void;
  }) => ({
    mutate: (vars: unknown) => {
      h.request(vars);
      if (h.requestError !== null) o.onError?.(h.requestError);
      else o.onSuccess?.({ email_masked: "m***@example.com" });
    },
    isPending: false,
    error: null,
    reset: vi.fn(),
  }),
  useVerifyRecoveryEmail: () => ({ mutate: h.verify, isPending: false, reset: vi.fn() }),
}));

const { RecoveryEmailForm } = await import("@/components/settings/RecoveryEmail");

const WALLETS = [
  { id: 5, chain_slug: "ethereum", chain_name: "Ethereum", wallet_address: "0xabc", verified: true },
] as unknown as LinkedWallet[];

const onClose = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  h.requestError = null;
  render(<RecoveryEmailForm verifiedWallets={WALLETS} onClose={onClose} />);
});
afterEach(cleanup);

/**
 * What Enter or Go does in a field: the browser presses the form's submit
 * button. No form, or no such button, and the key does nothing.
 */
function pressEnter(field: HTMLElement) {
  const form = (field as HTMLInputElement).form;
  if (form === null) return;
  const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (submit !== null && !submit.disabled) fireEvent.click(submit);
}

function sendCode(email = "me@example.com") {
  fireEvent.change(screen.getByLabelText("Recovery email"), { target: { value: email } });
  pressEnter(screen.getByLabelText("Recovery email"));
}

describe("Enter or Go", () => {
  it("in the email field asks for the code, once", () => {
    sendCode();
    expect(h.request).toHaveBeenCalledTimes(1);
    expect(h.request).toHaveBeenCalledWith(expect.objectContaining({ email: "me@example.com" }));
  });

  it("with no email shows the form's own sentence and doesn't open the wallet", () => {
    pressEnter(screen.getByLabelText("Recovery email"));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter the email you want to use for recovery.");
    expect(h.request).not.toHaveBeenCalled();
  });

  it("in the code field confirms the code, once", () => {
    sendCode();
    fireEvent.change(screen.getByLabelText("Verification code"), { target: { value: "123 456" } });
    pressEnter(screen.getByLabelText("Verification code"));
    expect(h.verify).toHaveBeenCalledTimes(1);
    expect(h.verify).toHaveBeenCalledWith("123456");
  });

  it("the browser's own check stays out of the way in both steps", () => {
    const form = () => document.querySelector("form");
    expect(form()?.noValidate).toBe(true);
    sendCode();
    expect(form()?.noValidate).toBe(true);
  });

  it("Cancel and Start over don't send anything", () => {
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(h.request).not.toHaveBeenCalled();

    sendCode();
    fireEvent.click(screen.getByRole("button", { name: "Start over" }));
    expect(h.verify).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Recovery email")).toBeInTheDocument();
  });
});

describe("a failed 'Send code' says what happened", () => {
  function alertAfterSendCode(err: unknown): string | null {
    h.requestError = err;
    fireEvent.change(screen.getByLabelText("Recovery email"), { target: { value: "me@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    return screen.getByRole("alert").textContent;
  }

  const USABLE_AT = "2026-12-25T10:00:00Z";
  const NOT_NOW = "Confirming with a wallet isn't available right now. Try again later.";
  const SIGN_IN_AGAIN =
    "Adding a recovery email needs a recently signed-in wallet. Sign out and back in with your wallet, then add it here.";
  const SUSPENDED = "Your account is suspended, so you can't make this change.";
  const SEND_FAILED = "Couldn't send a code just now. Check your connection and try again.";

  function refusal(code: string, status: number, data: Record<string, unknown> | null = null) {
    return new BccApiError(
      code,
      "raw server prose",
      status,
      data === null ? null : ({ error: { code, message: "raw server prose", status, data } } as never),
    );
  }

  it.each([
    ["the server can't check right now", refusal("bcc_unavailable", 503), NOT_NOW],
    [
      "the wallet was verified less than 48 hours ago",
      refusal("bcc_forbidden", 403, { usable_at: USABLE_AT }),
      `This wallet was verified recently. You can use it to confirm from ${formatAbsoluteDateTime(USABLE_AT)}.`,
    ],
    ["the wallet was verified after this sign-in", refusal("bcc_forbidden", 403), SIGN_IN_AGAIN],
    ["a server error", refusal("bcc_internal_error", 500), SEND_FAILED],
    ["no connection", new TypeError("Failed to fetch"), SEND_FAILED],
    ["the account is suspended", refusal("bcc_forbidden", 403, { reason_code: "account_suspended" }), SUSPENDED],
  ])("%s", (_label, err, copy) => {
    expect(alertAfterSendCode(err)).toBe(copy);
  });

  it.each([
    ["an address the server refuses", refusal("bcc_invalid_request", 422), /^Couldn't use that email\./],
    ["an address in use", refusal("bcc_conflict", 409), /^That email is already in use/],
    ["a signature that didn't verify", refusal("bcc_signature_invalid", 401), /^Wallet signature didn't verify\./],
    ["too many tries", refusal("bcc_rate_limited", 429), /^Too many attempts\./],
    ["an expired sign-in", refusal("bcc_token_expired", 401), /^Sign in required\.$/],
  ])("%s keeps its sentence", (_label, err, copy) => {
    expect(alertAfterSendCode(err)).toMatch(copy);
  });

  it("the wallet app's own message stays as it is", () => {
    const err = new KeplrUserRejectedError("sign");
    expect(alertAfterSendCode(err)).toBe(err.message);
  });
});
