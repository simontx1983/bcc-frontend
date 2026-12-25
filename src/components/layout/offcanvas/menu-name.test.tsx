/** The phone menu's head: the member's own name, never a made-up one. */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  session: null as { user: { handle: string; name?: string } } | null,
  profile: undefined as { display_name: string } | undefined,
  useUser: vi.fn(),
}));
vi.mock("@/hooks/useValidatorTeamsEntry", () => ({ useValidatorTeamsEntry: () => false }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: state.session, status: state.session ? "authenticated" : "unauthenticated" }),
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/settings" }));
vi.mock("@/hooks/useUser", () => ({ useUser: state.useUser }));
vi.mock("@/hooks/useOpenCaseCount", () => ({ useOpenCaseCount: () => null }));
vi.mock("@/lib/auth/session-boundary", () => ({ endSession: vi.fn() }));
vi.mock("@/components/identity/Avatar", () => ({ Avatar: () => null }));

const { MainOffcanvas } = await import("@/components/layout/offcanvas/MainOffcanvas");

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
beforeEach(() => {
  state.session = { user: { handle: "ada" } };
  state.profile = undefined;
  state.useUser.mockReset().mockImplementation(() => ({ data: state.profile }));
});
afterEach(cleanup);

const head = () => {
  const { container } = render(<MainOffcanvas open onClose={() => {}} />);
  return container.querySelector(".bcc-offcanvas-identity-info")!;
};
const lines = () => Array.from(head().children).map((line) => line.textContent);

it("shows the member's name over the @handle, from the one profile read the menu already makes", () => {
  state.profile = { display_name: "Ada Lovelace" };
  expect(lines()).toEqual(["Ada Lovelace", "@ada"]);
  expect(new Set(state.useUser.mock.calls.map(([handle]) => handle))).toEqual(new Set(["ada"]));
});

it("prefers the profile's name to the one from the sign-in", () => {
  state.session = { user: { handle: "ada", name: "Old name" } };
  expect(lines()).toEqual(["Old name", "@ada"]);
  cleanup();
  state.profile = { display_name: "Ada Lovelace" };
  expect(lines()).toEqual(["Ada Lovelace", "@ada"]);
});

it.each([["not read yet", undefined], ["empty", { display_name: "" }], ["only spaces", { display_name: "  " }]])(
  "shows the @handle once while the name is %s",
  (_name, profile) => {
    state.profile = profile;
    expect(lines()).toEqual(["@ada"]);
    expect(screen.queryByText("Display Name")).toBeNull();
  },
);

it("still invites a signed-out visitor", () => {
  state.session = null;
  expect(lines()).toEqual(["Join the Floor", "@pickahandle"]);
});
