import { describe, expect, it } from "vitest";

import { stripHtml } from "@/components/messages/strip-html";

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
});
