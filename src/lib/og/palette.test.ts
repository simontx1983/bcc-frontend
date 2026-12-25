/** The colours copied out of globals.css still equal its dark theme. */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import * as palette from "./palette";

const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf-8");
const dark = css.slice(css.indexOf('[data-theme="dark"] {'));

const token = (scope: string, name: string): string | undefined =>
  new RegExp(`--${name}:\\s*(#[0-9a-f]{6});`).exec(scope)?.[1];

describe("the shared palette", () => {
  it.each([
    ["BG", dark, "bcc-bg"],
    ["BG_PANEL", dark, "bcc-surface"],
    ["EDGE", dark, "bcc-border"],
    ["INK_HI", dark, "bcc-text"],
    ["INK_MUTED", dark, "bcc-text-secondary"],
    ["ACCENT", css, "bcc-primary"],
    ["SAFETY", css, "bcc-secondary"],
  ] as const)("%s is the token's value", (name, scope, tokenName) => {
    expect(token(scope, tokenName)).toBe(palette[name]);
  });
});
