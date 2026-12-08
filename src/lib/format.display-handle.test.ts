/**
 * A6: a page's handle is its WordPress slug, stored percent-encoded for
 * non-ASCII. displayHandle decodes it for DISPLAY only; links, routes and
 * requests keep the handle as the server sent it.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { decodeSafely, displayHandle, presentationName } from "@/lib/format";

const RAW = "perseverance-%f0%9f%87%a9%f0%9f%87%aa-juno-9dgnc2";
const READABLE = "perseverance-🇩🇪-juno-9dgnc2";

describe("displayHandle", () => {
  it("decodes a percent-encoded page slug, lower- or upper-case hex", () => {
    expect(displayHandle(RAW)).toBe(READABLE);
    expect(displayHandle("perseverance-%F0%9F%87%A9%F0%9F%87%AA-juno-9dgnc2")).toBe(READABLE);
  });

  it("leaves a handle without encoding exactly as it is", () => {
    for (const h of ["simontx", "anvil-validator", "member-12", ""]) expect(displayHandle(h)).toBe(h);
  });

  it("shows malformed encoding as sent, never throws", () => {
    for (const h of ["bad-%e0%a4%a", "100%", "x-%zz-y"]) expect(displayHandle(h)).toBe(h);
  });

  it("drops controls and bidi formatting characters a decoded slug could carry", () => {
    expect(displayHandle("abc-%E2%80%AE-def")).toBe("abc--def"); // U+202E right-to-left override
    expect(displayHandle("abc-%E2%81%A6-def")).toBe("abc--def"); // U+2066 left-to-right isolate
    expect(displayHandle("abc-%D8%9C-def")).toBe("abc--def"); // U+061C Arabic letter mark
    expect(displayHandle("abc-%E2%80%8E%E2%80%8F-def")).toBe("abc--def"); // U+200E, U+200F marks
    expect(displayHandle("abc-%00%1f%7f-def")).toBe("abc--def"); // C0 controls and DEL
    expect(displayHandle("abc-%C2%85-def")).toBe("abc--def"); // C1 control (NEL)
  });

  // F-620 (private tracker): the widened set, and every path. Code points
  // are built from hex, so no invisible character sits in this file.
  const ch = (cp: number) => String.fromCodePoint(cp);
  const WIDENED = [0x00ad, 0x115f, 0x1160, 0x200b, 0x2028, 0x2029, 0x2060, 0x2061, 0x2062, 0x2063, 0x2064, 0x3164, 0xfeff, 0xffa0];
  const EARLIER = [0x0000, 0x001f, 0x007f, 0x0085, 0x009f, 0x061c, 0x200e, 0x200f, 0x202a, 0x202e, 0x2066, 0x2069];
  const hex = (cp: number) => `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`;

  it("drops the widened set from a decoded slug (F-620)", () => {
    for (const cp of WIDENED) {
      expect(displayHandle(`abc-${encodeURIComponent(ch(cp))}-def`), hex(cp)).toBe("abc--def");
    }
  });

  it("drops the whole set from a handle that needs no decoding too (F-620)", () => {
    for (const cp of [...WIDENED, ...EARLIER]) {
      expect(displayHandle(`abc${ch(cp)}def`), hex(cp)).toBe("abcdef");
    }
    expect(displayHandle(`${ch(0x200b)}${ch(0xfeff)}anvil`)).toBe("anvil");
  });

  it("keeps the characters next to the set, and the joiners scripts need", () => {
    // Neighbours of each range, plus the zero-width non-joiner and joiner.
    for (const cp of [0x00ac, 0x00ae, 0x115e, 0x1161, 0x200c, 0x200d, 0x2027, 0x205e, 0x2070, 0x3163, 0x3165, 0xfefc, 0xffa1]) {
      expect(displayHandle(`a${ch(cp)}b`), hex(cp)).toBe(`a${ch(cp)}b`);
    }
  });

  it("format.ts writes the set as escapes: no invisible character sits in the source", () => {
    const src = readFileSync(resolve(process.cwd(), "src/lib/format.ts"), "utf-8");
    for (const cp of [...WIDENED, ...EARLIER, 0x200d]) {
      expect(src.includes(ch(cp)), hex(cp)).toBe(false);
    }
    // The character class itself is printable ASCII: escapes, not characters.
    const line = src.split(/\r?\n/).find((l) => l.trimStart().startsWith("/[") && l.includes("u200b"));
    expect(line).toBeDefined();
    expect(/^[ -~]*$/.test(line ?? "")).toBe(true);
  });

  it("keeps emoji joiners, so a joined emoji stays one picture", () => {
    expect(displayHandle("team-%F0%9F%91%A9%E2%80%8D%F0%9F%92%BB")).toBe("team-\u{1F469}\u200d\u{1F4BB}");
  });
});

describe("decodeSafely", () => {
  it("decodes, or returns the value unchanged when the encoding is invalid", () => {
    expect(decodeSafely("a%20b")).toBe("a b");
    expect(decodeSafely("%zz")).toBe("%zz");
  });
});

describe("presentationName's handle fallback reads decoded", () => {
  it("a page with no usable name shows its decoded, upper-cased handle", () => {
    expect(presentationName({ display_name: "", handle: RAW })).toBe("PERSEVERANCE-🇩🇪-JUNO-9DGNC2");
  });

  it("a display name still wins, and a member handle is unchanged", () => {
    expect(presentationName({ display_name: "Perseverance", handle: RAW })).toBe("Perseverance");
    expect(presentationName({ display_name: "", handle: "simontx" })).toBe("SIMONTX");
  });
});
