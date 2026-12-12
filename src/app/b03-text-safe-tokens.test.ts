/**
 * UI audit B-03 (2026-12-02): the brand accent and the kind colours failed as
 * TEXT on light surfaces (2.1-3.6:1). Coordinator's call (an accessibility fix,
 * not a brand change): keep the bright values for fills, borders, rings, bars
 * and dots, and paint text with text-safe tokens at 4.5:1 or better.
 *
 *   --bcc-accent-text   the accent as text (accent-scoped; light #0e7695 /
 *                       #aa5705, dark = the bright accent)
 *   --bcc-accent-text-primary / -secondary
 *                       the brand blue / orange as text, whatever the accent
 *                       (the landing's fixed identity colours; same values)
 *   --kind-<kind>-text  a kind's colour as text (kindTextColor)
 *
 * The follow-up widened the "no bright text" scan from the accent to the
 * brand blue and orange and their -light / -dark shades (the landing status,
 * ticker and peek rail, the reputation demo's Stoke count).
 *
 * Measured from globals.css per theme by test-support/token-contrast.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

import { isScript, isTestFile, sourceFiles } from "@/app/source-tree.testing";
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
  ["elevated (the landing ticker)", "var(--bcc-bg-elevated)"],
  ["glass card (the landing peek)", "var(--bcc-glass-bg)", "var(--bcc-bg)"],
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

  it("the brand blue and orange text tokens ARE the bright values in dark", () => {
    for (const c of ["primary", "secondary"] as const) {
      expect(hex(resolveColor(`var(--bcc-accent-text-${c})`, "dark")), c).toBe(hex(resolveColor(`var(--bcc-${c})`, "dark")));
    }
  });

  it("the bright colours themselves still FAIL as text on a light page (why the tokens exist)", () => {
    for (const c of ["accent", "primary", "primary-light", "primary-dark", "secondary", "secondary-light", "secondary-dark"]) {
      expect(tokenContrast(`var(--bcc-${c})`, "var(--bcc-bg)", "light"), c).toBeLessThan(4.5);
    }
  });
});

/**
 * The bright colours: the accent, the brand blue and orange, and their
 * -light / -dark shades. They paint fills, borders, rings, bars, dots and
 * icons, never text.
 */
const BRIGHT = String.raw`var\(--bcc-(?:accent|primary|secondary)(?:-light|-dark)?\)`;
/** A quoted bright value, in any of JS's three quotes. */
const QUOTED_BRIGHT = String.raw`["'\x60]${BRIGHT}["'\x60]`;
/** An optional `cond ? ` (and `"x" : `), so a bright value on either branch counts. */
const BRANCH = String.raw`(?:[^,}"'\x60]*\?\s*(?:["'\x60][^"'\x60]*["'\x60]\s*:\s*)?)?`;
const BRIGHT_TEXT_IN_CODE: readonly RegExp[] = [
  // Tailwind: text-[var(--bcc-…)] and the text-bcc-… colour classes.
  new RegExp(String.raw`text-\[${BRIGHT}\]`),
  /\btext-bcc-(?:accent|primary|secondary)(?:-light|-dark)?(?![-\w])/,
  // An inline style's text colour: style={{ …, color: "var(--bcc-…)" }} or
  // color: active ? "var(--bcc-…)" : …, over lines. Limit: [^}]* stops at the
  // first `}`, so a `${…}` template before the colour hides it.
  new RegExp(String.raw`style=\{\{[^}]*[{\s,]color:\s*${BRANCH}${QUOTED_BRIGHT}`),
  // A handler setting it: el.style.color = "var(--bcc-…)".
  new RegExp(String.raw`\.style\.color\s*=\s*${QUOTED_BRIGHT}`),
  // The accent as any `color:` value (the first B-03 scan).
  /color: "var\(--bcc-accent\)"/,
];
const SOURCES = sourceFiles();

