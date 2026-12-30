import { expect, it } from "vitest";

import { scorePasswordStrength } from "@/components/auth/PasswordStrengthMeter";
import { countedPassword, isPasswordLongEnough } from "@/lib/auth/password-policy";

it.each([
  ["7-chars", 0],
  ["abcdefgh", 1],
  ["abcdefghijkl", 2],
  ["Abcdefg1", 3],
  ["Abcdefghijk1!", 4],
])("'%s' scores %i, and the same with spaces around it", (password, score) => {
  expect(scorePasswordStrength(password)).toBe(score);
  expect(scorePasswordStrength(`   ${password}\t  `)).toBe(score);
});

it("counts what the server counts: a no-break space at the end, and spaces inside", () => {
  expect(countedPassword("\u00a07-chars\u00a0")).toHaveLength(9);
  expect(isPasswordLongEnough("7-chars\u00a0")).toBe(true);
  expect(isPasswordLongEnough(" a b c d e ")).toBe(true);
});
