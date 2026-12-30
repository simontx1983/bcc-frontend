/** What a search result says about a member (Phillip, 2026-12-16). */

import { describe, expect, it } from "vitest";

import type { MemberProfile } from "@/lib/api/types";
import { memberDescription, memberSubpageDescription, memberTitle } from "@/lib/profile/member-search-text";

const member = (extra: Record<string, unknown> = {}) =>
  ({ display_name: "Sam", handle: "nodesam", bio: "", joined_at: "2026-11-01T00:00:00Z", ...extra }) as unknown as MemberProfile;

describe("memberTitle", () => {
  it("adds the handle, unless it only repeats the name", () => {
    expect(memberTitle(member())).toBe("Sam (@nodesam) on Blue Collar Crypto");
    expect(memberTitle(member({ handle: "sam" }))).toBe("Sam on Blue Collar Crypto");
  });

  it("drops the handle when there's no room, and never prints an email-shaped one", () => {
    expect(memberTitle(member({ display_name: "Samantha of the Night Shift", handle: "samantha-of-the-night" }))).toBe("Samantha of the Night Shift on Blue Collar Crypto");
    expect(memberTitle(member({ handle: "sam@example.com" }))).toBe("Sam on Blue Collar Crypto");
  });
});

describe("memberDescription", () => {
  it("says when they joined and what the page shows; no rank and no count", () => {
    const text = memberDescription(member());
    expect(text).toBe("Sam joined Blue Collar Crypto in November 2026. See their Trust Score and any reviews or vouches from other members.");
    expect(text).not.toMatch(/rank/i);
  });

  it("names every month in full", () => {
    const months = Array.from({ length: 12 }, (_, i) =>
      memberDescription(member({ joined_at: `2026-${String(i + 1).padStart(2, "0")}-01T00:00:00Z` })).match(/ in (\w+) 2026\./)?.[1],
    );
    expect(months).toEqual(["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]);
  });

  it("the month is the one in UTC, and is left out when unknown", () => {
    expect(memberDescription(member({ joined_at: "2026-12-01T00:00:00Z" }))).toContain("in December 2026.");
    for (const joined_at of [null, undefined, "", "soon"]) {
      expect(memberDescription(member({ joined_at }))).toMatch(/^Sam is a member of Blue Collar Crypto\. See/);
    }
  });

  it("a bio: too short to quote, quoted, or long enough to stand alone", () => {
    expect(memberDescription(member({ bio: "Watch." }))).not.toContain("Watch");
    expect(memberDescription(member({ bio: "I run two nodes and help new stakers." }))).toBe(
      "Sam joined Blue Collar Crypto in November 2026. In their own words: “I run two nodes and help new stakers.”",
    );
    expect(memberDescription(member({ bio: "Validator &amp; node tools\nfor new stakers" }))).toContain("“Validator & node tools for new stakers”");
    const long = "I have run nodes since the early days and write about what breaks, and how to fix it.";
    expect(memberDescription(member({ bio: long }))).toBe(long);
  });

  it("a bio the member keeps to themselves reads exactly like no bio", () => {
    expect(memberDescription(member({ bio: null }))).toBe(memberDescription(member({ bio: "" })));
    expect(memberTitle(member({ bio: null }))).toBe("Sam (@nodesam) on Blue Collar Crypto");
  });
});

describe("memberSubpageDescription", () => {
  it.each([
    ["reviews", "", "Reviews of Sam (@nodesam), written by other members of Blue Collar Crypto."],
    ["articles", "", "Articles by Sam (@nodesam), a member of Blue Collar Crypto."],
  ] as const)("/%s with bio %j", (subpage, bio, text) => {
    expect(memberSubpageDescription(member({ bio }), subpage)).toBe(text);
  });
});
