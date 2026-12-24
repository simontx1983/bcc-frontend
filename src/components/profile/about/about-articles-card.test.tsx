/** The About page's Articles card: its words, and where "See all" goes. */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const query = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock("@/hooks/useUserBlog", () => ({ useUserBlog: () => query.value }));

import { AboutBlogsCard } from "./AboutBlogsCard";

afterEach(cleanup);

const row = (id: string, title: string) => ({
  id,
  posted_at: "2026-12-01T10:00:00Z",
  links: { self: `/u/ada/post/${id}` },
  body: { title },
});

it("names articles, and sends See all to /articles", () => {
  query.value = { isSuccess: true, data: { pages: [{ items: [row("abc", "Slashing"), row("def", "")] }] } };
  const { container } = render(<AboutBlogsCard handle="ada" total={4} />);
  expect(screen.getByRole("heading", { name: "Articles · 4" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /See all 4 articles/ })).toHaveAttribute("href", "/u/ada/articles");
  expect(screen.getByText("Untitled article")).toBeInTheDocument();
  expect(container.textContent).not.toMatch(/blog/i);
});

it("says articles when they can't be read", () => {
  query.value = { isSuccess: false, isError: true, data: undefined, refetch: vi.fn() };
  render(<AboutBlogsCard handle="ada" total={4} />);
  expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load articles.");
});
