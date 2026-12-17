/**
 * The validator's uptime figure is shown nowhere (Phillip, 2026-12-16): the
 * figure the server stores is not reliable enough to show yet. A card that
 * carries one must render no uptime text on its front, its back or the
 * On-chain tab, and everything else it showed stays.
 *
 * The switch is `SHOW_VALIDATOR_UPTIME`. These tests name it, so turning it
 * on is a deliberate change to them.
 */

import { cleanup, render, screen, within } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/cards/CardActionBar", () => ({ ActionBar: () => null, CommunityActionBar: () => null }));
vi.mock("@/components/cards/Crest", () => ({ Crest: () => <span data-testid="crest" /> }));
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
import { OnchainSignalsStrip } from "@/components/cards/CardOnchainSignals";
import { OnchainSignalsBlock, onchainTabCells } from "@/components/entity/onchain-signals";
import type { Card, CardPermissionEntry, OnchainSignals } from "@/lib/api/types";
import { SHOW_VALIDATOR_UPTIME } from "@/lib/validator-uptime";

afterEach(cleanup);

const denied = (): CardPermissionEntry => ({ allowed: false, unlock_hint: null, reason_code: null });

const SIGNALS: OnchainSignals = {
  status: "active",
  uptime_30d: 0.9973,
  commission_rate: 0.05,
  voting_power_rank: 12,
  total_stake: "1500000",
  self_stake: "25000",
  delegator_count: 340,
  jailed_count: 1,
  last_fetched_at: "2026-11-30T10:00:00Z",
};

function validatorCard(signals: OnchainSignals = SIGNALS): Card {
  return {
    id: 42,
    name: "Anvil Validator",
    handle: "anvil",
    card_kind: "validator",
    bio: "",
    trust_score: 72,
    reputation_tier: "trusted",
    reputation_tier_label: "Trusted",
    rank_label: null,
    is_in_good_standing: true,
    flags: [],
    is_claimed: true,
    claim_target: null,
    chains: null,
    viewer_has_reviewed: false,
    viewer_has_endorsed: false,
    endorse_unlock_hint: null,
    crest: { initials: "AV", monogram_color: "#8a8a8a", background_kind: "tier", background_value: "trusted", image_url: null },
    stats: [],
    member_dossier: null,
    community_dossier: null,
    onchain_signals: signals,
    permissions: {
      can_review: denied(),
      can_watch: denied(),
      can_endorse: denied(),
      can_post_as_entity: false,
      can_edit_bio: false,
      can_edit_image: denied(),
    },
    social_proof: null,
    links: { self: "/v/anvil" },
  } as unknown as Card;
}

/** Nothing of the figure: no word for it, and not its number in either format. */
function expectNoUptime(text: string) {
  expect(text).not.toMatch(/uptime/i);
  expect(text).not.toContain("99.7");
  expect(text).not.toContain("99.73");
}

describe("the switch", () => {
  it("is off", () => {
    expect(SHOW_VALIDATOR_UPTIME).toBe(false);
  });
});

describe("a card whose payload carries an uptime figure", () => {
  it("front: the strip shows the status and no uptime", () => {
    const { container } = render(
      <CardFrontFace card={validatorCard()} kindColor="var(--kind-validator)" flipped={false} onFlip={() => {}} isPulled={false} />,
    );
    expect(screen.getByText("ACTIVE")).toBeInTheDocument();
    expectNoUptime(container.textContent ?? "");
  });

  it("the strip on its own: status only, for each status, and nothing when there is no status", () => {
    for (const [status, label] of [["active", "ACTIVE"], ["inactive", "INACTIVE"], ["jailed", "LOCKED OUT"]] as const) {
      const { container } = render(<OnchainSignalsStrip signals={{ ...SIGNALS, status }} />);
      expect(container.textContent).toBe(label);
      cleanup();
    }
    // An uptime figure alone is not a reason to show a strip: a status the
    // client does not name (an indexer state it has no label for) leaves it empty.
    const unnamed = "syncing" as unknown as OnchainSignals["status"];
    const { container } = render(<OnchainSignalsStrip signals={{ ...SIGNALS, status: unnamed }} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("back: the on-chain list keeps its rows and shows no uptime", () => {
    const { container } = render(
      <CardBackFace card={validatorCard()} kindColor="var(--kind-validator)" flipped onFlip={() => {}} />,
    );
    expect(screen.getByText("Commission")).toBeInTheDocument();
    expect(screen.getByText("Delegators")).toBeInTheDocument();
    expectNoUptime(container.textContent ?? "");
  });

  it("On-chain tab: stake and the lockout line stay, the uptime cell is gone", () => {
    const { container } = render(<OnchainSignalsBlock signals={{ ...SIGNALS, status: "inactive" }} chainSlug="cosmos" />);
    expect(screen.getByText("TOTAL STAKE")).toBeInTheDocument();
    expect(screen.getByText("SELF STAKE")).toBeInTheDocument();
    expect(screen.getByText("LOCKED OUT NOW")).toBeInTheDocument();
    expect(onchainTabCells(SIGNALS, null).map((cell) => cell.key)).toEqual(["total_stake", "self_stake", "jailed"]);
    expectNoUptime(container.textContent ?? "");
  });

  it("On-chain tab: a payload whose only extra figure is the uptime reads as having none", () => {
    const only: OnchainSignals = {
      ...SIGNALS,
      total_stake: null,
      self_stake: null,
      jailed_count: 0,
      last_fetched_at: null,
    };
    const { container } = render(<OnchainSignalsBlock signals={only} chainSlug={null} />);
    expect(within(container).getByText("No stake figures yet.")).toBeInTheDocument();
    expectNoUptime(container.textContent ?? "");
  });
});
