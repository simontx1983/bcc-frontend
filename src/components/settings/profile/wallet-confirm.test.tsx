/**
 * F-253 (contract v1.130) — an account with NO password confirms an email
 * change, setting a password, or deleting the account with a wallet
 * signature; every other account keeps typing its password.
 *
 * `recovery.has_password` (GET /wallets) decides: `false` → wallet;
 * `true` / `null` / unknown → password. A wallet-only account with no
 * verified wallet is pointed at forgot-password. Errors render by code,
 * never the server's message.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render as rtlRender, screen, waitFor, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError } from "@/lib/api/types";
import type * as ConfirmFlow from "@/lib/wallet/confirmFlow";

const DECOY = "SERVER MESSAGE THAT MUST NEVER RENDER";

const wallets = vi.hoisted(() => ({ data: undefined as unknown, isLoading: false }));
const own = vi.hoisted(() => ({ data: undefined as { email: string | null; email_confirmed: boolean | null } | undefined }));
const dirty = vi.hoisted(() => vi.fn());
const sign = vi.hoisted(() => vi.fn());
const emailMutate = vi.hoisted(() => vi.fn());
const passwordMutate = vi.hoisted(() => vi.fn());
const deleteMutate = vi.hoisted(() => vi.fn());
const handlers = vi.hoisted(() => ({
  email: {} as { onError?: (e: unknown) => void; onSuccess?: (answer: unknown, body: unknown) => void },
  password: {} as { onError?: (e: unknown) => void },
  del: {} as { onError?: (e: unknown) => void },
}));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("next-auth/react", () => ({ signOut: vi.fn() }));
vi.mock("@/hooks/useDirtyRegistration", () => ({ useDirtyRegistration: (r: unknown) => dirty(r) }));
vi.mock("@/hooks/useWallets", () => ({ MY_WALLETS_QUERY_KEY: ["me", "wallets"], useMyWallets: () => wallets }));
vi.mock("@/lib/wallet/confirmFlow", async (orig) => ({
  ...(await orig<typeof ConfirmFlow>()),
  signAccountConfirmation: (...a: unknown[]) => sign(...a),
}));
const mutation = (mutate: unknown) => ({ mutate, isPending: false, reset: vi.fn() });
vi.mock("@/hooks/useAccount", () => ({
  ACCOUNT_EMAIL_QUERY_KEY: ["me", "account-email"],
  useMyAccountEmail: () => own,
  useOwnEmailState: () =>
    own.data?.email === null ? "none" : own.data?.email_confirmed === false && own.data.email !== "" ? "unconfirmed" : null,
  useChangeAccountEmail: (o: typeof handlers.email) => {
    handlers.email = o;
    return mutation(emailMutate);
  },
  useVerifyAccountEmailChange: () => mutation(vi.fn()),
  useSendEmailConfirmCode: () => mutation(vi.fn()),
  useConfirmOwnEmail: () => mutation(vi.fn()),
  useChangeAccountPassword: (o: { onError?: (e: unknown) => void }) => {
    handlers.password = o;
    return mutation(passwordMutate);
  },
  useDeleteAccount: (o: { onError?: (e: unknown) => void }) => {
    handlers.del = o;
    return mutation(deleteMutate);
  },
}));

const { AccountSection } = await import("@/components/settings/profile/AccountSection");
const { DeleteAccountCard } = await import("@/components/settings/profile/DeleteAccountCard");
const { WrongWalletError } = await import("@/lib/wallet/confirmFlow");

const KEPLR = {
  id: 3,
  wallet_address: "cosmos1qypqxpq9qcrsszg2pvxq6rs0zqg3yyc5lzv7xu",
  chain_slug: "cosmos",
  chain_name: "Cosmos Hub",
  chain_type: "cosmos",
  wallet_type: "user",
  verified: true,
};
let qc: QueryClient;
const render = (ui: ReactElement) => rtlRender(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);

const SIGNED = {
  wallet_address: KEPLR.wallet_address,
  chain_slug: "cosmos",
  signature: "sig",
  extra: { pub_key: "pk", chain_id: "cosmoshub-4" },
};

function walletsWith(hasPassword: boolean | null | undefined, items: unknown[] = [KEPLR]) {
  wallets.data = {
    items,
    recovery: {
      has_recovery_email: false,
      verified_wallet_count: items.length,
      ...(hasPassword !== undefined ? { has_password: hasPassword } : {}),
    },
  };
}

/** `has_recovery_email`: a reset mail gets to this account. */
const resetMailReaches = () => {
  (wallets.data as { recovery: { has_recovery_email: boolean } }).recovery.has_recovery_email = true;
};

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
  own.data = { email: "a@x.io", email_confirmed: true };
  dirty.mockReset();
  sign.mockReset().mockResolvedValue(SIGNED);
  emailMutate.mockReset();
  passwordMutate.mockReset();
  deleteMutate.mockReset();
  wallets.isLoading = false;
  qc = new QueryClient();
});
afterEach(cleanup);

