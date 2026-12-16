/**
 * A chain the server has switched off (Kujira) is not offered as a list:
 * GET /cards refuses it, so its option or link could only open an error.
 * Its validators' pages are still up and still name it.
 */

import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const { ValidatorFilters } = await import("@/components/directory/ValidatorFilters");
const { validatorChainLabel, validatorPageChainLabel } = await import("@/lib/validators/chain-catalog");
import type { DirectoryFilters } from "@/hooks/useDirectory";

const FILTERS: DirectoryFilters = {
  kind: "validator", tier: null, sort: "trust", q: "", goodStandingOnly: false, chain: null, status: null,
};

it("the CHAIN filter doesn't offer it", () => {
  render(<ValidatorFilters value={FILTERS} onChange={() => {}} />);
  const offered = [...screen.getByLabelText<HTMLSelectElement>("CHAIN").options].map((o) => o.value);
  expect(offered).toContain("cosmos");
  expect(offered).not.toContain("kujira");
});

it("lists and titles treat it as an unknown chain; a validator's own page still names it", () => {
  expect(validatorChainLabel("kujira")).toBeNull();
  expect(validatorPageChainLabel("kujira")).toBe("Kujira");
  expect(validatorPageChainLabel("cosmos")).toBe("Cosmos Hub");
  expect(validatorPageChainLabel("made-up")).toBeNull();
});
