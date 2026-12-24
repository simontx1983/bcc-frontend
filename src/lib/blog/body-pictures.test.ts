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

  // "|" is where the writer types, "^" where the picture goes.
  it.each([
    ["a blank line in the block", "```\none|\n\ntwo\n```^\n\nafter"],
    ["on the blank line itself", "```\none\n|\ntwo\n```^\n\nafter"],
    ["the block touches the paragraph before it", "in|tro\n~~~\none\n\ntwo\n~~~^\nafter"],
    ["a shorter fence does not end it", "````\none|\n\n```\n\ntwo\n````^\n\nafter"],
    ["a block nobody closed", "```\none|\n\ntwo^"],
    ["a closed block before the paragraph", "```\none\n```\n\ntw|o^\n\nafter"],
    ["three backticks around words in a line are no block", "```one``` tw|o^\n\nafter\n\n```\nx\n```"],
  ])("never inside a code block: %s", (_name, marked) => {
    const text = marked.replace(/[|^]/g, "");
    const at = marked.replace(/\^/g, "").indexOf("|");
    const place = marked.replace(/\|/g, "").indexOf("^");
    expect(placeWhileTyping(text, at)).toEqual({ at: place, onEmptyLine: false });
  });
});

it("withoutPictures leaves the words and drops every picture", () => {
  const text = `one ![two three](${URL}) four\n\n![](${URL} "five")\n\n[six](https://example.com)`;
  expect(withoutPictures(text).split(/\s+/)).toEqual(["one", "four", "[six](https://example.com)"]);
});
