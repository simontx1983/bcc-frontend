/**
 * The app's button roles (UI audit A9): on a theme surface, every button is
 * one of these, all built on `.bcc-btn` (globals.css), so a page's actions
 * read as one system in both themes.
 *
 *   - primary:   the one main action in a region (accent fill, on-accent text);
 *   - secondary: the other actions (accent outline);
 *   - quiet:     low-emphasis and in-row actions (bordered, secondary text).
 *
 * Icon-only buttons use `.bcc-btn .bcc-btn-icon` with an `aria-label`.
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

const SIZE = "bcc-btn min-h-[44px] w-fit px-5 tracking-[0.2em]";

export const BUTTON_ROLE = {
  primary: `${SIZE} bcc-btn-primary`,
  secondary: `${SIZE} bcc-btn-outline`,
  quiet: `${SIZE} bcc-btn-ghost`,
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
