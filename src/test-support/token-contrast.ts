/**
 * WCAG contrast between design tokens, resolved from globals.css as the
 * browser would for a theme. Test support only.
 *
 * Resolution follows the cascade for `<html data-theme=… data-accent="primary">`:
 * every top-level block whose selector is `:root`, `[data-accent="primary"]`
 * or `[data-theme="<theme>"]` applies, in source order (equal specificity,
 * so the later block wins). `var()` chains (with fallbacks), hex,
 * `rgb()`/`rgba()` and `rgb(var(--x-rgb) / a)` resolve; a translucent
 * colour is composited over what sits under it.
 *
 * Several older tests carry their own private copy of the luminance maths;
 * new tests should use this one.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { stripComments } from "@/app/source-comments.testing";

export type Theme = "light" | "dark";
type RGBA = { r: number; g: number; b: number; a: number };

const CSS = stripComments(
  readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf-8").replace(/\r\n/g, "\n"),
  "src/app/globals.css",
);

type Block = { selectors: string[]; decls: Record<string, string> };

const BLOCKS: Block[] = [];
for (const m of CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
  const body = m[2] ?? "";
  if (!/--[\w-]+\s*:/.test(body)) continue;
  const selector = (m[1] ?? "").split(";").pop()?.trim() ?? "";
  const decls: Record<string, string> = {};
  for (const d of body.split(";")) {
    const i = d.indexOf(":");
    if (i < 0) continue;
    const k = d.slice(0, i).trim();
    if (k.startsWith("--")) decls[k] = d.slice(i + 1).trim();
  }
  BLOCKS.push({ selectors: selector.split(",").map((s) => s.trim()), decls });
}

function tokens(theme: Theme): Record<string, string> {
  const applies = new Set([":root", "html", '[data-accent="primary"]', `[data-theme="${theme}"]`]);
  const out: Record<string, string> = {};
  for (const b of BLOCKS) if (b.selectors.some((s) => applies.has(s))) Object.assign(out, b.decls);
  return out;
}

const VAR = /var\((--[\w-]+)(?:\s*,\s*([^()]*(?:\([^()]*\))?[^()]*))?\)/g;

function resolveVars(value: string, t: Record<string, string>, depth = 0): string {
  if (depth > 20) throw new Error(`var() too deep: ${value}`);
  return value.replace(VAR, (_m, name: string, fallback: string | undefined) => {
    const v = t[name];
    if (v !== undefined) return resolveVars(v, t, depth + 1);
    if (fallback !== undefined) return resolveVars(fallback.trim(), t, depth + 1);
    throw new Error(`undefined token ${name}`);
  });
}

function parse(color: string): RGBA {
  const c = color.trim();
  const h = c.match(/^#([0-9a-f]{3,8})$/i)?.[1];
  if (h !== undefined) {
    const full = h.length <= 4 ? h.split("").map((x) => x + x).join("") : h;
    const n = (i: number) => parseInt(full.slice(i, i + 2), 16);
    return { r: n(0), g: n(2), b: n(4), a: full.length === 8 ? n(6) / 255 : 1 };
  }
  const fn = c.match(/^rgba?\(([^)]*)\)$/i)?.[1];
  if (fn !== undefined) {
    const parts = fn.replace("/", " / ").split(/[\s,]+/).filter(Boolean);
    const slash = parts.indexOf("/");
    const [r, g, b] = (slash >= 0 ? parts.slice(0, slash) : parts.slice(0, 3)).map(Number);
    const alphaPart = slash >= 0 ? parts[slash + 1] : parts[3];
    const a = alphaPart === undefined ? 1 : parseFloat(alphaPart) * (alphaPart.endsWith("%") ? 0.01 : 1);
    return { r: r ?? 0, g: g ?? 0, b: b ?? 0, a };
  }
  throw new Error(`cannot parse colour: ${c}`);
}

const over = (top: RGBA, bottom: RGBA): RGBA => ({
  r: top.r * top.a + bottom.r * (1 - top.a),
  g: top.g * top.a + bottom.g * (1 - top.a),
  b: top.b * top.a + bottom.b * (1 - top.a),
  a: 1,
});

function luminance(c: RGBA): number {
  const f = (x: number) => {
    const s = x / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
}

/** The resolved, opaque colour of a CSS value (e.g. `var(--bcc-text)`) in a theme. */
export function resolveColor(value: string, theme: Theme, under?: string): RGBA {
  const t = tokens(theme);
  const page = parse(resolveVars("var(--bcc-bg)", t));
  let c = parse(resolveVars(value, t));
  if (c.a < 1) {
    let base = under === undefined ? page : parse(resolveVars(under, t));
    if (base.a < 1) base = over(base, page);
    c = over(c, base);
  }
  return c;
}

/**
 * Contrast of `fg` on `bg` in a theme. `under` is what sits beneath a
 * translucent `bg` (default: the page background).
 */
export function tokenContrast(fg: string, bg: string, theme: Theme, under?: string): number {
  const b = resolveColor(bg, theme, under);
  let f = parse(resolveVars(fg, tokens(theme)));
  if (f.a < 1) f = over(f, b);
  const [x, y] = [luminance(f), luminance(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
}
