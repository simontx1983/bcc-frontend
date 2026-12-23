import { cleanup, render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/landing/MarketingHeaderCta", () => ({ MarketingHeaderCta: () => null }));
vi.mock("@/components/layout/ThemeSwitcher", () => ({ ThemeSwitcher: () => null }));
vi.mock("@/lib/app-origin", () => ({ appOrigin: () => "https://bluecollarcrypto.io" }));
vi.mock("@/components/seo/StructuredData", () => ({ StructuredData: () => null }));

import MarketingLayout from "@/app/(main)/(marketing)/layout";
import { MENU_FOOT_LINKS } from "@/components/layout/nav-items";
import { LEGAL } from "@/lib/legal/config";
import { STATIC_PATHS } from "@/lib/seo/public-index";
import WhoWeArePage from "../who-we-are/page";
import ContactPage, { metadata } from "./page";

afterEach(cleanup);

describe("/contact", () => {
  it("names the site once in its title, with its own description and canonical", () => {
    const title = "Contact Blue Collar Crypto";
    const description = "How to reach Blue Collar Crypto, and what our link checker does.";
    expect(metadata.title).toEqual({ absolute: title });
    expect(metadata.description).toBe(description);
    expect(metadata.alternates).toEqual({ canonical: "/contact" });
    expect(metadata.openGraph).toMatchObject({ title, description, url: "/contact" });
  });

  it("has the mail link and both robots.txt lines in the server's HTML", () => {
    const html = renderToStaticMarkup(<ContactPage />);
    expect(html).toContain(`href="mailto:${LEGAL.privacyEmail}"`);
    expect(html).toContain(`>${LEGAL.privacyEmail}</a>`);
    expect(html).toContain("<code>User-agent: BlueCollarLabs-LinkCheck\nDisallow: /</code>");
  });

  it("says exactly the approved words, in order", () => {
    const { container } = render(<ContactPage />);
    const text = [...container.querySelectorAll("h1, h2, h3, p, pre")].map(
      (el) => `${el.tagName.toLowerCase()}: ${el.textContent}`,
    );
    expect(text).toEqual([
      "h1: Contact Blue Collar Crypto",
      `p: Questions, corrections or a problem with the site? Write to us at ${LEGAL.privacyEmail}. We never ask for your recovery phrase or private keys.`,
      "p: Who we are",
      "h2: Our link checker",
      "p: We sometimes check whether links on public web pages still work. Our checker calls itself BlueCollarLabs-LinkCheck. It reads a small number of public pages, slowly, and follows robots.txt. It does not sign in or fill in forms.",
      "p: To stop it, add this to your robots.txt:",
      "pre: User-agent: BlueCollarLabs-LinkCheck\nDisallow: /",
      "p: Or write to us and we will stop visiting your website.",
    ]);
  });

  it("links to Who We Are in its content, and Who We Are links back", () => {
    render(<ContactPage />);
    expect(screen.getByRole("link", { name: "Who we are" })).toHaveAttribute("href", "/who-we-are");
    cleanup();
    render(<WhoWeArePage />);
    expect(screen.getByRole("link", { name: "Contact us" })).toHaveAttribute("href", "/contact");
  });

  it("is linked from the public footer and the menu, and listed in the sitemap", () => {
    render(
      <MarketingLayout>
        <p>Marketing page</p>
      </MarketingLayout>,
    );
    const site = within(screen.getByRole("navigation", { name: "Site" }));
    expect(site.getByRole("link", { name: "Contact" })).toHaveAttribute("href", "/contact");
    expect(MENU_FOOT_LINKS).toContainEqual({ label: "Contact", href: "/contact" });
    expect(STATIC_PATHS).toContain("/contact");
  });
});
