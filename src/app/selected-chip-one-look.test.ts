import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

// One selected-chip look everywhere: the accent fill from filter-kit. The
// members page used to paint its selected chips ink-black ("All"), a per-kind
// colour, or cream, which was near invisible on dark and black on light.
describe("the members filter chips", () => {
  const source = readFileSync(resolve(process.cwd(), "src/app/(main)/(app)/members/page.tsx"), "utf8");

  it("take the shared chip class, with no colour of their own for the selected one", () => {
    expect(source).toContain("filterChipClass(isActive)");
    expect(source).not.toContain("activeStyle");
    expect(source).not.toContain("REFINE_ACTIVE_STYLE");
  });
});
