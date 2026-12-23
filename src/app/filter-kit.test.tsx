/**
 * Vibe audit #9 (2026-12-03): the filter controls came from different kits.
 *
 * Explore had cream "cardstock" selects and search inside dark panels; the
 * selected chip was cyan on Explore and ink-black on Communities and its
 * Halls tab; Communities had an APPLY button; and a signed-out visitor was
 * offered "My communities". Now:
 * - every filter select, label and checkbox toggle takes the filter kit's
 *   classes (src/components/ui/filter-kit.ts), on the theme's input and chip
 *   tokens, and every scope or chain chip takes filterChipClass;
 * - the search field (ScopedSearchField) loses its cream "cardstock" tone,
 *   which had no callers left, and takes the kit's label;
 * - the Communities chain select applies on change (AutoSubmitSelect), and
 *   APPLY stays only for visitors without JavaScript;
 * - "My communities" isn't offered when signed out.
 *
 * The kit is a plain module: the server pages call it (a function exported
 * from a "use client" module can't be called on the server, UI audit B-01).
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const kit = await import("@/components/ui/filter-kit");
const { filterChipClass: reExported } = await import("@/components/ui/FilterChipRow");
const { AutoSubmitSelect } = await import("@/components/ui/AutoSubmitSelect");
const { ValidatorFilters } = await import("@/components/directory/ValidatorFilters");
const { DirectoryFilters } = await import("@/components/directory/DirectoryFilters");
const { ScopedSearchField } = await import("@/components/search/ScopedSearchField");
import type { DirectoryFilters as Filters } from "@/hooks/useDirectory";

afterEach(cleanup);

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8").replace(/\r\n/g, "\n");

const CREAM = /\b(?:bg-cardstock|text-ink|ring-cardstock-edge|border-cardstock-edge|text-cardstock-deep|bg-ink|accent-blueprint)\b/;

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

describe("the kit", () => {
  it("is a plain module the server can call, and FilterChipRow re-exports its chip", () => {
    expect(read("src/components/ui/filter-kit.ts")).not.toMatch(/^["']use client["']/m);
    expect(reExported).toBe(kit.filterChipClass);
  });

  it("selects use the theme's input tokens, a 44px box and 16px text; nothing cream", () => {
    expect(kit.FILTER_SELECT_CLASS).toMatch(/\bbg-bcc-input-bg\b/);
    expect(kit.FILTER_SELECT_CLASS).toMatch(/\bborder-bcc-input-border\b/);
    expect(kit.FILTER_SELECT_CLASS).toMatch(/\bmin-h-\[44px\]/);
    expect(kit.FILTER_SELECT_CLASS).toMatch(/\btext-base\b/);
    // The global focus ring shows: nothing suppresses it.
    expect(kit.FILTER_SELECT_CLASS).not.toMatch(/outline-none/);
    for (const cls of [kit.FILTER_SELECT_CLASS, kit.FILTER_LABEL_CLASS, kit.FILTER_TOGGLE_CLASS, kit.filterChipClass(true), kit.filterChipClass(false)]) {
      expect(cls).not.toMatch(CREAM);
    }
  });

  it("a checked toggle looks like a selected chip", () => {
    expect(kit.filterChipClass(true)).toContain("bg-bcc-accent text-bcc-on-accent");
    expect(kit.FILTER_TOGGLE_CLASS).toContain("has-[:checked]:bg-bcc-accent has-[:checked]:text-bcc-on-accent");
  });

  it("the search field has one look: input tokens, the kit's label, and no cream tone left", () => {
    const { container } = render(
      <ScopedSearchField label="SEARCH" placeholder="Search…" value="x" onChange={() => {}} onClear={() => {}} maxLength={10} />,
    );
    expect(screen.getByLabelText("SEARCH").className).toMatch(/\bbg-bcc-input-bg\b/);
    expect(screen.getByText("SEARCH").className).toBe(kit.FILTER_LABEL_CLASS);
    expect(container.innerHTML).not.toMatch(CREAM);
    // The code, not the docblock (which names the removed tone).
    expect(read("src/components/search/ScopedSearchField.tsx")).not.toMatch(/\bcardstock\s*:\s*\{|\btone\?\s*:/);
  });
});

describe("Explore's filters take the kit", () => {
  it("Validators: the search, both selects, the chips and every label are themed", () => {
    render(<ValidatorFilters value={FILTERS} onChange={() => {}} />);
    for (const name of ["CHAIN", "SORT BY"]) {
      expect(screen.getByLabelText(name).className).toBe(kit.FILTER_SELECT_CLASS);
    }
    // The selected chip is the accent fill (filterChipClass), the others not.
    const any = within(screen.getByRole("group", { name: "TRUST" })).getByRole("button", { name: "ANY" });
    expect(any.className).toContain(kit.filterChipClass(true));
    const elite = within(screen.getByRole("group", { name: "TRUST" })).getByRole("button", { name: "ELITE" });
    expect(elite.className).toContain(kit.filterChipClass(false));
    const bar = screen.getByRole("region", { name: "Validator filters" });
    expect(bar.innerHTML).not.toMatch(CREAM);
  });

  it("Projects and NFT Collections: the standing toggle, the sort select and the trust chips are themed", () => {
    render(<DirectoryFilters value={{ ...FILTERS, kind: "project" } as Filters} onChange={() => {}} />);
    expect(screen.getByLabelText("SORT BY").className).toBe(kit.FILTER_SELECT_CLASS);
    expect(within(screen.getByRole("group", { name: "TRUST" })).getByRole("button", { name: "ANY" }).className).toContain(kit.filterChipClass(true));
    expect(screen.getByText("GOOD STANDING ONLY").closest("label")?.className).toBe(kit.FILTER_TOGGLE_CLASS);
    const bar = screen.getByRole("region", { name: "Directory filters" });
    expect(bar.innerHTML).not.toMatch(CREAM);
  });

  it("chain (or standing) and sort sit in one group, so they wrap together", () => {
    render(<ValidatorFilters value={FILTERS} onChange={() => {}} />);
    const group = screen.getByLabelText("CHAIN").closest("div.flex.w-full.gap-4");
    expect(group).not.toBeNull();
    expect(group?.contains(screen.getByLabelText("SORT BY"))).toBe(true);
    expect(group?.contains(screen.getByLabelText("SEARCH"))).toBe(false);
  });
});

describe("AutoSubmitSelect applies on change", () => {
  it("submits its form when the choice changes, and still calls the caller's onChange", () => {
    const onSubmit = vi.fn((e: Event) => e.preventDefault());
    const onChange = vi.fn();
    render(
      <form onSubmit={(e) => onSubmit(e.nativeEvent)}>
        <AutoSubmitSelect aria-label="Chain" name="chain" defaultValue="" onChange={onChange}>
          <option value="">All</option>
          <option value="osmosis">Osmosis</option>
        </AutoSubmitSelect>
      </form>,
    );
    fireEvent.change(screen.getByLabelText("Chain"), { target: { value: "osmosis" } });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("falls back to submit() where requestSubmit() is missing (Safari before 16)", () => {
    render(
      <form aria-label="Filters">
        <AutoSubmitSelect aria-label="Chain" name="chain" defaultValue="">
          <option value="">All</option>
          <option value="osmosis">Osmosis</option>
        </AutoSubmitSelect>
      </form>,
    );
    const form = screen.getByRole("form", { name: "Filters" }) as HTMLFormElement;
    Object.defineProperty(form, "requestSubmit", { value: undefined, configurable: true });
    const submit = vi.fn();
    Object.defineProperty(form, "submit", { value: submit, configurable: true });
    expect(() => fireEvent.change(screen.getByLabelText("Chain"), { target: { value: "osmosis" } })).not.toThrow();
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it("follows a changed defaultValue (browser Back, CLEAR) on the same node, so focus stays", () => {
    // Inside next/form the page isn't remounted when the URL changes, and
    // React doesn't apply a changed defaultValue to a mounted <select>.
    const view = (chain: string) => (
      <form onSubmit={(e) => e.preventDefault()}>
        <AutoSubmitSelect aria-label="Chain" name="chain" defaultValue={chain}>
          <option value="">All</option>
          <option value="cosmos">Cosmos</option>
          <option value="osmosis">Osmosis</option>
        </AutoSubmitSelect>
      </form>
    );
    const { rerender } = render(view(""));
    const select = screen.getByLabelText("Chain") as HTMLSelectElement;
    select.focus();
    fireEvent.change(select, { target: { value: "cosmos" } }); // the pick
    rerender(view("cosmos")); // its navigation lands
    expect(select.value).toBe("cosmos");
    rerender(view("")); // Back, or CLEAR: the URL has no chain again
    expect(select.value).toBe("");
    // The same node, not a remount (a re-key would drop keyboard focus).
    expect(screen.getByLabelText("Chain")).toBe(select);
    expect(document.activeElement).toBe(select);
  });

  it("keeps a fresh pick while the page re-renders with the same defaultValue (before its navigation lands)", () => {
    // The resync must follow a CHANGED defaultValue only. Run on every render,
    // it would undo the pick on any re-render that comes first.
    const view = (chain: string) => (
      <form onSubmit={(e) => e.preventDefault()}>
        <AutoSubmitSelect aria-label="Chain" name="chain" defaultValue={chain}>
          <option value="">All</option>
          <option value="cosmos">Cosmos</option>
        </AutoSubmitSelect>
      </form>
    );
    const { rerender } = render(view(""));
    const select = screen.getByLabelText("Chain") as HTMLSelectElement;
    fireEvent.change(select, { target: { value: "cosmos" } });
    rerender(view(""));
    expect(select.value).toBe("cosmos");
  });
});

describe("the group lists take the kit (/communities and Explore's group tabs)", () => {
  // One filter panel for every group list: CommunityFilters.
  const picker = read("src/components/communities/CommunityFilters.tsx");

  it("Halls have no chain chips of their own, and the Type chips are gone", () => {
    // The Halls list's own chain chips are gone: its filters are these.
    expect(read("src/components/communities/HallsTabPanel.tsx")).not.toMatch(/filterChipClass|ChainFilterStrip/);
    // One kind of group per list since 2026-12-18: no Type chips.
    expect(picker).not.toMatch(/filterChipClass|ChipScrollRow|TYPE_LABEL_ID/);
    expect(picker).not.toMatch(CREAM);
  });

  it("NFT Collections' views use the shared chip look", () => {
    const views = read("src/app/(main)/(app)/explore/NftCollectionsViews.tsx");
    expect(views).toContain("className={`${HIT_AREA_44} inline-flex min-h-[36px] items-center ${filterChipClass(active)}`}");
    expect(views).not.toMatch(CREAM);
  });

  it("uses the shared panel, a labelled chain select and the common search input", () => {
    expect(picker).toContain('<DirectoryFilterPanel label="Community filters">');
    expect(picker.match(/className=\{FILTER_SELECT_CLASS\}/g)).toHaveLength(1);
    expect(picker).toContain("className={FILTER_SEARCH_INPUT_CLASS}");
    expect(picker).toContain('htmlFor={CHAIN_SELECT_ID}');
    expect(picker).not.toContain('name="trust"');
  });

  it("the chain applies on change; the search submits on Enter or the magnifier, without JavaScript too", () => {
    expect(picker).toMatch(/<AutoSubmitSelect[\s\S]*?className=\{FILTER_SELECT_CLASS\}/);
    // No plain <select> element (its comment may still say "<select>").
    expect(picker).not.toMatch(/<select\s+(?:id|name|className|defaultValue)=/);
    expect(picker.match(/<AutoSubmitSelect\b/g)).toHaveLength(1);
    expect(picker).toMatch(/<button\s+type="submit"\s+aria-label="Search"/);
    expect(picker).not.toMatch(CREAM);
  });

  it("the chain form is next/form to the list's own path, so stepping through chains with the keyboard keeps focus", () => {
    // On Windows, ArrowDown on a closed select fires `change` at every step.
    // A native GET form reloaded the page and dropped focus to <body>; next/form
    // navigates on the client (and is a plain GET form without JavaScript).
    expect(picker).toMatch(/^import Form from "next\/form";$/m);
    expect(picker).toMatch(/<Form\s+action=\{path\}/);
    expect(picker).not.toMatch(/<form\b/);
  });
});
