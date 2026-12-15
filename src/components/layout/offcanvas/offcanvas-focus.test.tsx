/**
 * The mobile menu behaves like a dialog (UI audit B-04).
 *
 * Before: the closed panel was only slid off-screen with
 * `pointer-events:none` and `aria-hidden`, so its links and buttons stayed
 * in the Tab order (axe `aria-hidden-focus` on every app page; a desktop
 * Tab walk reached its Theme settings, Sign Up and Sign In). Opening it
 * left focus on the Menu button, Escape did nothing, and the button had no
 * `aria-expanded`. The collapsed theme drawer inside it also kept its
 * buttons tabbable.
 *
 * Now: closed means `inert`; opening moves focus in and keeps Tab inside;
 * Escape closes and returns focus to the Menu button; the button says
 * whether the menu is open and which panel it controls; the collapsed
 * theme drawer is `inert` and the Tab trap skips it.
 */

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createRef, useRef } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ data: null as { user?: { handle?: string } } | null }));
vi.mock("@/hooks/useValidatorTeamsEntry", () => ({ useValidatorTeamsEntry: () => false }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: session.data, status: session.data ? "authenticated" : "unauthenticated" }),
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/explore" }));
vi.mock("@/hooks/useUser", () => ({ useUser: () => ({ data: undefined }) }));
vi.mock("@/hooks/useOpenCaseCount", () => ({ useOpenCaseCount: () => null }));
vi.mock("@/lib/auth/session-boundary", () => ({ endSession: vi.fn() }));
vi.mock("@/components/identity/Avatar", () => ({ Avatar: () => null }));
vi.mock("@/components/composer/NewPostTrigger", () => ({ NewPostTrigger: () => null }));

const { MainOffcanvas } = await import("@/components/layout/offcanvas/MainOffcanvas");
const { MobileShell } = await import("@/components/layout/MobileShell");
const { MAIN_OFFCANVAS_ID, getOffcanvasModal, getOffcanvasOpen, setOffcanvasOpen } = await import(
  "@/lib/offcanvas-store"
);
const { tourRegistry } = await import("@/lib/tour/registry");
const { useModalDismiss } = await import("@/hooks/useModalDismiss");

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
  session.data = null;
  act(() => setOffcanvasOpen(false));
});
afterEach(cleanup);

/** By id: a `hidden: true` role query clones hidden buttons, and jsdom
 * throws on their inline `background` shorthand. */
const panel = () => {
  const el = document.getElementById(MAIN_OFFCANVAS_ID);
  if (el === null) throw new Error("menu panel not rendered");
  return el;
};

describe("closed", () => {
  it("is inert, so nothing inside it is in the Tab order", () => {
    render(<MainOffcanvas open={false} onClose={() => {}} />);
    expect(panel()).toHaveAttribute("inert");
    expect(panel()).toHaveAttribute("aria-hidden", "true");
    expect(panel()).toHaveAttribute("role", "dialog");
    expect(panel()).toHaveAttribute("aria-label", "Main menu");
  });
});

describe("open", () => {
  function openWithTrigger() {
    const anchorRef = createRef<HTMLButtonElement>();
    const onClose = vi.fn();
    const view = render(
      <>
        <button ref={anchorRef}>Menu</button>
        <MainOffcanvas open onClose={onClose} anchorRef={anchorRef} />
      </>,
    );
    return { view, anchorRef, onClose };
  }

  it("is not inert, and focus moves into it", () => {
    openWithTrigger();
    expect(panel()).not.toHaveAttribute("inert");
    expect(panel().contains(document.activeElement)).toBe(true);
  });

  it("Escape closes it and returns focus to the trigger", () => {
    const { anchorRef, onClose } = openWithTrigger();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(anchorRef.current);
  });

  it("Tab stays inside, and skips the collapsed theme drawer", () => {
    openWithTrigger();
    const drawer = document.getElementById("bcc-offcanvas-theme-drawer");
    expect(drawer).toHaveAttribute("inert");
    const day = Array.from((drawer as HTMLElement).querySelectorAll("button")).find((b) => /day/i.test(b.textContent ?? ""));
    expect(day).toBeDefined();

    const first = document.activeElement as HTMLElement;
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    const last = document.activeElement as HTMLElement;
    expect(panel().contains(last)).toBe(true);
    expect(last).not.toBe(first);
    expect(drawer?.contains(last)).toBe(false);

    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(first);
    expect(day).not.toBe(document.activeElement);
  });

  it("opening the theme drawer takes it out of inert, and its button says so", () => {
    openWithTrigger();
    const palette = screen.getByRole("button", { name: "Theme settings" });
    expect(palette).toHaveAttribute("aria-controls", "bcc-offcanvas-theme-drawer");
    fireEvent.click(palette);
    expect(palette).toHaveAttribute("aria-expanded", "true");
    expect(document.getElementById("bcc-offcanvas-theme-drawer")).not.toHaveAttribute("inert");
  });
});

