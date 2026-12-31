import { graphemes } from "@/lib/format";

/**
 * deriveInitials — shared 2-char monogram helper.
 *
 * Single source of truth for the avatar initials fallback used across
 * the app. Replaces three drift-prone duplicates that previously lived
 * in the watchlist tile (since retired), GroupMembersStrip, and
 * NftPieceDetail.
 *
 * Rules (mechanical — no business logic):
 *   - Prefer `displayName` when non-empty; otherwise fall back to
 *     `handle` (with any leading `@` stripped).
 *   - Split on whitespace, hyphen, OR underscore — handles "Phillip
 *     Walker" (display name) and "blue-collar-bot" (handle) cleanly,
 *     producing "PW" / "BC".
 *   - A leading "u_" (WordPress seed-account prefix, case-insensitive)
 *     is stripped before tokenizing, so "u_expocas" -> "expocas" ->
 *     "EX" — not "UE"/"U_". Mirrors stripSeedPrefix in Composer.tsx,
 *     which applies the same strip to user-facing display text.
 *   - Two-or-more tokens → first char of first two tokens.
 *   - One token → first two chars of that token.
 *   - One-char token → that single char (no padding — caller can
 *     decide whether to render a single letter or a placeholder).
 *   - Both inputs empty → "" (component branches on empty, not us).
 *   - A char is what a reader counts as one, so an emoji or a flag is
 *     never cut in half.
 *
 * Output is always uppercase ASCII when input is ASCII; for non-ASCII
 * (e.g., emoji handles, Cyrillic display names) we still uppercase via
 * String.prototype.toUpperCase so Latin-mixed inputs render correctly.
 */
export function deriveInitials(
  displayName: string | null | undefined,
  handle: string,
): string {
  const fromDisplay =
    typeof displayName === "string" ? displayName.trim() : "";
  // Strip a leading "@" — handles may arrive with or without it
  // depending on the call site.
  const fromHandle = handle.replace(/^@/, "").trim();

  const source = fromDisplay !== "" ? fromDisplay : fromHandle;
  if (source === "") return "";

  // Strip WordPress's seed-account prefix before tokenizing — see the
  // module docblock.
  const named = source.replace(/^u_/i, "");
  if (named === "") return "";

  const tokens = named.split(/[\s_-]+/).filter((t) => t !== "");
  if (tokens.length === 0) return "";

  if (tokens.length >= 2) {
    const first = tokens[0] ?? "";
    const second = tokens[1] ?? "";
    return (firstChars(first, 1) + firstChars(second, 1)).toUpperCase();
  }

  // Single token — take up to two chars.
  const only = tokens[0] ?? "";
  return firstChars(only, 2).toUpperCase();
}

/** The first `count` characters of `text`, as a reader counts them. */
export function firstChars(text: string, count: number): string {
  return graphemes(text).slice(0, count).join("");
}
