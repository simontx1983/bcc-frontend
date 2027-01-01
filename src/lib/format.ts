/**
 * Shared presentation-layer formatters.
 *
 * Date / time formatting is the only client-side derivation that
 * doesn't violate the §A2 "no business logic" rule — it's a UI
 * affordance, not a contract field. Trust scores, tiers, and
 * permissions still come pre-formatted from the server.
 */

/**
 * A wait in seconds as words: "a minute", "12 minutes", "5 hours".
 * Always rounded UP, so the wait it names is never shorter than the real
 * one: someone told "in 4 hours" who tries at 4 hours must not be refused.
 * Under two hours it counts minutes (90 minutes, not "2 hours").
 */
export function formatWaitDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 60) return "a minute";
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 120) return `${minutes} minutes`;
  const hours = Math.ceil(seconds / 3600);
  return `${hours} hours`;
}

/**
 * A count as shown on a post: as written below 10,000 ("9,999"), then with
 * one decimal ("12.4k", "1.2M"), rounded DOWN, so it is never overstated.
 * The locale is fixed: a card renders on the server and again in the
 * browser, and two locales would disagree ("9,999" and "9.999").
 */
export function formatCount(n: number): string {
  if (n < 10_000) return n.toLocaleString("en-US");
  const [value, unit] = n < 1_000_000 ? [n / 1_000, "k"] : [n / 1_000_000, "M"];
  return `${Math.floor(value * 10) / 10}${unit}`;
}

/**
 * A server timestamp as ISO 8601, for a `<time dateTime>`. The server sends
 * ISO 8601 ("2026-05-15T12:34:56Z") or a MySQL datetime
 * ("2026-05-15 12:34:56"); both are UTC, but the second doesn't say so,
 * and `Date.parse` alone takes it for the reader's own time zone.
 */
export function serverTimeToIso(input: string): string {
  return /^\d{4}-\d\d-\d\d \d\d:/.test(input) && !input.endsWith("Z") ? input.replace(" ", "T") + "Z" : input;
}

/** A server timestamp in epoch milliseconds, NaN when unreadable. */
export function parseServerTime(input: string): number {
  return Date.parse(serverTimeToIso(input));
}

/**
 * Format an ISO 8601 UTC timestamp as a relative phrase like "2d" /
 * "3h" / "just now". Bounded resolution — no calendar math beyond
 * 7 days; older shows "Mmm dd".
 *
 * Reads both shapes `parseServerTime` does. Returns "" for unparseable
 * input so callers can omit the slot rather than rendering a confusing
 * dash.
 */
