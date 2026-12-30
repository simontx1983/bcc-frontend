/**
 * What gets keyboard focus is never left under a bar: the header, a phone's
 * bottom bar, or the feed's own sticky tabs.
 *
 * jsdom has no layout, so this holds the rule and the marks it depends on;
 * the positions themselves were measured in a browser.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { cssRules } from "@/app/css-rules.testing";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8").replace(/\r\n/g, "\n");
const RULES = cssRules(read("src/app/globals.css"));
/** `:where(...)` weighs nothing, so a `scroll-mt-*` on the same element still wins. */
const SELECTOR = ":where(.bcc-col-center) :focus-visible";

const value = (body: string, property: string) =>
  new RegExp(`(?:^|[;\\s])${property}:\\s*([^;]+);`).exec(body)?.[1];

describe("a focused element stops clear of the bars", () => {
  const ours = RULES.filter((r) => r.selector === SELECTOR);
  const everywhere = ours.filter((r) => r.media === null);
  const phone = ours.filter((r) => r.media !== null);

  it("below the header, and below a sticky bar that hangs under it", () => {
    expect(everywhere).toHaveLength(1);
    expect(value(everywhere[0]!.body, "scroll-margin-top")).toBe(
      "calc(var(--bcc-header-h) + var(--bcc-sticky-bar-h, 0px) + 8px)",
    );
  });

  it("above the phone's bottom bar, exactly where that bar is shown", () => {
    expect(phone).toHaveLength(1);
    expect(value(phone[0]!.body, "scroll-margin-bottom")).toBe("calc(var(--bcc-mobile-nav-total-h) + 8px)");
    const room = RULES.find(
      (r) => r.selector === ".bcc-col-center" && r.body.includes("padding-bottom: var(--bcc-mobile-nav-total-h)"),
    );
    expect(room?.media).toBeTruthy();
    expect(phone[0]!.media).toBe(room!.media);
    // The phone's rule weighs the same, so it has to come later.
    expect(phone[0]!.index).toBeGreaterThan(everywhere[0]!.index);
  });

  it("sits in the base layer, so an element's own scroll margin wins", () => {
    for (const rule of ours) expect(rule.layer).toBe("base");
  });

  it("the column itself has no scroll padding: that would move every anchor too", () => {
    for (const rule of RULES.filter((r) => /\.bcc-col-center\b/.test(r.selector))) {
      expect(rule.body).not.toMatch(/scroll-padding/);
    }
  });
});

describe("the bars that stick under the header", () => {
  it("the feed's tabs are marked, and what follows them leaves room for their height", () => {
    const tabs = read("src/components/feed/FeedTabs.tsx");
    expect(tabs).toMatch(/className="bcc-sticky-under-header sticky [^"]*" style=\{\{ top: "var\(--bcc-header-h\)" \}\}/);
    const room = RULES.find((r) => r.selector === ".bcc-sticky-under-header ~ *");
    const px = Number(/--bcc-sticky-bar-h:\s*(\d+)px/.exec(room?.body ?? "")?.[1]);
    // One row of tabs: 44 px, the pill's padding on both sides, its border.
    expect(tabs).toContain("flex min-h-[44px] flex-1");
    expect(tabs).toMatch(/className="relative flex flex-wrap items-stretch gap-0\.5 rounded-full p-1"/);
    expect(px).toBeGreaterThanOrEqual(44 + 2 * 4 + 2);
  });

  it("the validator list's filter line is marked too, stays one line, and its room is enough", () => {
    const page = read("src/app/(main)/(app)/explore/ValidatorDirectoryPage.tsx");
    expect(page).toMatch(/<div className="bcc-sticky-under-header sticky top-\[var\(--bcc-header-h\)\] [^"]*\bborder-y\b/);
    expect(page).toMatch(/<ActiveFiltersStrip [^>]*\/>\s*(?:\{\/\*[\s\S]*?\*\/\}\s*)?<div /);
    // CLEAR ALL is its tallest part (44), the line's own `py-2`, and two borders.
    expect(page).toContain('gap-3 px-4 py-2 sm:px-7">');
    expect(page).toContain("min-h-[44px] shrink-0 text-bcc-text-safety");
    const room = RULES.find((r) => r.selector === ".bcc-sticky-under-header ~ *");
    const px = Number(/--bcc-sticky-bar-h:\s*(\d+)px/.exec(room?.body ?? "")?.[1]);
    expect(px).toBeGreaterThanOrEqual(44 + 2 * 8 + 2);
  });

  it("the feed is the tabs' next neighbour, which is how it gets that room", () => {
    expect(read("src/components/feed/FeedView.tsx")).toMatch(/<FeedTabs [^>]*\/>\s*<AuthedFeed /);
  });
});
