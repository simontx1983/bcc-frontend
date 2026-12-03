/**
 * UI audit A9: one button system. Every button on a theme surface is one of
 * the shared roles in `components/ui/button-roles.ts` (primary, secondary,
 * quiet), all built on `.bcc-btn`.
 *
 *   1. The roles stay on the system: `.bcc-btn`, their role class, 44px tall,
 *      never a fixed ink fill.
 *   2. Phase 1a's surfaces use them: the Hall membership controls (detail
 *      header and the status panel) and the validator page's Message button.
 *   3. The ink-slab ratchet. A fixed `bg-ink` fill with `text-cardstock` is
 *      legitimate on a cream paper object (`.bcc-paper`, doctrine §5.3 B),
 *      but on a theme surface it all but vanishes on the dark page (testnet
 *      audit B2). The slabs that exist today are counted file by file; a new
 *      one fails here. On a theme surface, use a role instead; on a paper
 *      object, add it below with that reason. Phases 1b–3 shrink this list.
 *
 * A class can't be measured in jsdom, so this reads the source, as the
 * repo's other token guards do.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { sourceFiles } from "@/app/source-tree.testing";
import { classesOf, MECHANISM } from "@/app/tap-target-scan.testing";
import { BUTTON_LOCKED, BUTTON_ROLE, buttonRoleClass } from "@/components/ui/button-roles";

const ROOT = process.cwd();
const read = (p: string) => readFileSync(resolve(ROOT, p), "utf-8");

describe("1. the roles stay on the button system", () => {
  const roleClass = { primary: "bcc-btn-primary", secondary: "bcc-btn-outline", quiet: "bcc-btn-ghost" } as const;
  for (const [role, cls] of Object.entries(BUTTON_ROLE)) {
    it(role, () => {
      const classes = cls.split(" ");
      expect(classes).toEqual(expect.arrayContaining(["bcc-btn", roleClass[role as keyof typeof roleClass], "min-h-[44px]"]));
      expect(cls).not.toMatch(/\bbg-ink\b|\btext-cardstock\b/);
    });
  }

  it("a locked button keeps its role and dims like .bcc-btn:disabled", () => {
    expect(buttonRoleClass("primary", true)).toBe(`${BUTTON_ROLE.primary} ${BUTTON_LOCKED}`);
    expect(buttonRoleClass("quiet")).toBe(BUTTON_ROLE.quiet);
    expect(BUTTON_LOCKED.split(" ")).toEqual(["aria-disabled:cursor-not-allowed", "aria-disabled:opacity-[0.45]"]);
    expect(read("src/app/globals.css")).toMatch(/\.bcc-btn:disabled \{\s*opacity: 0\.45;/);
  });

  it("the dimming holds on hover: keyed on aria-disabled, never a plain utility the role's :hover beats", () => {
    // A plain `opacity-[0.45]` is (0,1,0); `.bcc-btn-primary:hover { opacity: 1 }`
    // and its siblings are (0,2,0) and won, so a locked button un-dimmed under
    // the pointer. The `aria-disabled:` variant is (0,2,0) and Tailwind emits
    // variants after the custom CSS, so it wins on order.
    for (const cls of BUTTON_LOCKED.split(" ")) expect(cls).toMatch(/^aria-disabled:/);
    expect(read("src/app/globals.css")).toMatch(/\.bcc-btn-(primary|outline|ghost):hover \{[^}]*opacity: 1/);
  });

  it("the tap-target scanner (F-317, F-440) resolves a role to its real classes, never by name", () => {
    expect(classesOf("<Link className={BUTTON_ROLE.primary}>", "")).toContain(BUTTON_ROLE.primary);
    const both = classesOf('<button className={buttonRoleClass(v === "primary-active" ? "secondary" : "primary", d)}>', "");
    expect(both).toContain(BUTTON_ROLE.secondary);
    expect(both).toContain(BUTTON_ROLE.primary);
    expect(MECHANISM.test(classesOf('<button className={buttonRoleClass("quiet", d)}>', ""))).toBe(true);
    expect(() => classesOf('<button className={buttonRoleClass("loud")}>', "")).toThrow(/no button role/);
  });

  it("a plain module, so server components can use it", () => {
    const src = read("src/components/ui/button-roles.ts");
    expect(src).not.toMatch(/^"use client"/m);
    expect(src).not.toMatch(/from "react"/);
  });
});

describe("2. phase 1a's surfaces use the roles", () => {
  it("the Hall membership controls: every button is a role, no ink or cardstock fill", () => {
    const src = read("src/components/halls/HallMembershipControls.tsx");
    expect(src).toContain("className={BUTTON_ROLE.primary}"); // SIGN IN TO JOIN
    expect(src).toContain('buttonRoleClass(variant === "primary-active" ? "secondary" : "primary", disabled)');
    expect(src).toContain('buttonRoleClass("quiet", disabled)');
    expect(src).not.toMatch(/\bbg-(ink|cardstock|cardstock-deep)\b|\btext-(cardstock|cardstock-deep|ink-soft)\b/);
  });

  it("the validator page's Message button: the secondary role in every state", () => {
    const src = read("src/components/messages/MessageValidatorButton.tsx");
    expect(src).toContain("const BUTTON_CLASS = `${BUTTON_ROLE.secondary} mt-4`;");
    expect(src.match(/className=\{BUTTON_CLASS\}/g)).toHaveLength(3); // sign in, locked, link
    expect(src).not.toMatch(/\bborder-2\b/);
  });
});

/** Files under src with fixed ink-slab lines today (bg-ink with text-cardstock on one line), and how many. */
const INK_SLABS: Record<string, number> = {
  // Vibe audit #9 retired two: the selected scope pill and APPLY now take the filter kit.
  "src/app/(main)/(app)/communities/page.tsx": 1,
  "src/components/admin/ModerationQueue.tsx": 1,
  "src/components/admin/UndoToast.tsx": 1,
  "src/components/auth/EligibleCommunitiesModal.tsx": 1,
  "src/components/blog/BlogComposer.tsx": 1,
  "src/components/claim/ClaimFlow.tsx": 1,
  "src/components/composer/Composer.tsx": 3,
  "src/components/composer/PhotoPicker.tsx": 1,
  "src/components/creator/CreatorGallery.tsx": 1,
  "src/components/creator/NftPieceDetail.tsx": 1,
  "src/components/directory/DirectoryGrid.tsx": 1,
  "src/components/disputes/OpenDisputeModal.tsx": 1,
  "src/components/feed/ReportButton.tsx": 1,
  // A cream paper object (.bcc-paper): the ink block is the doctrine's (§5.3 B).
  "src/components/groups/GroupMembershipStrip.tsx": 1,
  "src/components/groups/GroupTransferOwnership.tsx": 1,
  "src/components/onchain/NftPickerModal.tsx": 1,
  "src/components/onchain/NftShowcaseSettings.tsx": 1,
  "src/components/profile/ReportMemberModal.tsx": 1,
  "src/components/settings/ConnectionsSection.tsx": 1,
  "src/components/settings/MessagesPrefsForm.tsx": 1,
  "src/components/settings/NotificationPrefsForm.tsx": 1,
  "src/components/settings/profile/AccountSection.tsx": 2,
  "src/components/settings/profile/ProfileFieldsList.tsx": 1,
  "src/components/settings/profile/ProfileHero.tsx": 2,
  "src/components/settings/profile/ProfilePrefsSection.tsx": 1,
};

