/**
 * "On the floor right now" on the start page is 11px text, so it needs 4.5:1
 * in both themes. `--bcc-trust-trusted` is one green for both themes and read
 * 3.54 on the dark page; `--bcc-success` has a green per theme, as "This
 * week" on the same page already uses.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { cssRules } from "@/app/css-rules.testing";
import { tokenContrast } from "@/test-support/token-contrast";

const RULES = cssRules(readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8"));

describe("'On the floor right now' is readable", () => {
  const live = RULES.filter((r) => r.selector === ".bcc-ldg-fh-live");
  const color = /(?:^|[;\s])color:\s*([^;]+)/.exec(live[0]?.body ?? "")?.[1]?.trim() ?? "";

  it.each(["light", "dark"] as const)("%s: at least 4.5:1 on the page", (theme) => {
    expect(live).toHaveLength(1);
    expect(tokenContrast(color, "var(--bcc-bg)", theme)).toBeGreaterThanOrEqual(4.5);
  });
});
