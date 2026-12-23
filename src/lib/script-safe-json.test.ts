/**
 * The shared script-safe JSON encoder, and the two inline scripts that use
 * it: the profile JSON-LD (`serializeJsonLd`, whose own suite keeps its
 * hostile-input cases) and the preloader gate.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { PRELOADER_GATE_SCRIPT } from "@/components/preloader/preloader-gate";
import { toScriptSafeJson } from "@/lib/script-safe-json";
import { serializeJsonLd } from "@/lib/seo/person-jsonld";

const BS = String.fromCharCode(92);
const LINE_SEP = String.fromCharCode(0x2028);
const PARAGRAPH_SEP = String.fromCharCode(0x2029);

describe("toScriptSafeJson", () => {
  const value = {
    name: `a</script><b>&c${LINE_SEP}d${PARAGRAPH_SEP}e`,
    list: ["<", ">", "&"],
    plain: "quotes \" and emoji 🛠",
  };

  it("leaves no <, >, & or line separator in the output", () => {
    const out = toScriptSafeJson(value);
    expect(out).not.toMatch(new RegExp(`[<>&${LINE_SEP}${PARAGRAPH_SEP}]`));
    expect(out).toContain(`${BS}u003c/script${BS}u003e`);
    expect(out).toContain(`${BS}u0026`);
    expect(out).toContain(`${BS}u2028`);
    expect(out).toContain(`${BS}u2029`);
  });

  it("parses back to the same value", () => {
    expect(JSON.parse(toScriptSafeJson(value))).toEqual(value);
    expect(JSON.parse(toScriptSafeJson("/login"))).toBe("/login");
    expect(JSON.parse(toScriptSafeJson(["/login", "/signup"]))).toEqual(["/login", "/signup"]);
  });

  it("is what serializeJsonLd returns", () => {
    expect(serializeJsonLd(value)).toBe(toScriptSafeJson(value));
  });
});

describe("the preloader gate's inline script", () => {
  it("contains no <, so no interpolated value can end the script element", () => {
    expect(PRELOADER_GATE_SCRIPT).not.toContain("<");
  });

  it("interpolates every value through the shared encoder", () => {
    const src = readFileSync(resolve(process.cwd(), "src/components/preloader/preloader-gate.ts"), "utf-8");
    expect(src).not.toMatch(/JSON\.stringify\(/);
    expect(src.match(/\$\{toScriptSafeJson\(/g)).toHaveLength(5);
  });
});