describe("no text is painted in a bright colour", () => {
  it("components and modules: no bright text class or inline text colour", () => {
    const hits = SOURCES.filter((f) => isScript(f.rel) && !isTestFile(f.rel)).flatMap((f) =>
      BRIGHT_TEXT_IN_CODE.filter((re) => re.test(f.code)).map((re) => `${f.rel}: ${re.source}`),
    );
    expect(hits).toEqual([]);
  });

  it("stylesheets: no bright `color:`, bar the pinned flip-chip focus rule", () => {
    const hits = SOURCES.filter((f) => f.rel.endsWith(".css")).flatMap((f) =>
      [...f.code.matchAll(new RegExp(String.raw`(?:^|[;{\s])color:\s*${BRIGHT}`, "gm"))].map(
        (m) => `${f.rel}: ${m[0].trim()}`,
      ),
    );
    // .bcc-card-flip-chip:focus-visible is pinned byte-identical by
    // focus-indicator-token.test.ts and gets its own review; it is the one left.
    expect(hits).toEqual(["app/globals.css: color: var(--bcc-accent)"]);
    expect(read("src/app/globals.css")).toContain(
      ".bcc-card-flip-chip:focus-visible {\n    border-color: var(--bcc-accent);\n    color: var(--bcc-accent);\n  }",
    );
  });

  // The scans catch a return to a bright colour; these pins also catch a
  // swap to any other token, which nothing above has measured.
  for (const [label, file, needle] of [
    ["landing status line", "src/app/globals.css", ".bcc-ldg-status {\n  display: inline-flex; align-items: center; gap: 9px; color: var(--bcc-accent-text-secondary);"],
    // The ticker's ✕ rule (`.bcc-ldg-marquee-x`) left with the "— not
    // available" items; the dash is the one mark it has now.
    ["landing ticker dash", "src/app/globals.css", ".bcc-ldg-marquee-track .bcc-ldg-marquee-em { color: var(--bcc-accent-text-primary);"],
    ["landing peek Stoke count", "src/app/globals.css", ".bcc-ldg-pc-rail .stoke { color: var(--bcc-accent-text-secondary);"],
    ["reputation demo Stoke count", "src/components/onboarding/reputation-demo/DemoPostCard.tsx", 'style={{ color: "var(--bcc-accent-text-secondary)" }}'],
    // These three reach their colour through a variable, which the scans can't follow.
    ["feed Stoke label", "src/components/feed/ReactionRail.tsx", 'style={{ color: hasStoked ? "var(--bcc-accent-text-secondary)" : "var(--bcc-text-secondary)" }}'],
    ["comment Stoke label", "src/components/feed/CommentDrawer.tsx", 'const labelColor = hasStoked ? "var(--bcc-accent-text-secondary)" : "var(--bcc-text-secondary)";'],
    ["password strength label", "src/components/auth/PasswordStrengthMeter.tsx", 'const LABEL_COLORS: Record<PasswordStrength, string> = { ...COLORS, 3: "var(--bcc-accent-text)" };'],
  ] as const) {
    it(`${label} uses the text-safe form`, () => {
      expect(read(file)).toContain(needle);
    });
  }

  it("the comment Stoke pill's text reads labelColor, never the flame's colour", () => {
    const src = read("src/components/feed/CommentDrawer.tsx");
    expect(src.match(/style=\{\{ color: labelColor \}\}/g)).toHaveLength(2);
    expect(src).not.toContain("style={{ color }}");
  });

  it("the password strength label reads LABEL_COLORS; the bar keeps COLORS", () => {
    const src = read("src/components/auth/PasswordStrengthMeter.tsx");
    expect(src).toContain("style={{ color: LABEL_COLORS[score], marginTop: 3");
    expect(src).toContain('background: i < score ? color : "var(--bcc-border)"');
  });
});

/**
 * Both Stoke pills hover to --bcc-surface-active, which SURFACES leaves out
 * (in dark, --kind-creator-text falls short on it at 4.42:1; validator was
 * the second, until the surface darkened below). The stoked label is 4.51:1
 * there in light, so a lighter orange or a darker hover surface fails here.
 */
