/**
 * The app's button roles (UI audit A9): on a theme surface, every button is
 * one of these, all built on `.bcc-btn` (globals.css), so a page's actions
 * read as one system in both themes.
 *
 *   - primary:   the one main action in a region (accent fill, on-accent text);
 *   - secondary: the other actions (accent outline);
 *   - quiet:     low-emphasis and in-row actions (bordered, secondary text).
 *
 * Icon-only buttons use `.bcc-btn .bcc-btn-icon` with an `aria-label`. A
 * gated action (visible, disabled, with its unlock hint) uses BUTTON_GATED.
 *
 * Each role is 44px tall (doctrine §5.9 tap targets) and sized like the claim
 * CTA, the first button moved onto the system (claim-cta-theme.test.ts).
 *
 * Never a fixed `bg-ink` slab on a theme surface: on the dark page it sits
 * near-black on near-black and all but vanishes (testnet audit B2). The ink
 * block stays legitimate on a cream paper object (`.bcc-paper`, doctrine
 * §5.3 B). src/app/button-roles.test.ts ratchets the slabs that remain.
 *
 * A plain module (no "use client", no hooks): server components use it too.
 */

/**
 * The roles' shared base: `.bcc-btn` at the roles' size. BUTTON_GATED goes
 * on this (the size the button has when it unlocks), not on a role class:
 * a role's `:hover` still answers the pointer on a locked button
 * (`.bcc-btn-outline:hover` fills it with the accent tint).
 */
export const BUTTON_SIZE = "bcc-btn min-h-[44px] w-fit px-5 tracking-[0.2em]";

export const BUTTON_ROLE = {
  primary: `${BUTTON_SIZE} bcc-btn-primary`,
  secondary: `${BUTTON_SIZE} bcc-btn-outline`,
  quiet: `${BUTTON_SIZE} bcc-btn-ghost`,
} as const;

export type ButtonRole = keyof typeof BUTTON_ROLE;

/**
 * A locked button keeps its role and dims as `.bcc-btn:disabled` does. For
 * buttons locked with `aria-disabled` (they keep keyboard focus, F-317
 * M-gr2), which the `:disabled` rule can't see.
 *
 * Keyed on the attribute (`aria-disabled:`), the repo's pattern from
 * EntityWatchButton and MemberFollowButton. A plain `opacity-[0.45]` is
 * (0,1,0) and lost to the roles' `:hover { opacity: 1 }` at (0,2,0), so a
 * locked button ("Saving…") flashed back to full strength under the
 * pointer. The variant compiles to `[aria-disabled="true"]` at (0,2,0) and
 * is emitted after the role hovers, so it holds on hover too.
 */
export const BUTTON_LOCKED = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[0.45]";

/** The role's classes, plus the locked dimming when `locked`. */
export function buttonRoleClass(role: ButtonRole, locked = false): string {
  return locked ? `${BUTTON_ROLE[role]} ${BUTTON_LOCKED}` : BUTTON_ROLE[role];
}

/**
 * A GATED action (§N7, contract §5.1): visible, disabled and readable, with
 * the server's unlock hint on a line under it (`DisabledReason`).
 *
 * Not BUTTON_LOCKED's dimming. That is for a button busy for a moment
 * ("Saving…"). A gated button can stay locked for a whole visit, and dimmed
 * to 0.45 a signed-out visitor read Vouch / Back / Report as empty grey
 * boxes (credibility audit 2026-12-03, #4). So the label stays in secondary
 * text, on a solid --bcc-border-strong edge AND a light grey fill
 * (--bcc-surface-hover): the fill is what reads "switched off". A working quiet
 * button (Share) stays an empty outline, so the two no longer look alike.
 * No lock glyph, no dashes (owner ruling 2026-12-15, option C). The label on
 * the fill is 6.87:1 light and 4.95:1 dark.
 *
 * Put it on `.bcc-btn` with the size the button has when it unlocks, so
 * unlocking doesn't move the row. On `.bcc-btn`:
 *   - `border border-solid`: `.bcc-btn` draws a 1.5px transparent border (one
 *     border box for every role), so this sets the 1px edge and its style
 *     itself; the row stays 44px tall because of `min-h-[44px]`;
 *   - `disabled:opacity-100` undoes `.bcc-btn:disabled`'s 0.45. Both are
 *     (0,2,0), and Tailwind emits its variants after the custom CSS;
 *   - `disabled:pointer-events-auto`: `.bcc-btn:disabled` turns pointer
 *     events off, which would hide the not-allowed cursor and a `title`.
 *     A disabled button fires no click either way.
 */
export const BUTTON_GATED =
  "cursor-not-allowed border border-solid border-bcc-border-strong bg-bcc-surface-hover text-bcc-text-secondary disabled:pointer-events-auto disabled:opacity-100";