describe("the Menu button in the phone bar", () => {
  it("says what it controls and whether it's open, and gets focus back on Escape", () => {
    render(<MobileShell />);
    const button = screen.getByRole("button", { name: "Open menu" });
    expect(button).toHaveAttribute("aria-controls", MAIN_OFFCANVAS_ID);
    expect(button).toHaveAttribute("aria-haspopup", "dialog");
    expect(button).toHaveAttribute("aria-expanded", "false");

    button.focus();
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(panel()).not.toHaveAttribute("inert");
    expect(panel().contains(document.activeElement)).toBe(true);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(panel()).toHaveAttribute("inert");
    expect(document.activeElement).toBe(button);
  });
});

describe("useModalDismiss skips inert controls", () => {
  function Panel() {
    const panelRef = useRef<HTMLDivElement>(null);
    const anchorRef = useRef<HTMLButtonElement>(null);
    useModalDismiss(panelRef, anchorRef, () => {});
    return (
      <>
        <button ref={anchorRef}>trigger</button>
        <div ref={panelRef}>
          <div inert>
            <button>collapsed first</button>
          </div>
          <button>only live control</button>
          <div inert>
            <button>collapsed last</button>
          </div>
        </div>
      </>
    );
  }

  it("never makes an inert control the first stop or a Tab-trap end", () => {
    render(<Panel />);
    const live = screen.getByText("only live control");
    expect(document.activeElement).toBe(live);
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(live);
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(live);
  });
});

describe("opened by the tour (the phone step that points into the menu)", () => {
  function renderWithTourCard() {
    render(
      <>
        <div role="dialog" aria-label="Tour">
          <p>Your watchlist lives here.</p>
          <button>Next</button>
        </div>
        <MobileShell />
      </>,
    );
    const next = screen.getByRole("button", { name: "Next" });
    next.focus();
    return next;
  }

  it("the tour's step opens the menu without making it modal", () => {
    const step = Object.values(tourRegistry)
      .flatMap((tour) => tour.steps)
      .find((s) => s.target === '[data-bcc-tour="nav.watching"]');
    expect(step?.beforeEnter).toBeDefined();
    const width = window.innerWidth;
    Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: 390 });
    try {
      act(() => step?.beforeEnter?.());
    } finally {
      Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: width });
    }
    expect(getOffcanvasOpen()).toBe(true);
    expect(getOffcanvasModal()).toBe(false);
  });

  it("focus stays in the tour card, and neither a tap on the card nor Escape closes the menu", () => {
    const next = renderWithTourCard();
    act(() => setOffcanvasOpen(true, { modal: false }));
    expect(panel()).not.toHaveAttribute("inert");
    expect(panel()).not.toHaveAttribute("aria-modal");
    expect(document.activeElement).toBe(next);

    fireEvent.mouseDown(screen.getByText("Your watchlist lives here."));
    fireEvent.keyDown(document, { key: "Tab" });
    fireEvent.keyDown(document, { key: "Escape" });
    expect(getOffcanvasOpen()).toBe(true);
    expect(document.activeElement).toBe(next);
  });

  it("once the tour closes it, the viewer's next open is modal again", () => {
    render(<MobileShell />);
    act(() => setOffcanvasOpen(true, { modal: false }));
    act(() => setOffcanvasOpen(false));
    expect(getOffcanvasModal()).toBe(true);

    const button = screen.getByRole("button", { name: "Open menu" });
    button.focus();
    fireEvent.click(button);
    expect(panel()).toHaveAttribute("aria-modal", "true");
    expect(panel().contains(document.activeElement)).toBe(true);
  });
});
