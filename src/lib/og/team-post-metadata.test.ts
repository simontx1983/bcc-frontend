import { beforeEach, describe, expect, it, vi } from "vitest";

import { legacyMemberItem, pageTeamItem } from "@/lib/validators/team-reader-fixtures";
import { postCardData } from "@/lib/og/post-card-data";
import { buildPostMetadata } from "@/lib/og/post-metadata";
import { blogPostingForFeedItem } from "@/lib/seo/site-jsonld";

const get = vi.hoisted(() => vi.fn());
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/api/feed-endpoints", () => ({ getFeedItemById: (...args: unknown[]) => get(...args) }));
beforeEach(() => get.mockReset());

describe("Shared team post metadata", () => {
  it("retains the legacy member metadata and personal OG identity", async () => {
    const item = legacyMemberItem();
    get.mockResolvedValue(item);
    const metadata = await buildPostMetadata(item.id);
    expect(metadata.title).toEqual({ absolute: "Legacy member on Blue Collar Crypto" });
    expect(metadata.alternates).toEqual({ canonical: item.links.self });
    expect(metadata.openGraph).toMatchObject({ title: "Legacy member on Blue Collar Crypto", url: item.links.self });
    const card = postCardData(item);
    expect(card.name).toBe("Legacy member");
    expect(card.handle).toBe("legacy-member");
  });

  it("still shortens a legacy member's long name in actual metadata and share-card output", async () => {
    const item = legacyMemberItem();
    item.author.display_name = "A".repeat(40);
    get.mockResolvedValue(item);
    const metadata = await buildPostMetadata(item.id);
    expect(metadata.title).toEqual({ absolute: `${"A".repeat(31)}… on Blue Collar Crypto` });
    expect(postCardData(item).name).toBe(`${"A".repeat(31)}…`);
  });

  it("the title and OG card use the page, with no member handle or rank", async () => {
    const item = pageTeamItem({ posted_by: { user: { user_id: 99, handle: "not-for-shared-metadata", display_name: "Not for shared metadata", avatar_url: null }, role: "representative", role_label: "Representative" } });
    Object.defineProperty(item, "author", { get: () => { throw new Error("Personal author read"); } });
    get.mockResolvedValue(item);
    const metadata = await buildPostMetadata(item.id);
    expect(metadata.title).toEqual({ absolute: "Fixture validator team on Blue Collar Crypto" });
    expect(metadata.alternates).toEqual({ canonical: item.links.self });
    expect(metadata.openGraph).toMatchObject({ title: "Fixture validator team on Blue Collar Crypto", url: item.links.self });
    const card = postCardData(item);
    expect(card.name).toBe("Fixture validator team");
    expect(card.handle).toBe("");
    expect(card.chips).toEqual([{ text: "Representative", accent: false }]);
    expect(card.tagline).toContain("VALIDATOR TEAM");
    expect(JSON.stringify({ metadata, card })).not.toMatch(/not-for-shared|Not for shared/);
  });

  it("does not create personal BlogPosting data for malformed team metadata", () => {
    const item = Object.assign(pageTeamItem(), { post_kind: "blog_excerpt", body: { title: "A title" } });
    Object.defineProperty(item, "author", { get: () => { throw new Error("Personal author read"); } });
    expect(blogPostingForFeedItem("https://app.example", item, "/post/a")).toBeNull();
  });
});
