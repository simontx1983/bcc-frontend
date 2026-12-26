import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AnchorHTMLAttributes, ReactNode } from "react";

/**
 * A validator without a name arrives as "Unnamed validator 7xKmQp...9bTz"
 * (contract §3.2). The card gives a name one line, so the address stands in
 * it and the words go to the line below; every other name is untouched.
 */

vi.mock("@/components/cards/CardActionBar", () => ({ ActionBar: () => null, CommunityActionBar: () => null }));
vi.mock("@/components/cards/Crest", () => ({ Crest: () => null }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "unauthenticated", data: null }),
  getSession: async () => null,
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: unknown; children?: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
}));

import { CardBackFace } from "@/components/cards/CardBackFace";
import { CardFrontFace } from "@/components/cards/CardFrontFace";
import { HallValidatorsPanel } from "@/components/halls/HallChainContent";
import type { Card } from "@/lib/api/types";
import { unnamedValidatorAddress } from "@/lib/validators/unnamed-validator";

afterEach(cleanup);

const ADDRESS = "7xKmQp...9bTz";
const denied = { allowed: false, unlock_hint: null, reason_code: null };

/** An unclaimed validator as the server sends it: the chain only on its claim target. */
function makeCard(name: string, over: Partial<Card> = {}): Card {
  return {
    id: 7357, name, handle: "validator-solana-yjsle0", handle_is_machine_made: true, card_kind: "validator", bio: "",
    trust_score: 50, reputation_tier: "neutral", reputation_tier_label: "Neutral", rank_label: null,
    is_in_good_standing: true, flags: [], is_claimed: false,
    claim_target: { entity_type: "validator", entity_id: 9, chain_slug: "solana" }, chains: null,
    viewer_has_reviewed: false, viewer_has_endorsed: false, endorse_unlock_hint: null, viewer_attestation: null,
    messaging: { destination: "operator", operator: null }, announcements: null,
    crest: { initials: "UV", monogram_color: "#8a8a8a", background_kind: "tier", background_value: "neutral", image_url: null },
    stats: [{ key: "trust", label: "Trust", value: "50", raw: 50, format: "score" }],
    member_dossier: null, community_dossier: null,
    permissions: {
      can_review: denied, can_watch: denied, can_endorse: denied, can_post_as_entity: false, can_edit_bio: false,
      can_edit_image: denied, can_vouch: denied, can_stand_behind: denied, can_report: denied,
    },
    social_proof: null, links: { self: "/v/validator-solana-yjsle0" }, ...over,
  } as unknown as Card;
}

const FACES = {
  front: (card: Card) =>
    render(<CardFrontFace card={card} kindColor="var(--kind-validator)" flipped={false} onFlip={() => {}} isPulled={false} suppressBodyLink={false} />),
  back: (card: Card) => render(<CardBackFace card={card} kindColor="var(--kind-validator)" flipped onFlip={() => {}} />),
};

describe.each(["front", "back"] as const)("the %s of the card", (side) => {
  it("no name: the address on the name's line, the words before the chain", () => {
    FACES[side](makeCard(`Unnamed validator ${ADDRESS}`));
    expect(screen.getByText(ADDRESS)).toBeInTheDocument();
    expect(screen.getByText("Unnamed validator · Solana")).toBeInTheDocument();
  });

  it("no name and no chain on the card: the words alone", () => {
    FACES[side](makeCard(`Unnamed validator ${ADDRESS}`, { claim_target: null }));
    expect(screen.getByText(ADDRESS)).toBeInTheDocument();
    expect(screen.getByText("Unnamed validator")).toBeInTheDocument();
  });

  it("no name, but a handle the operator chose: the handle stays", () => {
    FACES[side](makeCard(`Unnamed validator ${ADDRESS}`, { handle: "anvil", handle_is_machine_made: false }));
    expect(screen.getByText("@anvil")).toBeInTheDocument();
    expect(screen.getByText("Unnamed validator")).toBeInTheDocument();
  });

  it.each(["Red Lion", ADDRESS, "thor1qpg...3rmf", "Unnamed validator"])("%s: the name as it came, then the chain", (name) => {
    FACES[side](makeCard(name));
    expect(screen.getByText(name)).toBeInTheDocument();
    expect(screen.getByText("Solana")).toBeInTheDocument();
  });
});

it("a link to the card is read out with the whole name", () => {
  FACES.front(makeCard(`Unnamed validator ${ADDRESS}`));
  expect(screen.getByRole("link", { name: `Open Unnamed validator ${ADDRESS}` })).toBeInTheDocument();
});

it("a Hall's list has room for the whole name, and takes the letter from the address", () => {
  const row = { logo_url: null, total_stake: null, delegator_count: null, uptime_30d: null, voting_power_rank: null, commission_rate: null };
  render(
    <HallValidatorsPanel
      chain="solana"
      validatorCount={2}
      validators={[{ ...row, id: 1, moniker: `Unnamed validator ${ADDRESS}` }, { ...row, id: 2, moniker: "Red Lion" }]}
    />,
  );
  expect(screen.getByText(`Unnamed validator ${ADDRESS}`)).not.toHaveClass("truncate");
  expect(screen.getByText("Red Lion")).toHaveClass("truncate");
  expect(screen.getByText("7")).toBeInTheDocument();
  expect(screen.getByText("R")).toBeInTheDocument();
  expect(screen.queryByText("U")).toBeNull();
});

describe("which names hold an address", () => {
  it("the server's own form, and nothing around it", () => {
    expect(unnamedValidatorAddress(`Unnamed validator ${ADDRESS}`)).toBe(ADDRESS);
  });

  it.each(["Unnamed validator", `My Unnamed validator ${ADDRESS}`, `Unnamed validator ${ADDRESS} two`, "Unnamed validator of Texas", ADDRESS])("%s: null", (name) => {
    expect(unnamedValidatorAddress(name)).toBeNull();
  });
});
