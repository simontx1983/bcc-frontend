/**
 * SecureAccountStep with the REAL recovery-email form, open from the start.
 *
 * The box is there to type in, and nothing happens by itself: no wallet
 * request, no focus (a focused field would open the keyboard on a phone),
 * and one main button, the form's own.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "7" } }, status: "authenticated" }),
  getSession: vi.fn(),
}));

const h = vi.hoisted(() => ({
  request: vi.fn(),
  verify: vi.fn(),
  refetch: vi.fn(),
  requestError: null as unknown,
}));
vi.mock("@/hooks/useRecoveryEmail", () => ({
  useRequestRecoveryEmail: (o: { onError?: (e: unknown) => void }) => ({
    mutate: (vars: unknown) => {
      h.request(vars);
      if (h.requestError !== null) o.onError?.(h.requestError);
    },
    isPending: false, error: null, reset: vi.fn(),
  }),
  useVerifyRecoveryEmail: () => ({ mutate: h.verify, isPending: false, reset: vi.fn() }),
}));
vi.mock("@/hooks/useWallets", () => ({
  MY_WALLETS_QUERY_KEY: ["me", "wallets"],
  useMyWallets: () => ({
    isPending: false,
    refetch: h.refetch,
    data: {
      items: [
        {
          id: 1,
          wallet_address: "0x00000000000000000000000000000000000000a1",
          chain_slug: "ethereum",
          chain_name: "Ethereum",
          chain_type: "evm",
          explorer_url: "",
          wallet_type: "user",
          label: "",
          is_primary: true,
          verified: true,
          created_at: null,
        },
      ],
      recovery: {
        has_recovery_email: false,
        verified_wallet_count: 1,
        available_at: "2000-01-01T00:00:00Z",
        available_reason: "signup_wallet",
      },
    },
  }),
}));

const { BccApiError } = await import("@/lib/api/types");
const { SecureAccountStep } = await import("@/components/onboarding/SecureAccountStep");

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
  vi.clearAllMocks();
  h.requestError = null;
  h.refetch.mockResolvedValue({ data: undefined });
  window.sessionStorage.clear();
  window.localStorage.clear();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SecureAccountStep handle="tester" onBack={vi.fn()} onDone={vi.fn()} />
    </QueryClientProvider>,
  );
});
afterEach(cleanup);

describe("a wallet member with no email", () => {
  it("has the email box in front of them, and the wallet and the keyboard stay closed", () => {
    expect(screen.getByLabelText("Recovery email")).toBeInTheDocument();
    expect(screen.getByText(/You.ll sign a message with your wallet/)).toBeInTheDocument();
    expect(h.request).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(document.body);
  });

  it("one main button: the form's. No Cancel and no greyed-out Continue; Skip stays", () => {
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Send code",
      "← Back",
      "Skip for now",
    ]);
    expect(document.querySelectorAll("button:disabled")).toHaveLength(0);
  });

  it("the wallet is asked only when the form's button is pressed", () => {
    fireEvent.change(screen.getByLabelText("Recovery email"), {
      target: { value: "me@example.com" },
    });
    expect(h.request).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    expect(h.request).toHaveBeenCalledTimes(1);
    expect(h.request).toHaveBeenCalledWith(
      expect.objectContaining({ chainSlug: "ethereum", email: "me@example.com" }),
    );
  });

  // E-249: added in another tab. The step reads the account again, and then
  // shows "Recovery email confirmed" and Continue (secure-account-step.test).
  it.each([
    ["the account has an email already", "bcc_recovery_email_exists", 1],
    ["another account has the address", "bcc_conflict", 0],
  ])("%s (%s): the account is read again %i time(s)", (_label, code, reads) => {
    h.requestError = new BccApiError(code, "raw", 409, null);
    fireEvent.change(screen.getByLabelText("Recovery email"), {
      target: { value: "me@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    expect(h.refetch).toHaveBeenCalledTimes(reads);
  });
});
