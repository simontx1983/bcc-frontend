/**
 * `text-blueprint` is a fixed navy that does not follow the theme: on a
 * theme panel in the dark theme it is all but invisible. It is readable on
 * the cream sheets only, so it may appear only in the files listed here.
 * Elsewhere, link ink is `text-bcc-accent-text` (b03-text-safe-tokens holds
 * that token to 4.5:1 on every theme surface).
 */

import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { describe, expect, it } from "vitest";

/** Cream surfaces. Remove an entry when its surface moves to `.bcc-panel`. */
const ON_CREAM = [
  "components/disputes/MyDisputesList.tsx",
  "components/groups/VerificationBadge.tsx",
  "components/onchain/NftShowcaseSettings.tsx",
];

const SRC = join(process.cwd(), "src");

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
  });
});
