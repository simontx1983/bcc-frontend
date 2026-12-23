import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

// The collapsed feed button on a phone is a tab flush to the screen edge. It is
// narrow on purpose (a wider one covered post pictures and avatars), but never
// under the 24px minimum for a tap target.
describe("the collapsed feed tab on a phone", () => {
  const source = readFileSync(resolve(process.cwd(), "src/components/feed/FeedTabs.tsx"), "utf8");

  it("is 24px wide, not 20px", () => {
    expect(source).toContain("max-sm:w-6");
    expect(source).not.toContain("max-sm:w-5");
  });
});
