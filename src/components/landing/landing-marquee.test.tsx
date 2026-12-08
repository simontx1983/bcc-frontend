/**
 * The landing ticker carries slogans only.
 *
 * It used to interleave five "<thing> — not available" items behind a ✕
 * (bought rank, sponsored grades, boosted accounts, bot reviews, paid
 * checkmarks). A first-time visitor read NOT AVAILABLE as features the
 * site lacks (second pass, 2026-12-08, #10); the owner had the items
 * removed, not reworded. This pins what is left and that nothing of the
 * old shape (the ✕ mark, its class, its colour rule) remains.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));
vi.mock("./LandingEmbers", () => ({ LandingEmbers: () => null }));
vi.mock("./LandingLedger", () => ({ LandingLedger: () => null }));
vi.mock("./LandingFloorPeek", () => ({ LandingFloorPeek: () => null }));

import { FloorIntro, MARQUEE_ITEMS } from "./FloorIntro";

afterEach(cleanup);

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

describe("the landing marquee", () => {
  it("is the three slogans, in order, nothing marked unavailable", () => {
    expect([...MARQUEE_ITEMS]).toEqual(["Reputation you can't buy", "Built in public", "The chain remembers"]);
    for (const item of MARQUEE_ITEMS) {
      expect(item).not.toMatch(/not available/i);
      expect(item).not.toMatch(/—/);
    }
  });

  it("renders the list twice for the seamless loop, every item with the dash mark", () => {
    const { container } = render(<FloorIntro />);
    const track = container.querySelector(".bcc-ldg-marquee-track");
    expect(track).not.toBeNull();
    const items = [...track!.children];
    expect(items).toHaveLength(MARQUEE_ITEMS.length * 2);
    for (const el of items) {
      expect(el.querySelector(".bcc-ldg-marquee-em")?.textContent).toBe("—");
      expect(el.querySelector(".bcc-ldg-marquee-x")).toBeNull();
      expect(el.querySelector("svg")).toBeNull();
    }
    expect(track!.textContent).not.toMatch(/not available/i);
  });

  it("stays decorative: the ticker is aria-hidden, as it was", () => {
    const { container } = render(<FloorIntro />);
    expect(container.querySelector(".bcc-ldg-marquee")).toHaveAttribute("aria-hidden");
  });

  it("the ✕ mark's colour rule left with the items", () => {
    const css = read("src/app/globals.css");
    expect(css).not.toMatch(/^\s*\.bcc-ldg-marquee-track \.bcc-ldg-marquee-x\s*\{/m);
    expect(css).toContain(".bcc-ldg-marquee-track .bcc-ldg-marquee-em { color: var(--bcc-accent-text-primary);");
    expect(read("src/components/landing/FloorIntro.tsx")).not.toMatch(/from "lucide-react"/);
  });
});
