import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AnchorHTMLAttributes, ReactNode } from "react";

/**
 * Contract §3.2, `handle_is_machine_made`: the `name` is the identity, and
 * a handle the indexer generated at mint is a URL. So where a surface would
 * print "@red-lion-cosmos-yjsle0", a `true` card shows the page's chain
 * instead (or nothing, when the card names no chain); links keep the slug.
 * `false` and an absent key render exactly as before.
 *
 * Every case uses the SAME card and handle; only the flag differs.
 * Surfaces: the card face, the entity page's header and file rail, and the
 * share image's data. The page <title> is in entity-metadata-handle.test.ts.
 */

vi.mock("@/components/cards/CardActionBar", () => ({
  ActionBar: () => null,
  CommunityActionBar: () => null,
}));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "unauthenticated", data: null }),
  getSession: async () => null,
}));
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: { href: unknown; children?: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
}));

function stub(name: string) {
  function Stub() {
    return <div data-testid={name} />;
  }
  Stub.displayName = `Stub(${name})`;
  return Stub;
}

// The entity page's children, stubbed as in entity-score-state.test.tsx;
// the header is real, and the rail prints the subject it is given.
vi.mock("@/components/cards/Crest", () => ({ Crest: stub("crest") }));
vi.mock("@/components/cards/CardFactory", () => ({ CardFactory: stub("card") }));
vi.mock("@/components/common/ShareButton", () => ({ ShareButton: stub("share") }));
vi.mock("@/components/entity/ChainTabs", () => ({ ChainTabs: stub("chains") }));
vi.mock("@/components/claim/ClaimCallout", () => ({ ClaimCallout: stub("claim") }));
vi.mock("@/components/disputes/DisputeCallout", () => ({ DisputeCallout: stub("dispute") }));
vi.mock("@/components/endorse/EndorseButton", () => ({ EndorseButton: stub("endorse") }));
vi.mock("@/components/announcements/AnnouncementBar", () => ({ AnnouncementBar: stub("abar") }));
vi.mock("@/components/entity/panels/DelegatorGroupPanel", () => ({ DelegatorGroupPanel: stub("delegators") }));
vi.mock("@/components/announcements/AnnouncementsTopSection", () => ({ AnnouncementsTopSection: stub("atop") }));
vi.mock("@/components/entity/panels/PageStreamPanel", () => ({ PageStreamPanel: stub("pstream") }));
vi.mock("@/components/announcements/AnnouncementsPanel", () => ({ AnnouncementsPanel: stub("apanel") }));
vi.mock("@/components/entity/EntityTabs", () => ({ EntityTabs: stub("tabs") }));
vi.mock("@/components/entity/panels/CardReviewsPanel", () => ({ CardReviewsPanel: stub("reviews") }));
vi.mock("@/components/entity/panels/CardWatchersPanel", () => ({ CardWatchersPanel: stub("watchers") }));
vi.mock("@/components/entity/LockedStreamPanel", () => ({ LockedStreamPanel: stub("locked") }));
vi.mock("@/components/layout/FileRail", () => ({
  FileRail: ({ subject }: { subject: string }) => <div data-testid="rail">{subject}</div>,
}));
vi.mock("@/components/entity/EntityWatchButton", () => ({ EntityWatchButton: stub("watch") }));
vi.mock("@/components/messages/MessageValidatorButton", () => ({ MessageValidatorButton: stub("message-validator") }));
vi.mock("@/components/profile/AttestationActionCluster", () => ({ AttestationActionCluster: stub("attestation-cluster") }));
vi.mock("@/components/profile/AttestationRoster", () => ({ AttestationRoster: stub("roster") }));
vi.mock("@/components/review/ReviewCallout", () => ({ ReviewCallout: stub("review") }));

import { CardBackFace } from "@/components/cards/CardBackFace";
import { CardFrontFace } from "@/components/cards/CardFrontFace";
import { handleIsMachineMade, machineHandleChainLabel } from "@/components/cards/card-face-stats";
import { DetailHeader } from "@/components/detail/DetailLayout";
import { EntityProfile } from "@/components/entity/EntityProfile";
import type { Card, CardPermissionEntry } from "@/lib/api/types";
import { entityCardData } from "@/lib/og/entity-card-data";

afterEach(cleanup);

const HANDLE = "red-lion-cosmos-yjsle0";
const denied = (): CardPermissionEntry => ({ allowed: false, unlock_hint: null, reason_code: null });

type Flag = true | false | "absent";

