/**
 * The address filter runs on error text of any length while a page is in use,
 * so its time must grow with the length of the text and not faster. Each input
 * below made an earlier pattern start again from every character: at this
 * length that takes minutes, so the limit can be generous and still catch it.
 */

import { describe, expect, it } from "vitest";

import { scrubEmbeddedUrls } from "@/lib/analytics/sanitize";

const LENGTH = 400_000;
const LIMIT_MS = 2_000;

describe("the address filter on very long text without a break", () => {
  it.each(["a", "a?", "~a", "=/", "://a", "a://", "a.-", "a=", "/u/", "users/", "[b", "b&", "?a=="])(
    "%s repeated",
    (piece) => {
      const text = `x?${piece.repeat(Math.ceil(LENGTH / piece.length))}`;
      const start = performance.now();
      scrubEmbeddedUrls(text);
      expect(performance.now() - start).toBeLessThan(LIMIT_MS);
    },
    // Fail, do not hang, when a pattern goes back to the slow kind.
    10_000,
  );

  it("still cleans an address at the far end", () => {
    const filler = "a".repeat(LENGTH);
    expect(scrubEmbeddedUrls(`${filler} /u/alice?x=1 feed?cursor=abc`)).toBe(`${filler} /u/[handle] feed`);
  });
});
