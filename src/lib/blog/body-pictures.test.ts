import { describe, expect, it } from "vitest";

import { insertBlock, pictureMarkup, placeWhileTyping, withoutPictures } from "@/lib/blog/body-pictures";

const URL = "https://cms.bluecollarcrypto.io/wp-content/uploads/2026/12/x.png";

describe("pictureMarkup", () => {
  it("puts the description and the address, as sent, in markdown", () => {
    expect(pictureMarkup(URL, " A rack of servers ")).toBe(`![A rack of servers](${URL})`);
    expect(pictureMarkup(URL, "")).toBe(`![](${URL})`);
  });

  it("a description can't end the picture early, with no backslash to rely on", () => {
    expect(pictureMarkup(URL, "a](https://evil.com) [b\\ `c` <d>\ne")).toBe(`![a)(https://evil.com) (b 'c' d e](${URL})`);
  });
});

describe("insertBlock", () => {
  it.each([
    ["", 0, "P\n\n"],
    ["ab", 1, "a\n\nP\n\nb"],
    ["ab", 2, "ab\n\nP\n\n"],
    ["a\nb", 2, "a\n\nP\n\nb"],
    ["a\n\nb", 1, "a\n\nP\n\nb"],
    ["a\n\nb", 3, "a\n\nP\n\nb"],
    ["ab", 99, "ab\n\nP\n\n"],
  ])("%j at %i → %j", (text, at, expected) => {
    const result = insertBlock(text, at, "P");
    expect(result.text).toBe(expected);
    // The cursor is after the picture, never inside it.
    expect(result.cursor).toBeGreaterThan(result.text.indexOf("P"));
  });
});

describe("placeWhileTyping", () => {
  it.each([
    ["one two\n\nthree", 5, 7, false],
    ["one\ntwo\n\nthree", 1, 7, false],
    ["one\n \nthree", 3, 3, false],
    ["one two", 7, 7, false],
    ["one two", 0, 7, false],
    ["", 0, 0, true],
    ["one\n\n", 5, 5, true],
    ["one\n", 4, 4, true],
    ["one\n\n\n\ntwo", 5, 5, true],
  ])("%j, typing at %i → %i, empty line: %s", (text, at, place, onEmptyLine) => {
    expect(placeWhileTyping(text, at)).toEqual({ at: place, onEmptyLine });
  });
});

it("withoutPictures leaves the words and drops every picture", () => {
  const text = `one ![two three](${URL}) four\n\n![](${URL} "five")\n\n[six](https://example.com)`;
  expect(withoutPictures(text).split(/\s+/)).toEqual(["one", "four", "[six](https://example.com)"]);
});
