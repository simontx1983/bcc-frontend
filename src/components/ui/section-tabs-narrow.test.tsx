/**
 * SectionTabs on a narrow screen (follow-up to #537's review).
 *
 * Communities' four tabs were wider than a 360-375px phone. The strip
 * scrolls with its scrollbar hidden, so the end of DELEGATORS was cut off
 * with no cue. Now:
 * - below `sm` a tab takes 12px side padding (`max-sm:px-3`) instead of the
 *   16px `.bcc-tab` rule, which still applies from `sm` up;
 * - the active tab is scrolled into view inside the strip, and only the
 *   strip scrolls, never the page.
 *
 * jsdom does no layout, so the boxes are stubbed.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { cleanup, render, screen } from "@testing-library/react";
import type { Route } from "next";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/communities" }));

const { SectionTabs } = await import("@/components/ui/SectionTabs");

const TABS = [
  { label: "All", href: "/communities" as Route },
  { label: "Halls", href: "/communities?tab=halls" as Route },
  { label: "Gated NFTs", href: "/communities?tab=gated" as Route },
  { label: "Delegators", href: "/communities?tab=delegators" as Route },
];

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Give the strip and the active tab boxes (left / right, in px). */
function boxes(strip: [number, number], active: [number, number]) {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const [left, right] =
      this.getAttribute("aria-current") === "page" ? active : this.parentElement?.tagName === "NAV" ? strip : [0, 0];
    return { left, right, top: 0, bottom: 44, width: right - left, height: 44, x: left, y: 0, toJSON: () => ({}) } as DOMRect;
  });
}

const stripOf = () => screen.getByRole("navigation", { name: "Communities sections" }).firstElementChild as HTMLElement;

describe("narrow screens", () => {
  it("tabs take 12px side padding below sm; the 16px .bcc-tab rule still applies from sm up", () => {
    render(<SectionTabs label="Communities sections" tabs={TABS} current={TABS[0]!.href} />);
    for (const link of screen.getAllByRole("link")) {
      // A 44px target both ways: at 12px padding a short label ("ALL") was
      // 43.9px wide, and the tap-target scans check height only.
      expect(link.className.split(" ")).toEqual(
        expect.arrayContaining(["bcc-tab", "max-sm:px-3", "min-h-[44px]", "min-w-[44px]"]),
      );
      expect(link.className).not.toMatch(/(?:^|\s)px-/);
    }
    const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf-8");
    expect(css).toMatch(/\.bcc-tab \{[^}]*padding: 12px 16px;/);
  });

  it("scrolls an active tab cut off on the right into view, by exactly the overflow", () => {
    boxes([16, 344], [300, 372]);
    render(<SectionTabs label="Communities sections" tabs={TABS} current={TABS[3]!.href} />);
    expect(stripOf().scrollLeft).toBe(28);
  });

  it("scrolls back to an active tab cut off on the left", () => {
    boxes([16, 344], [0, 60]);
    const { rerender } = render(<SectionTabs label="Communities sections" tabs={TABS} current={TABS[3]!.href} />);
    stripOf().scrollLeft = 40;
    rerender(<SectionTabs label="Communities sections" tabs={TABS} current={TABS[0]!.href} />);
    expect(stripOf().scrollLeft).toBe(24);
  });

  it("leaves the strip alone when the active tab is already in view", () => {
    boxes([16, 344], [100, 180]);
    render(<SectionTabs label="Communities sections" tabs={TABS} current={TABS[1]!.href} />);
    expect(stripOf().scrollLeft).toBe(0);
  });

  it("scrolls before paint (a layout effect), so a phone never shows the cut-off tab first", () => {
    // jsdom runs layout and passive effects alike inside render's act(), so
    // the timing is pinned on the source.
    // The logic is shared with the phone chip rows (useScrollActiveIntoView).
    const tabs = readFileSync(resolve(process.cwd(), "src/components/ui/SectionTabs.tsx"), "utf-8");
    expect(tabs).toMatch(/useScrollActiveIntoView\(stripRef, activeHref\);/);
    const hook = readFileSync(resolve(process.cwd(), "src/hooks/useScrollActiveIntoView.ts"), "utf-8");
    expect(hook).toMatch(/useLayoutEffect\(\(\) => \{\s+const strip = stripRef\.current;/);
  });

  it("never scrolls the page itself", () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const intoView = vi.fn();
    Element.prototype.scrollIntoView = intoView;
    boxes([16, 344], [300, 372]);
    render(<SectionTabs label="Communities sections" tabs={TABS} current={TABS[3]!.href} />);
    expect(scrollTo).not.toHaveBeenCalled();
    expect(intoView).not.toHaveBeenCalled();
  });
});
