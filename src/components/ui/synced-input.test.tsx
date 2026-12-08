/**
 * SyncedInput: a GET form's search field shows the value the URL now has,
 * without being replaced, so keyboard focus survives a search, browser
 * Back and a CLEAR link. Text typed but not yet sent stays until the
 * value really changes.
 */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { SyncedInput } from "@/components/ui/SyncedInput";

afterEach(cleanup);

const field = (q: string) => <SyncedInput aria-label="Search" type="search" name="q" defaultValue={q} />;

describe("SyncedInput", () => {
  it("takes a new value in place, keeping the element and its focus", () => {
    const view = render(field("forge"));
    const input = screen.getByRole("searchbox", { name: "Search" });
    input.focus();
    view.rerender(field("workshop"));
    expect(screen.getByRole("searchbox", { name: "Search" })).toBe(input);
    expect(input).toHaveValue("workshop");
    expect(document.activeElement).toBe(input);
    view.rerender(field(""));
    expect(input).toHaveValue("");
    expect(document.activeElement).toBe(input);
  });

  it("leaves unsent typing alone while the value is unchanged", () => {
    const view = render(field("forge"));
    const input = screen.getByRole("searchbox", { name: "Search" });
    fireEvent.change(input, { target: { value: "forge and" } });
    view.rerender(field("forge"));
    expect(input).toHaveValue("forge and");
  });
});
