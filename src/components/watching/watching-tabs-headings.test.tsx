import { cleanup, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ params: new URLSearchParams(), failed: false }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/watching",
  useSearchParams: () => state.params,
  useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock("@/hooks/useWatching", () => ({ useWatching: () => ({ data: undefined }) }));
vi.mock("@/hooks/useUserActivity", () => ({ useUserFollowers: () => ({ data: undefined }) }));
vi.mock("@/components/ui/TabRail", () => ({ TabRail: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("./WatchingCardsPanel", () => ({
  WATCHING_PAGE_SIZE: 12,
  WatchingCardsPanel: () => state.failed ? <p role="alert">Unavailable</p> : <h3>Example card</h3>,
}));
vi.mock("./WatchersPanel", () => ({
  WatchersPanel: () => state.failed ? <p role="alert">Unavailable</p> : <h3>Example card</h3>,
}));

import { WatchingTabs } from "./WatchingTabs";

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); state.failed = false; });

it.each([["watching", "Watching"], ["watchers", "Watchers"]])("%s has a section heading before cards and during failures", (tab, label) => {
  state.params = new URLSearchParams(`tab=${tab}`);
  const view = render(<WatchingTabs handle="example" />);
  const panel = screen.getByRole("tabpanel", { name: label });
  expect(within(panel).getAllByRole("heading").map((element) => element.tagName)).toEqual(["H2", "H3"]);
  expect(within(panel).getByRole("heading", { level: 2, name: label })).toBeInTheDocument();
  state.failed = true;
  view.rerender(<WatchingTabs handle="example" />);
  expect(within(screen.getByRole("tabpanel", { name: label })).getByRole("heading", { level: 2, name: label })).toBeInTheDocument();
  expect(screen.getByRole("alert")).toBeInTheDocument();
});
