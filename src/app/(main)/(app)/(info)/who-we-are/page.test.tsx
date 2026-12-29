import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/landing/MarketingHeaderCta", () => ({ MarketingHeaderCta: () => null }));
vi.mock("@/components/layout/ThemeSwitcher", () => ({ ThemeSwitcher: () => null }));
vi.mock("@/lib/app-origin", () => ({ appOrigin: () => "https://bluecollarcrypto.io" }));
vi.mock("@/components/seo/StructuredData", () => ({ StructuredData: () => null }));

import MarketingLayout from "@/app/(main)/(marketing)/layout";
import { HOW_CLAIMING_WORKS_HREF } from "@/components/claim/LearnMoreAboutClaiming";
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

    expect(screen.getByRole("article", { name: "Who is Blue Collar Crypto for?" })).toHaveTextContent(
      "Validator operators can claim their pages. Members can research",
    );

    const walletAnswer = screen.getByRole("article", { name: "Are wallet addresses public?" });
    expect(walletAnswer).toHaveTextContent(/On their blockchains, yes: anyone can see an address and its activity there\. We do not show other members the wallet addresses you link, or their balances or holdings\./);
    expect(walletAnswer).toHaveTextContent(/publicly ties your account to that validator/);
    expect(within(walletAnswer).getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
  });

  it("explains claiming once: what a page and an account are, and who runs what", () => {
    render(<WhoWeArePage />);
    const section = screen.getByRole("region", { name: "How claiming works" });
    // The place every "Learn more about claiming" link leads to.
    expect(HOW_CLAIMING_WORKS_HREF).toBe("/who-we-are#how-claiming-works");
    expect(within(section).getByRole("heading", { level: 2 })).toHaveAttribute("id", "how-claiming-works");
    expect(section).toHaveTextContent("When you claim a page, your account runs it. The page and your account stay two separate things.");
    expect(within(section).getByRole("img")).toHaveAccessibleName(
      "Member account @mara runs two validator pages: Iron Forge on Cosmos Hub and Iron Forge on Osmosis.",
    );
    expect(section).toHaveTextContent("One account can run several pages. Each page is run by one account.");
    expect(section).toHaveTextContent("Write your description once, and it shows on every page you run. Announcements are posted page by page.");
    expect(section).toHaveTextContent("Claiming a collection’s page is for its creator, and it isn’t open yet.");
    expect(section).toHaveTextContent("Project pages are for research. They can’t be claimed.");
    expect(within(section).getByRole("link", { name: "Your validator pages" })).toHaveAttribute("href", "/me/validator-pages");
    expect(within(section).getByRole("link", { name: "validator guide" })).toHaveAttribute("href", "/for-validators");
    const byHand = within(section).getByRole("link", { name: "link the page by hand" });
    expect(byHand).toHaveAttribute("href", "/for-validators#by-hand");
    expect(byHand.closest("li")?.textContent).toBe(
      "Proving it with a wallet doesn’t work on every chain yet. On the others, our team can link the page by hand. The validator guide shows each step.",
    );
    expect(section).not.toHaveTextContent("Not every chain is ready");
    expect(screen.queryByText("Which pages can be claimed?")).toBeNull();
  });

  it("draws one line for each page an account runs, from that account to that page", () => {
    const { container } = render(<WhoWeArePage />);
    const lines = [...container.querySelectorAll("figure line")].map((line) => [line.getAttribute("x1"), line.getAttribute("x2")]);
    expect(lines).toEqual([["50", "25"], ["50", "75"]]);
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
