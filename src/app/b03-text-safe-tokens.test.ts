/**
 * UI audit B-03 (2026-12-02): the brand accent and the kind colours failed as
 * TEXT on light surfaces (2.1-3.6:1). Coordinator's call (an accessibility fix,
 * not a brand change): keep the bright values for fills, borders, rings, bars
 * and dots, and paint text with text-safe tokens at 4.5:1 or better.
 *
 *   --bcc-accent-text   the accent as text (accent-scoped; light #0e7695 /
 *                       #aa5705, dark = the bright accent)
 *   --kind-<kind>-text  a kind's colour as text (kindTextColor)
 *
 * Measured from globals.css per theme by test-support/token-contrast.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { execSync } from "node:child_process";

import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

import { pillStyle } from "@/components/cards/CardActionBar";
import { kindTextColor } from "@/components/cards/kind-text-color";
import { resolveColor, tokenContrast, type Theme } from "@/test-support/token-contrast";

const THEMES: Theme[] = ["light", "dark"];
const SURFACES: ReadonlyArray<readonly [string, string, string?]> = [
  ["page", "var(--bcc-bg)"],
  ["panel", "var(--bcc-surface)"],
  ["hover", "var(--bcc-surface-hover)"],
  ["raised", "var(--bcc-surface-raised)"],
  ["accent chip", "var(--bcc-accent-subtle)", "var(--bcc-surface)"],
];
const TEXT_TOKENS = [
  "var(--bcc-accent-text)",
  "var(--bcc-accent-text-primary)",
  "var(--bcc-accent-text-secondary)",
  ...(["member", "validator", "project", "creator", "community"] as const).map((k) => kindTextColor(k)),
];

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8").replace(/\r\n/g, "\n");
const hex = (c: { r: number; g: number; b: number }) => [c.r, c.g, c.b].map((x) => Math.round(x)).join(",");

describe("every text-safe token clears 4.5:1 on every surface, both themes", () => {
  for (const theme of THEMES) {
    for (const token of TEXT_TOKENS) {
      it(`${theme}: ${token}`, () => {
        for (const [name, bg, under] of SURFACES) {
          expect(tokenContrast(token, bg, theme, under), `${token} on ${name}`).toBeGreaterThanOrEqual(4.5);
        }
      });
    }
  }
});

describe("dark theme keeps the bright values where they already read", () => {
  it("the accent text IS the accent in dark", () => {
    expect(hex(resolveColor("var(--bcc-accent-text)", "dark"))).toBe(hex(resolveColor("var(--bcc-accent)", "dark")));
  });

  it("project and community keep their bright kind colour in dark; validator and creator lighten", () => {
    for (const k of ["project", "community", "member"] as const) {
      expect(hex(resolveColor(kindTextColor(k), "dark")), k).toBe(hex(resolveColor(`var(--kind-${k})`, "dark")));
    }
    for (const k of ["validator", "creator"] as const) {
      expect(hex(resolveColor(kindTextColor(k), "dark")), k).not.toBe(hex(resolveColor(`var(--kind-${k})`, "dark")));
    }
  });

  it("the bright accent itself still FAILS as text on a light page (why the token exists)", () => {
    expect(tokenContrast("var(--bcc-accent)", "var(--bcc-bg)", "light")).toBeLessThan(4.5);
  });
});

describe("no text is painted in the bright accent any more", () => {
  it("components: no text-[var(--bcc-accent)], text-bcc-accent or inline accent colour", () => {
    const hits = execSync(
      `git grep -n -E "text-\\[var\\(--bcc-accent\\)\\]|text-bcc-accent([^-a-z]|$)|color: \\"var\\(--bcc-accent\\)\\"" -- "src/**/*.tsx" ":!src/**/*.test.*" || true`,
      { encoding: "utf-8" },
    ).trim();
    expect(hits).toBe("");
  });

  it("globals.css: every `color: var(--bcc-accent)` is gone, bar the pinned flip-chip focus rule", () => {
    const css = read("src/app/globals.css");
    const bare = [...css.matchAll(/(^|[;{\s])color:\s*var\(--bcc-accent\);/gm)];
    // .bcc-card-flip-chip:focus-visible is pinned byte-identical by
    // focus-indicator-token.test.ts and gets its own review; it is the one left.
    expect(bare).toHaveLength(1);
    expect(css).toContain(".bcc-card-flip-chip:focus-visible {\n    border-color: var(--bcc-accent);\n    color: var(--bcc-accent);\n  }");
  });
});

describe("kind words use the kind's text colour", () => {
  it("kindTextColor names the -text token", () => {
    expect(kindTextColor("validator")).toBe("var(--kind-validator-text)");
  });

  for (const [file, needle] of [
    ["src/components/entity/EntityProfile.tsx", "kindColor={kindTextColor(card.card_kind)}"],
    ["src/components/groups/GroupDetailShell.tsx", 'const COMMUNITY_COLOR = kindTextColor("community");'],
    ["src/components/cards/CardFrontFace.tsx", "color: kindTextColor(card.card_kind),"],
    ["src/components/cards/CardBackFace.tsx", "color: kindTextColor(card.card_kind),"],
  ] as const) {
    it(file.split("/").pop() ?? file, () => {
      expect(read(file)).toContain(needle);
    });
  }
});

describe("the card pills", () => {
  it("an accent pill keeps the bright border, reads its label in the text token, and its active label is on-accent", () => {
    const s = pillStyle("var(--bcc-accent)") as Record<string, string>;
    expect(s["--pill-color"]).toBe("var(--bcc-accent)");
    expect(s["--pill-text"]).toBe("var(--bcc-accent-text)");
    expect(s["--pill-on"]).toBe("var(--bcc-on-accent)");
  });

  it("a verified pill uses verified for its label and the theme inverse when active", () => {
    const s = pillStyle("var(--bcc-verified)") as Record<string, string>;
    expect(s["--pill-text"]).toBe("var(--bcc-verified)");
    expect(s["--pill-on"]).toBe("var(--bcc-text-inverse)");
  });

  for (const theme of THEMES) {
    it(`${theme}: the active accent pill's label clears 4.5:1 on its fill`, () => {
      expect(tokenContrast("var(--bcc-on-accent)", "var(--bcc-accent)", theme)).toBeGreaterThanOrEqual(4.5);
    });
  }

  it("the pill CSS reads the label from --pill-text and the active label from --pill-on", () => {
    const css = read("src/app/globals.css");
    expect(css).toContain("color: var(--pill-text, var(--pill-color, var(--bcc-accent-text)));");
    expect(css).toContain("color: var(--pill-on, var(--bcc-text-inverse));");
  });
});
