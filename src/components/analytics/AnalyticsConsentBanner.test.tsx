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
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { AnalyticsConsentBanner } from "@/components/analytics/AnalyticsConsentBanner";
import { AnalyticsConsentControl } from "@/components/analytics/AnalyticsConsentControl";

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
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
        "site is used? This uses PostHog. Page addresses are sent without query strings, and nothing is " +
        "recorded unless you allow it. You can change this later on the Privacy page.",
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

describe("AnalyticsConsentControl", () => {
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
