/**
 * After an account is deleted, this browser forgets it: the page is hidden,
 * the cached pages and the member's drafts are gone and the sign-in is ended
 * before the front page loads, and the front page says what happened.
 *
 * Real card, real sign-out, real hiding of the page. Only the requests and
 * next-auth are faked. (Another open tab hears of the sign-out from
 * next-auth; what it does then is in session-isolation.test.tsx.)
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const seams = vi.hoisted(() => ({
  deleteAccount: vi.fn(),
  signOut: vi.fn(),
  search: "",
  status: "authenticated",
}));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" }, serverEnv: {} }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(seams.search),
}));
vi.mock("next-auth/react", () => {
  const data = { user: { id: "7" } };
  return {
    signOut: seams.signOut,
    useSession: () => ({ data: seams.status === "authenticated" ? data : null, status: seams.status }),
    getSession: async () => data,
  };
});
vi.mock("@/lib/auth/revoke-token", () => ({ revokeTokenForSessionEnd: async () => false }));
vi.mock("@/lib/push/revoke", () => ({ revokePushForSessionEnd: async () => "not-subscribed" }));
vi.mock("@/lib/api/account-endpoints", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  deleteAccount: seams.deleteAccount,
}));
vi.mock("@/lib/api/wallets-endpoints", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  getMyWallets: async () => ({ items: [], recovery: { has_password: true } }),
}));

import { AuthRedirectNotice } from "@/components/auth/AuthRedirectNotice";
import { PrivateRenderGate } from "@/components/auth/PrivateRenderGate";
import { SessionBoundaryBridge } from "@/components/auth/SessionBoundaryBridge";
import { DeleteAccountCard } from "@/components/settings/profile/DeleteAccountCard";
import { BccApiError } from "@/lib/api/types";
import { __resetSessionBoundaryForTests, pendingAuthNotice } from "@/lib/auth/session-boundary";

const WORDS = "Your account has been deleted, and you've been signed out.";
const SEARCHES = "bcc-recent-searches::7";
let client: QueryClient;

beforeEach(() => {
  __resetSessionBoundaryForTests();
  seams.search = "";
  seams.status = "authenticated";
  seams.deleteAccount.mockReset();
  seams.signOut.mockReset();
  window.localStorage.setItem(SEARCHES, '["my node"]');
  window.localStorage.setItem("bcc-theme", "dark");
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["me", "notifications"], { items: [1] });
});
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  __resetSessionBoundaryForTests();
});

/** Fills in the form and presses the button; returns how to answer. */
function pressDelete() {
  let ok!: () => void;
  let refuse!: (err: unknown) => void;
  seams.deleteAccount.mockReturnValue(
    new Promise((resolve, reject) => {
      ok = () => resolve({ deleted: true, logout_url: "https://wp.example/" });
      refuse = reject;
    }),
  );
  render(
    <QueryClientProvider client={client}>
      <SessionBoundaryBridge />
      <PrivateRenderGate>
        <DeleteAccountCard />
      </PrivateRenderGate>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: /Delete my account/ }));
  fireEvent.change(screen.getByLabelText(/TYPE DELETE TO CONFIRM/), { target: { value: "DELETE" } });
  fireEvent.change(screen.getByLabelText(/CURRENT PASSWORD/), { target: { value: "hunter2hunter2" } });
  fireEvent.click(screen.getByRole("button", { name: "Delete forever" }));
  return { ok, refuse };
}

it("nothing is signed out or announced before the server has answered", async () => {
  pressDelete();
  await screen.findByRole("button", { name: "Deleting…" });
  await act(async () => {});
  expect(seams.signOut).not.toHaveBeenCalled();
  expect(pendingAuthNotice()).toBeNull();
  expect(window.localStorage.getItem(SEARCHES)).not.toBeNull();
});

it("once it is deleted, the private data is gone before the front page loads, which then says so", async () => {
  let left: unknown;
  seams.signOut.mockImplementation(async () => {
    left = [client.getQueryCache().getAll().length, window.localStorage.getItem(SEARCHES), window.localStorage.getItem("bcc-theme")];
  });
  const { ok } = pressDelete();
  await act(async () => ok());

  await waitFor(() =>
    expect(seams.signOut).toHaveBeenCalledExactlyOnceWith({
      redirect: true,
      callbackUrl: "/?authNotice=account-deleted",
    }),
  );
  expect(left).toEqual([0, null, "dark"]);
  expect(screen.queryByText("Delete account")).toBeNull();

  cleanup();
  seams.search = "authNotice=account-deleted";
  seams.status = "unauthenticated";
  render(<AuthRedirectNotice />);
  expect(screen.getByRole("status")).toHaveTextContent(WORDS);
});

it("the goodbye is only for somebody who is signed out", () => {
  seams.search = "authNotice=account-deleted";
  render(<AuthRedirectNotice />);
  expect(screen.queryByRole("status")).toBeNull();
  // Control: the other notices don't change for a signed-in member.
  cleanup();
  seams.search = "authNotice=login";
  render(<AuthRedirectNotice />);
  expect(screen.getByRole("status")).toHaveTextContent("You're already signed in");
});

it.each([
  ["refused", new BccApiError("bcc_invalid_request", "x", 422, null)],
  ["no answer", new BccApiError("bcc_network_error", "x", 0, null)],
])("a deletion that didn't go through (%s) leaves the member signed in and says no goodbye", async (_name, err) => {
  const { refuse } = pressDelete();
  await act(async () => refuse(err));
  expect(await screen.findByRole("alert")).not.toBeEmptyDOMElement();
  expect(seams.signOut).not.toHaveBeenCalled();
  expect(pendingAuthNotice()).toBeNull();
  expect(window.localStorage.getItem(SEARCHES)).not.toBeNull();
  expect(screen.getByRole("button", { name: "Delete forever" })).toBeInTheDocument();
});

it("a sign-out that can't finish keeps the page hidden, and the second try still says goodbye", async () => {
  seams.signOut.mockRejectedValue(new Error("offline"));
  const { ok } = pressDelete();
  await act(async () => ok());
  // The sign-out waits up to 1.2 s for a lock an earlier one may still hold.
  expect(await screen.findByRole("heading", { name: "Almost signed out" }, { timeout: 5_000 })).toBeInTheDocument();
  expect(screen.queryByText("Delete account")).toBeNull();
  expect(window.localStorage.getItem(SEARCHES)).toBeNull();
  expect(pendingAuthNotice()).toBe("account-deleted");
});
