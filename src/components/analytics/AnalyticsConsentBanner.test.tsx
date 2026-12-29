import { existsSync } from "node:fs";

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sdk = vi.hoisted(() => {
  // The wrapper reads these at module load.
  process.env["NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN"] = "phc_test";
  process.env["NEXT_PUBLIC_POSTHOG_HOST"] = "https://ph.example";
  return {
    init: vi.fn(),
    capture: vi.fn(),
    captureException: vi.fn(),
    identify: vi.fn(),
    register: vi.fn(),
    reset: vi.fn(),
    opt_in_capturing: vi.fn(),
    opt_out_capturing: vi.fn(),
  };
});

vi.mock("posthog-js", () => ({ default: sdk }));
const route = vi.hoisted(() => ({ pathname: "/", segment: "(main)" as string | null }));
vi.mock("next/navigation", () => ({
  usePathname: () => route.pathname,
  useSelectedLayoutSegment: () => route.segment,
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { AnalyticsConsentBanner } from "@/components/analytics/AnalyticsConsentBanner";
import { AnalyticsConsentControl } from "@/components/analytics/AnalyticsConsentControl";

/** The screen: which of the component's two media queries match. */
function screenIs(kind: "computer" | "phone" | "phone sideways"): void {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches:
      (kind === "phone" && query === "(max-width: 599px)") ||
      (kind === "phone sideways" && query === "(max-height: 480px) and (pointer: coarse)"),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

/** Scroll an inner scroller, as the app's shell does; scroll doesn't bubble. */
function scrollTo(scroller: Element, top: number, left = 0): void {
  scroller.scrollTop = top;
  scroller.scrollLeft = left;
  fireEvent.scroll(scroller);
}

const question = () => screen.queryByRole("region", { name: "Analytics" });

beforeEach(() => {
  window.localStorage.clear();
  route.pathname = "/";
  route.segment = "(main)";
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.scrollTop = 0;
});

describe("AnalyticsConsentBanner", () => {
  it("asks once, and Allow records consent and hides the banner", () => {
    render(<AnalyticsConsentBanner />);
    expect(screen.getByRole("region", { name: "Analytics" })).toBeInTheDocument();
    // F-514: in the shared bottom slot, stacked with the other notices.
    expect(screen.getByRole("region", { name: "Analytics" }).closest("#bcc-bottom-slot")).not.toBeNull();

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Allow" }));
    });

    expect(window.localStorage.getItem("bcc-analytics-consent")).toBe("granted");
    expect(screen.queryByRole("region", { name: "Analytics" })).toBeNull();
  });

  it("Decline records the choice without starting the SDK", () => {
    sdk.init.mockClear();
    render(<AnalyticsConsentBanner />);
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Decline" }));
    });
    expect(window.localStorage.getItem("bcc-analytics-consent")).toBe("denied");
    expect(sdk.init).not.toHaveBeenCalled();
    expect(screen.queryByRole("region", { name: "Analytics" })).toBeNull();
  });

  // UI audit A16 made the card compact. It is a privacy surface: its words,
  // its link and the two answers' equal weight must not move with the layout.
  it("keeps its exact wording, and the two answers carry the same weight", () => {
    render(<AnalyticsConsentBanner />);
    const region = screen.getByRole("region", { name: "Analytics" });
    expect(region.querySelector("p")?.textContent?.replace(/\s+/g, " ").trim()).toBe(
      "May we record which pages you open and a few actions, such as publishing a post, to see how the " +
        "site is used? This uses PostHog. Page addresses are sent without query strings, and PostHog " +
        "records nothing unless you allow it. You can change this later on the Privacy page.",
    );
    expect(screen.getByRole("link", { name: "Privacy page" })).toHaveAttribute("href", "/privacy");
    const allow = screen.getByRole("button", { name: "Allow" });
    const decline = screen.getByRole("button", { name: "Decline" });
    expect(allow.className).toBe(decline.className);
    expect(allow.className).toMatch(/min-h-\[44px\]/);
    // Question first, then the answers, for reading and Tab order.
    expect(region.querySelector("p")!.compareDocumentPosition(allow) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  // BottomSlot centres on the PAGE, not the app shell's centre column, so a
  // wide bar covered the sidebars (960px: 20/40px at 1440, 100/120px at
  // 1280). One row only from xl, and never wider than 720px, which fits the
  // centre column at every xl width with both sidebars.
  it("goes to one row only from xl, capped at 720px, so it stays clear of the sidebars", () => {
    render(<AnalyticsConsentBanner />);
    const cls = screen.getByRole("region", { name: "Analytics" }).className;
    expect(cls).toContain("xl:w-[min(720px,calc(100vw-3rem))]");
    expect(cls).toContain("xl:flex-row");
    expect(cls).not.toMatch(/(?:^|\s)(?:sm|md|lg):(?:flex-row|w-\[)/);
    expect(cls).toContain("w-[min(460px,calc(100vw-2rem))]");
  });

  it("stays hidden once a choice exists", () => {
    window.localStorage.setItem("bcc-analytics-consent", "denied");
    render(<AnalyticsConsentBanner />);
    expect(screen.queryByRole("region", { name: "Analytics" })).toBeNull();
  });
});

describe("AnalyticsConsentBanner on a phone", () => {
  function page() {
    return (
      <>
        <div data-testid="shell">page</div>
        <AnalyticsConsentBanner />
      </>
    );
  }
  const shell = () => screen.getByTestId("shell");

  // Sideways: one whole screen, so not over the main button as it comes up.
  it.each([
    { kind: "phone", enough: 120 },
    { kind: "phone sideways", enough: 375 },
  ] as const)(
    "$kind: asks only after the page was scrolled, and stays until answered",
    ({ kind, enough }) => {
      screenIs(kind);
      vi.stubGlobal("innerHeight", 375);
      sdk.init.mockClear();
      sdk.capture.mockClear();
      render(page());
      expect(question()).toBeNull();

      scrollTo(shell(), enough);
      expect(question()).toBeNull();
      scrollTo(shell(), enough + 1);
      expect(question()).not.toBeNull();

      scrollTo(shell(), 0);
      expect(question()).not.toBeNull();
      // Not asked, or asked and not answered: nothing chosen, nothing sent.
      expect(window.localStorage.getItem("bcc-analytics-consent")).toBeNull();
      expect(sdk.init).not.toHaveBeenCalled();
      expect(sdk.capture).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole("button", { name: "Decline" }));
      expect(window.localStorage.getItem("bcc-analytics-consent")).toBe("denied");
      expect(question()).toBeNull();
    },
  );

  it("counts the document's own scrolling too, but not a row moved sideways", () => {
    screenIs("phone");
    render(page());
    scrollTo(shell(), 0, 400);
    expect(question()).toBeNull();

    Object.defineProperty(document, "scrollingElement", {
      configurable: true,
      value: document.documentElement,
    });
    document.documentElement.scrollTop = 300;
    fireEvent.scroll(document);
    expect(question()).not.toBeNull();
    Reflect.deleteProperty(document, "scrollingElement");
  });

  it("starts anew on the next page", () => {
    screenIs("phone");
    const view = render(page());
    scrollTo(shell(), 300);
    expect(question()).not.toBeNull();

    route.pathname = "/communities";
    view.rerender(page());
    expect(question()).toBeNull();
    scrollTo(shell(), 300);
    expect(question()).not.toBeNull();
  });

  // Tapping a field scrolls the page for the keyboard.
  it.each(["phone", "phone sideways"] as const)(
    "%s: never asks on the sign-in and sign-up pages, and asks on the next page",
    (kind) => {
      screenIs(kind);
      route.pathname = "/signup";
      route.segment = "(auth)";
      const view = render(page());
      scrollTo(shell(), 900);
      expect(question()).toBeNull();

      route.pathname = "/";
      route.segment = "(main)";
      view.rerender(page());
      expect(question()).toBeNull();
      scrollTo(shell(), 900);
      expect(question()).not.toBeNull();
    },
  );

  it.each([
    { by: "sign in", pathname: "/login", segment: "(auth)" },
    { by: "a page that wasn't scrolled", pathname: "/communities", segment: "(main)" },
  ])("starts anew on a page the reader comes back to, by way of $by", ({ pathname, segment }) => {
    screenIs("phone");
    const view = render(page());
    scrollTo(shell(), 300);
    expect(question()).not.toBeNull();

    route.pathname = pathname;
    route.segment = segment;
    view.rerender(page());
    expect(question()).toBeNull();

    route.pathname = "/";
    route.segment = "(main)";
    view.rerender(page());
    expect(question()).toBeNull();
    scrollTo(shell(), 300);
    expect(question()).not.toBeNull();
  });

  // The rule above goes by the route group's name.
  it("those pages are in the (auth) route group", () => {
    for (const name of ["login", "signup"]) {
      expect(existsSync(`src/app/(auth)/${name}/page.tsx`)).toBe(true);
    }
  });

  it("a computer is asked at once, on the sign-in page too", () => {
    screenIs("computer");
    route.pathname = "/login";
    route.segment = "(auth)";
    render(page());
    expect(question()).not.toBeNull();
  });
});

describe("AnalyticsConsentControl", () => {
  it("works on a phone that never saw the question", () => {
    screenIs("phone");
    render(
      <>
        <AnalyticsConsentControl />
        <AnalyticsConsentBanner />
      </>,
    );
    expect(question()).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Allow analytics" }));
    expect(window.localStorage.getItem("bcc-analytics-consent")).toBe("granted");
    expect(screen.getByText("Analytics is on for this browser.")).toBeInTheDocument();
  });

  it("shows the current choice and lets it be changed", () => {
    window.localStorage.setItem("bcc-analytics-consent", "granted");
    render(<AnalyticsConsentControl />);
    expect(screen.getByText("Analytics is on for this browser.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Allow analytics" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Turn off analytics" }));
    });
    expect(window.localStorage.getItem("bcc-analytics-consent")).toBe("denied");
    expect(screen.getByText("Analytics is off for this browser.")).toBeInTheDocument();
  });
});
