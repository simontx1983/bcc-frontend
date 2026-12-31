import { describe, expect, it } from "vitest";

import { operatorTextLength, readOperatorText } from "@/lib/validators/operator-description";

describe("readOperatorText", () => {
  it("reads stored text as plain words: entities, line endings, edges", () => {
    expect(readOperatorText("  Fees &lt; 5% &amp; no surprises.\r\nSecond line. \n")).toBe(
      "Fees < 5% & no surprises.\nSecond line.",
    );
  });

  it.each([undefined, null, "", "   \n "])("is empty for %j", (stored) => {
    expect(readOperatorText(stored)).toBe("");
  });
});

it("counts characters as the server does, not UTF-16 units", () => {
  expect(operatorTextLength("ab🚀")).toBe(3);
});
