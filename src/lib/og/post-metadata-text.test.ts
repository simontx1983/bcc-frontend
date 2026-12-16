/** A post's title and description quote the post (Phillip, 2026-12-16). */

import { afterEach, describe, expect, it, vi } from "vitest";

const getFeedItemById = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/feed-endpoints", () => ({ getFeedItemById: (...a: unknown[]) => getFeedItemById(...a) }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const { buildPostMetadata } = await import("@/lib/og/post-metadata");

const post = async (post_kind: string, body: Record<string, unknown>) => {
  getFeedItemById.mockResolvedValue({ id: "f1", post_kind, body, author: { handle: "dianna", display_name: "Dianna" }, links: { self: "/u/dianna/post/x" } });
  const { title, description } = await buildPostMetadata("f1");
  return { title, description };
};

afterEach(() => getFeedItemById.mockReset());

describe("buildPostMetadata", () => {
  it("a short post", async () => {
    expect(await post("status", { text: "This is\ncool." })).toEqual({
      title: "Dianna: “This is cool.”",
      description: "Dianna on Blue Collar Crypto: “This is cool.” Join to comment.",
    });
  });

  it("a long post is its own description, and the title quotes its start", async () => {
    const text = `${"A validator went offline and here is what I did. ".repeat(6)}`.trim();
    const { title, description } = await post("status", { text });
    expect(title).toMatch(/^Dianna: “A validator went offline and here is what I did.*”$/);
    expect(String(title).length).toBeLessThanOrEqual(65);
    expect(description).toMatch(/^A validator went offline/);
    expect(String(description).length).toBeLessThanOrEqual(160);
  });

  it("a post with no words never takes the title of the author's profile", async () => {
    expect(await post("photo", {})).toEqual({ title: "Post by Dianna", description: "A post by Dianna on Blue Collar Crypto." });
  });

  it("our own line for an automatic post is never quoted as the member's words", async () => {
    expect(await post("watch_batch", { card_count: 2 })).toEqual({
      title: "Post by Dianna",
      description: "Dianna on Blue Collar Crypto: Started watching 2 cards.",
    });
    expect((await post("dispute_signed", {})).description).toBe("Dianna on Blue Collar Crypto: Signed a dispute.");
    expect((await post("dispute_signed", { reason: "The review is about another page." })).title).toBe("Dianna: “The review is about another page.”");
  });

  it("a photo's caption is the member's words", async () => {
    expect((await post("photo", { caption: "New rack." })).title).toBe("Dianna: “New rack.”");
  });

  it("a review quotes the review, or names the page", async () => {
    expect((await post("review", { text: "Solid.", page_name: "Anvil" })).title).toBe("Dianna: “Solid.”");
    expect((await post("review", { page_name: "Anvil" })).description).toBe("Dianna reviewed Anvil on Blue Collar Crypto.");
  });

  it("a blog keeps its own title and excerpt", async () => {
    expect(await post("blog_excerpt", { title: "Keeping nodes up", excerpt: "Three habits." })).toEqual({ title: "Keeping nodes up", description: "Three habits." });
  });
});
