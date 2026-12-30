import { describe, expect, it } from "vitest";

import { safeCallbackPath, safeCallbackPathOn } from "@/lib/auth/safe-callback";

/**
 * Open-redirect guard. The whole point is that ONLY same-origin internal
 * paths survive; anything that a browser could resolve off-origin must
 * return null so the caller falls back to its safe default route.
 */
describe("safeCallbackPath", () => {
  it("accepts a plain internal path", () => {
    expect(safeCallbackPath("/watching")).toBe("/watching");
    expect(safeCallbackPath("/u/handle?tab=disputes")).toBe("/u/handle?tab=disputes");
    expect(safeCallbackPath("/")).toBe("/");
  });

  it.each([
    ["null", null],
    ["undefined", undefined],
    ["empty string", ""],
    ["absolute http", "https://evil.example/phish"],
    ["protocol-relative", "//evil.example"],
    ["backslash-folded", "/\\evil.example"],
    ["leading backslash", "\\evil.example"],
    ["whitespace newline", "/ok\nhref=evil"],
    ["bare word (no leading slash)", "watching"],
    ["javascript scheme", "javascript:alert(1)"],
  ])("rejects %s -> null", (_label, input) => {
    expect(safeCallbackPath(input)).toBeNull();
  });
});

/** The sign-in page also takes its own origin, and only that one. */
describe("safeCallbackPathOn", () => {
  const US = "https://site.example";

  it.each([
    [`${US}/halls`, "/halls"],
    [`${US}/u/jo?tab=blog&x=%2F#top`, "/u/jo?tab=blog&x=%2F#top"],
    [US, "/"],
    ["/halls", "/halls"],
    [`${US}/login-help`, "/login-help"],
  ])("keeps the path of %s", (input, path) => {
    expect(safeCallbackPathOn(US, input)).toBe(path);
  });

  it.each([
    ["another site", "https://evil.example/halls"],
    ["our name in front of another site", "https://site.example.evil.example/halls"],
    ["our name in another site's path", "https://evil.example/https://site.example/halls"],
    ["our name in another site's query", "https://evil.example/?next=https://site.example/halls"],
    ["our name as a user name", "https://site.example@evil.example/halls"],
    ["our name as user and password", "https://site.example:443@evil.example/"],
    ["a subdomain", "https://a.site.example/halls"],
    ["another scheme", "http://site.example/halls"],
    ["another port", "https://site.example:8443/halls"],
    ["a path that names another site", `${US}//evil.example`],
    ["the same with a backslash", `${US}/\\evil.example`],
    ["the same with a tab", `${US}/\t/evil.example`],
    ["the same after dot segments", `${US}/..//evil.example`],
    ["the sign-in page", `${US}/login`],
    ["the sign-in page with a page to return to", `${US}/login?callbackUrl=%2Fhalls`],
    ["the second step of the sign-in", `${US}/login/two-factor`],
    ["the sign-in page as a path", "/login"],
    ["a blob address of our origin", `blob:${US}/halls`],
    ["a script", "javascript:alert(1)//https://site.example"],
    ["an address that can't be read", "https://"],
    ["no scheme", "//site.example/halls"],
    ["nothing", null],
    ["an empty value", ""],
  ])("refuses %s", (_label, input) => {
    expect(safeCallbackPathOn(US, input)).toBeNull();
  });
});
