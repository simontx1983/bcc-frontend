import { act, cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ reduced: false, rail: vi.fn() }));
vi.mock("./LeftSidebar", () => ({ LeftSidebar: () => <div /> }));
vi.mock("./RightRailOutlet", () => ({ RightRailOutlet: () => {
  state.rail();
  return <div data-testid="right-rail" />;
} }));
vi.mock("./RightRailContext", () => ({ RightRailProvider: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/components/tour/TourProvider", () => ({ TourProvider: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/hooks/useScrollRestoration", () => ({ useScrollRestoration: vi.fn() }));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => state.reduced }));

import { AppShell } from "./AppShell";

let width = 375;
const changes = new Set<() => void>();
let paint: FrameRequestCallback | undefined;

beforeEach(() => {
  width = 375;
  state.reduced = false;
  state.rail.mockClear();
  changes.clear();
  paint = undefined;
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() { return query.includes("reduced-motion") ? state.reduced : width >= 1280; },
    addEventListener: (_: string, listener: () => void) => changes.add(listener),
    removeEventListener: (_: string, listener: () => void) => changes.delete(listener),
  }));
  vi.stubGlobal("requestAnimationFrame", vi.fn((callback: FrameRequestCallback) => { paint = callback; return 1; }));
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("shell work follows the visible layout", () => {
  it("does not mount the hidden rail on the server or a phone, and follows desktop resize", async () => {
    expect(renderToString(<AppShell>Content</AppShell>)).not.toContain("right-rail");
    render(<AppShell>Content</AppShell>);
    expect(state.rail).not.toHaveBeenCalled();
    act(() => { width = 1280; changes.forEach((listener) => listener()); });
    expect(await screen.findByTestId("right-rail")).toBeInTheDocument();
    act(() => { width = 1279; changes.forEach((listener) => listener()); });
    expect(screen.queryByTestId("right-rail")).toBeNull();
    act(() => { width = 1440; changes.forEach((listener) => listener()); });
    expect(await screen.findByTestId("right-rail")).toBeInTheDocument();
  });

  it("coalesces pointer movement into one geometry read per frame", () => {
    render(<AppShell>Content</AppShell>);
    const main = screen.getByRole("main");
    const geometry = vi.spyOn(main, "getBoundingClientRect");
    for (let i = 0; i < 3; i++) main.dispatchEvent(new MouseEvent("mousemove", { clientX: i, clientY: i }));
    expect(geometry).not.toHaveBeenCalled();
    paint?.(0);
    expect(geometry).toHaveBeenCalledTimes(1);
  });

  it("does not schedule the cursor effect for reduced motion", () => {
    state.reduced = true;
    render(<AppShell>Content</AppShell>);
    screen.getByRole("main").dispatchEvent(new MouseEvent("mousemove"));
    expect(requestAnimationFrame).not.toHaveBeenCalled();
  });
});
