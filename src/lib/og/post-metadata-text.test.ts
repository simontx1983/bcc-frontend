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

  describe("a mention reads as the page shows it, never as its stored token", () => {
    const TOKEN = "@peepso_user_42(Old Name)";
    const mention = { user_id: 42, handle: "jane", display_name: "Jane Doe", avatar_url: "", range: [0, TOKEN.length] };

    it.each([["status", "text"], ["photo", "caption"], ["gif", "caption"]])("%s", async (kind, field) => {
      expect(await post(kind, { [field]: `${TOKEN} great work`, mentions: [mention] })).toEqual({
        title: "Dianna: “@Jane Doe great work”",
        description: "Dianna on Blue Collar Crypto: “@Jane Doe great work” Join to comment.",
      });
    });

    it("a member who is gone is left out, with the old name in the token", async () => {
      expect((await post("status", { text: `Thanks ${TOKEN} for the help`, mentions: [] })).title).toBe("Dianna: “Thanks for the help”");
      expect(await post("status", { text: TOKEN, mentions: [] })).toEqual({ title: "Post by Dianna", description: "A post by Dianna on Blue Collar Crypto." });
    });

    it("two mentions, in any order, with the words between them", async () => {
      const text = `Hi ${TOKEN} &amp; ${TOKEN}!`;
      const at = (start: number, name: string) => ({ ...mention, display_name: name, range: [start, start + TOKEN.length] });
      const mentions = [at(text.lastIndexOf("@peepso"), "Bo"), at(3, "Al")];
      expect((await post("status", { text, mentions })).title).toBe("Dianna: “Hi @Al & @Bo!”");
    });
  });

  it("stored markup never shows: a link, an entity, a line break", async () => {
    const link = '<a class="ps-media__link" href="https://example.com/x" rel="nofollow" target="_blank">https://example.com/x</a>';
    expect((await post("photo", { caption: `Our latest stream ${link}` })).title).toBe("Dianna: “Our latest stream”");
    expect((await post("status", { text: 'See <a href="https://example.com">our notes</a><br>what&#039;s new' })).title).toBe("Dianna: “See our notes what's new”");
    expect((await post("status", { text: "Typed: &lt;b&gt; and 3 < 5 > 2" })).title).toBe("Dianna: “Typed: <b> and 3 < 5 > 2”");
    // Taking the inner tag out leaves another one behind.
    expect((await post("status", { text: "Good <<b>b>morning<<b>/b> all" })).title).toBe("Dianna: “Good morning all”");
  });

  it("hashtags stay as written; a web address is left out, and alone is no words", async () => {
    expect((await post("status", { text: "https://example.com/watch?v=1 our video on #Cosmos" })).title).toBe("Dianna: “our video on #Cosmos”");
    expect(await post("status", { text: "https://example.com/a" })).toEqual({ title: "Post by Dianna", description: "A post by Dianna on Blue Collar Crypto." });
  });

  it("characters that don't show, or that turn the line around, are dropped", async () => {
    expect((await post("status", { text: "Good\u202e news\u200b" })).title).toBe("Dianna: “Good news”");
    expect((await post("status", { text: "\u200b\u2060" })).title).toBe("Post by Dianna");
    expect((await post("blog_excerpt", { title: "Up\u202etime", excerpt: "A\u202e b." }))).toEqual({ title: "Uptime", description: "A b." });
  });

  it("the server's own summary of a post is never quoted", async () => {
    expect(await post("page_claim", { summary: "Claimed this page." })).toEqual({
      title: "Post by Dianna",
      description: "Dianna on Blue Collar Crypto: Claimed this page.",
    });
  });

  it("a review quotes the review, or names the page", async () => {
    expect((await post("review", { text: "Solid.", page_name: "Anvil" })).title).toBe("Dianna: “Solid.”");
    expect((await post("review", { page_name: "Anvil" })).description).toBe("Dianna reviewed Anvil on Blue Collar Crypto.");
  });

  it("a blog keeps its own title and excerpt", async () => {
    expect(await post("blog_excerpt", { title: "Keeping nodes up", excerpt: "Three habits." })).toEqual({ title: "Keeping nodes up", description: "Three habits." });
  });
});
