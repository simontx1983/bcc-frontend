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

it("two articles on one page: each mark leads to its own article's note", () => {
  const { container } = render(
    <>
      <BlogMarkdownRenderer body={BODY} memberArticle />
      <BlogMarkdownRenderer body={"Fees vary.[^1]\n\n[^1]: Checked on the chain."} memberArticle />
    </>,
  );
  const marks = screen.getAllByRole("link", { name: "1" });
  const backs = screen.getAllByRole("link", { name: "Back to reference 1" });
  // The browser goes to the first element with the address.
  const target = (link?: HTMLElement) => container.querySelector(`[id="${link?.getAttribute("href")?.slice(1)}"]`);

  expect(target(marks[0])).toHaveTextContent("Figures from 2026.");
  expect(target(marks[1])).toHaveTextContent("Checked on the chain.");
  expect(target(backs[0])).toBe(marks[0]);
  expect(target(backs[1])).toBe(marks[1]);
  for (const mark of marks) expect(mark).toHaveAccessibleDescription("Footnotes");

  const ids = [...container.querySelectorAll("[id]")].map((element) => element.id);
  expect(new Set(ids).size).toBe(ids.length);
  // An id from a text can't take the place of one of the page's own.
  for (const id of ids) expect(id).toMatch(/^user-content-/);
});

it("control: a heading the author wrote gets no address", () => {
  render(<BlogMarkdownRenderer body={"## Fees"} memberArticle />);
  expect(screen.getByRole("heading", { level: 2, name: "Fees" })).not.toHaveAttribute("id");
});
