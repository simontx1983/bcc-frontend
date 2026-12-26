/**
 * The chips on the back of a member's card for the pages they own. The
 * server counts them per kind (`member_dossier.owned_pages_by_type`) and
 * sends zeros when the member keeps their pages off their profile.
 */

import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { MemberDossierBack } from "@/components/cards/MemberDossier";
import type { MemberDossier } from "@/lib/api/types";

const back = (owned: MemberDossier["owned_pages_by_type"]) =>
  render(
    <MemberDossierBack
      dossier={{
        verifications: { x_verified: false, x_username: null, github_verified: false, github_username: null, wallets_verified: 0 },
        engagement: { endorsements_received: 0, solids_received: 0, reviews_written: 0, disputes_signed: 0 },
        owned_pages_by_type: owned,
        primary_hall: null,
      }}
    />,
  ).container.textContent ?? "";

afterEach(cleanup);

describe("the pages on a member's card", () => {
  it("one validator is one chip, also when it is all the member has", () => {
    expect(back({ validator: 1, project: 0, nft: 0, dao: 0 })).toMatch(/^1 VALIDATOR(?!S)/);
  });

  it("counts in the plural, validators first", () => {
    expect(back({ validator: 2, project: 1, nft: 0, dao: 0 })).toMatch(/^2 VALIDATORS1 PROJECT(?!S)/);
  });

  it("shows no chip for zeros", () => {
    expect(back({ validator: 0, project: 0, nft: 0, dao: 0 })).not.toMatch(/VALIDATOR|PROJECT|NFT|DAO/);
  });
});
