/**
 * E6 — the closure guard for the `--bcc-text-muted` AA remediation.
 *
 * This is not a slice guard. It asserts the **programme invariant**:
 *
 *   > Every remaining colour-bearing use of `--bcc-text-muted` in
 *   > production TSX/TS is a disabled control or `aria-hidden`
 *   > decoration. No readable text uses the token anywhere.
 *
 * The token measures 2.54:1 light and 2.28:1 dark — it fails AA as text
 * on every surface in the app. WCAG 1.4.3 exempts inactive controls and
 * pure decoration, and nothing else. So the set of survivors is not a
 * matter of taste: **37 occurrences, each with a stated mechanism.**
 * (#203 widened the matcher, adding a decorative dot; #196 removed the
 * ClaimCallout disabled button that used the token.)
 *
 * ## No "known exception" bucket
 *
 * Every survivor is classified by an evidenced mechanism, not by being
 * on a list:
 *
 *   - `disabled-inline`   the line carries `cursor-not-allowed`,
 *                         `cursor-wait`, or a `disabled:` variant
 *   - `disabled-branch`   the line is the else-branch of a ternary whose
 *                         other branch is a live `<Link href=…>` — the
 *                         pager spans, which have no `href` and no
 *                         cursor class, so their inactivity is structural
 *   - `disabled-guard`    the line sits inside an `if (isDisabled)` block
 *   - `decorative-inline` `aria-hidden` appears on the line itself
 *   - `decorative-element` the value is a prop of a multi-line JSX
 *                         element whose opening tag carries `aria-hidden`
 *                         (CardFrontFace's separator dot, a background)
 *   - `decorative-typed`  the value feeds a prop whose renderer is
 *                         `aria-hidden` (LoadFailure's glyph token)
 *
 * A survivor that matches no mechanism fails the suite. There is
 * deliberately no escape hatch: if a future occurrence is genuinely
 * exempt, it must earn a mechanism, and that mechanism must be provable
 * from the source.
 *
 * ## Scope note
 *
 * `--bcc-search-placeholder` was never one of the 37. It was a separate
 * token carved out in E4, on the view that `.bcc-search-input`'s frosted
 * backdrop was unbounded. #202 measured that backdrop (it is bounded: 10%
 * glass over the header's 80% / 55% fill over the page), moved the
 * placeholder onto the general `--bcc-text-placeholder`, and deleted the
 * carve-out token. Section 5 asserts it stays deleted.
 *
 * Likewise out of scope and untouched: `--phosphor`, `--bcc-safety` and
 * `--weld` (three unscoped, theme-blind tokens that fail light theme),
 * focus residue, touch targets, loading states, tab keyboard navigation.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { isScript, isTestFile, sourceFiles } from "@/app/source-tree.testing";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8");
const CSS = read("src/app/globals.css");

/**
 * Every colour-bearing spelling of the token.
 *
 * The last alternative (#203) is a quoted `var(--bcc-text-muted)` in any
 * position. Before it, a ternary arm, lookup value or `??` fallback in a
 * style object was invisible: the catch-all refuses a token flanked by
 * `-` and `)`, and `color:` only matches when the value follows directly.
 */