/** The minted validator from staging: unclaimed, tier crest, chain only on the claim target. */
function makeCard(flag: Flag, over: Partial<Card> = {}): Card {
  const card = {
    id: 7357,
    name: "Red Lion",
    handle: HANDLE,
    card_kind: "validator",
    bio: "",
    trust_score: 50,
    reputation_tier: "neutral",
    reputation_tier_label: "Neutral",
    rank_label: null,
    is_in_good_standing: true,
    flags: [],
    is_claimed: false,
    claim_target: { entity_type: "validator", entity_id: 9, chain_slug: "cosmos" },
    chains: null,
    viewer_has_reviewed: false,
    viewer_has_endorsed: false,
    endorse_unlock_hint: null,
    viewer_attestation: null,
    messaging: { destination: "operator", operator: null },
    announcements: null,
    crest: { initials: "RL", monogram_color: "#8a8a8a", background_kind: "tier", background_value: "neutral", image_url: null },
    stats: [{ key: "trust", label: "Trust", value: "50", raw: 50, format: "score" }],
    member_dossier: null,
    community_dossier: null,
    permissions: {
      can_review: denied(),
      can_watch: denied(),
      can_endorse: denied(),
      can_post_as_entity: false,
      can_edit_bio: false,
      can_edit_image: denied(),
      can_vouch: denied(),
      can_stand_behind: denied(),
      can_report: denied(),
    },
    social_proof: null,
    links: { self: `/v/${HANDLE}` },
    ...over,
  } as unknown as Card;
  if (flag !== "absent") card.handle_is_machine_made = flag;
  return card;
}

/** The same page once claimed: no claim target, and a tier crest names no chain. */
const claimed = (flag: Flag) => makeCard(flag, { is_claimed: true, claim_target: null });

describe("the helpers", () => {
  it("only true is machine-made; false and absent are a chosen handle", () => {
    expect(handleIsMachineMade(makeCard(true))).toBe(true);
    expect(handleIsMachineMade(makeCard(false))).toBe(false);
    expect(handleIsMachineMade(makeCard("absent"))).toBe(false);
  });

  it("true: the chain from the claim target, by its catalog label", () => {
    expect(machineHandleChainLabel(makeCard(true))).toBe("Cosmos Hub");
  });

  it("true: a chain-keyed crest comes first", () => {
    const crest = { initials: "RL", monogram_color: "#8a8a8a", background_kind: "chain", background_value: "osmosis", image_url: null } as Card["crest"];
    expect(machineHandleChainLabel(makeCard(true, { crest }))).toBe("Osmosis");
  });

  it("true: a chain the catalog lacks reads as its slug, upper-cased", () => {
    expect(machineHandleChainLabel(makeCard(true, { claim_target: { entity_type: "validator", entity_id: 9, chain_slug: "newchain" } }))).toBe("NEWCHAIN");
  });

  it("true, but the card names no chain: null, so the line is left out", () => {
    expect(machineHandleChainLabel(claimed(true))).toBeNull();
  });

  it.each([false, "absent"] as const)("%s: null, whatever chain the card names", (flag) => {
    expect(machineHandleChainLabel(makeCard(flag))).toBeNull();
  });
});

