/**
 * F-673 (private tracker): a description built from a bio or another
 * written text is at most 160 characters, cut at a word, one line.
 */

import { describe, expect, it } from "vitest";

import { META_DESCRIPTION_MAX, metaDescription } from "@/lib/seo/meta-description";

const graphemes = (s: string) => Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(s));
const WORDS = "Runs a validator on three chains and writes about what the work is like. ";

describe("metaDescription", () => {
  it("leaves a short text as it is", () => {
    expect(metaDescription("Runs a validator.")).toBe("Runs a validator.");
  });

  it("the limit is 160 and a text exactly that long is whole", () => {
    expect(META_DESCRIPTION_MAX).toBe(160);
    const at160 = "a".repeat(159) + ".";
    expect(at160).toHaveLength(160);
    expect(metaDescription(at160)).toBe(at160);
  });

  it("a longer text is cut at a word boundary, within 160 characters, ending in an ellipsis", () => {
    const long = WORDS.repeat(4).trim();
    expect(long.length).toBeGreaterThan(160);
    const out = metaDescription(long);
    expect(graphemes(out).length).toBeLessThanOrEqual(160);
    expect(out.endsWith("…")).toBe(true);
    // The cut lands after a whole word of the source.
    const kept = out.slice(0, -1);
    expect(long.startsWith(kept)).toBe(true);
    expect(long.charAt(kept.length)).toBe(" ");
  });

  it("a trailing separator is dropped before the ellipsis", () => {
    const text = `${"word ".repeat(31).trim()}, and then more words beyond the limit of the description`;
    const out = metaDescription(text);
    expect(out.endsWith(",…")).toBe(false);
    expect(out.endsWith("…")).toBe(true);
  });

  it("collapses line breaks and runs of spaces into one line", () => {
    expect(metaDescription("Runs a validator.\n\nWrites   about it.\r\n")).toBe("Runs a validator. Writes about it.");
  });

  it("never splits an emoji or a flag", () => {
    const flag = String.fromCodePoint(0x1f1e9, 0x1f1ea);
    const text = `${"b".repeat(158)}${flag}${"c".repeat(10)}`;
    const out = metaDescription(text);
    expect(graphemes(out).length).toBeLessThanOrEqual(160);
    expect(out).toBe(`${"b".repeat(158)}${flag}…`);
  });

  it("takes another room when asked", () => {
    expect(metaDescription("one two three four", 10)).toBe("one two…");
  });

  it("empty and whitespace-only text give an empty description", () => {
    expect(metaDescription("")).toBe("");
    expect(metaDescription("   \n\t ")).toBe("");
  });

  it("a 161-character text ends at exactly 160 graphemes, ellipsis included", () => {
    // The 160th character is a space, so the cut is at a word and fills the room.
    const text = `${"x".repeat(159)} y`;
    expect(text).toHaveLength(161);
    const out = metaDescription(text);
    expect(out).toBe(`${"x".repeat(159)}…`);
    expect(graphemes(out)).toHaveLength(160);
  });

  it("a single token with no space in reach is cut hard, mid-token, at the limit", () => {
    // The word cut only backs up to a space at or after half the room; a
    // pasted URL or hash of 80+ characters has none, so it is cut hard.
    const url = `https://example.test/${"a".repeat(200)}`;
    const out = metaDescription(url);
    expect(graphemes(out)).toHaveLength(160);
    expect(out).toBe(`${url.slice(0, 159)}…`);

    const prose = `see ${"h".repeat(200)}`;
    const cut = metaDescription(prose);
    // The space at index 3 is before the half-way mark, so it is not used.
    expect(cut).toBe(`${prose.slice(0, 159)}…`);
    expect(graphemes(cut)).toHaveLength(160);
  });
});
