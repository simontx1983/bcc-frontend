/**
 * The "You already qualify" window goes before an explainer, and its code is
 * loaded after the page. The app has to say so from the start, or the
 * explainer begins in between.
 */

import { cleanup, render, screen } from "@testing-library/react";
import type { Session } from "next-auth";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  useSelectedLayoutSegment: () => null,
}));
// Code that never arrives: what stays is the place it is loaded for.
vi.mock("next/dynamic", () => ({
  default: (_load: unknown, options: { loading?: React.ComponentType }) => options.loading ?? (() => null),
}));
vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}")));

const { Providers } = await import("@/app/providers");
const { useArrivalWindow } = await import("@/lib/arrival-window");
const { __resetViewerScopePurgeForTests, useViewerScope } = await import("@/hooks/useViewerScope");

const Probe = () => <p>{useArrivalWindow()}</p>;

afterEach(cleanup);

describe("the page kept for a sign-up", () => {
  const KEY = "bcc:signup-return-to";
  const member = { user: { id: "4242", handle: "jo-welds" }, expires: "2099-01-01T00:00:00.000Z" } as unknown as Session;
  const Scoped = () => <p>{useViewerScope()}</p>;

  /** Both copies, then a page load: every provider, and a component that asks whose storage it is. */
  function load(left: number, session: Session | null) {
    __resetViewerScopePurgeForTests();
    const kept = JSON.stringify({ path: "/v/atlas", until: Date.now() + left, owner: "x" });
    window.localStorage.setItem(KEY, kept);
    window.sessionStorage.setItem(KEY, kept);
    window.localStorage.setItem("bcc-tour-seen", "[]");
    render(<Providers session={session}><Scoped /></Providers>);
    // The clean-up of old keys did run.
    expect(window.localStorage.getItem("bcc-tour-seen")).toBeNull();
    return [window.localStorage.getItem(KEY), window.sessionStorage.getItem(KEY)].map((copy) => copy !== null);
  }

  // The link in the email opens a new tab, and Google sends the visitor back: both load a page signed out.
  it("stays on a page load by a visitor", () => expect(load(60_000, null)).toEqual([true, true]));
  it("goes on a page load once its day is over", () => expect(load(-1, null)).toEqual([false, false]));
  it("goes on a page load by a member", () => expect(load(60_000, member)).toEqual([false, false]));
});

it("says that the window may still come while its code is loading", () => {
  render(<Providers session={null}><Probe /></Providers>);
  expect(screen.getByText("asking")).toBeInTheDocument();
});
