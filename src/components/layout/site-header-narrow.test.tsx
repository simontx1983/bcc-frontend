/**
 * From 600 to 767px the header was wider than the screen: the brand, the
 * search box and the icons didn't fit, and the account button (or a guest's
 * Sign In) ran off the right edge. Below 768px the search box is now an
 * icon, as it already was below 600px.
 *
 * The stylesheet alone decides which icons show, so the two limits sit in
 * one file and the first paint is right, before any script runs. jsdom does no layout: this holds the
 * rules, the widths were measured in a browser.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { handle: "welder" } }, status: "authenticated" }),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
}));
vi.mock("next/dynamic", () => ({ default: () => () => null }));
vi.mock("next/image", () => ({ default: () => null }));
vi.mock("@/hooks/useNotifications", () => ({ useUnreadCount: () => ({ data: { unread_count: 0 } }) }));
vi.mock("@/hooks/useUnreadMessageCount", () => ({ useUnreadMessageCount: () => 0 }));
vi.mock("@/hooks/useOpenCaseCount", () => ({ useOpenCaseCount: () => null }));
vi.mock("@/hooks/useUser", () => ({ useUser: () => ({ data: undefined }) }));
vi.mock("@/components/identity/Avatar", () => ({ Avatar: () => null }));
vi.mock("@/components/messages/ConversationsPanel", () => ({ ConversationsPanel: () => null }));
vi.mock("@/components/notifications/NotificationsPanel", () => ({ NotificationsPanel: () => null }));
vi.mock("@/components/search/GlobalSearch", () => ({ GlobalSearch: () => null }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));

const { cssRules } = await import("@/app/css-rules.testing");
const { SRC_ROOT } = await import("@/app/source-tree.testing");
const { SiteHeader } = await import("@/components/layout/SiteHeader");

const RULES = cssRules(readFileSync(resolve(SRC_ROOT, "app/globals.css"), "utf8"));

/** The @media (null: none) of every rule for `selector` that sets `declaration`. */
const mediaOf = (selector: string, declaration: RegExp) =>
  RULES.filter((r) => r.selectors.includes(selector) && declaration.test(r.body)).map((r) => r.media);

beforeEach(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

describe("the header below 768px", () => {
  it("shows the search box or the search icon, never both and never neither", () => {
    expect(mediaOf(".bcc-search", /display:\s*none/)).toEqual(["(max-width: 767px)"]);
    expect(mediaOf(".bcc-header-search-icon-btn", /display:\s*none/)).toEqual(["(min-width: 768px)"]);
  });

  it("the rule that hides the icon comes after the one that shows every icon button", () => {
    const shows = RULES.find((r) => r.selectors.includes(".bcc-btn-icon") && /display:/.test(r.body));
    const hides = RULES.find((r) => r.selectors.includes(".bcc-header-search-icon-btn"));
    expect(shows?.layer).toBe("components");
    expect(hides?.layer).toBe("components");
    expect(hides?.index ?? 0).toBeGreaterThan(shows?.index ?? Infinity);
  });

  it("keeps no room for a search box that isn't there", () => {
    expect(mediaOf(".bcc-header", /grid-template-columns:\s*auto 1fr;/)).toEqual(["(max-width: 767px)"]);
    expect(mediaOf(".bcc-header", /grid-template-columns:\s*1fr min\(480px, 40vw\) 1fr;/)).toEqual([null]);
  });

  it("palette and settings go on a phone only, and only in this header", () => {
    // The landing page's own bar uses the palette class too, and keeps it.
    for (const icon of ["palette", "settings"]) {
      expect(mediaOf(`.bcc-header-actions .bcc-header-${icon}-btn`, /display:\s*none/)).toEqual(["(max-width: 599px)"]);
      expect(mediaOf(`.bcc-header-${icon}-btn`, /display:\s*none/)).toEqual([]);
    }
  });

  it("all three icons are in the page, inside the block those rules name", () => {
    render(<SiteHeader />);
    for (const [role, name, cls] of [
      ["button", "Search", "bcc-header-search-icon-btn"],
      ["button", "Theme settings", "bcc-header-palette-btn"],
      ["link", "Settings", "bcc-header-settings-btn"],
    ] as const) {
      const icon = screen.getByRole(role, { name });
      expect(icon.className).toContain(cls);
      expect(icon.closest(".bcc-header-actions")).not.toBeNull();
    }
  });
});
