/** A footnote in an article: its mark and its way back lead to each other, on the page. */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/shiki", () => ({ getShiki: () => null, shikiReady: new Promise(() => undefined), highlightCode: () => null }));

import { BlogMarkdownRenderer } from "@/components/blog/markdown/BlogMarkdownRenderer";

afterEach(cleanup);

const BODY = "Slashing is rare.[^1] See [the docs](https://docs.example/x).\n\n[^1]: Figures from 2026.";

it("the mark and the way back open in the same tab and find each other", () => {
  const { container } = render(<BlogMarkdownRenderer body={BODY} memberArticle />);
  const mark = screen.getByRole("link", { name: "1" });
  const back = screen.getByRole("link", { name: "Back to reference 1" });
  const target = (link: HTMLElement) => container.querySelector(`[id="${link.getAttribute("href")?.slice(1)}"]`);

  for (const link of [mark, back]) {
    expect(link).not.toHaveAttribute("target");
    expect(link).not.toHaveAttribute("rel");
  }
  expect(target(mark)).toHaveTextContent("Figures from 2026.");
  expect(target(back)).toBe(mark);
  // A screen reader hears what the bare number is.
  expect(mark).toHaveAccessibleDescription("Footnotes");
});

it("both stop below the fixed header", () => {
  const { container } = render(<BlogMarkdownRenderer body={BODY} memberArticle />);
  expect(screen.getByRole("link", { name: "1" })).toHaveClass("scroll-mt-24");
  expect(container.firstElementChild?.className).toContain("[&_.footnotes_li]:scroll-mt-24");
  expect(container.querySelector(".footnotes li")).not.toBeNull();
});

it("control: a link to another site still opens a new tab", () => {
  render(<BlogMarkdownRenderer body={BODY} memberArticle />);
  const link = screen.getByRole("link", { name: "the docs" });
  expect(link).toHaveAttribute("target", "_blank");
  expect(link).toHaveAttribute("rel", "ugc nofollow noopener noreferrer");
});
