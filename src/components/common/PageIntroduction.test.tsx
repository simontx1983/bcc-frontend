/** The shared introduction box: what it draws from plain values. */

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { PageIntroduction, type PageIntroductionProps } from "./PageIntroduction";

afterEach(cleanup);

const PROPS: PageIntroductionProps = {
  id: "some-introduction",
  heading: "About Some Page",
  paragraphs: ["First.", "Second."],
  questions: [{ question: "Why?", answer: "Because." }],
  links: [
    { lead: "Its own site: ", links: [{ href: "https://example.org/", text: "example.org" }] },
    { links: [{ href: "/education", text: "Education" }] },
  ],
  byline: "Written by someone, 25 December 2026.",
};

describe("PageIntroduction", () => {
  it("draws every part, in a box named by its heading", () => {
    render(<PageIntroduction {...PROPS} />);
    const box = screen.getByRole("region", { name: "About Some Page" });
    expect(box).toHaveAttribute("aria-labelledby", "some-introduction");
    expect(within(box).getByRole("heading", { level: 2 })).toHaveAttribute("id", "some-introduction");
    expect(box.textContent).toBe(
      "About Some PageFirst.Second.Why?Because.Its own site: example.org ↗EducationWritten by someone, 25 December 2026.",
    );
  });

  it("opens another site in a new tab, and a page of ours in this one", () => {
    render(<PageIntroduction {...PROPS} />);
    const outside = screen.getByRole("link", { name: "example.org ↗" });
    expect(outside).toHaveAttribute("href", "https://example.org/");
    expect(outside).toHaveAttribute("target", "_blank");
    expect(outside).toHaveAttribute("rel", "noopener noreferrer");
    const ours = screen.getByRole("link", { name: "Education" });
    expect(ours).toHaveAttribute("href", "/education");
    expect(ours).not.toHaveAttribute("target");
  });

  it("draws no empty list or question when there are none", () => {
    render(<PageIntroduction {...PROPS} questions={[]} links={[]} />);
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByRole("heading", { level: 3 })).toBeNull();
  });
});