const INK = /(^|[\s"'`{])bg-ink(?![\w/-])/;
const ON_INK = /(^|[\s"'`{:])text-cardstock(?![\w/-])/;

describe("3. the ink-slab ratchet", () => {
  const found: Record<string, number> = {};
  // The shared walk (source-tree.testing), as the repo's other source scans use.
  for (const f of sourceFiles()) {
    if (!f.rel.endsWith(".tsx") || f.rel.endsWith(".test.tsx")) continue;
    const n = f.code.split(/\r?\n/).filter((l) => INK.test(l) && ON_INK.test(l)).length;
    if (n > 0) found[`src/${f.rel}`] = n;
  }

  it("the slabs are exactly the counted ones: a new one fails, a removed one updates the list", () => {
    expect(found).toEqual(INK_SLABS);
  });

  it("the detector sees a slab and nothing else", () => {
    const slab = (l: string) => INK.test(l) && ON_INK.test(l);
    expect(slab('className="rounded-sm bg-ink px-5 text-cardstock hover:bg-blueprint"')).toBe(true);
    expect(slab(': "bg-ink text-cardstock hover:bg-blueprint";')).toBe(true);
    expect(slab('className="bg-ink/40 text-cardstock"')).toBe(false); // a tint, not a slab
    expect(slab('className="bg-ink-soft text-cardstock"')).toBe(false);
    expect(slab('className="bg-ink text-cardstock-deep"')).toBe(false);
    expect(slab('className="bcc-btn bcc-btn-primary"')).toBe(false);
  });
});
