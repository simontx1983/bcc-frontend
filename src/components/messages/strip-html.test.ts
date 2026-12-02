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

  it("leaves no complete tag behind, even when tags are nested inside tags", () => {
    for (const input of [
      "<scr<b>ipt>x</script>",
      "<<b>i>bold<</b>/i>",
      "<a<b<c>>>text",
      "a<b>c<d>e",
    ]) {
      const out = stripHtml(input);
      expect(out, input).not.toMatch(/<[^>]*>/);
      expect(stripHtml(out), input).toBe(out);
    }
  });

  it("a tag split by another tag leaves only text, and renders as text", () => {
    for (const [input, expected] of [
      ["<<b>script>", "script>"],
      ["<scr<b>ipt>", "ipt>"],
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
