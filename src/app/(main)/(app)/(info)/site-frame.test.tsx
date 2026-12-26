/**
 * The validator, about and legal pages share the public reading frame: the
 * app shell's full width, one h1 and a breadcrumb from Home. /cookies lists
 * what it stores as a list, which fits a phone.
 */
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import ContactPage from "./contact/page";
import CookiesPage from "./cookies/page";
import ForValidatorsPage from "./for-validators/page";
import PrivacyPage from "./privacy/page";
import TermsPage from "./terms/page";
import WhoWeArePage from "./who-we-are/page";

vi.mock("@/lib/app-origin", () => ({ appOrigin: () => "https://bluecollarcrypto.io" }));
vi.mock("@/lib/seo/indexing", () => ({ isIndexableEnvironment: () => true }));
vi.mock("@/components/analytics/AnalyticsConsentControl", () => ({
  AnalyticsConsentControl: () => null,
}));

afterEach(() => {
  cleanup();
});

const PAGES = [
  { path: "/for-validators", Page: ForValidatorsPage, trail: ["Home", "Education"], current: "For validators" },
  { path: "/who-we-are", Page: WhoWeArePage, trail: ["Home"], current: "Who We Are" },
  { path: "/contact", Page: ContactPage, trail: ["Home"], current: "Contact" },
  { path: "/terms", Page: TermsPage, trail: ["Home"], current: "Terms of Service" },
  { path: "/privacy", Page: PrivacyPage, trail: ["Home"], current: "Privacy Policy" },
  { path: "/cookies", Page: CookiesPage, trail: ["Home"], current: "Cookie Policy" },
];

describe("the public reading frame", () => {
  it.each(PAGES)("$path has the full width, one h1 and its breadcrumb", ({ Page, trail, current }) => {
    const { container } = render(<Page />);
    expect(container.querySelector(".bcc-page-wide")).not.toBeNull();
    expect(container.querySelectorAll("h1")).toHaveLength(1);

    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumbs).getAllByRole("link").map((a) => a.textContent)).toEqual(trail);
    expect(crumbs.querySelector('[aria-current="page"]')?.textContent?.toLowerCase()).toBe(current.toLowerCase());
  });
});

describe("/cookies", () => {
  it("lists what is stored without a table, grouped under three headings", () => {
    const { container } = render(<CookiesPage />);
    expect(container.querySelector("table")).toBeNull();

    const names = [...container.querySelectorAll("li h3")].map((h) => h.textContent);
    expect(names).toEqual(
      expect.arrayContaining([
        "Sign-in return address",
        "Sign-in and email steps",
        "Sign-in sync",
        "Theme preference",
        "Recent searches",
        "Tours and setup progress",
        "Account setup notes",
        "View choices",
        "Notification ID",
      ]),
    );
  });
});
