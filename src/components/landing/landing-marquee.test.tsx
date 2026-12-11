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

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));
vi.mock("./LandingEmbers", () => ({ LandingEmbers: () => null }));
vi.mock("./LandingLedger", () => ({ LandingLedger: () => null }));
vi.mock("./LandingFloorPeek", () => ({ LandingFloorPeek: () => null }));

import { FloorIntro, MARQUEE_ITEMS, MARQUEE_REPEATS } from "./FloorIntro";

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

  it("renders two identical halves, each the slogans repeated, every item with the dash mark", () => {
    const { container } = render(<FloorIntro />);
    const track = container.querySelector(".bcc-ldg-marquee-track");
    expect(track).not.toBeNull();
    const items = [...track!.children];
    expect(items).toHaveLength(MARQUEE_ITEMS.length * MARQUEE_REPEATS * 2);
    // The loop slides by half the track and restarts, so the two halves
    // must read the same for the seam to be invisible.
    const texts = items.map((el) => el.textContent);
    const halfLength = texts.length / 2;
    expect(texts.slice(0, halfLength)).toEqual(texts.slice(halfLength));
    expect(texts.slice(0, MARQUEE_ITEMS.length).map((t) => t?.replace(/^—/, ""))).toEqual([...MARQUEE_ITEMS]);
    for (const el of items) {
      expect(el.querySelector(".bcc-ldg-marquee-em")?.textContent).toBe("—");
      expect(el.querySelector(".bcc-ldg-marquee-x")).toBeNull();
      expect(el.querySelector("svg")).toBeNull();
    }
    expect(track!.textContent).not.toMatch(/not available/i);
  });

  it("a half is wide enough for a 2560px bar, and the duration keeps the old speed", () => {
    // Measured on production at 1440: the three slogans are 219 + 144 + 177px
    // with three 34px gaps, about 642px a copy; the eight-item half was
    // about 2151px in 34s (63px/s). Review of #557: one copy left 55% of a
    // 1440px bar and 67% of a 1920px bar blank at the end of each cycle.
    const ONE_COPY_PX = 642;
    const OLD_SPEED_PX_PER_S = 2151 / 34;
    const half = ONE_COPY_PX * MARQUEE_REPEATS;
    expect(half).toBeGreaterThanOrEqual(2560);

    const css = read("src/app/globals.css");
    const rule = /\.bcc-ldg-marquee-track \{[^}]*animation: bcc-ldg-slide (\d+)s linear infinite/.exec(css);
    expect(rule).not.toBeNull();
    const seconds = Number(rule![1]);
    const speed = half / seconds;
    // Within 10% of the speed the ticker had before the items were removed.
    expect(Math.abs(speed - OLD_SPEED_PX_PER_S) / OLD_SPEED_PX_PER_S).toBeLessThan(0.1);
  });

  it("keeps the repeated slogans decorative and exposes an accessible pause control", () => {
    const { container } = render(<FloorIntro />);
    expect(container.querySelector(".bcc-ldg-marquee")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("button", { name: "Pause landing ticker" })).toHaveAttribute("aria-pressed", "false");
  });

  it("pauses and resumes the marquee when the control is activated", () => {
    const { container } = render(<FloorIntro />);
    const track = container.querySelector(".bcc-ldg-marquee-track");
    const toggle = screen.getByRole("button", { name: "Pause landing ticker" });

    fireEvent.click(toggle);
    expect(track).toHaveClass("is-paused");
    expect(toggle).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(toggle);
    expect(track).not.toHaveClass("is-paused");
    expect(toggle).toHaveAttribute("aria-pressed", "false");
  });

  it("uses a static ticker under reduced motion", () => {
    const css = read("src/app/globals.css");
    expect(css).toMatch(/\.bcc-ldg-root \.bcc-ldg-marquee-track\s*\{[^}]*animation:\s*none\s*!important;[^}]*transform:\s*none\s*!important;/);
    expect(css).toMatch(/\.bcc-ldg-root \.bcc-ldg-marquee-control\s*\{\s*display:\s*none\s*!important;/);
  });

  it("the ✕ mark's colour rule left with the items", () => {
    const css = read("src/app/globals.css");
    expect(css).not.toMatch(/^\s*\.bcc-ldg-marquee-track \.bcc-ldg-marquee-x\s*\{/m);
    expect(css).toContain(".bcc-ldg-marquee-track .bcc-ldg-marquee-em { color: var(--bcc-accent-text-primary);");
    expect(read("src/components/landing/FloorIntro.tsx")).not.toMatch(/from "lucide-react"/);
  });
});
