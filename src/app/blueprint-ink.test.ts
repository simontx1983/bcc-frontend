/**
 * `text-blueprint` is a fixed navy that does not follow the theme: on a
 * theme panel in the dark theme it is all but invisible. It is readable on
 * the cream sheets only, so it may appear only in the files listed here.
 * Elsewhere, link ink is `text-bcc-accent-text` (b03-text-safe-tokens holds
 * that token to 4.5:1 on every theme surface).
 */

import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { cleanup, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { HeatBadge } from "@/components/groups/HeatBadge";
import { VerificationBadge } from "@/components/groups/VerificationBadge";

afterEach(cleanup);

/** Cream surfaces. Remove an entry when its surface moves to `.bcc-panel`. */
const ON_CREAM = [
  "components/onchain/NftShowcaseSettings.tsx",
];

const SRC = join(process.cwd(), "src");
/** These two read every source file, which is slow on a busy machine. */
const SCAN_TIMEOUT = 30_000;

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return sources(full);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

/** Comments may name the class; only code counts. */
const code = (file: string) =>
  readFileSync(file, "utf-8").replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");

describe("navy link ink stays on cream", () => {
  it("no other file uses text-blueprint", () => {
    const users = sources(SRC)
      .filter((file) => /\btext-blueprint\b/.test(code(file)))
      .map((file) => relative(SRC, file).split(sep).join("/"))
      .sort();
    expect(users).toEqual(ON_CREAM);
  }, SCAN_TIMEOUT);
});

describe("the verification badge", () => {
  it("uses the link ink that follows the theme", () => {
    render(createElement(VerificationBadge, { label: "Verified" }));
    expect(screen.getByText("Verified").className).toContain("text-bcc-accent-text");
    expect(screen.getByText("Verified").className).not.toContain("text-blueprint");
  });
});

describe('the "warm" heat badge', () => {
  it("is the blue ink whatever the accent, so it never reads like hot", () => {
    render(createElement(HeatBadge, { activity: { heat: "warm", heat_label: "Warm", posts_last_7d: 4, last_activity_at: null } }));
    expect(screen.getByText(/Warm/).className).toContain("text-[var(--bcc-accent-text-primary)]");
  });
});
