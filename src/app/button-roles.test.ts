/**
 * UI audit A9: one button system. Every button on a theme surface is one of
 * the shared roles in `components/ui/button-roles.ts` (primary, secondary,
 * quiet), all built on `.bcc-btn`.
 *
 *   1. The roles stay on the system: `.bcc-btn`, their role class, 44px tall,
 *      never a fixed ink fill. A gated action stays readable (BUTTON_GATED).
 *   2. Phase 1a's surfaces use them: the Hall membership controls (detail
 *      header and the status panel) and the validator page's Message button.
 *   2b. Phase 1b's: the Vouch / Back / Report cluster and a page's VOUCH,
 *      the claim CTA, /communities and /explore.
 *   3. The ink-slab ratchet. A fixed `bg-ink` fill with `text-cardstock` is
 *      legitimate on a cream paper object (`.bcc-paper`, doctrine §5.3 B),
 *      but on a theme surface it all but vanishes on the dark page (testnet
 *      audit B2). The slabs that exist today are counted file by file; a new
 *      one fails here. On a theme surface, use a role instead; on a paper
 *      object, add it below with that reason. Phases 2–3 shrink this list.
 *   4. The hand-rolled button ratchet: every `<button>` / `<Link>` drawn
 *      with its own fill or border instead of `.bcc-btn`, counted file by
 *      file. A new one fails here, so the sprawl can't grow back.
 *
 * A class can't be measured in jsdom, so this reads the source, as the
 * repo's other token guards do.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { sourceFiles } from "@/app/source-tree.testing";
import { classesOf, MECHANISM, openTags } from "@/app/tap-target-scan.testing";
import { BUTTON_GATED, BUTTON_LOCKED, BUTTON_ROLE, BUTTON_SIZE, buttonRoleClass } from "@/components/ui/button-roles";

const ROOT = process.cwd();
const read = (p: string) => readFileSync(resolve(ROOT, p), "utf-8");

describe("1. the roles stay on the button system", () => {
  const roleClass = { primary: "bcc-btn-primary", secondary: "bcc-btn-outline", quiet: "bcc-btn-ghost" } as const;
  for (const [role, cls] of Object.entries(BUTTON_ROLE)) {
    it(role, () => {
      const classes = cls.split(" ");
      expect(classes).toEqual(expect.arrayContaining(["bcc-btn", roleClass[role as keyof typeof roleClass], "min-h-[44px]"]));
      expect(cls).not.toMatch(/\bbg-ink\b|\btext-cardstock\b/);
      // One shared base, which a gated button takes without the role class.
      expect(cls.startsWith(`${BUTTON_SIZE} `)).toBe(true);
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

  it("a gated button stays readable: secondary text and a dashed edge, never dimmed or muted", () => {
    const classes = BUTTON_GATED.split(" ");
    expect(classes).toEqual(
      expect.arrayContaining(["cursor-not-allowed", "border", "border-dashed", "border-bcc-border-strong", "text-bcc-text-secondary"]),
    );
    expect(BUTTON_GATED).not.toMatch(/text-bcc-text-muted|opacity-\[0\.45\]/);
    // On `.bcc-btn` (which carries `disabled`), the override must beat
    // `.bcc-btn:disabled`'s dimming and its pointer-events: none.
    expect(classes).toEqual(expect.arrayContaining(["disabled:opacity-100", "disabled:pointer-events-auto"]));
    const css = read("src/app/globals.css");
    expect(css).toMatch(/\.bcc-btn:disabled \{\s*opacity: 0\.45;\s*cursor: not-allowed;\s*pointer-events: none;/);
    // `.bcc-btn` sets `border: none`, which is why the gated edge sets its style.
    expect(css).toMatch(/\.bcc-btn \{[^}]*border: none;/);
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

describe("2b. phase 1b's surfaces use the roles", () => {
  it("the Vouch / Back / Report cluster: on .bcc-btn, gated when locked, with its own hover gone", () => {
    const src = read("src/components/profile/AttestationActionCluster.tsx");
    expect(src).toContain('const BASE_BUTTON_CLASS = "bcc-btn min-h-[44px] w-full tracking-[0.2em]";');
    expect(src).toContain("return `${BASE_BUTTON_CLASS} ${sizeClass} ${BUTTON_GATED}`;");
    // `.bcc-btn` sets `border: none`: each tone's 1px edge sets its style, or
    // Vouch, Back and Report would lose their outlines.
    expect(src).toContain('const SOLID_EDGE = "border-solid";');
    expect(src).toContain("const base = `${BASE_BUTTON_CLASS} ${sizeClass} ${SOLID_EDGE}`;");
    expect(src.match(/return `\$\{base\} border /g)).toHaveLength(4); // cast, Back, Report, Vouch
    // The cluster's own square mono box and safety-orange hover shadow.
    expect(src).not.toMatch(/shadow-\[3px_3px|hover:tracking-|"bcc-mono inline-flex w-full/);
  });

  it("a page's VOUCH: the vouch pair, gated when locked, no cardstock slab", () => {
    const src = read("src/components/endorse/EndorseButton.tsx");
    expect(src).toContain('className="bcc-btn bcc-btn-vouch-on mt-4 min-h-[44px] w-fit px-5 tracking-[0.2em]"'); // REMOVE VOUCH
    expect(src).toContain('"bcc-btn mt-4 min-h-[44px] w-fit px-5 tracking-[0.2em] " +'); // VOUCH
    expect(src).toMatch(/\(enabled \|\| pending\s*\?\s*"bcc-btn-vouch"[\s\S]*?: BUTTON_GATED\)/);
    expect(src).not.toMatch(/\bbg-cardstock\b|\bring-cardstock-edge\b|inset 0 -3px 0 var\(--verified\)/);
  });

  it("the claim CTA: the primary role, both ways in", () => {
    const src = read("src/components/claim/ClaimCallout.tsx");
    expect(src.match(/className=\{BUTTON_ROLE\.primary\}/g)).toHaveLength(2); // CLAIM THIS PAGE, SIGN IN TO CLAIM
  });

  it("/communities: Create (both states) and the empty state's SIGN IN are primary; invitations use the roles", () => {
    const page = read("src/app/(main)/(app)/communities/page.tsx");
    expect(page.match(/className=\{BUTTON_ROLE\.primary\}/g)).toHaveLength(3);
    expect(page).not.toMatch(/\bbg-safety\b|\bborder-2\b/);
    const invites = read("src/components/communities/MyGroupInvitations.tsx");
    expect(invites.match(/className=\{BUTTON_ROLE\.quiet\}/g)).toHaveLength(2); // SHOW MORE, DECLINE
    expect(invites.match(/className=\{BUTTON_ROLE\.secondary\}/g)).toHaveLength(1); // ACCEPT
    expect(invites).not.toMatch(/\bborder-2\b/);
  });

  it("/explore: LOAD MORE is quiet", () => {
    const src = read("src/components/directory/DirectoryGrid.tsx");
    expect(src).toContain("className={BUTTON_ROLE.quiet}");
    expect(src).not.toMatch(/\bbg-ink\b|\btext-cardstock\b/);
  });
});

/** Files under src with fixed ink-slab lines today (bg-ink with text-cardstock on one line), and how many. */
const INK_SLABS: Record<string, number> = {
  // Vibe audit #9 retired two on /communities (the selected scope pill and
  // APPLY take the filter kit); A9 phase 1b the last (the empty state's
  // SIGN IN) and /explore's LOAD MORE (DirectoryGrid).
  "src/components/admin/ModerationQueue.tsx": 1,
  "src/components/admin/UndoToast.tsx": 1,
  "src/components/auth/EligibleCommunitiesModal.tsx": 1,
  "src/components/blog/BlogComposer.tsx": 1,
  "src/components/claim/ClaimFlow.tsx": 1,
  "src/components/composer/Composer.tsx": 3,
  "src/components/composer/PhotoPicker.tsx": 1,
  "src/components/creator/CreatorGallery.tsx": 1,
  "src/components/creator/NftPieceDetail.tsx": 1,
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

/**
 * Files under src with hand-rolled buttons today, and how many: a `<button>`
 * or `<Link>` whose own classes draw a box (a resting fill or edge, and
 * padding) without `.bcc-btn`. Phases 2–3 move most onto the roles.
 *
 * Some stay by design, and are counted here like the rest:
 *   - controls on a cream paper object (`.bcc-paper`, doctrine §5.3 B): the
 *     roles are built for the theme surfaces (an empty state's CLEAR /
 *     SHOW ALL on /members, the /communities/new form);
 *   - chips (a filter or a dismissible filter token, doctrine §5.9's compact
 *     family), including /members' type chips and /explore's clear-filter
 *     tokens;
 *   - the landing page's and the trading card's own grammar (doctrine §5.12).
 *
 * What the scan can't see: classes built by a function or a template
 * constant (the Vouch / Back / Report cluster's `buttonClassFor`). Those
 * surfaces are pinned by name in section 2b instead.
 */
const HAND_ROLLED: Record<string, number> = {
  // Paper: the create form's submit (§5.3 B).
  "src/app/(main)/(app)/communities/new/page.tsx": 1,
  // A chip: the clear-filter token.
  "src/app/(main)/(app)/explore/KindDirectoryPage.tsx": 1,
  // A chip: the clear-filter token.
  "src/app/(main)/(app)/explore/page.tsx": 1,
  "src/app/(main)/(app)/me/validator-pages/page.tsx": 2,
  // Paper: SHOW ALL MEMBERS and CLEAR REFINEMENT in the empty states; a chip: the refine FilterChip.
  "src/app/(main)/(app)/members/page.tsx": 3,
  "src/app/(main)/(app)/messages/[id]/page.tsx": 1,
  "src/app/(main)/(app)/messages/new/page.tsx": 1,
  "src/app/(main)/(app)/messages/page.tsx": 5,
  "src/components/admin/ModerationQueue.tsx": 4,
  "src/components/admin/UndoToast.tsx": 1,
  "src/components/admin/validators/AdminListStates.tsx": 1,
  "src/components/admin/validators/AdminUserPicker.tsx": 1,
  "src/components/admin/validators/Evidence.tsx": 1,
  "src/components/announcements/AnnouncementBar.tsx": 1,
  "src/components/announcements/AnnouncementComments.tsx": 1,
  "src/components/announcements/AnnouncementComposer.tsx": 2,
  "src/components/announcements/AnnouncementManagement.tsx": 2,
  "src/components/announcements/AnnouncementOwnerActions.tsx": 1,
  "src/components/announcements/AnnouncementReportControl.tsx": 2,
  "src/components/announcements/AnnouncementsPanel.tsx": 1,
  "src/components/announcements/AnnouncementsTopSection.tsx": 1,
  "src/components/auth/EligibleCommunitiesModal.tsx": 1,
  "src/components/auth/WalletOwnershipPrompt.tsx": 1,
  "src/components/blog/BlogComposer.tsx": 1,
  "src/components/blog/BodyEditor.tsx": 1,
  "src/components/blog/CategoryPicker.tsx": 1,
  "src/components/blog/SourcesField.tsx": 1,
  "src/components/blog/StatusToggle.tsx": 1,
  "src/components/blog/UserBlogList.tsx": 1,
  "src/components/claim/ClaimFlow.tsx": 1,
  "src/components/composer/Composer.tsx": 6,
  "src/components/composer/MentionPopover.tsx": 1,
  "src/components/creator/CreatorGallery.tsx": 1,
  "src/components/disputes/DisputeCallout.tsx": 1,
  "src/components/disputes/DisputeDetail.tsx": 1,
  "src/components/disputes/OpenDisputeModal.tsx": 2,
  "src/components/entity/panels/CardWatchersPanel.tsx": 1,
  "src/components/entity/panels/DelegatorGroupPanel.tsx": 5,
  "src/components/entity/panels/PageStreamPanel.tsx": 1,
  "src/components/feed/CommentDrawer.tsx": 1,
  "src/components/feed/FeedView.tsx": 2,
  "src/components/feed/ReportButton.tsx": 2,
  "src/components/groups/GroupActionButton.tsx": 1,
  "src/components/groups/GroupFeedSection.tsx": 2,
  "src/components/groups/GroupMembersStrip.tsx": 2,
  "src/components/groups/GroupMembershipAdmin.tsx": 2,
  // A cream paper object (.bcc-paper, §5.3 B): all four render on it. Two
  // (InviteAnswer, PendingRequestsPointer) paint theme tokens on the cream,
  // a separate fix.
  "src/components/groups/GroupMembershipStrip.tsx": 4,
  "src/components/groups/GroupPostPolicyToggle.tsx": 1,
  "src/components/groups/GroupTransferOwnership.tsx": 3,
  "src/components/messages/ConversationList.tsx": 1,
  "src/components/messages/MessageComposer.tsx": 1,
  "src/components/messages/ThreadView.tsx": 1,
  "src/components/notifications/NotificationsPanel.tsx": 1,
  "src/components/onchain/CollectionStancePanel.tsx": 2,
  "src/components/onchain/NftPickerModal.tsx": 3,
  "src/components/onchain/NftShowcaseSettings.tsx": 4,
  "src/components/profile/BlockToggle.tsx": 1,
  "src/components/profile/ReportMemberModal.tsx": 2,
  "src/components/profile/SlotHoldersPicker.tsx": 1,
  "src/components/profile/panels/ActivityPanel.tsx": 1,
  "src/components/profile/panels/PhotosPanel.tsx": 1,
  "src/components/profile/panels/WatchingPanel.tsx": 1,
  "src/components/review/ReviewCallout.tsx": 2,
  "src/components/search/GlobalSearch.tsx": 1,
  "src/components/settings/AccountActivitySection.tsx": 4,
  "src/components/settings/BlocksList.tsx": 3,
  "src/components/settings/ConnectionsSection.tsx": 3,
  "src/components/settings/HandleSection.tsx": 1,
  "src/components/settings/MessagesPrefsForm.tsx": 1,
  "src/components/settings/NotificationPrefsForm.tsx": 1,
  "src/components/settings/RecoveryEmail.tsx": 3,
  "src/components/settings/SessionsRevokeSection.tsx": 1,
  "src/components/settings/WalletsSection.tsx": 4,
  "src/components/settings/profile/AccountSection.tsx": 2,
  "src/components/settings/profile/BioEditor.tsx": 1,
  "src/components/settings/profile/DeleteAccountCard.tsx": 2,
  "src/components/settings/profile/MentorSettingsSection.tsx": 1,
  "src/components/settings/profile/ProfileFieldsList.tsx": 1,
  "src/components/settings/profile/ProfileHero.tsx": 2,
  "src/components/settings/profile/ProfilePrefsSection.tsx": 1,
  "src/components/ui/ActionMenu.tsx": 2,
};

/** A resting fill: `bg-…` with no variant prefix, that paints. */
const FILL = /(?<![\w:-])bg-(?!transparent\b|none\b|opacity-)[\w[\]().#%/-]+/;
/** A resting edge: `border`, `border-2`, `border-[1.5px]`, or a `ring` that draws one. */
const EDGE = /(?<![\w:-])(?:border(?:-[1-9]|-\[\d|(?![\w-]))|ring(?:-[1-9]|(?![\w-])))/;
/** Padding, so it's a box and not a bare swatch or icon. */
const PAD = /(?<![\w:-])p[xy]?-(?:[1-9]|0\.5|\[)/;
/** On the button system. */
const ON_SYSTEM = /\bbcc-btn|\bBUTTON_ROLE\b|\bbuttonRoleClass\(/;

/** The tag's own classes, with a plain string constant it names resolved. */
function classText(tag: string, src: string): string {
  try {
    return classesOf(tag, src);
  } catch {
    return tag; // a constant that isn't a plain string: the tag alone
  }
}

function handRolled(cls: string): boolean {
  return !ON_SYSTEM.test(cls) && (FILL.test(cls) || EDGE.test(cls)) && PAD.test(cls);
}

describe("4. the hand-rolled button ratchet", () => {
  const found: Record<string, number> = {};
  for (const f of sourceFiles()) {
    if (!f.rel.endsWith(".tsx") || f.rel.endsWith(".test.tsx")) continue;
    const tags = [...openTags(f.code, "button"), ...openTags(f.code, "Link")];
    const n = tags.filter((t) => handRolled(classText(t, f.code))).length;
    if (n > 0) found[`src/${f.rel}`] = n;
  }

  it("the hand-rolled buttons are exactly the counted ones: a new one fails, a removed one updates the list", () => {
    // On a theme surface, use a role (components/ui/button-roles.ts). On a
    // paper object, or for a chip, add it above with that reason.
    expect(found).toEqual(HAND_ROLLED);
  });

  it("the detector sees a hand-rolled button and nothing else", () => {
    const yes = [
      'className="bcc-mono border border-bcc-border px-3 py-1 text-bcc-text-secondary"',
      'className="bcc-stencil rounded-sm bg-safety px-5 py-3 text-bcc-on-accent"',
      'className="bcc-mono inline-flex min-h-[44px] border-2 border-bcc-border px-3"',
      'className="bcc-stencil px-4 ring-1 ring-cardstock-edge bg-cardstock text-ink"',
      ': "bg-ink text-cardstock px-6 py-3"',
      'className="border-[1.5px] border-bcc-accent px-[14px]"',
    ];
    const no = [
      'className="bcc-btn bcc-btn-ghost px-3"', // on the system
      "className={BUTTON_ROLE.quiet}",
      'className={buttonRoleClass("primary", busy)}',
      // A role in a template, with box classes of its own: still on the system.
      "className={`${BUTTON_ROLE.quiet} bg-bcc-surface px-3`}",
      'className={`${buttonRoleClass("primary", busy)} border px-3`}',
      "className={`${HIT_AREA_44} inline-flex min-h-[36px] ${filterChipClass(on)}`}", // a filter-kit chip: the kit draws it, no box in the tag
      'className="bcc-mono px-3 py-2 text-bcc-text-secondary hover:bg-bcc-surface-hover"', // hover-only fill
      'className="bcc-mono bg-transparent px-3 py-2"',
      'className="h-6 w-6 rounded-full border border-bcc-border"', // no padding: a swatch or icon
      'className="bcc-mono border-0 px-3 py-2"',
      'className="bcc-mono border-b border-bcc-border px-3 py-2"', // a tab's underline, not a box
      'className="bcc-mono px-3 py-2 focus:ring-2"',
    ];
    for (const c of yes) expect(handRolled(c), c).toBe(true);
    for (const c of no) expect(handRolled(c), c).toBe(false);
  });

  it("it reads a tag's named class constant, and survives one it can't resolve", () => {
    const src = 'const BOX = "border border-bcc-border px-3";\nconst T = `${BUTTON_ROLE.quiet} mt-3`;';
    expect(handRolled(classText("<button className={BOX}>", src))).toBe(true);
    expect(handRolled(classText("<button className={T}>", src))).toBe(false);
  });
});
