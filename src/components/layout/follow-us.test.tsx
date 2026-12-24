/**
 * "Follow us" on the contact page, Who We Are and the public footer: the
 * four exact addresses, as plain links that open in a new tab.
 */
import { cleanup, render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" }, serverEnv: {} }));
vi.mock("@/components/landing/MarketingHeaderCta", () => ({ MarketingHeaderCta: () => null }));
vi.mock("@/components/layout/ThemeSwitcher", () => ({ ThemeSwitcher: () => null }));
vi.mock("@/lib/app-origin", () => ({ appOrigin: () => "https://bluecollarcrypto.io" }));
vi.mock("@/components/seo/StructuredData", () => ({ StructuredData: () => null }));

import ContactPage from "@/app/(main)/(app)/(info)/contact/page";
import WhoWeArePage from "@/app/(main)/(app)/(info)/who-we-are/page";
import MarketingLayout from "@/app/(main)/(marketing)/layout";

const ACCOUNTS = [
  ["Facebook", "https://www.facebook.com/BlueCollarCrypto.io"],
  ["X", "https://x.com/BCCrypto_io"],
  ["Discord", "https://discord.gg/2A4uV23UaE"],
  ["Linktree", "https://linktr.ee/Blue_Collar_Crypto"],
];

const PLACES = [
  { place: "/contact", page: <ContactPage />, role: "region" },
  { place: "/who-we-are", page: <WhoWeArePage />, role: "region" },
  { place: "the public footer", page: <MarketingLayout>page</MarketingLayout>, role: "navigation" },
];

afterEach(cleanup);

describe("Follow us", () => {
  it.each(PLACES)("$place links to the four accounts in a new tab, and says so", ({ page, role }) => {
    render(page);
    const links = within(screen.getByRole(role, { name: "Follow us" })).getAllByRole("link");
    expect(links.map((a) => [a.firstChild?.textContent, a.getAttribute("href")])).toEqual(ACCOUNTS);
    links.forEach((a, i) => {
      expect(a).toHaveAccessibleName(`${ACCOUNTS[i]?.[0]} (opens in a new tab)`);
      expect(a).toHaveAttribute("target", "_blank");
      expect(a).toHaveAttribute("rel", "noopener noreferrer");
    });
  });

  it.each(PLACES)("$place has them in the server's HTML, and loads nothing from them", ({ page }) => {
    const html = renderToStaticMarkup(page);
    for (const [, href] of ACCOUNTS) expect(html.split(`href="${href}"`)).toHaveLength(2);
    expect(html).not.toMatch(/<(?:script|iframe)/);
    expect(html).not.toMatch(/src="https?:/);
  });

  it("sits between the address and the link checker on /contact, and after Contact us on /who-we-are", () => {
    const contact = renderToStaticMarkup(<ContactPage />);
    expect(contact.indexOf("mailto:")).toBeLessThan(contact.indexOf("Follow us"));
    expect(contact.indexOf("Follow us")).toBeLessThan(contact.indexOf("Our link checker"));
    const about = renderToStaticMarkup(<WhoWeArePage />);
    expect(about.indexOf("Contact us")).toBeGreaterThan(-1);
    expect(about.indexOf("Contact us")).toBeLessThan(about.indexOf("Follow us"));
  });
});
