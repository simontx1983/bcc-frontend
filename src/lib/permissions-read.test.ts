/**
 * readPermission — one permission value, as the canonical
 * {allowed, unlock_hint, reason_code} entry. Only an explicit allow allows;
 * a refusal with a real hint is LOCKED (explained); anything else is simply
 * not offered. reason_code never changes the outcome.
 */

import { describe, expect, it } from "vitest";

import { readPermission } from "@/lib/permissions";

describe("readPermission", () => {
  it.each<[string, unknown, { allowed: boolean; hint: string | null }]>([
    ["a bare true is not a permission triple", true, { allowed: false, hint: null }],
    ["false", false, { allowed: false, hint: null }],
    ["an allowed entry", { allowed: true, unlock_hint: null, reason_code: null }, { allowed: true, hint: null }],
    ["an allowed entry with a stray hint", { allowed: true, unlock_hint: "x", reason_code: null }, { allowed: true, hint: null }],
    [
      "a refused entry with a hint (locked)",
      { allowed: false, unlock_hint: "Opens after the new-owner review.", reason_code: "new_owner_review" },
      { allowed: false, hint: "Opens after the new-owner review." },
    ],
    ["a refused entry with a null hint", { allowed: false, unlock_hint: null, reason_code: "x" }, { allowed: false, hint: null }],
    ["a refused entry with a blank hint", { allowed: false, unlock_hint: "   ", reason_code: "x" }, { allowed: false, hint: null }],
    ["the string \"true\"", "true", { allowed: false, hint: null }],
    ["1", 1, { allowed: false, hint: null }],
    ["an empty object", {}, { allowed: false, hint: null }],
    ["null", null, { allowed: false, hint: null }],
    ["undefined", undefined, { allowed: false, hint: null }],
  ])("%s", (_label, value, expected) => {
    expect(readPermission(value)).toEqual(expected);
  });
});
