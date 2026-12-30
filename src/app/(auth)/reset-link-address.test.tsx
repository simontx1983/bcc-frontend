/**
 * /reset-password reads the emailed pair once and removes it from the
 * address bar, in place; the form still submits the pair.
 */

import { StrictMode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const h = vi.hoisted(() => ({ confirmPasswordReset: vi.fn() }));
vi.mock("@/lib/api/auth-endpoints", () => ({
  confirmPasswordReset: (...a: unknown[]) => h.confirmPasswordReset(...a),
}));
// Like Next's hook, this follows history.replaceState: it reads the live URL.
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));

const ResetPasswordPage = (await import("@/app/(auth)/reset-password/page")).default;
const { BccApiError } = await import("@/lib/api/types");

const arriveAt = (path: string) => window.history.replaceState(null, "", path);

function submitPassword(password: string) {
  fireEvent.change(screen.getByLabelText("New password"), { target: { value: password } });
  fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: "Set new password" }));
}

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
  vi.clearAllMocks();
  // A refusal keeps the page mounted, so the pair can be sent twice.
  h.confirmPasswordReset.mockRejectedValue(new BccApiError("bcc_rate_limited", "raw", 429, null));
});
afterEach(() => {
  cleanup();
  arriveAt("/");
});

describe("/reset-password and the address bar", () => {
  it("removes the pair in place, keeps other params, and still submits the pair, retries included", async () => {
    arriveAt("/reset-password?key=k-1&login=jo%20w&utm_source=mail#top");
    const lengthBefore = window.history.length;
    render(<ResetPasswordPage />);

    await waitFor(() => expect(window.location.search).toBe("?utm_source=mail"));
    expect(window.location.hash).toBe("#top");
    expect(window.history.length).toBe(lengthBefore);

    submitPassword("a-fresh-one-9");
    await screen.findByRole("alert");
    submitPassword("a-fresh-one-10");
    await waitFor(() => expect(h.confirmPasswordReset).toHaveBeenCalledTimes(2));
    expect(h.confirmPasswordReset).toHaveBeenNthCalledWith(1, "k-1", "jo w", "a-fresh-one-9");
    expect(h.confirmPasswordReset).toHaveBeenNthCalledWith(2, "k-1", "jo w", "a-fresh-one-10");
  });

  it("keeps the form under StrictMode (effects run twice in development)", async () => {
    arriveAt("/reset-password?key=k-1&login=jo");
    render(
      <StrictMode>
        <ResetPasswordPage />
      </StrictMode>,
    );
    await waitFor(() => expect(window.location.search).toBe(""));
    expect(screen.getByRole("button", { name: "Set new password" })).toBeInTheDocument();
  });

  it("a link with half the pair is refused, and what it had is removed too", async () => {
    arriveAt("/reset-password?key=k-1");
    render(<ResetPasswordPage />);
    expect(screen.getByText("Open the link in your email again")).toBeInTheDocument();
    await waitFor(() => expect(window.location.search).toBe(""));
  });

  it("leaves an address without the pair alone", () => {
    arriveAt("/reset-password?utm_source=mail");
    const spy = vi.spyOn(window.history, "replaceState");
    render(<ResetPasswordPage />);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