export function formatRelativeTime(input: string | null | undefined): string {
  // Defensive: a missing/null timestamp (absent field, not-yet-loaded
  // value) returns "" so the caller omits the slot rather than throwing
  // on `.includes` — same contract as the unparseable-input case below.
  if (typeof input !== "string" || input === "") return "";
  const epoch = parseServerTime(input);
  if (Number.isNaN(epoch)) return "";
  const seconds = Math.max(0, Math.floor((Date.now() - epoch) / 1000));
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  if (seconds < 86400 * 7) return `${Math.floor(seconds / 86400)}d`;
  const date = new Date(epoch);
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/**
 * Format an ISO 8601 / MySQL UTC timestamp as a humanized absolute
 * date-time for a `title` tooltip — e.g. "Jun 14, 2026, 3:42 PM". Pure
 * presentation companion to `formatRelativeTime`'s short relative
 * label; does not touch that function's 30-day relative→absolute
 * threshold, which other surfaces depend on. Accepts the same two
 * input shapes (ISO with T/Z, or MySQL "YYYY-MM-DD HH:MM:SS"). Returns
 * "" for unparseable input so callers can omit the attribute.
 */
export function formatAbsoluteDateTime(input: string): string {
  const epoch = parseServerTime(input);
  if (Number.isNaN(epoch)) return "";
  return new Date(epoch).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * Format a server timestamp as "Mmm d, yyyy" in the viewer's locale. Reads
 * both shapes `parseServerTime` does; unparseable input comes back as it is.
 */
export function formatShortDate(input: string): string {
  const t = parseServerTime(input);
  if (Number.isNaN(t)) return input;
  return new Date(t).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/**
 * A calendar day (YYYY-MM-DD) in words, as our own texts write it: "28
 * December 2026". The same in every time zone and language setting.
 */
export function formatDayInWords(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Format a §3.1 ISO 8601 join timestamp as "MON YYYY". UTC-based so
 * server-side render and client-side render don't drift across
 * timezones. Returns "—" for empty / unparseable values.
 */
/**
 * When an account was created, as other members may see it: MONTH and
 * YEAR only ("MAY 2026"), never a day (Phillip, 2026-11-24). UTC, so a
 * month-truncated timestamp (the 1st, 00:00Z) reads as its own month in
 * every timezone. "—" when absent or unreadable.
 */
export function formatJoinDate(iso: string | null | undefined): string {
  if (iso === null || iso === undefined || iso === "") return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const months = [
    "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
    "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
  ];
  return `${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/**
 * Client-side mirror of the server's display-name hygiene gate
 * (AuthSupport::sanitizePublicDisplayName, owner-directed 2026-08-06).
 * Returns "" for values that must never render publicly — email-shaped
 * ('@') or internal-login-shaped ('u_' §B3 prefix) — so callers fall
 * back (the profile form shows a local validation error before the
 * server's 422). The SERVER gate is the
 * authority; this only saves a round-trip.
 */
export function publicDisplayNameOrEmpty(name: string | null | undefined): string {
  const trimmed = (name ?? "").trim();
  if (trimmed === "" || trimmed.includes("@") || trimmed.startsWith("u_")) {
    return "";
  }
  return trimmed;
}

/** The longest name shown whole; a longer one is shortened, never replaced. */
export const PRESENTATION_NAME_MAX = 32;

/** Characters as a reader counts them, so a cut never splits an emoji or a flag. */
export function graphemes(text: string): string[] {
  if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
    return Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

/**
 * `name` cut to at most `max` characters, ending in "…": at the last space
 * when that keeps at least half the room, and without a trailing separator
 * ("Red Lion | Daily autocompound via Restake" → "Red Lion | Daily
 * autocompound…").
 */
export function shortenName(name: string, max: number = PRESENTATION_NAME_MAX): string {
  const chars = graphemes(name);
  if (chars.length <= max) return name;
  let cut = chars.slice(0, max - 1).join("");
  const space = cut.lastIndexOf(" ");
  if (space >= Math.floor(max / 2)) cut = cut.slice(0, space);
  cut = cut.replace(/[\s|·•,;:/\-–—(]+$/u, "");
  return `${cut}…`;
}

/**
 * Pick the cleanest available label for an identity's name on its page:
 * headers and headings, in full (they wrap). Centralizes the rule that an
 * email-shaped `display_name` is not title-grade input.
 *
 * This is presentation only (§A2-compliant): same class as
 * `formatJoinDate` — derives nothing from the trust model, just picks
 * which presentation field to render.
 *
 * Priority:
 *   1. `display_name`, with the invisible-character strip applied (F-620,
 *      private tracker), if non-empty and not email-shaped (no `@`), at
 *      any length. A name over 32 characters used to fall back to the
 *      handle, so a validator's title and share card showed its machine
 *      slug instead of its name (vibe audit #3, 2026-12-03). When
 *      `handle_is_machine_made` is true, a non-empty name stands even if
 *      it contains `@`: the handle it would fall back to is a URL, not a
 *      name (contract §3.2).
 *   2. Otherwise the handle uppercased, as displayHandle shows it.
 *   3. Otherwise a defensive `MEMBER` fallback for missing data.
 *
 * Titles, metadata and share cards, which have a fixed room, use
 * presentationTitle instead.
 */
export function presentationName(
  identity: { display_name: string; handle: string; handle_is_machine_made?: boolean },
): string {
  const dn = stripUnshowable(identity.display_name).trim();
  if (dn !== "" && (identity.handle_is_machine_made === true || !dn.includes("@"))) {
    return dn;
  }
  const handle = identity.handle.trim();
  if (handle !== "" && !handle.includes("@")) {
    return displayHandle(handle).toUpperCase();
  }
  return "MEMBER";
}

/**
 * presentationName for a fixed room: a page <title>, share metadata, a
 * share card. A name past PRESENTATION_NAME_MAX characters is shortened at
 * a word (shortenName); the page itself shows it in full.
 */
export function presentationTitle(
  identity: { display_name: string; handle: string; handle_is_machine_made?: boolean },
): string {
  return shortenName(presentationName(identity));
}

/** `decodeURIComponent`, or the value unchanged when it isn't valid percent-encoding. */
export function decodeSafely(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * What a handle never shows:
 *   - C0/C1 controls and the soft hyphen (U+00AD);
 *   - the bidirectional marks (U+061C, U+200E, U+200F), and the
 *     embeddings, overrides and isolates;
 *   - the zero-width space (U+200B), the word joiner and invisible
 *     operators (U+2060-U+2064), and U+FEFF;
 *   - the line and paragraph separators (U+2028, U+2029);
 *   - the Hangul fillers (U+115F, U+1160, U+3164, U+FFA0).
 * F-620 (private tracker) widened the set. The joiner inside an emoji
 * (U+200D) stays, so a joined emoji shows as one picture. Written as
 * escapes, so no invisible character sits in the source.
 */
const UNSHOWABLE =
  /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u115f\u1160\u200b\u200e\u200f\u2028\u2029\u202a-\u202e\u2060-\u2064\u2066-\u2069\u3164\ufeff\uffa0]/g;

/**
 * A handle as text to read: DISPLAY ONLY. Links, routes and requests keep
 * the handle exactly as the server sent it.
 *
 * A page's handle is its WordPress slug, which stores non-ASCII
 * percent-encoded (`perseverance-%f0%9f%87%a9%f0%9f%87%aa-juno`), so it is
 * decoded here. A handle without `%` isn't decoded. Malformed encoding
 * shows as sent. On every handle, decoded or not, the UNSHOWABLE
 * characters are dropped (F-620, private tracker), so what shows is the
 * handle's visible text and can't reorder the text around it.
 */
export function displayHandle(handle: string): string {
  const text = handle.includes("%") ? decodeSafely(handle) : handle;
  return stripUnshowable(text);
}

/** `text` without the UNSHOWABLE characters (display only). */
export function stripUnshowable(text: string): string {
  return text.replace(UNSHOWABLE, "");
}

/** `one` when `n` is exactly 1, otherwise `many`: "1 repo", "4 repos". */
export function pluralize(n: number, one: string, many: string): string {
  return n === 1 ? one : many;
}
