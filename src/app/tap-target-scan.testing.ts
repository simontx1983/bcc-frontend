/**
 * The tap-target source scan shared by the 44px tests (F-440, F-317).
 *
 * jsdom does no layout, so a rendered test cannot measure a tap target and
 * Tailwind classes are only strings until build time. These tests read the
 * source instead: every interactive opening tag they cover must carry one
 * of the two 44px mechanisms in MECHANISM. Test-only: imported by
 * *.test.ts(x) files, never by shipped code (same convention as
 * source-tree.testing.ts).
 *
 * Lifted out of f440-tap-targets.test.ts unchanged, so the F-317 scan
 * reuses it instead of keeping a second copy (§11).
 */

import { BUTTON_ROLE, BUTTON_SIZE, type ButtonRole } from "@/components/ui/button-roles";

/**
 * The opening tag starting at `start` ("<button …>"), up to the first `>`
 * outside any `{…}`, string, template literal or comment. A plain regex
 * stops at the `>` of `onClick={() => …}`, and the JSX comments in these
 * tags contain apostrophes.
 */
export function openTagAt(src: string, start: number): string {
  const stack: string[] = [];
  for (let i = start + 1; i < src.length; i++) {
    const c = src[i];
    const top = stack[stack.length - 1];
    if (top === '"' || top === "'") {
      if (c === top) stack.pop();
      continue;
    }
    if (top === "`") {
      if (c === "`") stack.pop();
      else if (c === "$" && src[i + 1] === "{") {
        stack.push("{");
        i++;
      }
      continue;
    }
    if (c === "/" && src[i + 1] === "/") {
      const nl = src.indexOf("\n", i);
      i = nl === -1 ? src.length : nl;
      continue;
    }
    if (c === "/" && src[i + 1] === "*") {
      const close = src.indexOf("*/", i + 2);
      i = close === -1 ? src.length : close + 1;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") stack.push(c);
    else if (c === "{") stack.push("{");
    else if (c === "}") stack.pop();
    else if (c === ">" && stack.length === 0) return src.slice(start, i + 1);
  }
  throw new Error(`unterminated tag at ${start}`);
}

/** Every `<tag …>` opening tag in `src`, in source order. */
export function openTags(src: string, tag: "button" | "select" | "input" | "Link"): string[] {
  const out: string[] = [];
  const re = new RegExp(`<${tag}[\\s>]`, "g");
  for (let m = re.exec(src); m !== null; m = re.exec(src)) {
    const t = openTagAt(src, m.index);
    // A bare `<select>` is prose in a comment ("not a native <select>");
    // every real control here carries attributes (type=, onChange=, …).
    if (t !== `<${tag}>`) out.push(t);
  }
  return out;
}

/**
 * The two 44px mechanisms —
 *   - a real 44px box: `min-h-[44px]`, `min-h-11` or `h-11`, or
 *   - HIT_AREA_44 (feed/hitArea.ts): an invisible 44×44 ::before, for small
 *     controls whose look must not change.
 */
export const MECHANISM = /min-h-\[44px\]|\bmin-h-11\b|\bh-11\b|\bHIT_AREA_44\b/;

/**
 * The tag's own classes, with `className={someConst}` resolved, and the
 * shared button roles (`BUTTON_ROLE.x`, `buttonRoleClass("x", …)`, UI audit
 * A9) resolved to their real classes, imported from the module rather than
 * trusted by name. Every role carries its own 44px box; button-roles.test.ts
 * pins that.
 */
export function classesOf(tag: string, src: string): string {
  const roleExpr = /className=\{(BUTTON_ROLE\.\w+|buttonRoleClass\([^)]*\))\}/.exec(tag)?.[1];
  if (roleExpr !== undefined) {
    const names = [...roleExpr.matchAll(/BUTTON_ROLE\.(\w+)|"(\w+)"/g)]
      .map((m) => m[1] ?? m[2])
      .filter((n): n is ButtonRole => n !== undefined && Object.hasOwn(BUTTON_ROLE, n));
    if (names.length === 0) throw new Error(`no button role in ${roleExpr}`);
    // The classes of every role the expression can pick. That each one
    // carries the 44px box is pinned per role in button-roles.test.ts.
    return [tag, ...names.map((n) => BUTTON_ROLE[n])].join(" ");
  }
  // A role named inside a template or a condition (A9 phase 2):
  // `${buttonRoleClass("quiet", busy)} mt-4`, or
  // `${on ? BUTTON_ROLE.secondary : `${BUTTON_SIZE} ${BUTTON_GATED}`} mt-4`.
  // Each role it names, and the roles' base, resolved the same way.
  const inTemplate = [
    ...[...tag.matchAll(/BUTTON_ROLE\.(\w+)/g)].map((m) => m[1]),
    ...[...tag.matchAll(/buttonRoleClass\(([^)]*)\)/g)].flatMap((m) => [...(m[1] ?? "").matchAll(/"(\w+)"/g)].map((q) => q[1])),
  ].filter((n): n is ButtonRole => n !== undefined && Object.hasOwn(BUTTON_ROLE, n));
  const base = /\bBUTTON_SIZE\b/.test(tag) ? [BUTTON_SIZE] : [];
  if (inTemplate.length > 0 || base.length > 0) {
    return [tag, ...inTemplate.map((n) => BUTTON_ROLE[n]), ...base].join(" ");
  }
  const ident = /className=\{(\w+)\}/.exec(tag)?.[1];
  if (ident === undefined) return tag;
  const def = new RegExp(`const ${ident} =\\s*"([^"]*)"`).exec(src);
  if (def === null) throw new Error(`className constant ${ident} not found`);
  return `${tag} ${def[1]}`;
}
