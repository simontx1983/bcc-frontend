/**
 * F-674: the post share card is one module, `renderPostOgImage`, behind
 * both permalink routes. The canonical `/u/[handle]/post/[shortcode]` had
 * no og:image at all (the image route lived only under `/post/[id]`), so
 * these pin that both routes render the same card, each with its own
 * route id, and that a failed read still answers with an image.
 *
 * The renderer and the fonts are stubbed: satori is not under test, the
 * mapping and the delegation are.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { FeedItem } from "@/lib/api/types";

const h = vi.hoisted(() => ({
  getFeedItemById: vi.fn(),
  renderOgCard: vi.fn(),
  renderGenericCard: vi.fn(),
}));

const FONTS = { headlineFamily: "Big Shoulders Stencil", monoFamily: "JetBrains Mono", fonts: [] };

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/api/feed-endpoints", () => ({
  getFeedItemById: (...a: unknown[]) => h.getFeedItemById(...a),
}));
vi.mock("@/lib/og/card-image", () => ({
  OG_SIZE: { width: 1200, height: 630 },
  OG_CONTENT_TYPE: "image/png",
  loadBrandFonts: async () => FONTS,
  renderOgCard: (...a: unknown[]) => h.renderOgCard(...a),
  renderGenericCard: (...a: unknown[]) => h.renderGenericCard(...a),
}));

const { POST_OG_ALT, renderPostOgImage } = await import("@/lib/og/post-og-image");
const { postCardData } = await import("@/lib/og/post-card-data");
const byId = await import("@/app/(main)/(detail)/post/[id]/opengraph-image");
const byIdTwitter = await import("@/app/(main)/(detail)/post/[id]/twitter-image");
const byCode = await import("@/app/(main)/(detail)/u/[handle]/post/[shortcode]/opengraph-image");
const byCodeTwitter = await import("@/app/(main)/(detail)/u/[handle]/post/[shortcode]/twitter-image");

const ITEM = {
  id: "feed_42",
  post_kind: "status",
  external_id: 42,
  posted_at: "2026-11-05T00:00:00Z",
  scope_tags: [],
  author: {
    user_id: 7,
    handle: "anvil",
    display_name: "Anvil",
    reputation_tier: "trusted",
    reputation_tier_label: "Trusted",
    rank_label: "Journeyman",
  },
  body: { text: "hello" },
  reactions: { kind_grammar: "social", counts: {}, viewer_reaction: null },
  comment_count: 0,
  permissions: {},
  links: { self: "/u/anvil/post/ABCDEFGH", author: "/u/anvil" },
} as unknown as FeedItem;

beforeEach(() => {
  h.getFeedItemById.mockReset();
  h.renderOgCard.mockReset().mockReturnValue("post card");
  h.renderGenericCard.mockReset().mockReturnValue("generic card");
});

afterEach(() => vi.restoreAllMocks());

describe("renderPostOgImage", () => {
  it("renders the post's card from an anonymous read of the route id", async () => {
    h.getFeedItemById.mockResolvedValue(ITEM);
    expect(await renderPostOgImage("ABCDEFGH")).toBe("post card");
    expect(h.getFeedItemById).toHaveBeenCalledWith("ABCDEFGH", null);
    expect(h.renderOgCard).toHaveBeenCalledWith(postCardData(ITEM), FONTS);
    expect(h.renderGenericCard).not.toHaveBeenCalled();
  });

  it("a failed read renders the generic branded card instead of throwing", async () => {
    h.getFeedItemById.mockRejectedValue(new Error("fetch failed"));
    expect(await renderPostOgImage("42")).toBe("generic card");
    expect(h.renderGenericCard).toHaveBeenCalledWith(FONTS);
    expect(h.renderOgCard).not.toHaveBeenCalled();
  });
});

describe("both permalink routes render through it", () => {
  it.each([
    ["/post/[id]", byId.default, { id: "42" }, "42"],
    ["/u/[handle]/post/[shortcode]", byCode.default, { handle: "anvil", shortcode: "ABCDEFGH" }, "ABCDEFGH"],
  ])("%s asks for its own route id and answers with the card", async (_name, route, params, routeId) => {
    h.getFeedItemById.mockResolvedValue(ITEM);
    expect(await route({ params: Promise.resolve(params as never) })).toBe("post card");
    expect(h.getFeedItemById).toHaveBeenCalledTimes(1);
    expect(h.getFeedItemById).toHaveBeenCalledWith(routeId, null);
  });

  it("the canonical route's image never throws either", async () => {
    h.getFeedItemById.mockRejectedValue(new Error("fetch failed"));
    expect(await byCode.default({ params: Promise.resolve({ handle: "anvil", shortcode: "ABCDEFGH" }) })).toBe(
      "generic card",
    );
  });

  it("the four image files agree on size, type and alt, and each twitter image is its og image", () => {
    for (const m of [byId, byIdTwitter, byCode, byCodeTwitter]) {
      expect(m.size).toEqual({ width: 1200, height: 630 });
      expect(m.contentType).toBe("image/png");
      expect(m.alt).toBe(POST_OG_ALT);
    }
    expect(byIdTwitter.default).toBe(byId.default);
    expect(byCodeTwitter.default).toBe(byCode.default);
  });
});
