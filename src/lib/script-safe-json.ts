/**
 * JSON that is safe to put inside an inline <script> element, whether a
 * JSON-LD block or a value interpolated into an inline script. Moved from
 * `seo/person-jsonld.ts` so every inline script uses the same encoder.
 *
 * A payload can carry user-controlled text (display name, bio), so the
 * output must not be able to close the script element or break the HTML
 * parser.
 *
 * JSON.stringify alone is NOT enough — it happily emits a literal `</script>`
 * from inside a string. Each replacement below swaps the character for its
 * JSON `\uXXXX` escape, which is a valid JSON string escape: the text still
 * parses back to the identical character, but no literal `<`, `>` or `&`
 * survives in the HTML byte stream, so `</script>` cannot form.
 *
 * U+2028 and U+2029 are valid in JSON strings but are line terminators in
 * older JavaScript parsers, which would break a script block that contained
 * them raw. Escaped for the same reason.
 *
 * Everything else — quotes, emoji, other Unicode — is already handled
 * correctly by JSON.stringify and passes through intact.
 *
 * Plain module, no "use client": server layouts and pages read its output
 * as a string.
 */
const SCRIPT_UNSAFE = /[<>&\u2028\u2029]/g;

// The values below must be the six-character TEXT (backslash, u, 0, 0, 3, c),
// NOT the character that sequence denotes. Written as an ordinary string
// literal the backslash count IS the bug: one backslash makes the value the
// character itself, so the replace is a silent no-op and a literal
// closing script tag survives into the HTML. Building the backslash from its
// char code removes the ambiguity, and keeps this file free of the escape
// sequences that editors and codemods most like to rewrite.
const BS = String.fromCharCode(92);

/** U+2028 / U+2029 as real characters — the keys must be what we match. */
const LINE_SEP      = String.fromCharCode(0x2028);
const PARAGRAPH_SEP = String.fromCharCode(0x2029);

const SCRIPT_ESCAPES: Readonly<Record<string, string>> = {
  "<": BS + "u003c",
  ">": BS + "u003e",
  "&": BS + "u0026",
  [LINE_SEP]: BS + "u2028",
  [PARAGRAPH_SEP]: BS + "u2029",
};

export function toScriptSafeJson(value: unknown): string {
  return JSON.stringify(value).replace(
    SCRIPT_UNSAFE,
    (ch) => SCRIPT_ESCAPES[ch] ?? ch,
  );
}
