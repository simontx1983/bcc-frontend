/**
 * A blog cover that can't be loaded leaves no picture area behind.
 */

import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const post = vi.hoisted(() => ({ cover: "https://wp.example/one.jpg" }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/hooks/useUserBlog", () => ({
  useUserBlog: () => ({
    isPending: false,
    isError: false,
    error: null,
    hasNextPage: false,
    isFetchingNextPage: false,
    data: {
      pages: [
        {
          items: [
            {
              id: "feed_1",
              post_kind: "blog_excerpt",
              posted_at: "2026-12-01T10:00:00Z",
              author: { handle: "ada" },
              links: { self: "/u/ada/post/abc" },
              body: { title: "A post", full_text: "Words.", cover_image_url: post.cover },
            },
          ],
        },
      ],
    },
  }),
}));

import { UserBlogList } from "@/components/blog/UserBlogList";

afterEach(cleanup);

describe("UserBlogList cover picture", () => {
  it("removes the picture and its area when it fails to load", () => {
    const { container } = render(<UserBlogList handle="ada" />);
    const article = container.querySelector("article")!;
    const image = article.querySelector("img")!;
    // The picture is the area: no box around it to be left empty.
    expect(image.parentElement).toBe(article);

    fireEvent.error(image);

    expect(article.querySelector("img")).toBeNull();
    expect(article.firstElementChild?.tagName).toBe("HEADER");
    expect(article.textContent).toContain("A post");
  });

  it("tries again when the post's cover changes", () => {
    post.cover = "https://wp.example/one.jpg";
    const view = render(<UserBlogList handle="ada" />);
    fireEvent.error(view.container.querySelector("article img")!);

    post.cover = "https://wp.example/two.jpg";
    view.rerender(<UserBlogList handle="ada" />);

    expect(view.container.querySelector("article img")?.getAttribute("src")).toContain("two.jpg");
  });
});
