/**
 * UI audit item 1: one form-field look. Every text input, textarea and
 * select is on the shared classes in `components/ui/field-classes.ts`
 * (10px corners like `.bcc-btn`, one edge, one focus ring, 44px tall, one
 * type size; owner ruling 2026-12-15).
 *
 *   1. The primitive: its classes hold what the ruling names, and a field
 *      can't carry two heights or a second radius.
 *   2. The ratchet: every field tag drawn off the shared classes, counted
 *      file by file. A new one fails here, so the sprawl can't grow back.
 *      The record starts at today's count and each migration batch lowers
 *      it; nothing here moves a field yet.
 *
 * A class can't be measured in jsdom, so this reads the source, as
 * button-roles.test.ts and the repo's other token guards do.
 *
 * What the scan counts: `<input>` of a text-like type, `<textarea>` and
 * `<select>`. Not counted: checkbox, radio, hidden, file, range, color and
 * the button types (a different control), and a text box drawn by its
 * wrapper (`bcc-field-frame-input`, the tag and composer boxes: the frame
 * is the field, and the frame's own radius is a later batch).
 *
 * What the scan can't see (same limits as the button ratchet):
 *   - classes built by a function call, a namespace import, a `let`, or a
 *     prop passed in from a caller (`className={className}`);
 *   - a field rendered inside a wrapper component (`SyncedInput`,
 *     `AutoSubmitSelect`): the wrapper's own inner tag is what's counted.
 */
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { stripComments } from "@/app/source-comments.testing";
import { SRC_ROOT, sourceFiles } from "@/app/source-tree.testing";
import { classBranches, openTagAt } from "@/app/tap-target-scan.testing";
import {
  FIELD_BASE,
  FIELD_INPUT_CLASS,
  FIELD_SELECT_CLASS,
  FIELD_TEXTAREA_CLASS,
} from "@/components/ui/field-classes";

