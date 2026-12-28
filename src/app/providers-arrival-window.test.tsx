/**
 * The "You already qualify" window goes before an explainer, and its code is
 * loaded after the page. The app has to say so from the start, or the
 * explainer begins in between.
 */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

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

const Probe = () => <p>{useArrivalWindow()}</p>;

afterEach(cleanup);

it("a page kept for a sign-up is removed on a page load once its day is over", () => {
  const over = JSON.stringify({ path: "/v/atlas", until: Date.now() - 1, owner: "x" });
  window.localStorage.setItem("bcc:signup-return-to", over);
  render(<Providers session={null}><Probe /></Providers>);
  expect(window.localStorage.getItem("bcc:signup-return-to")).toBeNull();
});

it("says that the window may still come while its code is loading", () => {
  render(<Providers session={null}><Probe /></Providers>);
  expect(screen.getByText("asking")).toBeInTheDocument();
});
