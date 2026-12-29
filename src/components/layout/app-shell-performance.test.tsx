import { act, cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ reduced: false, rail: vi.fn() }));
vi.mock("./LeftSidebar", () => ({
  LeftSidebar: ({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) => (
    <button onClick={onToggle}>{collapsed ? "sidebar closed" : "sidebar open"}</button>
  ),
}));
vi.mock("./RightRailOutlet", () => ({ RightRailOutlet: () => {
  state.rail();
  return <div data-testid="right-rail" />;
} }));
vi.mock("./RightRailContext", () => ({ RightRailProvider: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/components/tour/TourProvider", () => ({ TourProvider: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/hooks/useScrollRestoration", () => ({ useScrollRestoration: vi.fn() }));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => state.reduced }));

import { AppShell } from "./AppShell";
import { blockSiteData } from "@/test-support/blocked-storage";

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

describe("a browser that blocks site data", () => {
  it("shows the page, follows a resize and folds the sidebar", () => {
    width = 1440;
    vi.stubGlobal("innerWidth", 1440);
    blockSiteData();
    render(<AppShell>Content</AppShell>);
    expect(screen.getByText("Content")).toBeInTheDocument();
    act(() => { window.dispatchEvent(new Event("resize")); });
    const sidebar = screen.getByRole("button", { name: "sidebar open" });
    act(() => sidebar.click());
    expect(screen.getByRole("button", { name: "sidebar closed" })).toBeInTheDocument();
  });
});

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

  it("keeps the glow in a layer that cuts it off, and leaves the scroll container alone", () => {
    render(<AppShell>Content</AppShell>);
    const main = screen.getByRole("main");
    const layer = main.querySelector<HTMLElement>(":scope > [aria-hidden]")!;
    const glow = layer.firstElementChild as HTMLElement;
    expect(glow.style.width).toBe("600px");
    expect(main.querySelectorAll(":scope > div")).toHaveLength(2);
    expect(layer.style).toMatchObject({
      overflow: "clip", position: "absolute", left: "0px", right: "0px", height: "100%",
      // `.bcc-col-center > div` caps, centres and pads the content; not this layer.
      maxWidth: "none", margin: "0px", padding: "0px", pointerEvents: "none",
    });
    // An overflow of its own on <main> would break the sticky headers inside it.
    expect(main.style.overflow).toBe("");
  });

  it("sizes the layer by the content, also when the content changes while the pointer rests", () => {
    let resized: (() => void) | undefined;
    const observed: Element[] = [];
    const disconnect = vi.fn();
    vi.stubGlobal("ResizeObserver", class {
      constructor(callback: () => void) { resized = callback; }
      observe(element: Element) { observed.push(element); }
      disconnect = disconnect;
    });
    const { unmount } = render(<AppShell>Content</AppShell>);
    const main = screen.getByRole("main");
    const [layer, content] = main.querySelectorAll<HTMLElement>(":scope > div");
    expect(observed).toEqual([content]);
    const contentHeight = vi.spyOn(content!, "offsetHeight", "get").mockReturnValue(4000);
    const height = vi.spyOn(layer!.style, "height", "set");
    resized?.();
    expect(height).toHaveBeenLastCalledWith("max(100%, min(100% + 300px, 4000px))");

    main.dispatchEvent(new MouseEvent("mousemove", { clientX: 5, clientY: 5 }));
    paint?.(0);
    contentHeight.mockReturnValue(200);
    resized?.();
    expect(height).toHaveBeenLastCalledWith("max(100%, min(100% + 300px, 200px))");

    unmount();
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(height).toHaveBeenLastCalledWith("100%");
  });
});
