/**
 * Hints, "(optional)" and chain labels stay readable (E-734, E-731).
 *
 * The hint colour has one default in globals.css, so a field that sets no
 * colour of its own no longer gets Tailwind's fixed grey (2.3:1 in light).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { stripComments } from "@/app/source-comments.testing";
import { resolveColor, tokenContrast, type Theme } from "@/test-support/token-contrast";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf-8").replace(/\r\n/g, "\n");
const CSS = stripComments(read("src/app/globals.css"), "src/app/globals.css");
const CARD = read("src/components/cards/CardFrontFace.tsx");
const THEMES: Theme[] = ["light", "dark"];

/** Every rule whose selector list matches, as its declarations. */
const rules = (selector: RegExp): string[] =>
  [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => selector.test(m[1] ?? "")).map((m) => m[2] ?? "");

describe("the hint in an empty field", () => {
  it("has one readable default for inputs and textareas, without a fade", () => {
    const base = rules(/^\s*input::placeholder,\s*textarea::placeholder\s*$/);
    expect(base).toHaveLength(1);
    expect(base[0]).toMatch(/color: var\(--bcc-text-placeholder\);\s*opacity: 1;/);
  });

  it("is never faded or painted in another colour by a rule of its own", () => {
    const all = rules(/::placeholder/);
    expect(all.length).toBeGreaterThan(1);
    for (const body of all) {
      expect(body).toContain("color: var(--bcc-text-placeholder)");
      expect(body).not.toMatch(/opacity:\s*0?\.\d/);
    }
  });

  it.each(THEMES)("reads at least 4.5:1 on every field ground, %s", (theme) => {
    for (const ground of ["--bcc-input-bg", "--bcc-surface", "--bcc-input-bg-focus"]) {
      expect(tokenContrast("var(--bcc-text-placeholder)", `var(${ground})`, theme)).toBeGreaterThanOrEqual(4.5);
    }
    expect(
      tokenContrast("var(--bcc-text-placeholder)", "var(--bcc-glass-bg-frosted)", theme, "var(--bcc-surface)"),
    ).toBeGreaterThanOrEqual(4.5);
  });
});

it("\"(optional)\" is not faded", () => {
  const [rule, ...more] = rules(/\.bcc-auth-label-optional/);
  expect(more).toEqual([]);
  expect(rule).not.toContain("opacity");
});

describe("a chain's label on a card", () => {
  const chains = [...new Set([...CSS.matchAll(/(--chain-(?!label)[a-z]+)\s*:/g)].map((m) => m[1] ?? ""))];

  /** The label's fill: 17% of the chain's colour over the card. */
  const ground = (colour: string, theme: Theme): string => {
    const [top, card] = [resolveColor(colour, theme), resolveColor("var(--card-surface)", theme)];
    const mix = (a: number, b: number) => Math.round(a * 0.17 + b * 0.83);
    return `rgb(${mix(top.r, card.r)}, ${mix(top.g, card.g)}, ${mix(top.b, card.b)})`;
  };

  it("uses the label's own text colour, and a neutral look for a chain without a colour", () => {
    expect(CARD).toContain('color: "var(--chain-label-text)"');
    expect(CARD).toContain("`var(--chain-${slug}, var(--bcc-bg-sunken))`");
    expect(CARD).toContain("`var(--chain-${slug}, var(--bcc-text-secondary))`");
    expect(CARD).not.toContain("`var(--chain-${slug})`");
  });

  it.each(THEMES)("reads at least 4.5:1 on every chain's fill and the neutral one, %s", (theme) => {
    expect(chains.length).toBeGreaterThanOrEqual(8);
    for (const chain of [...chains, "--bcc-bg-sunken"]) {
      const contrast = tokenContrast("var(--chain-label-text)", ground(`var(${chain})`, theme), theme);
      expect(contrast, `${chain} in ${theme}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("is brighter in dark only", () => {
    expect(resolveColor("var(--chain-label-text)", "light")).toEqual(resolveColor("var(--bcc-text-secondary)", "light"));
    expect(resolveColor("var(--chain-label-text)", "dark")).toEqual(resolveColor("var(--bcc-text)", "dark"));
    // light, dark by the device's setting (which the resolver can't see), dark by choice
    expect([...CSS.matchAll(/--chain-label-text:\s*([^;]+);/g)].map((m) => m[1])).toEqual([
      "var(--bcc-text-secondary)",
      "var(--bcc-text)",
      "var(--bcc-text)",
    ]);
  });
});
