/**
 * Vibe audit #8 (2026-12-03): Explore on desktop was one card per row.
 *
 * Both Explore pages (Validators; Projects and Creators) put a 300px
 * filter panel beside the grid. At 1440 the centre column left the grid
 * about 510px, so the 316px cards stacked one per row and Validators
 * scrolled about 11,800px. The filters now sit in a bar above the grid, as
 * on Members, and the grid takes the full width (two cards per row at
 * 1440; the browser check is in the PR).
 *
 * jsdom does no layout, so this pins the structure: the pages stack the
 * filters over the results with no side column, and each filter bar keeps
 * its fields in one row and its chip rows in the next.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const { ValidatorFilters } = await import("@/components/directory/ValidatorFilters");
const { DirectoryFilters } = await import("@/components/directory/DirectoryFilters");
import type { DirectoryFilters as Filters } from "@/hooks/useDirectory";

afterEach(cleanup);

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8").replace(/\r\n/g, "\n");

const FILTERS = {
  q: "",
  kind: "validator",
  tier: null,
  chain: null,
  status: null,
  sort: "trust",
  goodStandingOnly: false,
  minSelfStake: null,
} as unknown as Filters;

/** The element's parent: the row it sits in. */
const rowOf = (el: HTMLElement) => el.closest("section > div") as HTMLElement;

describe("the Explore pages stack the filters over a full-width grid", () => {
  for (const file of ["src/app/(main)/(app)/explore/page.tsx", "src/app/(main)/(app)/explore/KindDirectoryPage.tsx"]) {
    it(file, () => {
      const src = read(file);
      expect(src).not.toMatch(/grid-cols-\[300px_1fr\]/);
      expect(src).not.toMatch(/<aside/);
      // One column: the filter bar, then the results.
      expect(src).toMatch(/<div className="mx-auto mt-5 flex max-w-\[1560px\] flex-col gap-5 px-4 sm:px-7">\n\s+<(?:Validator|Directory)Filters value=\{filters\} onChange=\{handleChange\} \/>\n\n\s+<section>\n\s+<DirectoryResults/);
    });
  }
});

describe("Validators' filter bar: fields in one row, chips in the next", () => {
  it("search, chain and sort share the first row; status and tier the second", () => {
    render(<ValidatorFilters value={FILTERS} onChange={() => {}} />);
    const bar = screen.getByRole("region", { name: "Validator filters" });
    const fields = rowOf(screen.getByLabelText("SEARCH"));
    expect(rowOf(screen.getByLabelText("CHAIN"))).toBe(fields);
    expect(rowOf(screen.getByLabelText("SORT BY"))).toBe(fields);
    expect(fields.className).toContain("flex-wrap");

    const chips = within(bar).getByText("STATUS").closest("section > div") as HTMLElement;
    expect(chips).not.toBe(fields);
    expect(within(chips).getByText("TIER")).toBeTruthy();
    // Fields first, then chips, in reading and Tab order.
    expect(fields.compareDocumentPosition(chips) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("Projects' and Creators' filter bar: the same shape", () => {
  it("search, standing and sort share the first row; tier is below", () => {
    render(<DirectoryFilters value={{ ...FILTERS, kind: "project" } as Filters} onChange={() => {}} />);
    const fields = rowOf(screen.getByLabelText("SEARCH"));
    expect(rowOf(screen.getByLabelText("SORT BY"))).toBe(fields);
    expect(rowOf(screen.getByText("GOOD STANDING ONLY"))).toBe(fields);
    const tier = screen.getByText("TIER");
    expect(fields.contains(tier)).toBe(false);
    expect(fields.compareDocumentPosition(tier) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
