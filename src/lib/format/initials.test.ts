import { describe, expect, it } from "vitest";

import { deriveInitials } from "@/lib/format/initials";

describe("deriveInitials", () => {
  it.each([
    ["Phillip Walker", "x", "PW"],
    ["", "@blue-collar-bot", "BC"],
    [null, "u_expocas", "EX"],
    ["Q", "x", "Q"],
    ["", "", ""],
  ])("%j / %j is %j", (name, handle, initials) => {
    expect(deriveInitials(name, handle)).toBe(initials);
  });

  it.each([
    ["Mara \u{1F680}", "M\u{1F680}"],
    ["\u{1F680}\u{1F6E0}\uFE0F Works", "\u{1F680}W"],
    ["\u{1F1E9}\u{1F1EA} Node", "\u{1F1E9}\u{1F1EA}N"],
    ["\u{1F469}\u200D\u{1F680}ada", "\u{1F469}\u200D\u{1F680}A"],
    ["\u{1F680}", "\u{1F680}"],
  ])("%s keeps an emoji or a flag whole", (name, initials) => {
    expect(deriveInitials(name, "x")).toBe(initials);
  });
});
