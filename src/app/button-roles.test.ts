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
 *   2c. Phase 2's: the composer, the feed, messages, and the member header's
 *      Watch, Write a review and Block.
 *   2d. Phase 3's: settings.
 *   3. The ink-slab ratchet. A fixed `bg-ink` fill with `text-cardstock` is
 *      legitimate on a cream paper object (`.bcc-paper`, doctrine §5.3 B),
 *      but on a theme surface it all but vanishes on the dark page (testnet
 *      audit B2). The slabs that exist today are counted file by file; a new
 *      one fails here. On a theme surface, use a role instead; on a paper
 *      object, add it below with that reason. Phases 2–3 shrink this list.
 *   4. The hand-rolled button ratchet: every button-like tag (`<button>`,
 *      `<a>`, next/link by any name, `role="button"`) drawn with its own
 *      fill or border instead of `.bcc-btn`, counted file by file. A new one
 *      fails here, so the sprawl can't grow back.
 *
 * A class can't be measured in jsdom, so this reads the source, as the
 * repo's other token guards do.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { stripComments } from "@/app/source-comments.testing";
import { SRC_ROOT, sourceFiles } from "@/app/source-tree.testing";
import { classBranches, classesOf, MECHANISM, onEveryBranch, openTagAt } from "@/app/tap-target-scan.testing";
import { BUTTON_GATED, BUTTON_LOCKED, BUTTON_ROLE, BUTTON_SIZE, buttonRoleClass } from "@/components/ui/button-roles";
import { tokenContrast } from "@/test-support/token-contrast";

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
    // A role inside a template or a condition (A9 phase 2), and the roles' base.
    const busy = classesOf('<button className={`${buttonRoleClass("quiet", removing)} mt-4`}>', "");
    expect(busy).toContain(BUTTON_ROLE.quiet);
    const gated = classesOf("<button className={`${on ? BUTTON_ROLE.secondary : `${BUTTON_SIZE} ${BUTTON_GATED}`} mt-4`}>", "");
    expect(gated).toContain(BUTTON_ROLE.secondary);
    expect(gated).toContain(BUTTON_SIZE);
    expect(MECHANISM.test(busy) && MECHANISM.test(gated)).toBe(true);
    // A template with no role stays unresolved: no 44px box is invented.
    expect(MECHANISM.test(classesOf("<button className={`${x} mt-4`}>", ""))).toBe(false);
  });

  it("grey means locked: a working Vouch or Back is an empty outline, never on the grey fill", () => {
    // Owner ruling 2026-12-15: only a locked button rests on --bcc-surface-hover.
    const cluster = stripComments(read("src/components/profile/AttestationActionCluster.tsx"), "AttestationActionCluster.tsx");
    const tones = /case "conviction":[\s\S]*?case "positive":[\s\S]*?return `[^`]*`;/.exec(cluster)?.[0] ?? "";
    expect(tones).toContain("border-bcc-text text-bcc-text");
    expect(tones).toContain("border-bcc-border-strong text-bcc-text");
    expect(tones).not.toMatch(/(?<![:\w-])bg-bcc-surface-hover/);
    // The card/side-column Vouch plate is the panel's own colour (opaque, for the hovercards).
    const vouch = /\.bcc-btn-vouch\s*\{[^}]*\}/.exec(read("src/app/globals.css"))?.[0] ?? "";
    expect(vouch).toContain("background: var(--bcc-surface);");
    expect(vouch).not.toContain("surface-hover");
    // The locked look is the only one that carries the grey fill.
    expect(BUTTON_GATED).toContain("bg-bcc-surface-hover");
  });

  // Owner ruling 2026-12-15 (night): grey always means locked, under the mouse
  // too. A WORKING quiet button (Vouch, Back, Report, Watch, Share, the byline
  // pill) answers the pointer with a stronger EDGE, never a fill.
  it("grey means locked, on hover too: a working quiet button gets a stronger edge, never a grey fill", () => {
    const css = read("src/app/globals.css");
    const GREY = /surface-(hover|active|raised)/;
    const RING = "box-shadow: inset 0 0 0 1px var(--bcc-text);";
    const ruleFor = (sel: string): string => {
      const esc = sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return new RegExp(`${esc}\\s*\\{[^}]*\\}`).exec(css)?.[0] ?? "";
    };
    // The quiet role (Share, Watch when watching, every BUTTON_ROLE.quiet) and
    // the Vouch plate (side column, hovercards, the byline pill).
    for (const sel of [
      '.bcc-btn-ghost:where(:not(:disabled):not([aria-disabled="true"])):hover',
      '.bcc-btn-vouch:where(:not(:disabled):not([aria-disabled="true"])):hover',
    ]) {
      const rule = ruleFor(sel);
      expect(rule, `${sel} was not found`).not.toBe("");
      // No fill of any kind on hover.
      expect(rule).not.toMatch(/background/);
      expect(rule).not.toMatch(GREY);
      // The edge goes to full-strength text, thickened by an inset ring.
      expect(rule).toContain("border-color: var(--bcc-text);");
      expect(rule).toContain(RING);
      // No layout shift: nothing that takes space changes.
      expect(rule).not.toMatch(/border(-\w+)?-width|\bborder\s*:|padding|margin|\bwidth|\bheight/);
      // Keyboard focus keeps its own ring: hover sets no outline.
      expect(rule).not.toMatch(/outline/);
    }
    // A locked button answers no hover at all, and the old plain rules are gone.
    expect(css).not.toMatch(/\.bcc-btn-ghost:hover\s*\{/);
    expect(css).not.toMatch(/\.bcc-btn-vouch:hover\s*\{/);
    expect(css).toMatch(/:focus-visible\s*\{[^}]*outline: 2px solid var\(--bcc-accent\)/);
    // The cluster's working tones (Back, Report, Vouch): the same edge, no hover fill.
    const cluster = stripComments(read("src/components/profile/AttestationActionCluster.tsx"), "AttestationActionCluster.tsx");
    const tones = /case "conviction":[\s\S]*?case "positive":[\s\S]*?return `[^`]*`;/.exec(cluster)?.[0] ?? "";
    expect(tones.match(/hover:border-bcc-text hover:shadow-\[inset_0_0_0_1px_var\(--bcc-text\)\]/g)).toHaveLength(3);
    expect(tones).not.toMatch(/hover:bg-/);
    // What keeps its hover: a given (green) vouch, and the filled primary.
    expect(cluster).toContain("text-verified hover:bg-bcc-surface-raised");
    expect(ruleFor(".bcc-btn-vouch-on:hover")).toContain("background: var(--bcc-surface-raised);");
    expect(ruleFor(".bcc-btn-primary:hover")).toContain("background: var(--bcc-accent-light);");
  });

  it("a gated button stays readable: secondary text on a solid edge and a grey fill, never dimmed or muted", () => {
    const classes = BUTTON_GATED.split(" ");
    expect(classes).toEqual(
      expect.arrayContaining(["cursor-not-allowed", "border", "border-solid", "border-bcc-border-strong", "bg-bcc-surface-hover", "text-bcc-text-secondary"]),
    );
    expect(BUTTON_GATED).not.toMatch(/text-bcc-text-muted|opacity-\[0\.45\]/);
    // No dashes (owner ruling 2026-12-15): the fill, not a dashed edge, says locked.
    expect(BUTTON_GATED).not.toContain("dashed");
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

  it("the validator page's Message button: the secondary role, gated when locked", () => {
    const src = read("src/components/messages/MessageValidatorButton.tsx");
    expect(src).toContain("const BUTTON_CLASS = `${BUTTON_ROLE.secondary} mt-4`;");
    expect(src.match(/className=\{BUTTON_CLASS\}/g)).toHaveLength(1); // the link
    // Locked (signed out, or DMs off) as WRITE A REVIEW and VOUCH lock:
    // the gated look at the roles' size, the reason under it.
    expect(src).toContain("const LOCKED_CLASS = `${BUTTON_SIZE} ${BUTTON_GATED} mt-4`;");
    expect(src.match(/className=\{LOCKED_CLASS\}/g)).toHaveLength(1);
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
    expect(page.match(/className=\{BUTTON_ROLE\.secondary\}/g)).toHaveLength(1); // the Delegators empty state's BROWSE VALIDATORS (the search submits from a magnifier in its field)
    // Where each goes (A9 phase 2, from #519's review): signed out, Create
    // and ?mine=1's SIGN IN go to /login; signed in, Create opens the form.
    expect(page).toMatch(
      /<Link\s+href=\{"\/login" as Route\}\s+className=\{BUTTON_ROLE\.primary\}\s+title="Sign in to create a community"\s*>\s*<span aria-hidden>＋<\/span>\s*Sign in to create\s*<\/Link>/,
    );
    expect(page).toMatch(
      /<Link\s+href=\{"\/communities\/new" as Route\}[^<]*?className=\{BUTTON_ROLE\.primary\}\s*>\s*<span aria-hidden>＋<\/span>\s*Create community\s*<\/Link>/,
    );
    expect(page).toMatch(
      /\{mineOnly && isAnon && \([\s\S]{0,400}?<Link href=\{"\/login" as Route\} className=\{BUTTON_ROLE\.primary\}>\s*SIGN IN →\s*<\/Link>/,
    );
    // The Delegators tab's empty state points at the validators, where a
    // delegator group starts.
    expect(page).toMatch(
      /\{scope === "delegators" && chain === null && \([\s\S]{0,400}?<Link href=\{"\/explore" as Route\} className=\{BUTTON_ROLE\.secondary\}>\s*BROWSE VALIDATORS →\s*<\/Link>/,
    );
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

describe("2c. phase 2's surfaces use the roles", () => {
  // A form's submit is its region's one action: primary, dimmed by
  // BUTTON_LOCKED until the form can be sent (the `disabled` attribute
  // dims it too, through `.bcc-btn:disabled`). They were ink slabs on the
  // theme surface (testnet audit B2), or an accent pill.
  it("the composer: its three submits (POST, POST TO THE FLOOR, POST REVIEW) are primary", () => {
    const src = read("src/components/composer/Composer.tsx");
    expect(src.match(/buttonRoleClass\("primary", !canSubmit\)/g)).toHaveLength(3);
    expect(src).not.toMatch(/"bg-ink text-cardstock hover:bg-blueprint"|rounded-full px-3 py-1\.5 text-\[11px\]/);
  });

  it("the report dialog: CANCEL is quiet, SUBMIT REPORT primary", () => {
    const src = read("src/components/feed/ReportButton.tsx");
    expect(src).toMatch(/onClick=\{onClose\}\s+className=\{BUTTON_ROLE\.quiet\}/);
    expect(src).toContain('className={buttonRoleClass("primary", !canSubmit)}');
    expect(src).not.toMatch(/\bbg-ink text-cardstock\b/); // the slab (the backdrop's bg-ink/70 tint stays)
  });

  it("the feed: both Load more buttons are quiet, dimmed while a page loads", () => {
    const src = read("src/components/feed/FeedView.tsx");
    expect(src).toContain('className={buttonRoleClass("quiet", isFetchingNextPage)}');
    expect(src).toContain("className={`${BUTTON_ROLE.quiet} mx-auto mt-4`}");
    expect(src).not.toMatch(/rounded-lg border border-\[var\(--bcc-border\)\] px-6/);
  });

  // The paging buttons of the lists that drew their own box (an ink slab, a
  // 2px or 1px edge): every Load more / Show more is quiet, as the feed's.
  it("the other Load more / Show more buttons are quiet too", () => {
    const quiet = (file: string, re: RegExp, n = 1) => {
      expect(read(`src/components/${file}`).match(re) ?? [], file).toHaveLength(n);
    };
    quiet("blog/UserBlogList.tsx", /className=\{`\$\{BUTTON_ROLE\.quiet\} mx-auto`\}/g);
    quiet("creator/CreatorGallery.tsx", /className=\{BUTTON_ROLE\.quiet\}/g);
    quiet("entity/panels/PageStreamPanel.tsx", /className=\{`\$\{BUTTON_ROLE\.quiet\} mx-auto mt-4`\}/g);
    // Busy is aria-disabled (it keeps keyboard focus), so BUTTON_LOCKED dims it.
    quiet("groups/GroupFeedSection.tsx", /className=\{buttonRoleClass\("quiet", query\.isFetchingNextPage\)\}/g, 2);
    quiet("groups/GroupMembershipAdmin.tsx", /className=\{`\$\{BUTTON_ROLE\.quiet\} self-start`\}/g);
    quiet("groups/GroupMembersStrip.tsx", /className=\{`\$\{BUTTON_ROLE\.quiet\} mx-auto`\}/g);
    quiet("profile/panels/ActivityPanel.tsx", /className=\{`\$\{BUTTON_ROLE\.quiet\} mx-auto mt-4`\}/g);
  });

  it("messages: SEND (thread and new) and + NEW MESSAGE are primary; the New messages jump is secondary on its own fill", () => {
    expect(read("src/components/messages/MessageComposer.tsx")).toContain("className={`${BUTTON_ROLE.primary} ml-auto`}");
    expect(read("src/app/(main)/(app)/messages/new/page.tsx")).toMatch(
      /disabled=\{!canSend\}\s+className=\{BUTTON_ROLE\.primary\}/,
    );
    expect(read("src/app/(main)/(app)/messages/page.tsx")).toMatch(
      /href=\{"\/messages\/new" as Route\}\s+className=\{BUTTON_ROLE\.primary\}\s*>\s*\+ NEW MESSAGE/,
    );
    expect(read("src/components/messages/ThreadView.tsx")).toContain(
      "className={`${BUTTON_ROLE.secondary} pointer-events-auto bg-bcc-surface shadow-lg hover:bg-bcc-surface-hover`}",
    );
  });

  it("the member header: Watch, Write a review and Block are on the roles", () => {
    // Watch: the header's "button" look. The author card keeps its compact one.
    const follow = read("src/components/identity/MemberFollowButton.tsx");
    expect(follow).toContain('buttonRoleClass(watch.watching ? "quiet" : "secondary", showReason)');
    const header = read("src/components/profile/MemberDetailHeader.tsx");
    expect(header).toMatch(/<MemberFollowButton[^>]*look="button"/);
    expect(header).not.toContain("[&>button]:min-h-[44px]");
    // Write a review: secondary; locked, the gated look on the roles' base.
    // Remove your review: quiet. Both were cream cardstock slabs.
    const review = read("src/components/review/ReviewCallout.tsx");
    expect(review).toContain("className={`${enabled ? BUTTON_ROLE.secondary : `${BUTTON_SIZE} ${BUTTON_GATED}`} mt-4`}");
    expect(review).toContain('className={`${buttonRoleClass("quiet", removing)} mt-4`}');
    expect(review).not.toMatch(/\bbg-cardstock\b|ring-cardstock-edge|inset 0 -3px 0 var\(--safety\)/);
    // Block / Unblock: quiet, dimmed while working.
    const block = read("src/components/profile/BlockToggle.tsx");
    expect(block).toContain('className={buttonRoleClass("quiet", pending)}');
    expect(block).not.toMatch(/border-safety\/60|border-2/);
  });
});

describe("2d. phase 3's surfaces (settings) use the roles", () => {
  // Every settings action is a role: a form's submit or save is primary, a
  // per-row or inline save and an opening action secondary, the rest
  // (retry, copy, unlink, disconnect, unblock, sign out others) quiet. They
  // were ink slabs, cardstock slabs, accent fills and grey boxes on the
  // theme panels. What stays in section 4: the pagers, the mentor switch,
  // and the account-deletion pair.
  const ROLES: Record<string, Partial<Record<"primary" | "secondary" | "quiet", number>>> = {
    "AccountActivitySection.tsx": { quiet: 1 },
    "ConnectionsSection.tsx": { quiet: 3, secondary: 1 },
    "HandleSection.tsx": { primary: 1 },
    "MessagesPrefsForm.tsx": { primary: 1 },
    "RecoveryEmail.tsx": { primary: 2, secondary: 1 },
    "RefreshHoldingsControl.tsx": { quiet: 1 },
    "SessionsRevokeSection.tsx": { quiet: 1 },
    "WalletsSection.tsx": { primary: 1, quiet: 3 },
    "profile/AccountSection.tsx": { primary: 2 },
    "profile/BioEditor.tsx": { primary: 1 },
    "profile/ProfileFieldsList.tsx": { secondary: 1 },
    "profile/ProfileHero.tsx": { primary: 1, secondary: 1 },
    "profile/ProfilePrefsSection.tsx": { primary: 1 },
  };
  for (const [file, want] of Object.entries(ROLES)) {
    it(file, () => {
      const src = read(`src/components/settings/${file}`);
      const got: Record<string, number> = {};
      for (const m of src.matchAll(/BUTTON_ROLE\.(primary|secondary|quiet)\b/g)) got[m[1] ?? ""] = (got[m[1] ?? ""] ?? 0) + 1;
      expect(got).toEqual(want);
    });
  }

  it("SAVE PREFERENCES dims until there's a change; UNBLOCK dims while it works", () => {
    expect(read("src/components/settings/NotificationPrefsForm.tsx")).toContain(
      'className={buttonRoleClass("primary", !dirty || disabled)}',
    );
    expect(read("src/components/settings/BlocksList.tsx")).toContain(
      'className={buttonRoleClass("quiet", pendingIds.has(entry.user_id))}',
    );
  });

  // The owner's call (2026-12-03): Disconnect and Unlink stay quiet, but
  // keep a safety-orange hover that warns before the click. Those two only.
  it("Disconnect and Unlink keep a safety-orange hover, AA in both themes", () => {
    const WARN =
      "className={`${BUTTON_ROLE.quiet} hover:border-safety hover:text-bcc-text-safety hover:shadow-[inset_0_0_0_1px_var(--safety)]`}";
    const warns = (f: string) => read(`src/components/settings/${f}`).split(WARN).length - 1;
    expect(warns("ConnectionsSection.tsx")).toBe(1);
    expect(warns("WalletsSection.tsx")).toBe(1);
    expect(read("src/components/settings/ConnectionsSection.tsx")).toMatch(
      /onClick=\{onDisconnect\}[\s\S]{0,400}?hover:text-bcc-text-safety[^`]*`\}\s*>\s*\{isDisconnecting \? "Disconnecting…" : "Disconnect"\}/,
    );
    expect(read("src/components/settings/WalletsSection.tsx")).toMatch(
      /onClick=\{onAskConfirm\}[\s\S]{0,400}?hover:text-bcc-text-safety[^`]*`\}\s*>\s*Unlink/,
    );
    // Its ground is the panel: the quiet role no longer fills on hover (grey
    // means locked), so the label and edge read on --bcc-surface.
    expect(read("src/app/globals.css")).not.toMatch(/\.bcc-btn-ghost[^{]*:hover \{[^}]*background/);
    for (const theme of ["light", "dark"] as const) {
      expect(tokenContrast("var(--bcc-text-safety)", "var(--bcc-surface)", theme)).toBeGreaterThanOrEqual(4.5);
      expect(tokenContrast("var(--safety)", "var(--bcc-surface)", theme)).toBeGreaterThanOrEqual(3);
    }
    // The raw hue as text would not have been AA in light (the reason for the text-safe token).
    expect(tokenContrast("var(--safety)", "var(--bcc-surface)", "light")).toBeLessThan(4.5);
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
  // The selected Update / Review / Blog tab (a tablist, not an action; A10 owns selected states).
  "src/components/composer/Composer.tsx": 1,
  "src/components/composer/PhotoPicker.tsx": 1,
  "src/components/creator/NftPieceDetail.tsx": 1,
  "src/components/disputes/OpenDisputeModal.tsx": 1,
  // A cream paper object (.bcc-paper): the ink block is the doctrine's (§5.3 B).
  "src/components/groups/GroupMembershipStrip.tsx": 1,
  "src/components/groups/GroupTransferOwnership.tsx": 1,
  "src/components/onchain/NftPickerModal.tsx": 1,
  "src/components/onchain/NftShowcaseSettings.tsx": 1,
  "src/components/profile/ReportMemberModal.tsx": 1,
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
 * Files under src with hand-rolled buttons today, and how many: a
 * button-like tag (`<button>`, `<a>`, next/link by any name, or
 * `role="button"`) whose own classes draw a box (a resting fill or edge, and
 * padding on any side) without `.bcc-btn`. Its classes include the class
 * constants it names: plain strings, templates and imported ones. Phases 2–3
 * move most onto the roles.
 *
 * Some stay by design, and are counted here like the rest:
 *   - controls on a cream paper object (`.bcc-paper`, doctrine §5.3 B): the
 *     roles are built for the theme surfaces (an empty state's CLEAR /
 *     SHOW ALL on /members, the /communities/new form);
 *   - chips (a filter or a dismissible filter token, doctrine §5.9's compact
 *     family), including /members' type chips and /explore's clear-filter
 *     tokens;
 *   - the landing page's and the trading card's own grammar (doctrine §5.12);
 *   - controls that aren't actions: tabs, choice cards (aria-pressed),
 *     listbox options and list rows.
 *
 * Each branch of a tag's `className` is judged on its own (the shared
 * scanner's classBranches): a role in one branch doesn't credit the other,
 * and nothing outside `className` (an aria-label, a comment) counts.
 *
 * What the scan can't see (support agent 7 and the review agent on #532):
 *   - classes built by a function call (the Vouch / Back / Report
 *     cluster's `buttonClassFor`), a namespace import (`S.box` from
 *     `import * as S`), a `let`, or a prop passed in from a caller;
 *   - `<input type="submit">` / `type="button"`, which isn't scanned;
 *   - an edge drawn by an inset shadow (`shadow-[inset_0_0_0_1px_…]`);
 *   - a box with a fixed size and no padding (`h-11 w-24 border`);
 *   - a box only at a breakpoint (`sm:border sm:px-3`);
 *   - a box drawn by an inline style (`style={{ border: "1px solid …" }}`).
 * The surfaces built those ways are pinned by name in sections 2b and 2c.
 */
const HAND_ROLLED: Record<string, number> = {
  // Paper: the create form's submit (§5.3 B).
  "src/app/(main)/(app)/communities/new/page.tsx": 1,
  // A chip: the clear-filter token.
  "src/app/(main)/(app)/explore/KindDirectoryPage.tsx": 1,
  // A chip: the clear-filter token.
  "src/app/(main)/(app)/explore/ValidatorDirectoryPage.tsx": 1,
  "src/app/(main)/(app)/me/validator-pages/page.tsx": 2,
  // Paper: SHOW ALL MEMBERS and CLEAR REFINEMENT in the empty states; a chip: the refine FilterChip.
  "src/app/(main)/(app)/members/page.tsx": 3,
  // Paper: the not-found state's back link (§5.3 B).
  "src/app/(main)/(app)/messages/[id]/page.tsx": 1,
  // Paper: the signed-out, error and empty states' links (§5.3 B).
  "src/app/(main)/(app)/messages/page.tsx": 4,
  "src/components/admin/ModerationQueue.tsx": 4,
  "src/components/admin/UndoToast.tsx": 1,
  "src/components/admin/validators/AdminListStates.tsx": 1,
  "src/components/admin/validators/AdminUserPicker.tsx": 1,
  "src/components/admin/validators/Evidence.tsx": 1,
  "src/components/announcements/AnnouncementBar.tsx": 1,
  "src/components/announcements/AnnouncementComments.tsx": 1,
  "src/components/announcements/AnnouncementComposer.tsx": 2,
  "src/components/announcements/AnnouncementsTopSection.tsx": 1,
  "src/components/auth/EligibleCommunitiesModal.tsx": 1,
  "src/components/auth/WalletOwnershipPrompt.tsx": 1,
  "src/components/blog/BlogComposer.tsx": 1,
  "src/components/blog/BodyEditor.tsx": 1,
  "src/components/blog/CategoryPicker.tsx": 1,
  "src/components/blog/SourcesField.tsx": 1,
  "src/components/blog/StatusToggle.tsx": 1,
  "src/components/claim/ClaimFlow.tsx": 1,
  // Not actions: the Update / Review / Blog tabs (role="tab"), and the
  // visibility and grade choice cards (aria-pressed, a label and a line each).
  "src/components/composer/Composer.tsx": 3,
  // Not an action: a mention suggestion (role="option" in a listbox).
  "src/components/composer/MentionPopover.tsx": 1,
  "src/components/creator/NftPieceDetail.tsx": 1,
  "src/components/disputes/DisputeCallout.tsx": 1,
  "src/components/disputes/DisputeDetail.tsx": 1,
  "src/components/disputes/OpenDisputeModal.tsx": 2,
  "src/components/entity/panels/DelegatorGroupPanel.tsx": 5,
  // A chip: the comment sort menu's compact trigger (HIT_AREA_44).
  "src/components/feed/CommentDrawer.tsx": 1,
  // A floating glass control: the post page's Back to Floor pill, on its own
  // glass surface over the page (seen since A9 phase 3 reads a concatenated
  // class constant).
  "src/components/feed/PostBackButton.tsx": 1,
  "src/components/groups/GroupActionButton.tsx": 1,
  "src/components/groups/GroupMembersStrip.tsx": 1,
  "src/components/groups/GroupMembershipAdmin.tsx": 2,
  // A cream paper object (.bcc-paper, §5.3 B): all four render on it. Two
  // (InviteAnswer, PendingRequestsPointer) paint theme tokens on the cream,
  // a separate fix.
  "src/components/groups/GroupMembershipStrip.tsx": 4,
  "src/components/groups/GroupPostPolicyToggle.tsx": 1,
  "src/components/groups/GroupTransferOwnership.tsx": 3,
  // Not an action: a conversation's list row (its unread fill marks the row).
  "src/components/messages/ConversationList.tsx": 1,
  "src/components/notifications/NotificationsPanel.tsx": 1,
  "src/components/onchain/CollectionStancePanel.tsx": 2,
  "src/components/onchain/NftPickerModal.tsx": 3,
  "src/components/onchain/NftShowcaseSettings.tsx": 4,
  "src/components/profile/ReportMemberModal.tsx": 2,
  "src/components/profile/SlotHoldersPicker.tsx": 1,
  "src/components/search/GlobalSearch.tsx": 1,
  // Chips: the activity list's pager (NEWER / OLDER, and NEWER in the error state).
  "src/components/settings/AccountActivitySection.tsx": 3,
  // Chips: the block list's pager.
  "src/components/settings/BlocksList.tsx": 2,
  // Destructive: DELETE ACCOUNT and its confirm keep the safety edge and
  // fill (the roles have no destructive variant; an open question for the
  // coordinator in A9 phase 3).
  "src/components/settings/profile/DeleteAccountCard.tsx": 2,
  // Not an action: the mentor listing's on / off switch (role="switch").
  "src/components/settings/profile/MentorSettingsSection.tsx": 1,
  "src/components/ui/ActionMenu.tsx": 1,
  // Chips: the pager's PREV / NEXT (§5.9's compact family, 36px).
  "src/components/ui/PagerNav.tsx": 2,
  // Chips: the same pager's PREV / NEXT as links (pager-chip.ts).
  "src/components/ui/PagerNavLinks.tsx": 2,
};

/** A resting fill: `bg-…` with no variant prefix, that paints. */
const FILL = /(?<![\w:-])bg-(?!transparent\b|none\b|opacity-)[\w[\]().#%/-]+/;
/** A resting edge: `border`, `border-2`, `border-[1.5px]`, or a `ring` that draws one. */
const EDGE = /(?<![\w:-])(?:border(?:-[1-9]|-\[\d|(?![\w-]))|ring(?:-[1-9]|(?![\w-])))/;
/** Padding on any side, so it's a box and not a bare swatch or icon. */
const PAD = /(?<![\w:-])p[xytrblse]?-(?:[1-9]|0\.5|\[)/;
/** On the button system. */
const ON_SYSTEM = /\bbcc-btn|\bBUTTON_ROLE\b|\bbuttonRoleClass\(/;

/** next/link's default import, by whatever name the file gives it. */
function linkNames(code: string): string[] {
  const names = new Set(["Link"]);
  for (const m of code.matchAll(/import\s+(\w+)\s+from\s+["']next\/link["']/g)) {
    if (m[1] !== undefined) names.add(m[1]);
  }
  return [...names];
}

/**
 * Every opening tag that acts as a button: `<button>`, `<a>`, next/link by
 * any name, and any element with `role="button"`. Read from the code with
 * its comments blanked (the shared TS-compiler helper), so a tag quoted in
 * a comment doesn't count.
 */
function buttonTags(code: string): string[] {
  const names = new Set(["button", "a", ...linkNames(code)]);
  const out: string[] = [];
  const re = /<([A-Za-z][\w.]*)[\s>]/g;
  for (let m = re.exec(code); m !== null; m = re.exec(code)) {
    let tag: string;
    try {
      tag = openTagAt(code, m.index);
    } catch {
      continue; // a `<` that opens no tag (a generic, a comparison)
    }
    if (names.has(m[1] ?? "") || /\brole=(?:"button"|'button'|\{["'`]button["'`]\})/.test(tag)) out.push(tag);
  }
  return out;
}

/** One branch's classes draw a box (a resting fill or edge, and padding) off the button system. */
function handRolled(cls: string): boolean {
  return !ON_SYSTEM.test(cls) && (FILL.test(cls) || EDGE.test(cls)) && PAD.test(cls);
}

/** A tag is hand-rolled when any branch of its `className` is. */
function handRolledTag(tag: string, code: string, abs: string): boolean {
  return classBranches(tag, code, abs).some(handRolled);
}

describe("4. the hand-rolled button ratchet", () => {
  const found: Record<string, number> = {};
  for (const f of sourceFiles()) {
    if (!f.rel.endsWith(".tsx") || f.rel.endsWith(".test.tsx")) continue;
    const code = stripComments(f.code, f.rel);
    const n = buttonTags(code).filter((t) => handRolledTag(t, code, f.abs)).length;    if (n > 0) found[`src/${f.rel}`] = n;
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
      'className="bcc-mono px-3 py-2 text-bcc-text-secondary hover:bg-bcc-surface-hover"', // hover-only fill
      'className="bcc-mono bg-transparent px-3 py-2"',
      'className="h-6 w-6 rounded-full border border-bcc-border"', // no padding: a swatch or icon
      'className="bcc-mono border-0 px-3 py-2"',
      'className="bcc-mono border-b border-bcc-border px-3 py-2"', // a tab's underline, not a box
      'className="bcc-mono px-3 py-2 focus:ring-2"',
    ];
    for (const c of yes) expect(handRolled(c), c).toBe(true);
    for (const c of no) expect(handRolled(c), c).toBe(false);
    // Roles, resolved to their real classes: on the system, box classes of
    // their own or not.
    const abs = resolve(SRC_ROOT, "app/fixture.tsx");
    for (const tag of [
      "<button className={BUTTON_ROLE.quiet}>",
      '<button className={buttonRoleClass("primary", busy)}>',
      "<button className={`${BUTTON_ROLE.quiet} bg-bcc-surface px-3`}>",
      '<button className={`${buttonRoleClass("primary", busy)} border px-3`}>',
      "<button className={`${HIT_AREA_44} inline-flex min-h-[36px] ${filterChipClass(on)}`}>", // a filter-kit chip: the kit draws it
    ]) {
      expect(handRolledTag(tag, "", abs), tag).toBe(false);
    }
  });

  it("it reads a tag's named class constant, and survives one it can't resolve", () => {
    const src = 'const BOX = "border border-bcc-border px-3";\nconst T = `${BUTTON_ROLE.quiet} mt-3`;';
    const abs = resolve(SRC_ROOT, "app/fixture.tsx");
    expect(handRolledTag("<button className={BOX}>", src, abs)).toBe(true);
    expect(handRolledTag("<button className={T}>", src, abs)).toBe(false);
    expect(handRolledTag("<button className={boxFor(on)}>", src, abs)).toBe(false); // a function call: unseen
  });

  // What #532's reviewers found (the review agent and support agent 7): a
  // role named anywhere in a tag credited every branch, and an object's
  // class property went unread.
  it("each branch is judged on its own, and object class maps are read", () => {
    const abs = resolve(SRC_ROOT, "app/fixture.tsx");
    const hand = (tag: string, src = "") => handRolledTag(tag, src, abs);
    // A role in one branch doesn't credit the other.
    expect(hand('<button className={on ? BUTTON_ROLE.quiet : "border px-3"}>')).toBe(true);
    expect(hand('<button className={on ? BUTTON_ROLE.quiet : buttonRoleClass("primary", d)}>')).toBe(false);
    expect(hand('<button className={`${on && BUTTON_ROLE.quiet} border px-3`}>')).toBe(true); // `on` false: no role
    // Nothing outside className credits it.
    expect(hand('<button aria-label="bcc-btn" className="border px-3">')).toBe(true);
    // Object class maps, by property and by key.
    expect(hand("<button className={S.box}>", 'const S = { box: "border px-3", link: "underline" };')).toBe(true);
    expect(hand("<button className={S.link}>", 'const S = { box: "border px-3", link: "underline" };')).toBe(false);
    expect(hand("<button className={TONE[tone]}>", 'const TONE = { a: BUTTON_ROLE.quiet, b: "bg-ink px-4" } as const;')).toBe(true);
    // A concatenated constant.
    expect(hand("<button className={BOX}>", 'const EDGE = "border";\nconst BOX = EDGE + " px-3";')).toBe(true);
    // And the 44px credit (F-317, F-440, B-10, S5) is every branch too.
    expect(onEveryBranch('<button className={on ? BUTTON_ROLE.quiet : "px-3"}>', "", MECHANISM)).toBe(false);
    expect(onEveryBranch('<button aria-label="min-h-[44px]" className="px-3">', "", MECHANISM)).toBe(false);
    expect(onEveryBranch('<button className={on ? BUTTON_ROLE.quiet : "min-h-[44px] px-3"}>', "", MECHANISM)).toBe(true);
    // A tag with no className has no classes: a comment in it credits nothing (SA7).
    expect(onEveryBranch("<button\n  // min-h-[44px]\n  onClick={go}>", "", MECHANISM)).toBe(false);
    // Two sources sharing a path, a length and a 200-character prefix keep
    // their own constants (SA7: the scope cache was keyed on the prefix).
    const shared = `const PAD = "${"x".repeat(200)}";\n`;
    expect(hand("<button className={BOX}>", `${shared}const BOX = "border px-3";`)).toBe(true);
    expect(hand("<button className={BOX}>", `${shared}const BOX = "underline m";`)).toBe(false);
  });

  // What the first version missed (the review agent and support agent 3 on
  // #519): <a>, next/link by another name, role="button", one-sided padding,
  // template and imported constants, and comments.
  it("it reads every button-like tag and every class constant it names", () => {
    const abs = resolve(SRC_ROOT, "app/fixture.tsx");
    const count = (code: string) =>
      buttonTags(stripComments(code, "fixture.tsx")).filter((t) => handRolledTag(t, code, abs)).length;
    const yes = [
      '<a href="/x" className="border border-bcc-border px-3">X</a>',
      'import NextLink from "next/link";\nconst y = <NextLink href="/x" className="border px-3">X</NextLink>;',
      '<div role="button" tabIndex={0} className="bg-bcc-surface px-3">X</div>',
      "<div role={`button`} tabIndex={0} className=\"bg-bcc-surface px-3\">X</div>",
      '<button className="border border-bcc-border pl-3">X</button>',
      '<button className="bg-bcc-surface pt-2">X</button>',
      "const BOX = `border ${EDGE} px-3`;\nconst y = <button className={BOX}>X</button>;",
      'const BOX = "border px-3";\nconst y = <button className={`${BOX} self-start`}>X</button>;',
      'const BOX = "border px-3";\nconst y = <button className={BOX + (on ? "" : " opacity-40")}>X</button>;',
      'import { ADMIN_INPUT_CLASS as BOX } from "@/components/admin/validators/form-classes";\nconst y = <button className={BOX}>X</button>;',
    ];
    const no = [
      '<a href="/x" className="underline underline-offset-2">X</a>',
      "const T = `${BUTTON_ROLE.quiet} mt-3`;\nconst y = <a href=\"/x\" className={T}>X</a>;",
      '// <button className="border px-3">X</button>\nconst y = 1;',
      // A box word in a comment inside the tag (ActionMenu's "ring's").
      '<button\n  // the ring around it\n  className="px-3 hover:bg-bcc-surface-hover">X</button>',
      '<div className="border px-3">X</div>', // not button-like
    ];
    for (const c of yes) expect(count(c), c).toBe(1);
    for (const c of no) expect(count(c), c).toBe(0);
  });
});