const MUTED =
  /text-bcc-text-muted|text-\[var\(--bcc-text-muted\)\]|color:\s*"?var\(--bcc-text-muted\)|(?<![-\w[])bcc-text-muted(?![-\w)])|["'`]var\(--bcc-text-muted\)["'`]/;

interface Hit {
  readonly file: string;
  readonly line: number;
  readonly text: string;
}

/**
 * Production TSX/TS from the shared walk (F-449), as repo-root paths
 * ("src/…") — tests excluded, since they discuss the token.
 */
const PRODUCTION = sourceFiles().filter((f) => isScript(f.rel) && !isTestFile(f.rel));
const FILES = PRODUCTION.map((f) => `src/${f.rel}`);
const HITS: Hit[] = PRODUCTION.flatMap((f) =>
  f.code
    .split(/\r?\n/)
    .map((text, i) => ({ file: `src/${f.rel}`, line: i + 1, text: text.trim() }))
    .filter((h) => MUTED.test(h.text)),
);

// ─────────────────────────────────────────────────────────────────────────
// 0. The scan must have actually scanned something
// ─────────────────────────────────────────────────────────────────────────

describe("closure scan — the scan itself is honest", () => {
  it("walked a real number of production files", () => {
    // A pattern that matches nothing certifies an empty room. This suite
    // has produced exactly that failure more than once during the
    // programme, so the floor is asserted before anything is concluded.
    expect(FILES.length).toBeGreaterThan(300);
    expect(FILES.some((f) => f.endsWith("src/components/layout/LeftSidebar.tsx"))).toBe(true);
    expect(FILES.some((f) => f.startsWith("src/app/"))).toBe(true);
  });

  it("excluded test files, which legitimately discuss the token", () => {
    expect(FILES.filter((f) => /\.(test|spec)\.tsx?$/.test(f))).toHaveLength(0);
  });

  it("found a non-zero number of occurrences", () => {
    expect(HITS.length).toBeGreaterThan(0);
  });

  it("the matcher recognises all five spellings", () => {
    for (const s of [
      'className="text-bcc-text-muted"',
      'className="text-[var(--bcc-text-muted)]"',
      'style={{ color: "var(--bcc-text-muted)" }}',
      'className="bcc-mono bcc-text-muted"',
      // #203: a quoted var() anywhere — ternary arm, lookup value, fallback.
      'color: isActive ? "var(--bcc-accent)" : "var(--bcc-text-muted)",',
      'minor: "var(--bcc-text-muted)",',
      'color: SEVERITY_COLOR[s] ?? "var(--bcc-text-muted)",',
      "color: active ? 'var(--bcc-text)' : 'var(--bcc-text-muted)',",
      "color: `var(--bcc-text-muted)`,",
    ]) {
      expect(MUTED.test(s), `matcher missed: ${s}`).toBe(true);
    }
    expect(MUTED.test('className="text-bcc-text-secondary"')).toBe(false);
    expect(MUTED.test('minor: "var(--bcc-text-secondary)",')).toBe(false);
  });

  it("the #203 spelling was invisible to the old matcher (the control)", () => {
    const OLD =
      /text-bcc-text-muted|text-\[var\(--bcc-text-muted\)\]|color:\s*"?var\(--bcc-text-muted\)|(?<![-\w[])bcc-text-muted(?![-\w)])/;
    expect(OLD.test('color: isActive ? "var(--bcc-accent)" : "var(--bcc-text-muted)",')).toBe(false);
    expect(OLD.test('minor: "var(--bcc-text-muted)",')).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────
// 1. The invariant: 37 survivors, every one exempt
// ─────────────────────────────────────────────────────────────────────────

type Mechanism =
  | "disabled-inline"
  | "disabled-branch"
  | "disabled-guard"
  | "decorative-inline"
  | "decorative-element"
  | "decorative-typed";

/** Classify a survivor, or return null if nothing justifies it. */
function mechanismFor(hit: Hit): Mechanism | null {
  if (/cursor-not-allowed|cursor-wait|disabled:/.test(hit.text)) return "disabled-inline";
  if (/aria-hidden/.test(hit.text)) return "decorative-inline";

  const lines = read(hit.file).split(/\r?\n/);
  const i = hit.line - 1;

  // disabled-branch: the `: (` arm of `cond ? <Link href=…> : <span…>`
  const above = lines.slice(Math.max(0, i - 12), i).join("\n");
  if (/<Link\b[\s\S]*href=/.test(above) && /\)\s*:\s*\($/m.test(above) && !/href=/.test(hit.text)) {
    return "disabled-branch";
  }

  // disabled-guard: inside an `if (isDisabled) {` block
  for (let j = i; j >= 0 && j > i - 8; j -= 1) {
    if (/if \(isDisabled\)/.test(lines[j] ?? "")) return "disabled-guard";
  }

  // decorative-element: the value sits in the props of a JSX element whose
  // opening tag carries aria-hidden, and that tag has not closed yet.
  for (let j = i - 1; j >= 0 && j > i - 12; j -= 1) {
    const l = lines[j] ?? "";
    if (/^\s*\/?>\s*$/.test(l)) break; // an earlier tag closed first
    if (/^\s*<[A-Za-z]/.test(l)) {
      const tag = lines.slice(j, i).join("\n");
      if (/\baria-hidden\b/.test(tag)) return "decorative-element";
      break;
    }
  }

  // decorative-typed: a token consumed by an aria-hidden renderer
  const key = /^(\w+):/.exec(hit.text)?.[1];
  if (key !== undefined) {
    const src = read(hit.file);
    const declaresAriaHidden = new RegExp(`Decorative[^*]*aria-hidden[\\s\\S]{0,120}${key}:`).test(src);
    const rendererIsHidden = /className=\{tokens\.\w+\}/.test(src) && /aria-hidden/.test(src);
    if (declaresAriaHidden && rendererIsHidden) return "decorative-typed";
  }
  return null;
}

/**
 * The approved survivors, as a sorted multiset of `file :: source line`.
 *
 * Identity is file + content rather than file + line: line numbers shift
 * whenever anything above them is edited, which would make this fail for
 * reasons unrelated to the contract. Five entries are genuine duplicates
 * (identical lines within one file), so this is compared as a sorted
 * array, not a Set — collapsing them would hide a deletion.
 */
const APPROVED_SURVIVORS: readonly string[] = [
    "src/components/communities/CommunitiesResults.tsx :: <span className=\"bcc-mono text-bcc-text-muted\">Next \u2192</span>",
    "src/components/communities/CommunitiesResults.tsx :: <span className=\"bcc-mono text-bcc-text-muted\">\u2190 Previous</span>",
    "src/app/(main)/(app)/explore/KindDirectoryPage.tsx :: <span aria-hidden className=\"text-bcc-text-muted\">\u2715</span>",
    "src/components/communities/HallsTabPanel.tsx :: <span className=\"bcc-mono text-bcc-text-muted\">Next \u2192</span>",
    "src/components/communities/HallsTabPanel.tsx :: <span className=\"bcc-mono text-bcc-text-muted\">\u2190 Previous</span>",
    "src/app/(main)/(app)/explore/page.tsx :: <span aria-hidden className=\"text-bcc-text-muted\">\u2715</span>",
    "src/components/auth/EligibleCommunitiesModal.tsx :: <span aria-hidden className=\"text-bcc-text-muted\">\u00b7</span>",
    "src/components/auth/EligibleCommunitiesModal.tsx :: <span aria-hidden className=\"text-bcc-text-muted\">\u00b7</span>",
    "src/components/cards/CardFrontFace.tsx :: background: \"var(--bcc-text-muted)\",",
    "src/components/blog/BlogComposer.tsx :: : \"cursor-not-allowed bg-bcc-surface-active text-bcc-text-muted\")",
    "src/components/claim/ClaimFlow.tsx :: ? \"cursor-not-allowed bg-bcc-surface-active text-bcc-text-muted\"",
    "src/components/composer/Composer.tsx :: className=\"inline-flex h-6 w-6 shrink-0 cursor-not-allowed items-center justify-center r",
    "src/components/composer/Composer.tsx :: className=\"inline-flex h-6 w-6 shrink-0 cursor-not-allowed items-center justify-center r",
    "src/components/creator/CreatorGallery.tsx :: ? \"cursor-wait bg-bcc-surface-active text-bcc-text-muted\"",
    "src/components/disputes/DisputeDetail.tsx :: ? \"cursor-not-allowed border-bcc-border text-bcc-text-muted\"",
    "src/components/disputes/OpenDisputeModal.tsx :: : \"cursor-not-allowed bg-bcc-surface-active text-bcc-text-muted\")",
    "src/components/feed/CommentDrawer.tsx :: className=\"bcc-mono block w-full cursor-not-allowed rounded-lg px-2 py-1.5 text-left tex",
    "src/components/feed/CommentDrawer.tsx :: className=\"bcc-mono block w-full cursor-not-allowed rounded-lg px-2 py-1.5 text-left tex",
    "src/components/messages/ConversationsPanel.tsx :: <div style={{ display: \"flex\", justifyContent: \"center\", marginBottom: 10, color: \"var(-",
    "src/components/notifications/NotificationsPanel.tsx :: className=\"bcc-mono -my-2.5 inline-flex min-h-[44px] items-center px-2 text-[10px] track",
    // #205: text-safety became the safety-text token on this line; same exemption.
    "src/components/profile/FindingsSection.tsx :: className=\"bcc-mono text-bcc-text-safety hover:underline underline-offset-4 disabled:cur",
    "src/components/profile/ReportMemberModal.tsx :: : \"cursor-not-allowed bg-bcc-surface-active text-bcc-text-muted\")",
    "src/components/profile/StandingFileBody.tsx :: <span aria-hidden className=\"mx-2 text-bcc-text-muted\">\u00b7</span>",
    "src/components/profile/StandingFileBody.tsx :: <span aria-hidden className=\"text-bcc-text-muted\">",
    "src/components/settings/CommunitiesList.tsx :: <span aria-hidden className=\"text-bcc-text-muted\">\u00b7</span>",
    "src/components/settings/CommunitiesList.tsx :: <span aria-hidden className=\"text-bcc-text-muted\">\u00b7</span>",
    "src/components/ui/LoadFailure.tsx :: glyph: \"text-[var(--bcc-text-muted)]\","
];

const identity = (h: Hit) => `${h.file} :: ${h.text.slice(0, 88)}`;

describe("closure invariant — every surviving muted use is exempt", () => {
  // 35 since 2026-12-03: the locked Vouch buttons left the set (credibility
  // audit #4), AttestationActionCluster's and EndorseButton's; their labels
  // are readable secondary text now. 34 since A9 phase 1b: EndorseButton's
  // REMOVING… is the vouch pair's cast plate, dimmed like every busy button.
  // 28 since A9 phase 2: the composer's three submits, the report dialog's
  // submit, and ReviewCallout's WRITE A REVIEW and REMOVING… are on the
  // button roles (a locked or busy role dims; the gated look is readable).
  // 27 since A9 phase 3: NotificationPrefsForm's SAVE PREFERENCES is too.
  it("there are exactly 27 survivors", () => {
    expect(HITS).toHaveLength(27);
  });

  it("the survivors are EXACTLY the approved set, member for member", () => {
    // Not just the count and not just per-slice tallies: an occurrence that
    // moved between files, or a new one appearing while another vanished,
    // would keep those numbers right and this assertion wrong.
    expect(APPROVED_SURVIVORS).toHaveLength(27);
    expect([...HITS].map(identity).sort()).toEqual([...APPROVED_SURVIVORS].sort());
  });

  it("every survivor has a provable exemption mechanism", () => {
    const unexplained = HITS.filter((h) => mechanismFor(h) === null).map(
      (h) => `${h.file}:${h.line}  ${h.text.slice(0, 80)}`,
    );
    expect(unexplained, `muted text with no exemption:\n${unexplained.join("\n")}`).toEqual([]);
  });

  it("zero readable muted sites remain", () => {
    const readable = HITS.filter((h) => {
      const m = mechanismFor(h);
      return m === null;
    });
    expect(readable).toHaveLength(0);
  });

  it("the mechanism split is what the audit found", () => {
    const counts = HITS.reduce<Record<string, number>>((acc, h) => {
      const m = mechanismFor(h) ?? "UNEXPLAINED";
      acc[m] = (acc[m] ?? 0) + 1;
      return acc;
    }, {});
    expect(counts).toEqual({
      // 21: #196 removed ClaimCallout's disabled button (was 22).
      // 20: EndorseButton's locked VOUCH is readable (2026-12-03).
      // 19: its REMOVING… arm went with A9 phase 1b.
      // 13: A9 phase 2 (the composer's 3 submits, the report submit,
      // ReviewCallout's 2).
      // 12: A9 phase 3 (NotificationPrefsForm's SAVE PREFERENCES).
      "disabled-inline": 12,
      "disabled-branch": 4,
      // "disabled-guard": 0 since 2026-12-03. Its one member was
      // AttestationActionCluster's locked button, readable now (audit #4).
      "decorative-inline": 9,
      "decorative-element": 1,
      "decorative-typed": 1,
    });
  });

  it("FindingsSection's severity label no longer uses muted (#203)", () => {
    const src = read("src/components/profile/FindingsSection.tsx");
    expect(src).toContain('minor: "var(--bcc-text-secondary)"');
    // Its one survivor is the request button's disabled: variant.
    expect(HITS.filter((h) => h.file.endsWith("FindingsSection.tsx"))).toHaveLength(1);
  });
});

// ─────────────────────────────────────────────────────────────────────────
// 2. The earlier slices' exclusions are still there
// ─────────────────────────────────────────────────────────────────────────

/** A hit by file and exact (trimmed) source line, wherever it now sits. */
const has = (file: string, text: string) => HITS.some((h) => h.file === file && h.text === text);

describe("closure — E2's six exclusions survive", () => {
  const APP = "src/app/(main)/(app)";
  const PREV = '<span className="bcc-mono text-bcc-text-muted">← Previous</span>';
  const NEXT = '<span className="bcc-mono text-bcc-text-muted">Next →</span>';
  const CHIP = '<span aria-hidden className="text-bcc-text-muted">✕</span>';
  // Anchored on the line's text, not its number (F-317, 2026-11-19). The
  // numbers moved with every edit above them (five times: the
  // solid-safety-foreground rationale, M-gr7, F-272's invitations, F-317
  // M-gr3, the directory's denial gate) while the exclusions never changed.
  // Each text is unique in its file, as APPROVED_SURVIVORS above shows.
  const E2: ReadonlyArray<readonly [string, string, string]> = [
    // The /communities pager, shared by the list and the browser-side search.
    ["src/components/communities/CommunitiesResults.tsx", PREV, "← Previous, no prev page"],
    ["src/components/communities/CommunitiesResults.tsx", NEXT, "Next →, no next page"],
    ["src/components/communities/HallsTabPanel.tsx", PREV, "← Previous, no prev page"],
    ["src/components/communities/HallsTabPanel.tsx", NEXT, "Next →, no next page"],
    [`${APP}/explore/KindDirectoryPage.tsx`, CHIP, "aria-hidden ✕ chip"],
    [`${APP}/explore/page.tsx`, CHIP, "aria-hidden ✕ chip"],
  ];
  for (const [file, text, why] of E2) {
    it(`${file.split("/").pop()} — ${why}`, () => {
      expect(has(file, text), `${file} lost its exclusion`).toBe(true);
    });
  }
});

describe("closure — the exclusions from E3, E4 and E5 that remain (14 since A9 phase 2) survive", () => {
  const E3 = ["src/components/profile/AttestationActionCluster.tsx", "src/components/profile/FindingsSection.tsx",
    "src/components/profile/ReportMemberModal.tsx", "src/components/profile/StandingFileBody.tsx"];
  const E4 = ["src/components/composer/Composer.tsx", "src/components/feed/CommentDrawer.tsx",
    "src/components/feed/ReportButton.tsx", "src/components/notifications/NotificationsPanel.tsx",
    "src/components/messages/ConversationsPanel.tsx"];
  const E5 = ["src/components/blog/BlogComposer.tsx", "src/components/creator/CreatorGallery.tsx",
    "src/components/disputes/DisputeDetail.tsx", "src/components/disputes/OpenDisputeModal.tsx"];
  const count = (files: readonly string[]) => HITS.filter((h) => files.includes(h.file)).length;

  // 4 since 2026-12-03: AttestationActionCluster's locked button is readable now.
  it("E3 kept its 4", () => expect(count(E3)).toBe(4));
  // 6 since A9 phase 2: the composer's three submits and the report
  // dialog's submit are on the button roles.
  it("E4 kept its 6", () => expect(count(E4)).toBe(6));
  it("E5 kept its 4", () => expect(count(E5)).toBe(4));
  it("14 in total, plus E6's 12 and #203's 1, is the whole set", () => {
    expect(count([...E3, ...E4, ...E5])).toBe(14);
    // 17 from E6 (18 until #196 removed ClaimCallout's disabled button),
    // plus CardFrontFace's decorative dot, first seen by the matcher once
    // #203 widened it. 16 from E6 since 2026-12-03: EndorseButton's locked
    // VOUCH is readable now (credibility audit #4). 15 since A9 phase 1b:
    // its REMOVING… arm is on the button system. 13 since A9 phase 2:
    // ReviewCallout's two are on the roles. 12 since A9 phase 3:
    // NotificationPrefsForm's SAVE PREFERENCES is on the roles.
    expect(HITS.length - count([...E3, ...E4, ...E5])).toBe(13);
  });
});

// ─────────────────────────────────────────────────────────────────────────
// 3. E6's own 17 migrations
// ─────────────────────────────────────────────────────────────────────────

describe("E6 — the 17 migrations", () => {
  const MIGRATED: ReadonlyArray<readonly [string, string, string]> = [
    ["cookies table cell", "src/app/(legal)/cookies/page.tsx", "py-2 pr-4 text-[var(--bcc-text-secondary)]"],
    ["wallet auth status", "src/components/auth/WalletAuthButton.tsx", 'color: "var(--bcc-text-secondary)"'],
    ["AuthorCard empty bio", "src/components/identity/AuthorCard.tsx", "italic leading-snug text-[var(--bcc-text-secondary)]"],
    ["RankInfoModal standing", "src/components/identity/RankInfoModal.tsx", 'tracking-[0.24em] text-[var(--bcc-text-secondary)]'],
    ["RankInfoModal arrow", "src/components/identity/RankInfoModal.tsx", '<span className="text-[var(--bcc-text-secondary)]">→</span>'],
    ["RightSidebar utility", "src/components/layout/RightSidebar.tsx", 'className="bcc-mono bcc-text-secondary"'],
    ["LegalDoc meta a", "src/components/legal/LegalDoc.tsx", 'className="bcc-mono mt-4 text-[var(--bcc-text-secondary)]"'],
    ["LegalDoc meta b", "src/components/legal/LegalDoc.tsx", 'className="bcc-mono text-[var(--bcc-text-secondary)]"'],
    ["DemoAuthorCard empty bio", "src/components/onboarding/reputation-demo/DemoAuthorCard.tsx", "italic leading-snug text-[var(--bcc-text-secondary)]"],
    ["Connections repo counts", "src/components/settings/ConnectionsSection.tsx", '<span className="ml-2 text-bcc-text-secondary">'],
    ["Connections checking", "src/components/settings/ConnectionsSection.tsx", 'text-bcc-text-secondary">Checking…</span>'],
    // Was the handle input's "@" prefix in IdentitySettingsForm. Handle
    // editing is temporarily disabled and that form was replaced by the
    // read-only HandleSection, which carries the same muted role on the
    // profile-URL stem beside the full-strength handle.
    ["Handle URL stem", "src/components/settings/HandleSection.tsx", 'className="bcc-mono text-bcc-text-secondary">'],
    ["Wallets metadata row", "src/components/settings/WalletsSection.tsx", "gap-3 text-[10px] text-bcc-text-secondary"],
    ["Watching heading", "src/components/watching/WatchingCardsPanel.tsx", 'tracking-[0.24em] text-bcc-text-secondary">'],
    ["Watching kind label", "src/components/watching/WatchingCardsPanel.tsx", 'tracking-[0.18em] text-bcc-text-secondary'],
  ];

  for (const [label, file, anchor] of MIGRATED) {
    it(`${label} reads secondary`, () => {
      expect(read(file)).toContain(anchor);
    });
  }

  it("LeftSidebar's collapse button — the 17th — inherits from the shared class", () => {
    // The inline `color` overrode .bcc-btn-icon and, being inline, also
    // defeated its :hover rule outright. Deleting it restores both.
    const src = read("src/components/layout/LeftSidebar.tsx");
    expect(src).toContain('className="bcc-btn-icon"');
    expect(src).not.toContain('color: "var(--bcc-text-muted)"');
    // Anchored on the collapse button's own aria-label: this file has a
    // second `bcc-btn-icon` (NewPostTrigger) whose inline style sets an
    // unrelated `color`, and a looser regex grabs that one instead.
    const style =
      /aria-label=\{collapsed \? "Expand sidebar" : "Collapse sidebar"\}[\s\S]*?style=\{\{([\s\S]*?)\}\}/.exec(src)?.[1] ??
      "";
    expect(style, "collapse-button style object not found").not.toBe("");
    expect(style).not.toContain("color:");
    // the unrelated inline styles must survive
    for (const kept of ["width:", "justifyContent:", "gap:", "padding:", "borderRadius:", "height:"]) {
      expect(style, `LeftSidebar lost an unrelated inline style: ${kept}`).toContain(kept);
    }
  });

  it(".bcc-btn-icon controls both rest and hover", () => {
    const rest = /\.bcc-btn-icon\s*\{[^}]*\}/.exec(CSS)?.[0] ?? "";
    const hover = /\.bcc-btn-icon:hover\s*\{[^}]*\}/.exec(CSS)?.[0] ?? "";
    expect(rest).toContain("color: var(--bcc-text-secondary)");
    expect(hover).toContain("color: var(--bcc-text)");
  });
});

// ─────────────────────────────────────────────────────────────────────────
// 4. The utility swap
// ─────────────────────────────────────────────────────────────────────────

describe("E6 — the .bcc-text-muted utility has no production consumers left", () => {
  it("zero consumers of .bcc-text-muted", () => {
    const consumers = FILES.filter((f) =>
      read(f)
        .split(/\r?\n/)
        .some((l) => /(?<![-\w[])bcc-text-muted(?![-\w)])/.test(l)),
    );
    expect(consumers).toEqual([]);
  });

  it("RightSidebar now uses the secondary utility", () => {
    expect(read("src/components/layout/RightSidebar.tsx")).toContain('className="bcc-mono bcc-text-secondary"');
  });

  it("both utility definitions are unchanged — the swap was at the call site", () => {
    // Column-aligned in the stylesheet, so match tolerantly rather than
    // pinning the exact run of spaces.
    expect(CSS).toMatch(/\.bcc-text-muted\s+\{\s*color:\s*var\(--bcc-text-muted\);\s*\}/);
    expect(CSS).toMatch(/\.bcc-text-secondary\s+\{\s*color:\s*var\(--bcc-text-secondary\);\s*\}/);
  });
});

// ─────────────────────────────────────────────────────────────────────────
// 5. The former header-search deferral — resolved in #202
// ─────────────────────────────────────────────────────────────────────────

describe("resolved — the header search placeholder carve-out is gone (#202)", () => {
  const values = (n: string) =>
    [...CSS.matchAll(new RegExp(`--${n}:\\s*([^;]+);`, "g"))].map((m) => m[1]?.trim() ?? "");

  it("the carve-out token is deleted, not merely unused", () => {
    expect(values("bcc-search-placeholder")).toEqual([]);
    expect(CSS).not.toContain("--bcc-search-placeholder");
    expect(HITS.some((h) => /search-placeholder/.test(h.text))).toBe(false);
  });

  it("the header field reads the general placeholder token", () => {
    const rule = /\.bcc-search-input::placeholder\s*\{[^}]*\}/.exec(CSS)?.[0] ?? "";
    expect(rule).toContain("var(--bcc-text-placeholder)");
  });

  it("the general placeholder token stays repaired", () => {
    expect(values("bcc-text-placeholder")).toEqual(["#5f626a", "#82878f", "#82878f"]);
  });
});

describe("deferred — the three theme-blind tokens are untouched by this programme", () => {
  it("phosphor, safety and weld remain unscoped, and are somebody else's slice", () => {
    // Recorded so the finale cannot be mistaken for "all contrast fixed".
    // color-token-guard:allow — asserting that these DEFINITIONS exist and
    // remain unscoped; nothing here styles anything, and the brand spelling
    // is the only spelling globals.css declares them under.
    expect([...CSS.matchAll(/--phosphor:\s*([^;]+);/g)]).toHaveLength(1);
    // color-token-guard:allow — definition assertion, see above
    expect([...CSS.matchAll(/--bcc-safety:\s*([^;]+);/g)]).toHaveLength(1);
    // color-token-guard:allow — definition assertion, see above
    expect([...CSS.matchAll(/--bcc-weld:\s*([^;]+);/g)]).toHaveLength(1);
  });
});
