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
 * filters over the results with no side column, and each filter panel
 * keeps its fields in one row and its chip rows in the next. Short choice
 * sets (status, trust) are chips, so every option is in view; on a phone
 * each chip row is one line that scrolls sideways.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const explore = vi.hoisted(() => ({
  pathname: "/explore/validators",
  params: new URLSearchParams(),
  router: { replace: vi.fn() },
  results: "cards" as "cards" | "loading" | "empty" | "error",
}));
vi.mock("next/navigation", () => ({
  usePathname: () => explore.pathname,
  useSearchParams: () => explore.params,
  useRouter: () => explore.router,
}));
vi.mock("@/components/directory/DirectoryResults", () => ({
  DirectoryResults: () => {
    if (explore.results === "loading") return <p role="status">Loading results</p>;
    if (explore.results === "empty") return <h2>No matches</h2>;
    if (explore.results === "error") return <p role="alert">Results unavailable</p>;
    return <h3>Example card</h3>;
  },
}));

const { ValidatorFilters } = await import("@/components/directory/ValidatorFilters");
const { DirectoryFilters } = await import("@/components/directory/DirectoryFilters");
const { ValidatorDirectoryPage } = await import("@/app/(main)/(app)/explore/ValidatorDirectoryPage");
const { KindDirectoryPage } = await import("@/app/(main)/(app)/explore/KindDirectoryPage");
import type { DirectoryFilters as Filters } from "@/hooks/useDirectory";

afterEach(() => {
  cleanup();
  explore.results = "cards";
});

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

describe("the Explore pages stack the filters over a full-width grid", () => {
  for (const file of ["src/app/(main)/(app)/explore/ValidatorDirectoryPage.tsx", "src/app/(main)/(app)/explore/KindDirectoryPage.tsx"]) {
    it(file, () => {
      const src = read(file);
      expect(src).not.toMatch(/grid-cols-\[300px_1fr\]/);
      expect(src).not.toMatch(/<aside/);
      // One column: the filter bar, then the results.
      expect(src).toMatch(/<div className="mx-auto mt-5 flex max-w-\[1560px\] flex-col gap-5 px-4 sm:px-7">\n\s+<(?:Validator|Directory)Filters value=\{filters\} onChange=\{handleChange\} \/>\n\n\s+<section\b[^>]*>\n\s+<h2\b[^\n]*<\/h2>\n\s+<DirectoryResults/);
    });
  }
});

describe("Explore results have a section level between the page and card headings", () => {
  it.each([
    ["/explore/validators", null, "Validator results"],
    ["/explore/projects", "project", "Project results"],
    ["/explore/creators", "creator", "NFT collection results"],
  ] as const)("%s keeps a named section in every result state", (path, kind, label) => {
    explore.pathname = path;
    const page = () => kind === null ? <ValidatorDirectoryPage /> : <KindDirectoryPage kind={kind} />;
    const view = render(page());
    const region = screen.getByRole("region", { name: label });
    const heading = within(region).getByRole("heading", { level: 2, name: label });
    expect(region).toHaveAttribute("aria-labelledby", heading.id);
    expect(screen.getAllByRole("heading").map((element) => element.tagName)).toEqual(["H1", "H2", "H3"]);
    expect(screen.getByRole("heading", { level: 1, name: "Explore" })).toBeInTheDocument();
    expect(within(region).getByRole("heading", { level: 3, name: "Example card" })).toBeInTheDocument();

    for (const state of ["loading", "empty", "error"] as const) {
      explore.results = state;
      view.rerender(page());
      const currentRegion = screen.getByRole("region", { name: label });
      expect(within(currentRegion).getByRole("heading", { level: 2, name: label })).toHaveAttribute("id", heading.id);
      expect(currentRegion).toHaveAttribute("aria-labelledby", heading.id);
      expect(within(currentRegion).queryByRole("heading", { level: 3 })).toBeNull();
    }
  });
});

/** The element's row: the panel's direct child it sits in. */
const rowOf = (el: HTMLElement) => el.closest("section > div") as HTMLElement;

describe("Validators' filter panel: fields in one row, chips in the next", () => {
  it("search, chain and sort share the first row; status and trust chips the second", () => {
    render(<ValidatorFilters value={FILTERS} onChange={() => {}} />);
    const panel = screen.getByRole("region", { name: "Validator filters" });
    const fields = rowOf(screen.getByLabelText("SEARCH"));
    expect(rowOf(screen.getByLabelText("CHAIN"))).toBe(fields);
    expect(rowOf(screen.getByLabelText("SORT BY"))).toBe(fields);
    expect(fields.className).toContain("flex-wrap");

    const status = within(panel).getByRole("group", { name: "STATUS" });
    const trust = within(panel).getByRole("group", { name: "TRUST" });
    expect(fields.contains(status)).toBe(false);
    expect(rowOf(status)).toBe(rowOf(trust));
    // Fields first, then chips, in reading and Tab order.
    expect(fields.compareDocumentPosition(status) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(panel).queryByRole("combobox", { name: "STATUS" })).toBeNull();
    expect(within(panel).queryByRole("combobox", { name: "TRUST" })).toBeNull();
  });

  it("status and trust chips keep the other filters, and Any clears the tier", () => {
    const onChange = vi.fn();
    render(<ValidatorFilters value={{ ...FILTERS, q: "node", chain: "cosmos", tier: "elite" }} onChange={onChange} />);
    fireEvent.click(within(screen.getByRole("group", { name: "STATUS" })).getByRole("button", { name: "LOCKED OUT" }));
    expect(onChange).toHaveBeenLastCalledWith({ ...FILTERS, q: "node", chain: "cosmos", tier: "elite", status: "jailed" });
    const trust = screen.getByRole("group", { name: "TRUST" });
    expect(within(trust).getByRole("button", { name: "ELITE" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(within(trust).getByRole("button", { name: "ANY" }));
    expect(onChange).toHaveBeenLastCalledWith({ ...FILTERS, q: "node", chain: "cosmos", tier: null });
  });

  it("each chip row is one sideways line on a phone, wrapping from sm", () => {
    render(<ValidatorFilters value={FILTERS} onChange={() => {}} />);
    for (const name of ["STATUS", "TRUST"]) {
      const row = screen.getByRole("group", { name });
      expect(row.className.split(" ")).toEqual(expect.arrayContaining(["overflow-x-auto", "sm:flex-wrap", "max-sm:-mx-4"]));
    }
  });
});

describe("Projects' and NFT Collections' filter panel: the same shape", () => {
  it("search, standing and sort share the first row; trust is below", () => {
    render(<DirectoryFilters value={{ ...FILTERS, kind: "project" } as Filters} onChange={() => {}} />);
    const fields = rowOf(screen.getByLabelText("SEARCH"));
    expect(rowOf(screen.getByLabelText("SORT BY"))).toBe(fields);
    expect(rowOf(screen.getByText("GOOD STANDING ONLY"))).toBe(fields);
    const trust = screen.getByRole("group", { name: "TRUST" });
    expect(fields.contains(trust)).toBe(false);
    expect(fields.compareDocumentPosition(trust) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("a trust chip preserves the collection kind and current search", () => {
    const onChange = vi.fn();
    render(<DirectoryFilters value={{ ...FILTERS, kind: "creator", q: "collection" }} onChange={onChange} />);
    fireEvent.click(within(screen.getByRole("group", { name: "TRUST" })).getByRole("button", { name: "TRUSTED" }));
    expect(onChange).toHaveBeenLastCalledWith({ ...FILTERS, kind: "creator", q: "collection", tier: "trusted" });
  });
});
