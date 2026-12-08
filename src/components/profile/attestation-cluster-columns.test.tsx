/**
 * The cluster's columns (§J trust-not-adversarial weighting): three equal
 * columns, one button each, in reading order VOUCH → BACK → REPORT, and on
 * a phone one column in the same order. REPORT stays the quieter action by
 * tone and size, not by a narrower column.
 *
 * It was a 2fr/1fr grid with VOUCH and BACK stacked in the wide column and
 * REPORT in the narrow one, which at desktop widths left BACK alone on a
 * second row with an empty cell beside it (second pass, 2026-12-08). The
 * wrapper that stacked them had itself fixed REPORT wrapping under VOUCH
 * (member header review, 2026-12-03). Entity pages render the same cluster.
 */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useAttestations", () => ({
  useCastAttestation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, variables: undefined }),
  useRevokeAttestation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, variables: undefined }),
}));
vi.mock("@/components/profile/SlotHoldersPicker", () => ({ SlotHoldersPicker: () => null }));

const { AttestationActionCluster } = await import("@/components/profile/AttestationActionCluster");

afterEach(cleanup);

const allow = { allowed: true, unlock_hint: null };

/** The grid cell (direct child of the grid) an element sits in. */
function cellOf(grid: HTMLElement, el: HTMLElement): Element {
  let n: HTMLElement = el;
  while (n.parentElement !== null && n.parentElement !== grid) n = n.parentElement;
  return n;
}

describe("AttestationActionCluster columns", () => {
  it("three equal columns: VOUCH, BACK and REPORT each in their own cell, in that order", () => {
    render(
      <AttestationActionCluster
        targetKind="user_profile"
        targetId={7}
        canVouch={allow}
        canStandBehind={allow}
        canReport={allow}
      />,
    );
    const grid = screen.getByRole("region", { name: "Vouch, back and report" });
    expect(grid.className).toContain("grid-cols-1");
    expect(grid.className).toContain("sm:grid-cols-3");
    // No wide/narrow split any more: that is what orphaned BACK.
    expect(grid.className).not.toMatch(/2fr/);

    const cells = [...grid.children];
    const vouch = cellOf(grid, screen.getByRole("button", { name: /^vouch$/i }));
    const back = cellOf(grid, screen.getByRole("button", { name: /^back/i }));
    const report = cellOf(grid, screen.getByRole("button", { name: /^report$/i }));
    expect(new Set([vouch, back, report]).size).toBe(3);
    expect(cells.indexOf(vouch)).toBe(0);
    expect(cells.indexOf(back)).toBe(1);
    expect(cells.indexOf(report)).toBe(2);
  });

  it("no wrapper cell: every grid child is one button's own block", () => {
    render(
      <AttestationActionCluster
        targetKind="user_profile"
        targetId={7}
        canVouch={allow}
        canStandBehind={allow}
        canReport={allow}
      />,
    );
    const grid = screen.getByRole("region", { name: "Vouch, back and report" });
    const buttonCells = [...grid.children].filter((c) => c.querySelector("button") !== null);
    expect(buttonCells).toHaveLength(3);
    for (const cell of buttonCells) {
      expect(cell.querySelectorAll("button")).toHaveLength(1);
    }
  });

  it("BACK without VOUCH: BACK takes the first cell, REPORT the second", () => {
    render(
      <AttestationActionCluster targetKind="user_profile" targetId={7} canStandBehind={allow} canReport={allow} />,
    );
    const grid = screen.getByRole("region", { name: "Vouch, back and report" });
    expect(screen.queryByRole("button", { name: /^vouch$/i })).toBeNull();
    const cells = [...grid.children];
    expect(cells).toHaveLength(2);
    expect(cells[0]?.contains(screen.getByRole("button", { name: /^back/i }))).toBe(true);
    expect(cells[1]?.contains(screen.getByRole("button", { name: /^report$/i }))).toBe(true);
  });

  it("REPORT alone (no vouch or back offered): no empty cell before it", () => {
    render(<AttestationActionCluster targetKind="user_profile" targetId={7} canReport={allow} />);
    const grid = screen.getByRole("region", { name: "Vouch, back and report" });
    expect(grid.children[0]?.textContent).toContain("REPORT");
  });
});
