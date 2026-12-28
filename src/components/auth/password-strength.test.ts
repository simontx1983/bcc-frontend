import { expect, it } from "vitest";

import { scorePasswordStrength } from "@/components/auth/PasswordStrengthMeter";

it.each([
  ["7-chars", 0],
  ["abcdefgh", 1],
  ["abcdefghijkl", 2],
  ["Abcdefg1", 3],
  ["Abcdefghijk1!", 4],
])("'%s' scores %i, and the same with spaces around it", (password, score) => {
  expect(scorePasswordStrength(password)).toBe(score);
  expect(scorePasswordStrength(`   ${password}   `)).toBe(score);
});
