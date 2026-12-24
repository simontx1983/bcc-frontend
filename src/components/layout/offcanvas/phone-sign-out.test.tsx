/**
 * The phone's menu asks before it signs somebody out, with the same window as
 * the menu on a computer. One tap used to end the session.
 */

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";

const endSession = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/session-boundary", () => ({ endSession, pushCleanupNeedsWarning: () => false }));
vi.mock("@/hooks/useValidatorTeamsEntry", () => ({ useValidatorTeamsEntry: () => false }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { handle: "anvil" } }, status: "authenticated" }),
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/settings" }));
vi.mock("@/hooks/useUser", () => ({ useUser: () => ({ data: undefined }) }));
vi.mock("@/hooks/useOpenCaseCount", () => ({ useOpenCaseCount: () => null }));
vi.mock("@/components/identity/Avatar", () => ({ Avatar: () => null }));

const { MainOffcanvas } = await import("@/components/layout/offcanvas/MainOffcanvas");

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
  endSession.mockReset().mockResolvedValue({ signedOut: true });
});
afterEach(cleanup);

/** The menu stays mounted when it closes, as in the header. */
function Header() {
  const [open, setOpen] = useState(true);
  return (
    <>
      <p>{open ? "menu open" : "menu closed"}</p>
      <MainOffcanvas open={open} onClose={() => setOpen(false)} />
    </>
  );
}

const question = () => screen.findByRole("dialog", { name: "Sign out" });

it("asks first: the menu closes, the question opens, nobody is signed out", async () => {
  render(<Header />);
  fireEvent.click(screen.getByRole("button", { name: /sign out/i }));
  const dialog = await question();
  expect(dialog).toHaveTextContent("Are you sure you want to sign out?");
  expect(screen.getByText("menu closed")).toBeInTheDocument();
  expect(endSession).not.toHaveBeenCalled();

  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByText(/are you sure/i)).toBeNull());
  expect(endSession).not.toHaveBeenCalled();
});

it("signs out once the member says yes", async () => {
  render(<Header />);
  fireEvent.click(screen.getByRole("button", { name: /sign out/i }));
  fireEvent.click(within(await question()).getByRole("button", { name: "Sign out" }));
  await waitFor(() => expect(endSession).toHaveBeenCalledTimes(1));
  expect(endSession).toHaveBeenCalledWith("user");
});
