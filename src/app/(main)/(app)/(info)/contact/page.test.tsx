import { cleanup, render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/landing/MarketingHeaderCta", () => ({ MarketingHeaderCta: () => null }));
vi.mock("@/components/layout/ThemeSwitcher", () => ({ ThemeSwitcher: () => null }));
vi.mock("@/lib/app-origin", () => ({ appOrigin: () => "https://bluecollarcrypto.io" }));
vi.mock("@/components/seo/StructuredData", () => ({ StructuredData: () => null }));

import MarketingLayout from "@/app/(main)/(marketing)/layout";
import { ForValidators } from "@/components/landing/ForValidators";
import { MENU_FOOT_LINKS } from "@/components/layout/nav-items";
import { LEGAL } from "@/lib/legal/config";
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
    const text = [...container.querySelectorAll("h1, h2, h3, h4, p, pre")].map(
      (el) => `${el.tagName.toLowerCase()}: ${el.textContent}`,
    );
    expect(text).toEqual([
      "h1: Contact Blue Collar Crypto",
      `p: Questions, corrections or a problem with the site? Write to us at ${LEGAL.privacyEmail}. We never ask for your recovery phrase or private keys.`,
      "p: Who we are",
      "h2: What can we help with?",
      "h3: Link your validator page by hand",
      "p: Send us your handle, a link to your validator’s page, and something public that shows you run it. See how it works",
      "h3: Something is wrong on a page",
      "p: Send us a link to the page, what’s wrong, and where we can check the right information.",
      "h3: Trouble signing in",
      "p: Forgot your password? Reset it here. Still stuck? Write to us from the email address on your account. Never send us your password.",
      "h3: A post or a member",
      "p: Sign in, then use Report on the post or on the member’s profile, so our team sees exactly what you mean. Can’t use Report? Write to us with a link.",
      "h3: Your data or your account",
      "p: You can delete your account in Settings → Account. For any other privacy question, write to us.",
      "h3: A security problem",
      "p: Please tell us by email before you share it anywhere else. Say what you found and how we can see it for ourselves.",
      "h2: Follow us",
      "h2: Our link checker",
      "p: We sometimes check whether links on public web pages still work. Our checker calls itself BlueCollarLabs-LinkCheck. It reads a small number of public pages, slowly, and follows robots.txt. It does not sign in or fill in forms.",
      "p: To stop it, add this to your robots.txt:",
      "pre: User-agent: BlueCollarLabs-LinkCheck\nDisallow: /",
      "p: Or write to us and we will stop visiting your website.",
    ]);
  });

  it("shows every topic in the server's HTML, with two plain links and nothing to open", () => {
    const topics = document.createElement("div");
    topics.innerHTML = renderToStaticMarkup(<ContactPage />);
    const section = topics.querySelector('[aria-labelledby="topics"]')!;
    expect(section.querySelectorAll("h3")).toHaveLength(6);
    expect([...section.querySelectorAll("a")].map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["See how it works", "/for-validators#by-hand"],
      ["Reset it here", "/forgot-password"],
    ]);
    // The by-hand link has its target.
    expect(renderToStaticMarkup(<ForValidators />)).toContain('id="by-hand"');
    expect(section.querySelector("a[target], button, details, form, [hidden], [aria-expanded]")).toBeNull();
  });

  it("links to Who We Are in its content, and Who We Are links back", () => {
    render(<ContactPage />);
    expect(screen.getByRole("link", { name: "Who we are" })).toHaveAttribute("href", "/who-we-are");
    cleanup();
    render(<WhoWeArePage />);
    expect(screen.getByRole("link", { name: "Contact us" })).toHaveAttribute("href", "/contact");
  });

  it("is linked from the public footer and the menu", () => {
    render(
      <MarketingLayout>
        <p>Marketing page</p>
      </MarketingLayout>,
    );
    const site = within(screen.getByRole("navigation", { name: "Site" }));
    expect(site.getByRole("link", { name: "Contact" })).toHaveAttribute("href", "/contact");
    expect(MENU_FOOT_LINKS).toContainEqual({ label: "Contact", href: "/contact" });
  });
});