describe("the card face: the chain stands where the @handle was", () => {
  const face = (card: Card) =>
    render(<CardFrontFace card={card} kindColor="var(--kind-validator)" flipped={false} onFlip={() => {}} isPulled={false} suppressBodyLink={false} />);

  it("true: no @handle, the chain instead, and the link still uses the slug", () => {
    face(makeCard(true));
    expect(screen.queryByText(`@${HANDLE}`)).toBeNull();
    expect(screen.getByText("Cosmos Hub")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open Red Lion" }).getAttribute("href")).toBe(`/v/${HANDLE}`);
  });

  it("true with no chain on the card: no line at all, never the slug", () => {
    const { container } = face(claimed(true));
    expect(container.textContent).not.toContain(HANDLE);
  });

  it.each([false, "absent"] as const)("%s: the @handle, as before, and no chain line", (flag) => {
    face(makeCard(flag));
    expect(screen.getByText(`@${HANDLE}`)).toBeInTheDocument();
    expect(screen.queryByText("Cosmos Hub")).toBeNull();
  });
});

describe("the card's back face: a flip shows what the front shows", () => {
  const back = (card: Card) =>
    render(<CardBackFace card={card} kindColor="var(--kind-validator)" flipped onFlip={() => {}} />);

  it("true: no @handle, the chain instead", () => {
    const { container } = back(makeCard(true));
    expect(screen.getByText("Cosmos Hub")).toBeInTheDocument();
    expect(container.textContent).not.toContain(HANDLE);
  });

  it("true with no chain on the card: no line, never the slug", () => {
    const { container } = back(claimed(true));
    expect(container.textContent).not.toContain(HANDLE);
    expect(screen.queryByText("Cosmos Hub")).toBeNull();
  });

  it.each([false, "absent"] as const)("%s: the @handle, as before, and no chain line", (flag) => {
    back(makeCard(flag));
    expect(screen.getByText(`@${HANDLE}`)).toBeInTheDocument();
    expect(screen.queryByText("Cosmos Hub")).toBeNull();
  });
});

describe("the detail header: a subline only in an empty handle's place", () => {
  const header = (handle: string, subline?: string | null) =>
    render(<DetailHeader avatar={null} kind="VALIDATOR" kindColor="var(--kind-validator)" name="Red Lion" handle={handle} {...(subline !== undefined ? { subline } : {})} />);

  it("an empty handle and a subline: the subline, with no @", () => {
    header("", "Cosmos Hub");
    expect(screen.getByText("Cosmos Hub")).toBeInTheDocument();
    expect(screen.queryByText(/^@/)).toBeNull();
  });

  it("a handle wins over a subline", () => {
    header("anvil", "Cosmos Hub");
    expect(screen.getByText("@anvil")).toBeInTheDocument();
    expect(screen.queryByText("Cosmos Hub")).toBeNull();
  });

  it("neither: no line", () => {
    const { container } = header("", null);
    expect(container.querySelector("p.bcc-mono.mt-1")).toBeNull();
  });
});

describe("the entity page: header and file rail", () => {
  const page = (card: Card) =>
    render(<EntityProfile card={card} kindLabel="VALIDATOR" streamEmptyState={{ title: "", body: "" }} viewerAuthed={false} />);

  it("true: the rail names the page, the header shows the chain, and no @handle anywhere", () => {
    const { container } = page(makeCard(true));
    expect(screen.getByTestId("rail").textContent).toBe("RED LION");
    expect(screen.getByText("Cosmos Hub")).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/@red-lion/i);
  });

  it("true with a long moniker: the rail shortens the name as a title does; the header keeps it whole", () => {
    const long = "Red Lion | Daily autocompound via Restake";
    page(makeCard(true, { name: long }));
    expect(screen.getByTestId("rail").textContent).toBe("RED LION | DAILY AUTOCOMPOUND…");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("Restake");
  });

  it("true: the rail strips invisible characters from the name, as the @handle it replaces did (F-620)", () => {
    const zwsp = String.fromCodePoint(0x200b);
    page(makeCard(true, { name: `${zwsp}Red Lion${zwsp}` }));
    expect(screen.getByTestId("rail").textContent).toBe("RED LION");
  });

  it("true with no chain on the card: the rail still names the page; no line under the name", () => {
    const { container } = page(claimed(true));
    expect(screen.getByTestId("rail").textContent).toBe("RED LION");
    expect(container.textContent).not.toMatch(/red-lion-cosmos/i);
  });

  it.each([false, "absent"] as const)("%s: @HANDLE on the rail and @handle under the name, as before", (flag) => {
    page(makeCard(flag));
    expect(screen.getByTestId("rail").textContent).toBe(`@${HANDLE.toUpperCase()}`);
    expect(screen.getByText(`@${HANDLE}`)).toBeInTheDocument();
    expect(screen.queryByText("Cosmos Hub")).toBeNull();
  });
});

describe("the share image's data", () => {
  it("true: no handle; the chain in its place", () => {
    const data = entityCardData(makeCard(true), "VALIDATOR");
    expect(data.handle).toBe("");
    expect(data.subline).toBe("Cosmos Hub");
  });

  it("true with no chain on the card: no handle and no subline", () => {
    const data = entityCardData(claimed(true), "VALIDATOR");
    expect(data.handle).toBe("");
    expect("subline" in data).toBe(false);
  });

  it.each([false, "absent"] as const)("%s: the handle, as before, and no subline", (flag) => {
    const data = entityCardData(makeCard(flag), "VALIDATOR");
    expect(data.handle).toBe(HANDLE);
    expect("subline" in data).toBe(false);
  });

  // The email rule (a name containing "@" is not title-grade) falls back to
  // the handle. With a machine-made handle there is no name to fall back to.
  const AT_NAME = "Red Lion @ Cosmos";

  it("true + a moniker containing @: the share card keeps the name, never the slug", () => {
    expect(entityCardData(makeCard(true, { name: AT_NAME }), "VALIDATOR").name).toBe(AT_NAME);
  });

  it.each([false, "absent"] as const)("%s + a name containing @: the handle stands in, as before", (flag) => {
    expect(entityCardData(makeCard(flag, { name: AT_NAME }), "VALIDATOR").name).toBe(HANDLE.toUpperCase());
  });
});
