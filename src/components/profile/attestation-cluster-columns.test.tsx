/**
 * The cluster's columns (§J trust-not-adversarial weighting): VOUCH and BACK
 * share the wide left column, REPORT has the narrow right one, and on a
 * phone the reading order is VOUCH → BACK → REPORT. Placed by DOM order
 * alone, BACK fell into the narrow column and REPORT under VOUCH (member
 * header review, 2026-12-03); entity pages render the same cluster.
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

describe("AttestationActionCluster columns", () => {
  it("VOUCH and BACK share one left cell; REPORT is its own cell after them", () => {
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
    expect(grid.className).toContain("sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]");
    const cellOf = (el: HTMLElement): Element => {
      let n: HTMLElement = el;
      while (n.parentElement !== null && n.parentElement !== grid) n = n.parentElement;
      return n;
    };
    const cells = [...grid.children];
    const vouch = cellOf(screen.getByRole("button", { name: /^vouch$/i }));
    const back = cellOf(screen.getByRole("button", { name: /^back/i }));
    const report = cellOf(screen.getByRole("button", { name: /^report$/i }));
    expect(back).toBe(vouch);
    expect(report).not.toBe(vouch);
    // Grid order: the left cell first (column 1), then REPORT (column 2);
    // on one column that is the reading order VOUCH → BACK → REPORT.
    expect(cells.indexOf(vouch)).toBe(0);
    expect(cells.indexOf(report)).toBe(1);
  });

  it("BACK without VOUCH: BACK still takes the left cell, REPORT the right", () => {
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

  it("REPORT alone (no vouch or back offered): no empty left cell", () => {
    render(<AttestationActionCluster targetKind="user_profile" targetId={7} canReport={allow} />);
    const grid = screen.getByRole("region", { name: "Vouch, back and report" });
    expect(grid.children[0]?.textContent).toContain("REPORT");
  });
});