const emailField = () => screen.getByRole("textbox", { name: /^email$/i });

describe("which confirmation each account gets", () => {
  it.each([
    ["has_password true", true],
    ["has_password null (unknown)", null],
    ["field absent (older backend)", undefined],
  ])("%s → the current-password field, sent as current_password", (_l, hp) => {
    walletsWith(hp as boolean | null | undefined);
    render(<AccountSection />);
    expect(screen.getAllByLabelText(/current password/i)).toHaveLength(2);

    fireEvent.change(emailField(), { target: { value: "b@x.io" } });
    fireEvent.change(screen.getAllByLabelText(/current password/i)[0] as HTMLElement, { target: { value: "pw" } });
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    expect(emailMutate).toHaveBeenCalledWith({ current_password: "pw", email: "b@x.io" });
    expect(sign).not.toHaveBeenCalled();
  });

  it("has_password false → no password field; the email change signs with the wallet", async () => {
    walletsWith(false);
    render(<AccountSection />);
    expect(screen.queryByLabelText(/current password/i)).toBeNull();
    expect(screen.getAllByText(/Confirm with Cosmos Hub/).length).toBeGreaterThan(0);
    expect(screen.getByRole("heading", { name: "Set a password" })).toBeInTheDocument();

    fireEvent.change(emailField(), { target: { value: "b@x.io" } });
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));

    await waitFor(() => expect(emailMutate).toHaveBeenCalledWith({ ...SIGNED, email: "b@x.io" }));
    expect(sign).toHaveBeenCalledWith("confirm_email_change", expect.objectContaining({ id: 3 }));
    expect(emailMutate.mock.calls[0]?.[0]).not.toHaveProperty("current_password");
  });

  it("has_password false with no verified wallet → a forgot-password pointer, nothing to submit", () => {
    walletsWith(false, []);
    resetMailReaches();
    render(<AccountSection />);
    expect(screen.getByRole("link", { name: "Set a password" })).toHaveAttribute("href", "/forgot-password");
    fireEvent.change(emailField(), { target: { value: "b@x.io" } });
    expect(screen.getByRole("button", { name: "Send code" })).toBeDisabled();
  });

  describe("no password, no verified wallet, and the address isn't confirmed", () => {
    const NOTE = /Your account has no password and no verified wallet to confirm with/;
    const UNCONFIRMED = { email: "a@x.io", email_confirmed: false };
    const passwordBox = () =>
      screen.getByRole("heading", { name: "Set a password" }).closest("section") as HTMLElement;
    const show = () => {
      const { container } = render(
        <>
          <AccountSection />
          <DeleteAccountCard />
        </>,
      );
      fireEvent.click(screen.getByRole("button", { name: /Delete my account/ }));
      return container;
    };

    it("confirming the email comes first, and the link leads to that card", () => {
      walletsWith(false, []);
      own.data = UNCONFIRMED;
      const container = show();
      const notes = screen.getAllByText(NOTE);
      expect(notes).toHaveLength(2);
      for (const note of notes) {
        expect(note).toHaveTextContent(
          "Your account has no password and no verified wallet to confirm with. Confirm your email first, then set a password and come back.",
        );
        const target = note.querySelector("a")?.getAttribute("href") ?? "";
        const card = container.querySelector(target);
        expect(card).toHaveTextContent(/^Confirm your email/);
        // A link within the page moves the focus only to something focusable.
        expect(card).toHaveAttribute("tabindex", "-1");
      }
      expect(screen.queryByRole("link", { name: "Set a password" })).toBeNull();
      expect(passwordBox()).toHaveTextContent(
        /^Set a passwordYour account has no password yet\. Confirm your email first, then you can set one\.Confirm your email$/,
      );
      expect(within(passwordBox()).getByRole("link")).toHaveAttribute("href", "#confirm-email");
    });

    it.each([
      ["the address couldn't be read", undefined],
      ["the address is empty", { email: "", email_confirmed: false }],
    ])("%s, and no reset mail would arrive: no box offers one", (_name, address) => {
      walletsWith(false, []);
      own.data = address;
      const container = show();
      const notes = screen.getAllByText(NOTE);
      expect(notes).toHaveLength(3);
      for (const note of notes) {
        expect(note).toHaveTextContent(/confirm with\.$/);
      }
      expect(container.querySelector("a")).toBeNull();
      const words = [...container.querySelectorAll("p")].map((p) => p.textContent).join(" ");
      expect(words).not.toMatch(/code|link|send|email/i);
      for (const el of container.querySelectorAll("[aria-describedby]")) {
        expect(container.querySelector(`[id="${el.getAttribute("aria-describedby")}"]`)).not.toBeNull();
      }
    });

    it.each([
      ["confirmed", { email: "a@x.io", email_confirmed: true }],
      ["from before addresses were confirmed", UNCONFIRMED],
      ["couldn't be read just now", undefined],
    ])("a reset mail arrives, the address is %s: the way to a password, and no link to a card", (_name, address) => {
      walletsWith(false, []);
      resetMailReaches();
      own.data = address;
      show();
      const notes = screen.getAllByText(NOTE);
      expect(notes).toHaveLength(2);
      for (const note of notes) {
        expect(note).toHaveTextContent(/Set a password first, then come back\.$/);
        expect(note.querySelector('a[href^="#"]')).toBeNull();
      }
      expect(passwordBox()).toHaveTextContent(
        /^Set a passwordYour account has no password yet\. To set one, get a link by email\.Get the link$/,
      );
      expect(within(passwordBox()).getByRole("link")).toHaveAttribute("href", "/forgot-password");
    });

    it("the server doesn't say whether a reset mail arrives: none is offered", () => {
      walletsWith(false, []);
      delete (wallets.data as { recovery: { has_recovery_email?: boolean } }).recovery.has_recovery_email;
      own.data = undefined;
      expect(show().querySelector("a")).toBeNull();
    });

    it("the password box has no field or button that could never work", () => {
      walletsWith(false, []);
      show();
      expect(passwordBox().querySelector("input, button")).toBeNull();
    });

    const passwordDirty = () =>
      dirty.mock.calls.map(([r]) => r as { id: string; isDirty: boolean }).filter((r) => r.id === "account.password").at(-1)?.isDirty;

    it("a password typed before the answer came doesn't hold the member on the page", () => {
      walletsWith(null, []);
      const view = render(<AccountSection />);
      fireEvent.change(screen.getByLabelText(/^new password$/i), { target: { value: "typed early" } });
      expect(passwordDirty()).toBe(true);
      walletsWith(false, []);
      view.rerender(<QueryClientProvider client={qc}><AccountSection /></QueryClientProvider>);
      expect(passwordBox().querySelector("input")).toBeNull();
      expect(passwordDirty()).toBe(false);
    });
  });
});

