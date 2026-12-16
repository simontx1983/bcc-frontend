/**
 * An opted-out member's posts stay out of search engines: the post page's
 * robots tag follows the server's `indexable` on the single-post read.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import { BccApiError } from "@/lib/api/types";

const getFeedItemById = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/feed-endpoints", () => ({ getFeedItemById: (...a: unknown[]) => getFeedItemById(...a) }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const { buildPostMetadata } = await import("@/lib/og/post-metadata");

const NOINDEX = { index: false, follow: false };

const item = (extra: Record<string, unknown>) => ({
  id: "f1",
  post_kind: "status",
  body: { text: "Hello." },
  author: { handle: "dianna", display_name: "Dianna" },
  links: { self: "/u/dianna/post/x" },
  ...extra,
});

afterEach(() => getFeedItemById.mockReset());

describe("buildPostMetadata robots", () => {
  it.each([
    ["true", { indexable: true }],
    ["absent (a server that does not send it yet)", {}],
  ])("leaves the page to the layout when indexable is %s", async (_name, extra) => {
    getFeedItemById.mockResolvedValue(item(extra));

    expect(await buildPostMetadata("f1")).not.toHaveProperty("robots");
  });

  it.each([false, null, 0, 1, "true", "false"])("is noindex when indexable is %j", async (indexable) => {
    getFeedItemById.mockResolvedValue(item({ indexable }));

    const meta = await buildPostMetadata("f1");

    expect(meta.robots).toEqual(NOINDEX);
    // The page still says what it is, so a pasted link still previews.
    expect(meta.title).toBe("Dianna: “Hello.”");
  });

  it.each([
    ["a missing post", new BccApiError("bcc_not_found", "Post not found.", 404, null, null)],
    ["a server error", new BccApiError("bcc_internal_error", "Broke.", 500, null, null)],
    ["a network failure", new TypeError("fetch failed")],
  ])("is noindex after %s", async (_name, err) => {
    getFeedItemById.mockRejectedValue(err);

    expect((await buildPostMetadata("f1")).robots).toEqual(NOINDEX);
  });
});
