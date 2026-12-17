/**
 * ownerRows: the owner dashboard keeps only the member's own claims. A
 * team-member row (contract v1.NEXT) is never counted or labelled there.
 * Fixtures only.
 */

import { describe, expect, it } from "vitest";

import type { MeValidatorPageRow } from "@/lib/api/me-validator-pages-endpoints";
import { ownerRows } from "@/components/operator/owner-rows";

function row(over: Partial<MeValidatorPageRow> = {}): MeValidatorPageRow {
  return {
    claim_role: "operator",
    claim_status: "verified",
    page_id: 1,
    page_slug: "page-1",
    chain: { slug: "cosmoshub", name: "Cosmos Hub", type: "cosmos" },
    validator: { id: 1, moniker: "Validator 1", operator_address: "cosmosvaloper11" },
    chain_reported_status: "active",
    ...over,
  };
}

describe("ownerRows", () => {
  it("drops a team-member row and keeps owner rows in order", () => {
    const owned = row({ relationship: "owner", team_role: null, page_id: 1 });
    const team = row({
      relationship: "team_member",
      team_role: "administrator",
      claim_role: "administrator",
      claim_status: "active",
      page_id: 2,
    });
    const ownedToo = row({ relationship: "owner", team_role: null, page_id: 3 });

    expect(ownerRows([owned, team, ownedToo])).toEqual([owned, ownedToo]);
  });

  it("treats a row from an older server, with no relationship, as an owner row", () => {
    const legacy = row();
    expect(legacy.relationship).toBeUndefined();
    expect(ownerRows([legacy])).toEqual([legacy]);
  });

  it("returns nothing when every row is a team seat", () => {
    expect(ownerRows([row({ relationship: "team_member", team_role: "representative", claim_role: "representative", claim_status: "active" })])).toEqual([]);
  });
});