describe("the line above each form asks only for what the member has", () => {
  it.each([
    ["a password", true, [KEPLR], "We'll need your current password, then a code sent to the new address to confirm.", "This is permanent. To confirm, type DELETE below and enter your current password."],
    ["a wallet", false, [KEPLR], "We'll need a signature from your wallet, then a code sent to the new address to confirm.", "This is permanent. To confirm, type DELETE below and sign with your wallet."],
    ["neither", false, [], "We'll send a code to the new address to confirm.", "This is permanent. To confirm, type DELETE below."],
  ] as const)("%s", (_has, hasPassword, items, email, del) => {
    walletsWith(hasPassword, [...items]);
    resetMailReaches();
    render(
      <>
        <AccountSection />
        <DeleteAccountCard />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Delete my account/ }));
    const lines = [...document.querySelectorAll("section > p")].map((p) => p.textContent);
    expect(lines).toContain(email);
    expect(lines).toContain(del);
  });
});

describe("wallet-path errors, by code", () => {
  async function failEmail(err: unknown) {
    walletsWith(false);
    render(<AccountSection />);
    fireEvent.change(emailField(), { target: { value: "b@x.io" } });
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    await waitFor(() => expect(emailMutate).toHaveBeenCalled());
    handlers.email.onError?.(err);
  }

  it("a wallet not yet established names the date", async () => {
    await failEmail(
      new BccApiError("bcc_forbidden", DECOY, 403, {
        error: { code: "bcc_forbidden", message: DECOY, data: { usable_at: "2026-11-14T12:00:00Z" } },
      } as never),
    );
    expect(await screen.findByText(/You can use it to confirm from/)).toBeInTheDocument();
    expect(document.body.textContent ?? "").not.toContain(DECOY);
  });

  it("a 503 names no wallet problem and says try again", async () => {
    await failEmail(new BccApiError("bcc_unavailable", DECOY, 503, null));
    expect(await screen.findByText(/We couldn't confirm this right now\. Try again in a moment\.$/)).toBeInTheDocument();
    expect(emailField()).toHaveValue("b@x.io");
  });

  it("a 403 without usable_at covers both causes and re-reads has_password", async () => {
    const invalidate = vi.spyOn(qc, "invalidateQueries");
    await failEmail(new BccApiError("bcc_forbidden", DECOY, 403, null));
    expect(
      await screen.findByText(/just set a password, use it instead\. If you linked this wallet after signing in, sign out, sign back in/),
    ).toBeInTheDocument();
    // An account that now HAS a password switches to the password field.
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["me", "wallets"] });
  });

  it("a suspended account (#637) says so in wallet mode, with no re-read and no wallet copy", async () => {
    const invalidate = vi.spyOn(qc, "invalidateQueries");
    await failEmail(
      new BccApiError("bcc_forbidden", DECOY, 403, {
        error: { code: "bcc_forbidden", message: DECOY, data: { reason_code: "account_suspended" } },
      } as never),
    );
    expect(await screen.findByText(/Your account is suspended, so you can.t do this/)).toBeInTheDocument();
    expect(screen.queryByText(/use it instead/)).toBeNull();
    expect(invalidate).not.toHaveBeenCalled();
  });

  it("a suspended account says so in password mode too", async () => {
    walletsWith(true);
    render(<AccountSection />);
    fireEvent.change(emailField(), { target: { value: "b@x.io" } });
    fireEvent.change(screen.getAllByLabelText(/current password/i)[0] as HTMLElement, { target: { value: "pw" } });
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    handlers.email.onError?.(
      new BccApiError("bcc_forbidden", DECOY, 403, {
        error: { code: "bcc_forbidden", message: DECOY, data: { reason_code: "account_suspended" } },
      } as never),
    );
    expect(await screen.findByText(/Your account is suspended, so you can.t do this/)).toBeInTheDocument();
    expect(document.body.textContent ?? "").not.toContain(DECOY);
  });

  it("an expired challenge asks for a new signature", async () => {
    await failEmail(new BccApiError("bcc_invalid_request", DECOY, 400, null));
    expect(await screen.findByText(/Check the wallet is linked and verified/)).toBeInTheDocument();
  });

  it("the wrong wallet account in the extension is caught before any request", async () => {
    walletsWith(false);
    sign.mockRejectedValue(new WrongWalletError(KEPLR.wallet_address));
    render(<AccountSection />);
    fireEvent.change(emailField(), { target: { value: "b@x.io" } });
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    expect(await screen.findByText(/Switch it to cosmos…v7xu/)).toBeInTheDocument();
    expect(emailMutate).not.toHaveBeenCalled();
  });
});

