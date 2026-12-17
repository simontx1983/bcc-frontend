import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));
vi.mock("./LandingEmbers", () => ({ LandingEmbers: () => null }));
vi.mock("./LandingLedger", () => ({ LandingLedger: () => null }));
vi.mock("./LandingFloorPosts", () => ({ LandingFloorPosts: () => null }));
vi.mock("./LandingHalls", () => ({ LandingHalls: () => null }));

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
    "Trust is earned, not bought", "Backed by members", "Built in public",
  ]);
  const loop = screen.getByRole("heading", { level: 2, name: "Five moves. Build a record of trust." }).closest("section")!;
  expect(within(loop).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual([
    "Discover", "Signal", "Record", "Compound", "Access →",
  ]);
});

it("offers the validators before the floor's latest posts", () => {
  render(<FloorIntro />);
  const find = screen.getByRole("heading", { level: 2, name: "Find a validator" });
  const floor = screen.getByText("On the floor right now");
  expect(find.compareDocumentPosition(floor) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it("keeps sponsored exposure separate from earned reputation and organic ranking", () => {
  render(<FloorIntro />);
  const pillars = screen.getByRole("heading", { level: 2, name: "What the floor stands for" }).closest("section")!;
  expect(within(pillars).getByText(/clearly labeled sponsored placements for extra exposure/i)).toBeInTheDocument();
  expect(within(pillars).getByText(/payment cannot change Trust Scores, tiers, badges, verification, or organic ranking/i)).toBeInTheDocument();
});

it("preserves landing typography under the base heading rules", () => {
  const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");
  const rules = css.match(/(?:^|\n)\s*(?:h1,\s*h2,\s*h3|\.bcc-ldg-root|\.bcc-ldg-eyebrow|\.bcc-ldg-step h3)\s*\{[^}]*\}/g) ?? [];
  expect(rules).toHaveLength(4);
  const style = document.createElement("style");
  style.textContent = rules.join("\n");
  document.head.appendChild(style);
  try {
    render(<FloorIntro />);
    const eyebrow = getComputedStyle(screen.getByRole("heading", { name: "What the floor stands for" }));
    expect(eyebrow.fontWeight).toBe("400");
    expect(eyebrow.lineHeight).toBe("1.55");
    const step = getComputedStyle(screen.getByRole("heading", { name: "Discover" }));
    expect(step.fontWeight).toBe("500");
    expect(step.letterSpacing).toBe("normal");
  } finally {
    style.remove();
  }
});
