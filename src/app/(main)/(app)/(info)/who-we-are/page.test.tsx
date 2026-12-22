import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/landing/MarketingHeaderCta", () => ({ MarketingHeaderCta: () => null }));
vi.mock("@/components/layout/ThemeSwitcher", () => ({ ThemeSwitcher: () => null }));
vi.mock("@/lib/app-origin", () => ({ appOrigin: () => "https://bluecollarcrypto.io" }));
vi.mock("@/components/seo/StructuredData", () => ({ StructuredData: () => null }));

import MarketingLayout from "@/app/(main)/(marketing)/layout";
import WhoWeArePage, { metadata } from "./page";

afterEach(cleanup);

describe("Who We Are", () => {
  it("uses the requested title and a canonical, share-ready metadata helper", () => {
    expect(metadata.title).toEqual({
      default: "Who We Are",
      template: "%s · Blue Collar Crypto",
    });
    expect(metadata.alternates).toEqual({ canonical: "/who-we-are" });
    expect(metadata.openGraph).toMatchObject({
      title: "Who We Are",
      url: "/who-we-are",
    });
  });

  it("renders a readable Q&A outline with links to the product areas it describes", () => {
    render(<WhoWeArePage />);

    const headings = screen.getAllByRole("heading");
    const levels = headings.map((heading) => Number(heading.tagName.slice(1)));
    expect(levels.filter((level) => level === 1)).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Who We Are" })).toBeInTheDocument();
    for (let index = 1; index < levels.length; index += 1) {
      expect(levels[index]).toBeLessThanOrEqual(levels[index - 1]! + 1);
    }

    expect(screen.getByRole("heading", { level: 2, name: "About the platform" })).toBeInTheDocument();

    expect(screen.getByRole("link", { name: "validators" })).toHaveAttribute("href", "/explore/validators");
    expect(screen.getByRole("link", { name: "projects" })).toHaveAttribute("href", "/explore/projects");
    expect(
      screen.getAllByRole("link", { name: /^NFT collections$/i }).some((link) => link.getAttribute("href") === "/explore/creators"),
    ).toBe(true);
    expect(screen.getByRole("link", { name: "members" })).toHaveAttribute("href", "/members");
    // Halls are on Explore's first tab (the owner, 2026-12-18), not in Communities.
    expect(screen.getAllByRole("link", { name: "Chain Halls" }).map((link) => link.getAttribute("href"))).toEqual(["/explore", "/explore"]);
    expect(screen.getByRole("article", { name: "What are Halls?" })).toHaveTextContent(/Find them in Explore, under Chain Halls\./);
    expect(
      screen.getAllByRole("link", { name: /communities/i }).some((link) => link.getAttribute("href") === "/communities"),
    ).toBe(true);
    const sponsoredAnswer = screen.getByRole("article", { name: "Can I pay for more exposure?" });
    expect(sponsoredAnswer).toHaveTextContent(/clearly labeled sponsored placements/i);
    expect(sponsoredAnswer).toHaveTextContent(/cannot change a page.s Trust Score.*organic ranking/i);
    expect(sponsoredAnswer).toHaveTextContent(/targeting or tracking.*before they launch/i);
    expect(within(sponsoredAnswer).getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
    expect(within(sponsoredAnswer).getByRole("link", { name: "Cookie Policy" })).toHaveAttribute("href", "/cookies");

    const scoreAnswer = screen.getByRole("article", { name: "Can I buy a higher score, or use BCC to track prices?" });
    expect(scoreAnswer).toHaveTextContent(/Trust Scores, tiers, badges, and verification cannot be bought/i);
    expect(scoreAnswer).not.toHaveTextContent(/paid grades or placement/i);
    expect(scoreAnswer).toHaveTextContent(/price tracker/i);

    const claimAnswer = screen.getByRole("article", { name: "Which pages can be claimed?" });
    expect(claimAnswer).toHaveTextContent(/wallet is verified as the collection owner or creator/i);
    expect(claimAnswer).toHaveTextContent(/holding an NFT alone does not qualify/i);

    const walletAnswer = screen.getByRole("article", { name: "Are wallet addresses public?" });
    expect(walletAnswer).toHaveTextContent(/wallet addresses and associated activity are public on their blockchains/i);
    expect(walletAnswer).toHaveTextContent(/may associate that public data with your profile/i);
    expect(within(walletAnswer).getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
  });

  it("links to Who We Are, Articles and Education from the public marketing footer", () => {
    render(
      <MarketingLayout>
        <p>Marketing page</p>
      </MarketingLayout>,
    );

    const siteNavigation = within(screen.getByRole("navigation", { name: "Site" }));
    expect(siteNavigation.getByRole("link", { name: "Who We Are" })).toHaveAttribute("href", "/who-we-are");
    expect(siteNavigation.getByRole("link", { name: "Articles" })).toHaveAttribute("href", "/articles");
    expect(siteNavigation.getByRole("link", { name: "Education" })).toHaveAttribute("href", "/education");
  });
});
