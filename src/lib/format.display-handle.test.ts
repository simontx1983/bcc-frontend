/**
 * A6: a page's handle is its WordPress slug, stored percent-encoded for
 * non-ASCII. displayHandle decodes it for DISPLAY only; links, routes and
 * requests keep the handle as the server sent it.
 */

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
