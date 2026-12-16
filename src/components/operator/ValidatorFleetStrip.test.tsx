/**
 * The "Your validators" strip: a summary of rows the page already holds. It
 * appears from two validators, is not interactive, and says nothing about
 * current set membership. Fixtures only.
 */

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { MeValidatorPageRow } from "@/lib/api/me-validator-pages-endpoints";
import { ValidatorFleetStrip, FLEET_REPORTED_NOTE } from "@/components/operator/ValidatorFleetStrip";

afterEach(cleanup);

let nextId = 1;
function row(over: Partial<MeValidatorPageRow> = {}): MeValidatorPageRow {
  const id = nextId++;
  return {
    claim_role: "operator",
    claim_status: "verified",
    page_id: 100 + id,
    page_slug: `page-${id}`,
    chain: { slug: "cosmoshub", name: "Cosmos Hub", type: "cosmos" },
    validator: { id, moniker: `Validator ${id}`, operator_address: `cosmosvaloper1${id}` },
    chain_reported_status: "active",
    ...over,
  };
}

const osmosis = { slug: "osmosis", name: "Osmosis", type: "cosmos" } as const;

describe("when it shows", () => {
  it("renders nothing for 0 rows and for 1 row", () => {
    const empty = render(<ValidatorFleetStrip rows={[]} />);
    expect(empty.container).toBeEmptyDOMElement();
    cleanup();
    const one = render(<ValidatorFleetStrip rows={[row()]} />);
    expect(one.container).toBeEmptyDOMElement();
  });

  it("renders a heading, one tile per chain with its count, the tally and the fixed note for 2+ rows", () => {
    render(
      <ValidatorFleetStrip
        rows={[
          row({ chain: osmosis }),
          row(),
          row(),
          row({ chain_reported_status: "jailed" }),
        ]}
      />,
    );
    expect(screen.getByRole("heading", { name: "Your validators" })).toBeInTheDocument();
    const tiles = screen.getAllByRole("listitem");
    expect(tiles).toHaveLength(2);
    expect(within(tiles[0]!).getByText("Osmosis")).toBeInTheDocument();
    expect(within(tiles[0]!).getByText("1 VALIDATOR")).toBeInTheDocument();
    expect(within(tiles[1]!).getByText("Cosmos Hub")).toBeInTheDocument();
    expect(within(tiles[1]!).getByText("3 VALIDATORS")).toBeInTheDocument();
    expect(screen.getByText(/CHAIN REPORTED:/)).toHaveTextContent("CHAIN REPORTED: 3 ACTIVE // 1 LOCKED OUT");
    expect(screen.getByText(FLEET_REPORTED_NOTE)).toBeInTheDocument();
  });
});

describe("the no-page line", () => {
  it("is absent when every validator has a page", () => {
    render(<ValidatorFleetStrip rows={[row(), row()]} />);
    expect(screen.queryByText(/NO PUBLIC PAGE YET/)).toBeNull();
  });

  it("is singular for one", () => {
    render(<ValidatorFleetStrip rows={[row({ page_id: null, page_slug: null }), row()]} />);
    expect(screen.getByText("1 validator has no public page yet.")).toBeInTheDocument();
  });

  it("is plural for several", () => {
    render(
      <ValidatorFleetStrip
        rows={[row({ page_id: null, page_slug: null }), row({ page_id: null, page_slug: null }), row()]}
      />,
    );
    expect(screen.getByText("2 validators have no public page yet.")).toBeInTheDocument();
  });
});

describe("a count and its word stay together", () => {
  it("joins each count to its word with a non-breaking space, in the tiles, the tally and the no-page line", () => {
    const { container } = render(
      <ValidatorFleetStrip
        rows={[row({ chain: osmosis }), row(), row({ page_id: null, page_slug: null }), row({ chain_reported_status: "jailed" })]}
      />,
    );
    const text = container.textContent ?? "";
    expect(text).toContain("1\u00a0VALIDATOR");
    expect(text).toContain("3\u00a0VALIDATORS");
    expect(text).toContain("3\u00a0ACTIVE");
    expect(text).toContain("1\u00a0LOCKED\u00a0OUT");
    expect(text).toContain("1\u00a0validator has no public page yet.");
    cleanup();
    const several = render(
      <ValidatorFleetStrip rows={[row({ page_id: null, page_slug: null }), row({ page_id: null, page_slug: null })]} />,
    );
    expect(several.container.textContent).toContain("2\u00a0validators have no public page yet.");
  });
});

describe("what it never is", () => {
  const rows = () => [row({ chain: osmosis }), row({ chain_reported_status: "inactive" }), row({ page_id: null, page_slug: null })];

  it("has no button, link or other interactive control", () => {
    const { container } = render(<ValidatorFleetStrip rows={rows()} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
    expect(container.querySelector("a, button, input, select, textarea, [onclick], [tabindex]")).toBeNull();
  });

  it("says nothing about set membership or health anywhere, and keeps the note", () => {
    const { container } = render(<ValidatorFleetStrip rows={rows()} />);
    expect(container.textContent).not.toMatch(/active set|current set|healthy|attention|warning|alert|nothing is lost/i);
    expect(container.textContent).toContain("This is what each chain last reported. It may have changed since.");
  });

  it("does not colour a status (no good or bad treatment)", () => {
    const { container } = render(<ValidatorFleetStrip rows={rows()} />);
    expect(container.innerHTML).not.toMatch(/green|red-|amber|yellow|emerald|rose|text-bcc-(success|danger|warning)/i);
  });
});
