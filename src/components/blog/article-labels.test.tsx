/**
 * One set of category words for every place that shows them: the composer's
 * picker, the feed, a member's list and the article cards.
 */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { readBlogChainTags } from "@/lib/blog/article-body";
import { BLOG_CATEGORY_LABELS, blogCategoryLabel } from "@/lib/blog/categories";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("@/hooks/useBlogChainOptions", () => ({
  useBlogChainOptions: () => ({
    data: {
      items: [
        { slug: "akash", name: "Akash", color: "#e0533a" },
        { slug: "osmosis", name: "Osmosis", color: "#9b5cf6" },
      ],
    },
    isPending: false,
    isError: false,
  }),
}));

import { ArticleLabels } from "./ArticleLabels";
import { CategoryPicker } from "./CategoryPicker";
import { ChainTagsPicker } from "./ChainTagsPicker";

const { BlogExcerptBody } = await import("@/components/feed/FeedPostBody");

afterEach(cleanup);

describe("the category words", () => {
  it("guide reads How-to; the others are unchanged", () => {
    expect(BLOG_CATEGORY_LABELS).toEqual({
      news: "News", analysis: "Analysis", guide: "How-to", opinion: "Opinion", tools: "Tools", events: "Events",
    });
  });

  it("one this build doesn't know shows as sent", () => {
    expect(blogCategoryLabel("recap")).toBe("recap");
    expect(blogCategoryLabel("toString")).toBe("toString");
  });

  it("the picker says HOW-TO and still stores guide", () => {
    const onChange = vi.fn();
    render(<CategoryPicker value={null} onChange={onChange} />);
    screen.getByText("HOW-TO").closest("button")!.click();
    expect(onChange).toHaveBeenCalledWith("guide");
    expect(screen.queryByText("GUIDE")).toBeNull();
  });

  it("the feed says HOW-TO", () => {
    const { container } = render(<BlogExcerptBody item={{ body: { title: "T", category: "guide" }, links: { self: "/u/ada/post/abcdefgh", author: "/u/ada" } }} />);
    expect(container).toHaveTextContent("HOW-TO");
  });
});

describe("the chips", () => {
  it("nothing to show → nothing drawn", () => {
    expect(render(<ArticleLabels category={null} chainTags={[]} />).container).toBeEmptyDOMElement();
  });

  it("a chain's own colour is on the border and never on the words", () => {
    render(<ArticleLabels category={null} chainTags={[{ slug: "akash", name: "Akash", color: "#e0533a" }]} />);
    const chip = screen.getByText("AKASH");
    expect(chip.style.borderColor).toBe("rgb(224, 83, 58)");
    expect(chip.style.color).toBe("");
    expect(chip).toHaveClass("text-bcc-text-secondary");
  });

  it("the editor's picked chips and its list follow the same rule", () => {
    const { container } = render(<ChainTagsPicker value={["akash"]} onChange={vi.fn()} />);
    const chip = screen.getByText("AKASH", { selector: "span" });
    expect(chip.style.borderColor).toBe("rgb(224, 83, 58)");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "osmo" } });
    expect(screen.getByText("OSMOSIS")).toHaveClass("text-bcc-text-secondary");
    for (const el of container.querySelectorAll<HTMLElement>("[style]")) expect(el.style.color).toBe("");
  });

  it("chain tags off the wire: odd rows are dropped, a missing name falls back to the slug", () => {
    expect(readBlogChainTags({ chain_tags: [null, "x", { name: "No slug" }, { slug: "osmosis" }, { slug: "cosmos", name: "Cosmos", color: "#123456" }] })).toEqual([
      { slug: "osmosis", name: "osmosis", color: null },
      { slug: "cosmos", name: "Cosmos", color: "#123456" },
    ]);
    expect(readBlogChainTags({ chain_tags: "cosmos" })).toEqual([]);
  });
});