describe("1. the primitive", () => {
  const all = { input: FIELD_INPUT_CLASS, textarea: FIELD_TEXTAREA_CLASS, select: FIELD_SELECT_CLASS } as const;

  for (const [kind, cls] of Object.entries(all)) {
    it(`${kind}: 10px corners, one edge, the focus-ring token, a 44px floor`, () => {
      const classes = cls.split(/\s+/);
      expect(classes).toEqual(
        expect.arrayContaining([
          "rounded-bcc-md",
          "border",
          "border-bcc-input-border",
          "bg-bcc-input-bg",
          "text-base",
          "font-serif",
          "w-full",
          "focus-visible:ring-2",
          "focus-visible:ring-[var(--bcc-focus-ring)]",
          "aria-[invalid=true]:border-bcc-danger",
          "disabled:opacity-50",
        ]),
      );
      // Tap target (doctrine §5.9): at least 44px, a textarea taller.
      expect(cls).toMatch(/\bmin-h-\[(?:44|88)px\]/);
    });

    it(`${kind}: exactly one height, one radius and no square corners`, () => {
      expect(cls.match(/(?<![\w:-])min-h-/g)).toHaveLength(1);
      expect(cls.match(/(?<![\w:-])rounded(?:-|\b)/g)).toHaveLength(1);
      expect(cls).not.toMatch(/\brounded-(?:none|sm|\[)/);
      // The ring replaces the global outline, so the outline goes only
      // together with a drawn ring (focus-ring-suppression.test.ts).
      expect(cls).toMatch(/focus-visible:outline-none/);
      expect(cls).toMatch(/focus-visible:ring-2/);
    });

    it(`${kind}: theme tokens only, no literal colour and no fixed ink or cardstock`, () => {
      expect(cls).not.toMatch(/#[0-9a-f]{3,8}\b|\brgb\(|\bhsl\(/i);
      expect(cls).not.toMatch(/\b(?:bg|text|border)-(?:ink|cardstock|paper|white|black)\b/);
    });
  }

  it("the base carries no height, so a kind can't end up with two", () => {
    expect(FIELD_BASE).not.toMatch(/(?<![\w:-])(?:min-h|h)-/);
  });

  it("a textarea is taller than an input and resizes down the page only", () => {
    expect(FIELD_TEXTAREA_CLASS).toMatch(/\bmin-h-\[88px\]/);
    expect(FIELD_TEXTAREA_CLASS).toMatch(/\bresize-y\b/);
    expect(FIELD_INPUT_CLASS).not.toMatch(/\bresize/);
  });

  it("16px type: iOS Safari zooms into a focused field set smaller", () => {
    expect(FIELD_BASE).toMatch(/\btext-base\b/);
    expect(FIELD_BASE).not.toMatch(/\btext-(?:xs|sm|\[\d+px\])\b/);
  });
});

/**
 * Every field tag drawn off the shared classes, by file. A file leaves this
 * list when its fields move onto `components/ui/field-classes.ts`.
 */
const HAND_ROLLED: Record<string, number> = {
  "src/app/(main)/(app)/messages/new/page.tsx": 2,
  "src/components/admin/ModerationQueue.tsx": 3,
  "src/components/admin/halls/AppointOwnerDialog.tsx": 1,
  "src/components/admin/halls/HallAdmin.tsx": 1,
  "src/components/admin/halls/HallField.tsx": 2,
  "src/components/admin/validators/AdminUserPicker.tsx": 1,
  "src/components/admin/validators/LinkOwnerForm.tsx": 3,
  "src/components/admin/validators/OwnerPanel.tsx": 2,
  "src/components/admin/validators/RelationshipHistory.tsx": 2,
  "src/components/admin/validators/StepUpDialog.tsx": 1,
  "src/components/admin/validators/ValidatorDirectory.tsx": 1,
  "src/components/announcements/AnnouncementComments.tsx": 1,
  "src/components/announcements/AnnouncementComposer.tsx": 4,
  "src/components/auth/OneTimeCodeInput.tsx": 1,
  "src/components/auth/WalletSignupPrompt.tsx": 3,
  "src/components/blog/BlogComposer.tsx": 1,
  "src/components/blog/BodyEditor.tsx": 1,
  "src/components/blog/DisclosureBlock.tsx": 1,
  "src/components/blog/SourcesField.tsx": 1,
  "src/components/blog/TitleInput.tsx": 1,
  "src/components/composer/Composer.tsx": 2,
  "src/components/composer/GifPicker.tsx": 1,
  "src/components/composer/PhotoPicker.tsx": 1,
  "src/components/directory/DirectoryFilters.tsx": 1,
  "src/components/directory/ValidatorFilters.tsx": 2,
  "src/components/disputes/OpenDisputeModal.tsx": 2,
  "src/components/entity/panels/DelegatorGroupPanel.tsx": 2,
  "src/components/feed/CommentGifPicker.tsx": 1,
  "src/components/feed/ReportButton.tsx": 1,
  "src/components/groups/GroupMembershipAdmin.tsx": 1,
  "src/components/groups/GroupTransferOwnership.tsx": 1,
  "src/components/landing/ForValidators.tsx": 1,
  "src/components/layout/SiteHeader.tsx": 1,
  "src/components/messages/MessageComposer.tsx": 1,
  "src/components/onboarding/SecureAccountStep.tsx": 1,
  "src/components/profile/ReportMemberModal.tsx": 1,
  "src/components/profile/about-edit/EditAboutForm.tsx": 1,
  "src/components/search/GlobalSearch.tsx": 2,
  "src/components/search/ScopedSearchField.tsx": 1,
  "src/components/settings/HandleSection.tsx": 1,
  "src/components/settings/RecoveryEmail.tsx": 3,
  "src/components/settings/WalletsSection.tsx": 1,
  "src/components/settings/profile/AccountConfirm.tsx": 2,
  "src/components/settings/profile/AccountSection.tsx": 4,
  "src/components/settings/profile/BioEditor.tsx": 1,
  "src/components/settings/profile/ConfirmEmailCard.tsx": 1,
  "src/components/settings/profile/DeleteAccountCard.tsx": 1,
  "src/components/settings/profile/ProfileFieldsList.tsx": 7,
  "src/components/settings/profile/ProfileHero.tsx": 1,
  "src/components/ui/AutoSubmitSelect.tsx": 1,
  "src/components/ui/SyncedInput.tsx": 1
};

/** A field tag type that isn't a text box. */
const NOT_TEXT = /\btype=(?:"|'|\{["'`])(?:checkbox|radio|hidden|file|range|color|submit|button|reset|image)\b/;

/**
 * On the system. The shared constants, and the two existing CSS classes
 * that already draw the 10px field (`.bcc-auth-input`, `.bcc-onb-textarea`).
 * `bcc-field-frame-input` is a box drawn by its wrapper, so it has no edge
 * of its own to restyle here.
 */
const ON_SYSTEM =
  /\bFIELD_(?:INPUT|TEXTAREA|SELECT)_CLASS\b|\bbcc-auth-input\b|\bbcc-onb-textarea\b|\bbcc-field-frame-input\b/;

type FieldTag = "input" | "textarea" | "select";

/** Every opening `<input …>`, `<textarea …>` and `<select …>` tag, text-like only. */
function fieldTags(code: string): string[] {
  const out: string[] = [];
  const re = /<(input|textarea|select)[\s/>]/g;
  for (let m = re.exec(code); m !== null; m = re.exec(code)) {
    let tag: string;
    try {
      tag = openTagAt(code, m.index);
    } catch {
      continue; // a `<` that opens no tag (a generic, a comparison)
    }
    // A bare `<select>` is prose, not a control (a control has attributes).
    if (tag === `<${m[1] as FieldTag}>`) continue;
    if (m[1] === "input" && NOT_TEXT.test(tag)) continue;
    out.push(tag);
  }
  return out;
}

/** A field is hand-rolled when any branch of its `className` is off the system. */
function handRolledField(tag: string, code: string, abs: string): boolean {
  return classBranches(tag, code, abs).some((b) => !ON_SYSTEM.test(b));
}

describe("2. the hand-rolled field ratchet", () => {
  const found: Record<string, number> = {};
  for (const f of sourceFiles()) {
    if (!f.rel.endsWith(".tsx") || f.rel.endsWith(".test.tsx")) continue;
    const code = stripComments(f.code, f.rel);
    const n = fieldTags(code).filter((t) => handRolledField(t, code, f.abs)).length;
    if (n > 0) found[`src/${f.rel}`] = n;
  }

  it("the hand-rolled fields are exactly the counted ones: a new one fails, a migrated one updates the list", () => {
    // Use FIELD_INPUT_CLASS / FIELD_TEXTAREA_CLASS / FIELD_SELECT_CLASS
    // (components/ui/field-classes.ts). A field that must differ by design
    // (an inline search chip, a code box) is listed above with that reason.
    expect(found).toEqual(HAND_ROLLED);
  });

  const abs = resolve(SRC_ROOT, "app/fixture.tsx");
  const count = (code: string) =>
    fieldTags(stripComments(code, "fixture.tsx")).filter((t) => handRolledField(t, code, abs)).length;

  it("the detector sees a hand-rolled field and nothing else", () => {
    const yes = [
      '<input className="w-full rounded-sm border border-bcc-input-border px-3" />',
      '<input type="email" className="bcc-mono w-full" />',
      "<input {...register} />", // no class list: nothing on the system
      '<textarea className="w-full rounded-[4px] bg-bcc-input-bg" />',
      '<select className="bcc-mono min-h-[44px] w-full rounded-sm" onChange={go}>',
      '<input type={show ? "text" : "password"} className="w-full" />',
      '<input type="search" className="w-full" />',
      'const BOX = "w-full rounded-sm border";\nconst y = <input className={BOX} />;',
      // A field on the system in one branch only.
      '<input className={bad ? "rounded-sm" : FIELD_INPUT_CLASS} />',
    ];
    const no = [
      '<input className={FIELD_INPUT_CLASS} />',
      "<input className={`${FIELD_INPUT_CLASS} flex-1`} />",
      '<textarea className={FIELD_TEXTAREA_CLASS} rows={4} />',
      '<select className={FIELD_SELECT_CLASS} onChange={go}>',
      '<input className="bcc-auth-input" />', // the 10px auth field
      '<textarea className="bcc-onb-textarea" />',
      '<textarea className="bcc-field-frame-input w-full bg-transparent" />', // drawn by its frame
      '<input type="checkbox" className="h-4 w-4" />', // a different control
      '<input type="radio" name="x" />',
      '<input type="hidden" name="x" value="1" />',
      '<input type="file" className="sr-only" />',
      '<input type="submit" value="Go" />',
      '// <input className="w-full rounded-sm" />\nconst y = 1;', // a comment
      "<select>", // prose in a comment, no attributes
    ];
    for (const c of yes) expect(count(c), c).toBe(1);
    for (const c of no) expect(count(c), c).toBe(0);
  });

  it("it reads a class constant the field names, imported or local", () => {
    const local = 'const BOX = FIELD_INPUT_CLASS + " mt-2";\nconst y = <input className={BOX} />;';
    expect(count(local)).toBe(0);
    const tpl = "const BOX = `${FIELD_SELECT_CLASS} w-40`;\nconst y = <select className={BOX} onChange={go}>;";
    expect(count(tpl)).toBe(0);
    const old = 'const BOX = "w-full rounded-sm border";\nconst y = <textarea className={`${BOX} mt-2`} />;';
    expect(count(old)).toBe(1);
  });
});