describe("the stoked Stoke label on its hover surface", () => {
  for (const file of ["src/components/feed/ReactionRail.tsx", "src/components/feed/CommentDrawer.tsx"]) {
    it(`${file}: the pill hovers to --bcc-surface-active`, () => {
      expect(read(file)).toMatch(/const pillClass = `[^`]*bcc-stoke-button[^`]*hover:bg-\[var\(--bcc-surface-active\)\]/);
    });
  }

  for (const theme of THEMES) {
    it(`${theme}: --bcc-accent-text-secondary clears 4.5:1 on it`, () => {
      expect(
        tokenContrast("var(--bcc-accent-text-secondary)", "var(--bcc-surface-active)", theme),
      ).toBeGreaterThanOrEqual(4.5);
    });
  }
});

/**
 * The RESTING Stoke label is secondary text, and it hovers onto the same
 * --bcc-surface-active. In dark that was 4.44:1 (#8b949e on #282e37). The
 * dark surface-active moved two steps darker (#262c35, 4.57:1) rather than
 * secondary text getting lighter: the surface shows on hover and press and
 * in two small chips, while secondary text is every muted line on the site.
 * The same pair, beyond the Stoke pills: a hovered /members refine chip, and
 * at rest the NEW MEMBER chip, the composer's FLOOR chip and the feed's kind
 * chip (FeedItemCard's "WATCHED", "REVIEWED"…). The post rail's buttons
 * (ActionRailButton) hover onto the same fill, their label then --bcc-text
 * (pinned below).
 */
describe("the resting Stoke label on its hover surface", () => {
  for (const [file, rest] of [
    ["src/components/feed/ReactionRail.tsx", 'color: hasStoked ? "var(--bcc-accent-text-secondary)" : "var(--bcc-text-secondary)"'],
    ["src/components/feed/CommentDrawer.tsx", 'const labelColor = hasStoked ? "var(--bcc-accent-text-secondary)" : "var(--bcc-text-secondary)";'],
  ] as const) {
    it(`${file}: the resting label is secondary text`, () => {
      expect(read(file)).toContain(rest);
    });
  }

  for (const theme of THEMES) {
    it(`${theme}: --bcc-text-secondary clears 4.5:1 on it`, () => {
      expect(tokenContrast("var(--bcc-text-secondary)", "var(--bcc-surface-active)", theme)).toBeGreaterThanOrEqual(4.5);
    });
  }

  it("the old dark surface really fell short, so the test above can fail", () => {
    expect(tokenContrast("var(--bcc-text-secondary)", "#282e37", "dark")).toBeLessThan(4.5);
  });

  it("the dark hover → active step survives: active stays a visible step lighter than hover", () => {
    // Both dark blocks declare the same value.
    const css = read("src/app/globals.css");
    const values = [...css.matchAll(/--bcc-surface-active:\s*(#[0-9a-f]{6});/gi)].map((m) => m[1]);
    expect(values).toEqual(["#eef0f3", "#262c35", "#262c35"]);
    expect(tokenContrast("var(--bcc-surface-active)", "var(--bcc-surface-hover)", "dark")).toBeGreaterThan(1.05);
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

/**
 * Hover and marked labels on the post rail, and two search affordances.
 * Neither --bcc-info nor --bcc-success has a text-safe value, so where they
 * were label colours the label is --bcc-text now (the coordinator's call,
 * 2026-12-03): the hue stays in the pill's fill or icon, not its text.
 */
describe("the post rail's hover labels read on their hover fill", () => {
  const RAIL_CALLERS = [
    "src/components/feed/CommentDrawer.tsx",
    "src/components/feed/PostActionBar.tsx",
    "src/components/feed/ShareButton.tsx",
    "src/components/onboarding/reputation-demo/DemoPostCard.tsx",
  ];

  it("ActionRailButton's label goes to --bcc-text on its hover fill; no caller passes a hue", () => {
    const src = read("src/components/feed/ActionRailButton.tsx");
    expect(src).toContain("hover:bg-[var(--bcc-surface-active)] hover:text-[var(--bcc-text)]");
    expect(src).not.toMatch(/hoverClassName/);
    for (const file of RAIL_CALLERS) {
      expect(read(file), file).not.toMatch(/hover:text-\[var\(--bcc-(info|success)\)\]/);
    }
  });

  for (const theme of THEMES) {
    it(`${theme}: --bcc-text clears 4.5:1 on --bcc-surface-active`, () => {
      expect(tokenContrast("var(--bcc-text)", "var(--bcc-surface-active)", theme)).toBeGreaterThanOrEqual(4.5);
    });
  }

  it("the old hues fell short there, so the pin above is not free", () => {
    expect(tokenContrast("var(--bcc-info)", "var(--bcc-surface-active)", "light")).toBeLessThan(4.5);
    expect(tokenContrast("var(--bcc-info)", "var(--bcc-surface-active)", "dark")).toBeLessThan(4.5);
    expect(tokenContrast("var(--bcc-success)", "var(--bcc-surface-active)", "light")).toBeLessThan(4.5);
  });
});

describe("a marked Helpful pill: --bcc-text on its own info tint", () => {
  // HelpfulButton sets the marked colour AND background inline, so its hover
  // classes never reach a marked pill: the pair is the label on the tint,
  // over the card it sits on.
  const tint = (theme: Theme) => {
    const { r, g, b } = resolveColor("var(--bcc-info)", theme);
    return `rgba(${r}, ${g}, ${b}, 0.14)`;
  };

  it("the marked label is --bcc-text on the 14% info tint; no inert hover hue", () => {
    const src = read("src/components/feed/HelpfulButton.tsx");
    expect(src).toContain('color: marked ? "var(--bcc-text)" : "var(--bcc-text-secondary)"');
    expect(src).toContain('backgroundColor: "color-mix(in srgb, var(--bcc-info) 14%, transparent)"');
    expect(src).not.toContain("hover:text-[var(--bcc-info)]");
  });

  for (const theme of THEMES) {
    for (const ground of ["var(--bcc-surface)", "var(--bcc-surface-raised)"]) {
      it(`${theme}: clears 4.5:1 over ${ground}`, () => {
        expect(tokenContrast("var(--bcc-text)", tint(theme), theme, ground)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }

  it("--bcc-info on that tint did not (3.96 over the panel, 3.69 over raised, in dark)", () => {
    expect(tokenContrast("var(--bcc-info)", tint("dark"), "dark", "var(--bcc-surface)")).toBeLessThan(4.5);
    expect(tokenContrast("var(--bcc-info)", tint("dark"), "dark", "var(--bcc-surface-raised)")).toBeLessThan(4.5);
  });
});

describe("search: a readable initial, and a marked keyboard-active option", () => {
  it("the result's letter avatar is secondary text on --bcc-surface-active, not --blueprint", () => {
    const src = read("src/components/search/SearchResultsTab.tsx");
    expect(src).toContain("bg-bcc-surface-active text-sm font-bold text-bcc-text-secondary");
    expect(src).not.toMatch(/\btext-blueprint\b/);
    for (const theme of THEMES) {
      expect(tokenContrast("var(--bcc-text-secondary)", "var(--bcc-surface-active)", theme)).toBeGreaterThanOrEqual(4.5);
    }
    // --blueprint there was all but invisible in dark.
    expect(tokenContrast("var(--blueprint)", "var(--bcc-surface-active)", "dark")).toBeLessThan(1.5);
  });

  it("GlobalSearch's and the shared member picker's active option carries the indicator bar", () => {
    for (const file of ["src/components/search/GlobalSearch.tsx", "src/components/admin/validators/UserSearchPicker.tsx"]) {
      expect(read(file), file).toContain('"bg-bcc-surface-active shadow-[inset_3px_0_0_var(--bcc-accent-indicator)]"');
    }
    for (const file of ["src/components/admin/validators/AdminUserPicker.tsx", "src/components/validator-team/TeamMemberPicker.tsx"]) {
      expect(read(file), file).toContain("<UserSearchPicker");
    }
  });

  it("the bar clears 3:1 on the active fill in both themes and both accents; the fill alone did not", () => {
    for (const theme of THEMES) {
      // Both accents' indicator values (primary, secondary), as chrome-contrast pins them.
      for (const indicator of ["#1081a3", "#b95e05"]) {
        expect(tokenContrast(indicator, "var(--bcc-surface-active)", theme)).toBeGreaterThanOrEqual(3);
      }
      expect(tokenContrast("var(--bcc-surface-active)", "var(--bcc-surface-raised)", theme)).toBeLessThan(3);
    }
  });
});

/**
 * WalletsSection's two labels on its --bcc-surface-hover cards (support
 * agent 7 on #528): verified as text read 4.44:1 there in dark. The PRIMARY
 * chip keeps the hue in its border, the link-success line in a ✓ glyph (a
 * non-text mark, 3:1 rule); both labels are --bcc-text.
 */
describe("WalletsSection: the labels on its surface-hover cards read", () => {
  it("PRIMARY and the success line are --bcc-text; the hue is in the border and the ✓", () => {
    const src = read("src/components/settings/WalletsSection.tsx");
    expect(src).toContain('border border-verified/50 px-1.5 py-0.5 text-[9px] tracking-[0.18em] text-bcc-text">');
    expect(src).toContain('<p className="bcc-mono text-[11px] text-bcc-text">');
    expect(src).toMatch(/<span aria-hidden style=\{\{ color: "var\(--verified\)" \}\}>\s*✓/);
  });

  for (const theme of THEMES) {
    it(`${theme}: --bcc-text >= 4.5 and the verified ✓ >= 3 on --bcc-surface-hover`, () => {
      expect(tokenContrast("var(--bcc-text)", "var(--bcc-surface-hover)", theme)).toBeGreaterThanOrEqual(4.5);
      expect(tokenContrast("var(--verified)", "var(--bcc-surface-hover)", theme)).toBeGreaterThanOrEqual(3);
    });
  }

  it("verified as text fell short there in dark, so the pin is not free", () => {
    expect(tokenContrast("var(--verified)", "var(--bcc-surface-hover)", "dark")).toBeLessThan(4.5);
  });
});

/**
 * Input focus rings (support agent 4 on #528): GlobalSearch's input and
 * scope select used --blueprint (1.02:1 in dark) and the admin inputs the
 * accent (2.17:1 in light). Both are --bcc-focus-ring now, the keyboard
 * focus token, which clears 3:1 on their grounds in both themes and accents.
 */
describe("input focus rings are --bcc-focus-ring", () => {
  it("GlobalSearch's input and scope select; the admin input and textarea", () => {
    const search = read("src/components/search/GlobalSearch.tsx");
    expect(search.match(/focus:ring-\[var\(--bcc-focus-ring\)\]/g)).toHaveLength(2);
    expect(search).not.toMatch(/focus:ring-blueprint\b/);
    const admin = read("src/components/admin/validators/form-classes.ts");
    expect(admin.match(/focus:ring-\[var\(--bcc-focus-ring\)\]/g)).toHaveLength(2);
    expect(admin).not.toMatch(/focus:ring-bcc-accent\b/);
  });

  for (const theme of THEMES) {
    it(`${theme}: >= 3:1 on the input grounds, for both accents' ring values`, () => {
      for (const ring of ["#1081a3", "#b95e05"]) {
        for (const ground of ["var(--bcc-surface-raised)", "var(--bcc-input-bg)"]) {
          expect(tokenContrast(ring, ground, theme), `${ring} on ${ground}`).toBeGreaterThanOrEqual(3);
        }
      }
    });
  }

  it("the old rings did not", () => {
    expect(tokenContrast("var(--blueprint)", "var(--bcc-surface-raised)", "dark")).toBeLessThan(3);
    expect(tokenContrast("var(--bcc-accent)", "var(--bcc-input-bg)", "light")).toBeLessThan(3);
  });
});
