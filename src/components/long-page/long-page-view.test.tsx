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

describe("what a guide can add", () => {
  const FULL = {
    ...PAGE,
    sections: [
      {
        heading: "Compared",
        blocks: [{ kind: "table" as const, head: ["", "Here"], rows: [["Who?", "A bank"]] as const }],
      },
    ],
    questionsHeading: "Short questions",
    note: "A closing line.",
    next: [],
    sources: {
      heading: "Sources",
      blocks: [{ kind: "p" as const, text: ["Read ", { label: "the rules", href: "https://example.org/rules" }, "."] }],
    },
  };

  it("adds nothing to a guide that names none of it", () => {
    const { container } = render(<LongPageView page={PAGE} />);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "What you could lose",
      "Questions",
      "Where to go next",
    ]);
    expect(container.querySelector('[target="_blank"]')).toBeNull();
    expect(container.textContent).not.toContain("opens in a new tab");
    expect(container.querySelectorAll("p.italic")).toHaveLength(0);
  });

  it("shows its own questions heading, the closing line and the sources last, and no empty list of links", () => {
    render(<LongPageView page={FULL} />);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Compared",
      "Short questions",
      "Sources",
    ]);
    expect(screen.getByText("A closing line.")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Where to go next" })).toBeNull();
  });

  it("opens an outside address in a new tab and says so, without telling it where the reader came from", () => {
    render(<LongPageView page={FULL} />);
    const link = screen.getByRole("link", { name: /^the rules\s*\(opens in a new tab\)$/ });
    expect(link).toHaveAttribute("href", "https://example.org/rules");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("leaves a table's empty corner without a header", () => {
    render(<LongPageView page={FULL} />);
    expect(screen.getAllByRole("columnheader").map((th) => th.textContent)).toEqual(["Here"]);
    expect(screen.getByRole("rowheader")).toHaveTextContent("Who?");
  });
});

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
