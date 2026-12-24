/** ArticleCard: what it shows, and what it leaves out when the server didn't send it. */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { FeedItem } from "@/lib/api/types";

vi.mock("next/link", () => ({
  default: ({ prefetch, ...props }: { prefetch?: boolean; href: string }) => (
    <a {...props} data-prefetch={String(prefetch)} />
  ),
}));
vi.mock("@/components/identity/AuthorBadge", () => ({
  AuthorBadge: ({ author, chip }: { author: { handle: string }; chip?: string }) => (
    <span data-testid="author" data-chip={chip}>@{author.handle}</span>
  ),
}));

const { ArticleCard } = await import("./ArticleCard");

function item(body: Record<string, unknown>, over: Record<string, unknown> = {}): FeedItem {
  return {
    id: "feed_1",
    post_kind: "blog_excerpt",
    posted_at: "2026-12-20T12:00:00Z",
    author: { handle: "ada" },
    links: { self: "/u/ada/post/abc", author: "/u/ada" },
    body,
    ...over,
  } as unknown as FeedItem;
}

const FULL = {
  title: "Running a node",
  excerpt: "What it takes.",
  category: "guide",
  chain_tags: [{ id: 1, slug: "cosmos", name: "Cosmos", color: null, icon_url: null }],
  cover_image_url: "https://cms.example/wp-content/uploads/a.jpg",
  reading_minutes: 4,
};

afterEach(cleanup);

describe("ArticleCard", () => {
  it("the title is a heading that opens the article, without prefetching it", () => {
    render(<ArticleCard item={item(FULL)} />);
    const link = screen.getByRole("link", { name: "Running a node" });
    expect(link).toHaveAttribute("href", "/u/ada/post/abc");
    expect(link).toHaveAttribute("data-prefetch", "false");
    expect(screen.getByRole("heading", { level: 2, name: "Running a node" })).toContainElement(link);
  });

  it("shows the category, chains, first lines, author, date and reading time", () => {
    const { container } = render(<ArticleCard item={item(FULL)} />);
    expect(container).toHaveTextContent("HOW-TO");
    expect(container).toHaveTextContent("COSMOS");
    expect(screen.getByText("What it takes.")).toHaveClass("line-clamp-2");
    expect(screen.getByTestId("author")).toHaveAttribute("data-chip", "trust");
    expect(container.querySelector("time")).toHaveAttribute("datetime", "2026-12-20T12:00:00Z");
    expect(container.querySelector("time")!.textContent).toContain("2026");
    expect(container).toHaveTextContent("4 min read");
  });

  it.each([undefined, null, 0, -1, "4", Number.NaN])("no reading time when the server sends %s", (reading_minutes) => {
    const { container } = render(<ArticleCard item={item({ ...FULL, reading_minutes })} />);
    expect(container.textContent).not.toContain("min read");
  });

  it("the cover is decorative, and goes when it fails to load", () => {
    const { container } = render(<ArticleCard item={item(FULL)} />);
    const image = container.querySelector("img")!;
    expect(image).toHaveAttribute("alt", "");
    fireEvent.error(image);
    expect(container.querySelector("img")).toBeNull();
  });

  it("an article with nothing but a link still opens, and shows no empty parts", () => {
    const { container } = render(<ArticleCard item={item({}, { posted_at: "" })} />);
    expect(screen.getByRole("link", { name: "Untitled article" })).toHaveAttribute("href", "/u/ada/post/abc");
    expect(container.querySelector("img, time, p")).toBeNull();
  });
});