describe("the length of a new password", () => {
  const TOO_SHORT = "Password must be at least 8 characters.";
  function fill(hasPassword: boolean, password: string) {
    walletsWith(hasPassword);
    render(<AccountSection />);
    const field = screen.getByLabelText(/^new password$/i);
    if (hasPassword) fireEvent.change(screen.getAllByLabelText(/current password/i)[1] as HTMLElement, { target: { value: "pw" } });
    fireEvent.change(field, { target: { value: password } });
    fireEvent.change(screen.getByLabelText(/confirm new password/i), { target: { value: password } });
    return field;
  }

  it.each([
    [true, "At least 8 characters. Every other signed-in device is signed out; this one stays signed in."],
    [false, "Your account has no password yet. Set one to sign in with your email too. At least 8 characters."],
  ])("the form says 8 characters (has a password: %s)", (hasPassword, sentence) => {
    const field = fill(hasPassword, "");
    expect(field).toHaveAccessibleDescription(sentence);
    expect(field).toHaveAttribute("minLength", "8");
    expect(screen.getByLabelText(/confirm new password/i)).toHaveAttribute("minLength", "8");
  });

  it.each(["8-chars!", "  8-chars!  "])("'%s' is long enough and sent as typed", (password) => {
    fill(true, password);
    expect(screen.queryByText(TOO_SHORT)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Save password" }));
    expect(passwordMutate).toHaveBeenCalledWith({ current_password: "pw", password });
  });

  it.each(["7-chars", " 7-chars ", "          "])("'%s' is too short: spaces at the start and end don't count", (password) => {
    const field = fill(true, password);
    expect(field).toHaveAccessibleDescription(new RegExp(TOO_SHORT));
    expect(field).toBeInvalid();
    expect(screen.getByRole("button", { name: "Save password" })).toBeDisabled();
  });
});

describe("set a password and delete, wallet path", () => {
  it("a wallet-only account sets its first password by signing (confirm_password_change)", async () => {
    walletsWith(false);
    render(<AccountSection />);
    fireEvent.change(screen.getByLabelText(/^new password$/i), { target: { value: "longenough1" } });
    fireEvent.change(screen.getByLabelText(/confirm new password/i), { target: { value: "longenough1" } });
    fireEvent.click(screen.getByRole("button", { name: "Save password" }));
    await waitFor(() => expect(passwordMutate).toHaveBeenCalledWith({ ...SIGNED, password: "longenough1" }));
    expect(sign).toHaveBeenCalledWith("confirm_password_change", expect.anything());
  });

  it("a 503 on the password change says the password wasn't changed, with a wallet too", async () => {
    walletsWith(false);
    render(<AccountSection />);
    fireEvent.change(screen.getByLabelText(/^new password$/i), { target: { value: "longenough1" } });
    fireEvent.change(screen.getByLabelText(/confirm new password/i), { target: { value: "longenough1" } });
    fireEvent.click(screen.getByRole("button", { name: "Save password" }));
    await waitFor(() => expect(passwordMutate).toHaveBeenCalled());
    handlers.password.onError?.(new BccApiError("bcc_unavailable", DECOY, 503, null));
    expect(await screen.findByText(/Your password wasn't changed\. Try again in a moment\.$/)).toBeInTheDocument();
  });

  it.each([
    ["a signature that didn't check out", new BccApiError("bcc_signature_invalid", DECOY, 401, null), /The wallet signature didn't check out\. Try again\.$/],
    ["a confirmation that expired", new BccApiError("bcc_invalid_request", DECOY, 400, null), /That confirmation didn't go through\. Check the wallet is linked/],
    ["a wallet that can't confirm", new BccApiError("bcc_forbidden", DECOY, 403, null), /This wallet can't confirm this\./],
  ])("the password form names %s", async (_case, refusal, sentence) => {
    walletsWith(false);
    render(<AccountSection />);
    fireEvent.change(screen.getByLabelText(/^new password$/i), { target: { value: "longenough1" } });
    fireEvent.change(screen.getByLabelText(/confirm new password/i), { target: { value: "longenough1" } });
    fireEvent.click(screen.getByRole("button", { name: "Save password" }));
    await waitFor(() => expect(passwordMutate).toHaveBeenCalled());
    handlers.password.onError?.(refusal);
    expect(await screen.findByText(sentence)).toBeInTheDocument();
  });

  it("the password form names the account the wallet should be on, before any request", async () => {
    walletsWith(false);
    sign.mockRejectedValue(new WrongWalletError(KEPLR.wallet_address));
    render(<AccountSection />);
    fireEvent.change(screen.getByLabelText(/^new password$/i), { target: { value: "longenough1" } });
    fireEvent.change(screen.getByLabelText(/confirm new password/i), { target: { value: "longenough1" } });
    fireEvent.click(screen.getByRole("button", { name: "Save password" }));
    expect(await screen.findByText(/Switch it to cosmos…v7xu/)).toBeInTheDocument();
    expect(passwordMutate).not.toHaveBeenCalled();
  });

  it("deleting signs with confirm_account_delete", async () => {
    walletsWith(false);
    render(<DeleteAccountCard />);
    fireEvent.click(screen.getByRole("button", { name: /delete my account/i }));
    expect(screen.queryByLabelText(/current password/i)).toBeNull();
    fireEvent.change(screen.getByLabelText(/type delete to confirm/i), { target: { value: "DELETE" } });
    fireEvent.click(screen.getByRole("button", { name: "Delete forever" }));
    await waitFor(() => expect(deleteMutate).toHaveBeenCalledWith({ ...SIGNED, confirm: "DELETE" }));
    expect(sign).toHaveBeenCalledWith("confirm_account_delete", expect.anything());
  });

  it("a refused deletion with a wallet says nothing about a password", async () => {
    walletsWith(false);
    render(<DeleteAccountCard />);
    fireEvent.click(screen.getByRole("button", { name: /delete my account/i }));
    act(() => handlers.del.onError?.(new BccApiError("bcc_invalid_request", DECOY, 422, null)));
    expect(screen.getByRole("alert")).toHaveTextContent("Check the values and try again.");
  });
});

describe("a first password needs an email first", () => {
  const NONE = { email: null, email_confirmed: null };
  const SENTENCE =
    "You can sign in with your wallet. To use a password too, first add your email and confirm it: every password sign-in sends a code there.";
  const lastDirty = (id: string) =>
    dirty.mock.calls.map(([r]) => r as { id: string; isDirty: boolean }).filter((r) => r.id === id).at(-1)?.isDirty;

  it("a wallet member without an email is asked for it, and gets no form that would refuse a new wallet", () => {
    walletsWith(false);
    own.data = NONE;
    const { container } = render(<AccountSection />);
    expect(screen.getByText(SENTENCE)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Set a password" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Change email" })).toBeNull();
    expect(container.querySelector("input, button")).toBeNull();
    expect(screen.getByRole("link", { name: "Add your email" })).toHaveAttribute("href", "#recovery-email");
  });

  it.each([
    ["the wallet is too new", { available_at: "2099-01-02T12:00:00Z", available_reason: "wallet_age" }, /^You can add a recovery email from .*2099/],
    ["the wallet was linked after this sign-in", { available_at: null, available_reason: null }, /^Adding a recovery email needs a recently signed-in wallet\. Sign out and back in/],
  ])("%s: the box says so and has no button", (_why, availability, sentence) => {
    walletsWith(false);
    Object.assign((wallets.data as { recovery: object }).recovery, availability);
    own.data = NONE;
    const { container } = render(<AccountSection />);
    expect(screen.getByText(SENTENCE)).toBeInTheDocument();
    expect(screen.getByText(sentence)).toBeInTheDocument();
    expect(container.querySelector("a, button")).toBeNull();
  });

  it("an address typed before the answer came stays, with its form", () => {
    walletsWith(false);
    own.data = undefined;
    const view = render(<AccountSection />);
    fireEvent.change(emailField(), { target: { value: "b@x.io" } });
    own.data = NONE;
    const again = () => view.rerender(<QueryClientProvider client={qc}><AccountSection /></QueryClientProvider>);
    again();
    expect(emailField()).toHaveValue("b@x.io");
    expect(lastDirty("account.email")).toBe(true);
    // And the step after it, where the code goes in.
    act(() =>
      handlers.email.onSuccess?.({ pending: true, email_masked: "b***@x.io", expires_in: 600 }, { email: "b@x.io" }),
    );
    again();
    expect(screen.getByLabelText(/verification code/i)).toBeInTheDocument();
  });

  it("a password typed in the email form before the answer came doesn't hold the member on the page", () => {
    walletsWith(null);
    own.data = undefined;
    const view = render(<AccountSection />);
    fireEvent.change(screen.getAllByLabelText(/current password/i)[0] as HTMLElement, { target: { value: "early" } });
    expect(lastDirty("account.email")).toBe(true);
    walletsWith(false);
    own.data = NONE;
    view.rerender(<QueryClientProvider client={qc}><AccountSection /></QueryClientProvider>);
    expect(lastDirty("account.email")).toBe(false);
  });

  it("an address that waits for its code: confirming it comes first, no password fields", () => {
    walletsWith(false);
    own.data = { email: "a@x.io", email_confirmed: false };
    const { container } = render(<AccountSection />);
    const box = screen.getByRole("heading", { name: "Set a password" }).closest("section") as HTMLElement;
    expect(box).toHaveTextContent(
      /^Set a passwordYour account has no password yet\. Confirm your email first, then you can set one\.Confirm your email$/,
    );
    const target = within(box).getByRole("link").getAttribute("href") ?? "";
    expect(container.querySelector(target)).toHaveTextContent(/^Confirm your email/);
    expect(box.querySelector("input")).toBeNull();
    expect(screen.getByRole("heading", { name: "Change email" })).toBeInTheDocument();
  });

  it("an address from before confirming existed signs in already, so the password can be set", () => {
    walletsWith(false);
    resetMailReaches();
    own.data = { email: "a@x.io", email_confirmed: false };
    render(<AccountSection />);
    expect(screen.getByLabelText(/^new password$/i)).toBeInTheDocument();
  });

  it("the password fields come as soon as the address is there", () => {
    walletsWith(false);
    own.data = NONE;
    const view = render(<AccountSection />);
    own.data = { email: "b@x.io", email_confirmed: true };
    view.rerender(<QueryClientProvider client={qc}><AccountSection /></QueryClientProvider>);
    expect(screen.queryByText(SENTENCE)).toBeNull();
    expect(screen.getByLabelText(/^new password$/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Change email" })).toBeInTheDocument();
  });

  it.each([
    ["has an address", false, [KEPLR], { email: "a@x.io", email_confirmed: true }],
    ["has a password and an address that waits for its code", true, [KEPLR], { email: "a@x.io", email_confirmed: false }],
    ["has a password already", true, [KEPLR], NONE],
    ["may have a password (not known)", null, [KEPLR], NONE],
    ["gets no answer about the address", false, [KEPLR], undefined],
  ])("a member who %s sees both boxes as they were", (_who, hasPassword, items, address) => {
    walletsWith(hasPassword, items);
    own.data = address;
    render(<AccountSection />);
    expect(screen.queryByText(SENTENCE)).toBeNull();
    expect(screen.getByRole("heading", { name: "Change email" })).toBeInTheDocument();
    expect(screen.getByLabelText(/^new password$/i)).toBeInTheDocument();
  });

  it("a password typed before the answer came isn't held against leaving the page", () => {
    walletsWith(false);
    own.data = undefined;
    const view = render(<AccountSection />);
    fireEvent.change(screen.getByLabelText(/^new password$/i), { target: { value: "typed-early" } });
    expect(lastDirty("account.password")).toBe(true);
    own.data = NONE;
    view.rerender(<QueryClientProvider client={qc}><AccountSection /></QueryClientProvider>);
    expect(lastDirty("account.password")).toBe(false);
  });
});
