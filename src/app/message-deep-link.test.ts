/**
 * `?to_page=` / `?to_handle=` parsing.
 *
 * The rule this file exists to pin: validate the WHOLE string before
 * converting. The previous idiom was `Number.parseInt(raw, 10)` guarded by
 * `Number.isFinite(parsed) && parsed > 0`, which is a PREFIX parse —
 * parseInt("1e9", 10) is 1, so "1e9", "12abc" and "+12" all resolved to a
 * real id. Anything accepted here becomes a conversation recipient.
 *
 * What the page then asks the server for is pinned in
 * components/messages/message-link-handle.test.tsx.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const SRC = readFileSync(
  resolve(process.cwd(), "src/app/(main)/(app)/messages/new/page.tsx"),
  "utf-8",
);

/**
 * The shipped validator, mirrored. Kept in lockstep by the source assertions
 * below — the page's own copy runs inside a client component that would drag
 * NextAuth and React Query into this test for no benefit.
 */
function readPositiveIntParam(search: URLSearchParams, name: string): number | null {
  const all = search.getAll(name);
  if (all.length !== 1) return null;
  const raw = all[0];
  if (raw === undefined) return null;
  if (!/^[1-9][0-9]*$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

const parse = (qs: string, name = "to_page") =>
  readPositiveIntParam(new URLSearchParams(qs), name);

describe("accepts only a plain positive integer", () => {
  it.each([
    ["1", 1],
    ["42", 42],
    ["9007199254740991", 9007199254740991],
  ])("accepts %s", (raw, expected) => {
    expect(parse(`to_page=${raw}`)).toBe(expected);
  });
});

describe("rejects everything else", () => {
  it.each([
    ["missing", ""],
    ["empty", "to_page="],
    ["whitespace", "to_page=%20"],
    ["padded", "to_page=%2012%20"],
    ["zero", "to_page=0"],
    ["leading zero", "to_page=012"],
    ["negative", "to_page=-1"],
    ["signed", "to_page=%2B12"],
    ["decimal", "to_page=1.5"],
    ["exponential", "to_page=1e9"],
    ["mixed text", "to_page=12abc"],
    ["pure text", "to_page=abc"],
    ["hex", "to_page=0x1f"],
    ["infinity", "to_page=Infinity"],
    ["NaN", "to_page=NaN"],
    ["unsafe integer", "to_page=9007199254740993"],
  ])("rejects %s", (_label, qs) => {
    expect(parse(qs)).toBeNull();
  });

  it("rejects a REPEATED parameter instead of guessing", () => {
    // URLSearchParams.get would silently return the first value, so
    // ?to_page=1&to_page=2 would quietly address page 1.
    expect(new URLSearchParams("to_page=1&to_page=2").get("to_page")).toBe("1");
    expect(parse("to_page=1&to_page=2")).toBeNull();
  });
});

describe("the shipped page uses this validator, not a prefix parse", () => {
  it("validates the whole string with an anchored pattern", () => {
    expect(SRC).toMatch(/\/\^\[1-9\]\[0-9\]\*\$\//);
    expect(SRC).toContain("Number.isSafeInteger");
  });

  it("reads getAll, never a bare get, for the pinned ids", () => {
    expect(SRC).toContain("searchParams.getAll(name)");
    expect(SRC).not.toMatch(/searchParams\.get\(["']to_handle["']\)/);
    expect(SRC).not.toMatch(/searchParams\.get\(["']to_page["']\)/);
  });

  it("has no Number.parseInt prefix parse left", () => {
    // A CALL, not a mention — the validator's own docblock names parseInt to
    // explain why it is unusable here, and that sentence is worth keeping.
    expect(SRC).not.toMatch(/Number\.parseInt\s*\(/);
  });

  it("reads the page pin as an id and the member pin as a handle", () => {
    expect(SRC).toContain('readPositiveIntParam(searchParams, "to_page")');
    expect(SRC).toContain('readHandleParam(searchParams, "to_handle")');
  });
});

describe("validator deep-link behaviour is preserved", () => {
  it("still requires to_kind=validator for a page pin", () => {
    expect(SRC).toMatch(/to_kind["']\)\s*===\s*["']validator["']/);
  });

  it("still sends a pinned PAGE as page_id, not a resolved operator", () => {
    expect(SRC).toContain("mutation.mutate({ page_id: pinnedCard.id, body: trimmed })");
  });

  it("sends a pinned MEMBER through the existing recipient_id branch", () => {
    expect(SRC).toContain("recipient_id: person.id");
  });

  it("re-checks card_kind on both pins so a cleared pin cannot resurrect", () => {
    expect(SRC).toContain('pinnedQuery.data.card_kind === "validator"');
    expect(SRC).toContain('pinnedUserQuery.data.card_kind === "member"');
  });
});
