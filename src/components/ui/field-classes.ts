/**
 * The app's one form-field look (UI audit item 1, owner ruling 2026-12-15:
 * form inputs match buttons, 10px corners). A text input, a textarea and a
 * select all take these classes, so a form reads as one system in both
 * themes and next to `.bcc-btn`.
 *
 *   - corners:  `rounded-bcc-md` (--bcc-radius-md, 10px; doctrine §5.5);
 *   - edge:     one 1px `--bcc-input-border`, `--bcc-danger` when
 *               `aria-invalid`;
 *   - focus:    the global focus-ring token (--bcc-focus-ring, 3:1 on every
 *               ground in both themes and accents), drawn on :focus-visible;
 *   - size:     44px tall (doctrine §5.9 tap target), a textarea 88px;
 *   - type:     serif at 16px, the doctrine's face for form inputs, and the
 *               size iOS Safari needs to not zoom into a focused field;
 *   - states:   `aria-invalid` and `disabled` are keyed on the attribute, so
 *               a caller sets the attribute, never a second class list.
 *               (Tailwind 3.4 has no bare `aria-invalid:` variant; only
 *               `aria-checked` and its kin are built in, so the attribute is
 *               matched with `aria-[invalid=true]:`.)
 *
 * Theme-aware app surface family (doctrine §5.3 A): `--bcc-input-bg`,
 * `--bcc-text`, `--bcc-text-placeholder`. A field on fixed cream paper
 * (§5.3 B) is not covered here.
 *
 * The width is `w-full`: a narrower field sits in a narrower wrapper. A
 * caller may add layout classes (margin, `flex-1`, `resize-none`), never a
 * second radius, edge, ring or height: src/app/form-fields.test.ts counts
 * every field that is not on these classes and fails on a new one.
 *
 * A plain module (no "use client", no hooks): server components use it too.
 */

/**
 * Everything a field shares except its height. The three exports below add
 * theirs, so no class list holds two `min-h-*` that Tailwind would have to
 * order by stylesheet position.
 */
export const FIELD_BASE =
  "w-full rounded-bcc-md border border-bcc-input-border bg-bcc-input-bg px-3 py-2 font-serif text-base text-bcc-text " +
  "placeholder:text-bcc-text-placeholder " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--bcc-focus-ring)] " +
  "aria-[invalid=true]:border-bcc-danger " +
  "disabled:cursor-not-allowed disabled:opacity-50";

/** A single-line `<input>` (text, email, password, search, url, tel, number). */
export const FIELD_INPUT_CLASS = `${FIELD_BASE} min-h-[44px]`;

/** A `<textarea>`: two lines tall at rest, resizable down the page only. */
export const FIELD_TEXTAREA_CLASS = `${FIELD_BASE} min-h-[88px] resize-y`;

/** A native `<select>`. The platform draws the arrow and the menu. */
export const FIELD_SELECT_CLASS = `${FIELD_BASE} min-h-[44px]`;
