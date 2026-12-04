import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));
vi.mock("./LandingEmbers", () => ({ LandingEmbers: () => null }));
vi.mock("./LandingLedger", () => ({ LandingLedger: () => null }));
vi.mock("./LandingFloorPeek", () => ({ LandingFloorPeek: () => null }));

import { FloorIntro } from "./FloorIntro";

afterEach(cleanup);

it("keeps a sequential landing outline when the live ledger and feed peek have no content", () => {
  render(<FloorIntro />);
  const headings = screen.getAllByRole("heading");
  const levels = headings.map((heading) => Number(heading.tagName.slice(1)));
  expect(levels[0]).toBe(1);
  expect(levels.filter((level) => level === 1)).toHaveLength(1);
  for (let index = 1; index < levels.length; index += 1) {
    expect(levels[index]).toBeLessThanOrEqual(levels[index - 1]! + 1);
  }
});

it("groups the three pillars and five process steps beneath their existing section labels", () => {
  render(<FloorIntro />);
  const pillars = screen.getByRole("heading", { level: 2, name: "What the floor stands for" }).closest("section")!;
  expect(within(pillars).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual([
    "Earned, not bought", "Backed by members", "Built in public",
  ]);
  const loop = screen.getByRole("heading", { level: 2, name: "Five moves. Build a record of trust." }).closest("section")!;
  expect(within(loop).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual([
    "Discover", "Signal", "Record", "Compound", "Access →",
  ]);
});
