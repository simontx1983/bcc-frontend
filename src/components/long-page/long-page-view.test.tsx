import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/app-origin", () => ({ appOrigin: () => "https://bluecollarcrypto.io" }));
vi.mock("@/lib/seo/indexing", () => ({ isIndexableEnvironment: () => true }));

const { LongPageView } = await import("@/components/long-page/LongPageView");

afterEach(cleanup);

const PAGE = {
  path: "/a-guide",
  crumb: "A guide",
  heading: "A guide to the 21-day wait",
  intro: ["Words."],
  sections: [{ heading: "What you could lose", blocks: [{ kind: "p" as const, text: ["More words."] }] }],
  questions: [{ question: "Can you skip it?", answer: "No." }],
  next: [{ href: "/explore/validators", label: "See all validators" }],
};

describe("a guide in the site's frame", () => {
  it("shows Home / Education / guide, with the same trail as structured data", () => {
    const { container } = render(<LongPageView page={PAGE} />);
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumbs).getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
    expect(within(crumbs).getByRole("link", { name: "Education" })).toHaveAttribute("href", "/education");
    expect(within(crumbs).getByText("A guide")).toHaveAttribute("aria-current", "page");

    const script = container.querySelector('script[type="application/ld+json"]');
    const data = JSON.parse(script?.textContent ?? "") as {
      itemListElement: { name: string; item: string }[];
    };
    expect(data.itemListElement.map((c) => [c.name, c.item])).toEqual([
      ["Home", "https://bluecollarcrypto.io/"],
      ["Education", "https://bluecollarcrypto.io/education"],
      ["A guide", "https://bluecollarcrypto.io/a-guide"],
    ]);
  });

  it("has the section's top strip, one page heading and none of the landing page's backdrop", () => {
    const { container } = render(<LongPageView page={PAGE} />);
    expect(screen.getByText(/FLOOR\s+\/\/\s+EDUCATION/)).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(container.querySelector('[class*="bcc-ldg-"]')).toBeNull();
    // As wide as Explore: without this the app shell holds the page to a narrow column.
    expect(container.querySelector(".bcc-page-wide")).not.toBeNull();
  });
});
