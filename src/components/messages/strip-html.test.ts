import { cleanup, render } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { stripHtml } from "@/components/messages/strip-html";

afterEach(cleanup);

describe("stripHtml", () => {
  it("removes tags and keeps their text", () => {
    expect(stripHtml("<p>Hello <b>there</b></p>")).toBe("Hello there");
    expect(stripHtml('see <a href="https://example.com">this</a>')).toBe("see this");
    expect(stripHtml("<img src=x>hi")).toBe("hi");
  });

  it("leaves plain text alone, including a < that opens no tag", () => {
    expect(stripHtml("plain words")).toBe("plain words");
    expect(stripHtml("I <3 you")).toBe("I <3 you");
    expect(stripHtml("x < y")).toBe("x < y");
    expect(stripHtml("")).toBe("");
  });

  it("keeps a < and a > that somebody typed in one message", () => {
    for (const text of [
      "5 < 6 and 7 > 3",
      "I <3 you > me",
      "<-- look here -->",
      "one <2\nthree > two",
      "Tom & Jerry",
    ]) {
      expect(stripHtml(text)).toBe(text);
    }
  });

  // The server saves an ordinary member's "&" as &amp; and a loose "<" as
  // &lt;. Until it sends decoded text, only the tags around a web address go.
  it("takes out the saved link and leaves the rest of a saved body as it came", () => {
    expect(
      stripHtml(
        'see <a class="ps-media__link ps-media-link" href="https://x.io/p?a=1&amp;b=2" rel="nofollow" target="_blank">https://x.io/p?a=1&amp;b=2</a>, 5 &lt; 6 and 7 &gt; 3',
      ),
    ).toBe("see https://x.io/p?a=1&amp;b=2, 5 &lt; 6 and 7 &gt; 3");
  });

  it("leaves no complete tag behind, even when tags are nested inside tags", () => {
    for (const input of [
      "<scr<b>ipt>x</script>",
      "<<b>i>bold<</b>/i>",
      "<a<b<c>>>text",
      "a<b>c<d>e",
    ]) {
      const out = stripHtml(input);
      expect(out, input).not.toMatch(/<\/?[a-zA-Z][^<>]*>/);
      expect(stripHtml(out), input).toBe(out);
    }
  });

  it("whatever is left renders as text, never as an element", () => {
    for (const [input, expected] of [
      ["<<b>script>", ""],
      ["<scr<b>ipt>", ""],
      ["<img src=x onerror=alert(1) <b>", "<img src=x onerror=alert(1) "],
      ["5 < 6 and 7 > 3", "5 < 6 and 7 > 3"],
    ] as const) {
      const out = stripHtml(input);
      expect(out, input).toBe(expected);
      const { container } = render(createElement("p", null, out));
      const p = container.querySelector("p");
      expect(p?.childElementCount, input).toBe(0);
      expect(p?.textContent, input).toBe(expected);
    }
  });
});
