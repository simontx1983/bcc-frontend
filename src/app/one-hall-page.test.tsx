/**
 * Site Structure A, PR 2: one Hall page.
 *
 * Every community, Halls included, renders through
 * communities/[slug]/community-detail.tsx (the stream route and its
 * /about and /members sub-routes). These tests drive the real server
 * component with the API and the shell mocked, and assert what reaches
 * the shell:
 *   1. a plain group renders as before;
 *   2. a Hall adds its controls, chain block and non-empty chain tabs, and
 *      its back link returns to Communities ▸ Halls;
 *   3. the failure paths kept from the old Hall page;
 *   4. only the stream route caches the anonymous read and offers Share;
 *   5. in URL mode, Collections / Validators switch in-page (no 404 push);
 *   6. the metadata names a Hall a Hall;
 *   7. the network's logo and the line about who runs the Hall.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { GroupDetailShellProps } from "@/components/groups/GroupDetailShell";
import { ANON_SSR_REVALIDATE_SECONDS } from "@/lib/api/cache-policy";
import { BccApiError } from "@/lib/api/types";

const api = vi.hoisted(() => ({
  getGroup: vi.fn(),
  getHall: vi.fn(),
  session: null as null | { user: { handle: string } },
}));
const shell = vi.hoisted(() => ({ props: [] as Array<Partial<GroupDetailShellProps>> }));
const nav = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next-auth", () => ({ getServerSession: () => Promise.resolve(api.session) }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/api/client", () => ({
  tokenFromSession: (s: unknown) => (s === null ? null : "tok"),
}));
vi.mock("@/lib/api/groups-detail-endpoints", () => ({ getGroup: api.getGroup }));
vi.mock("@/lib/api/halls-endpoints", () => ({ getHall: api.getHall }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  useRouter: () => ({ push: nav.push, replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/components/groups/GroupDetailShell", () => ({
  GroupDetailShell: (props: GroupDetailShellProps) => {
    shell.props.push(props);
    return <div data-testid="shell" />;
  },
}));
vi.mock("@/components/halls/HallMembershipControls", () => ({
  HallMembershipControls: () => <div>hall-controls</div>,
}));
vi.mock("@/components/halls/HallChainProfile", () => ({
  HallChainProfile: ({ chainProfile, logo }: { chainProfile: unknown; logo: string | null }) => (chainProfile ? <p>{`chain-facts ${logo}`}</p> : null),
}));
vi.mock("@/lib/communities/hall-logos/files", () => ({ akash: { src: "/logo/akash.png" } }));
vi.mock("@/components/halls/HallAllCollectionsLink", () => ({
  HallAllCollectionsLink: ({ chain, shown }: { chain: string | null; shown: number }) => (
    <span>{`all-link ${chain} ${shown}`}</span>
  ),
}));
vi.mock("@/components/halls/HallChainContent", () => ({
  HallCollectionsPanel: ({ allLink }: { allLink: ReactNode }) => <div>collections-panel {allLink}</div>,
  HallValidatorsPanel: () => <div>validators-panel</div>,
}));

const { CommunityDetail } = await import("@/app/(main)/(app)/communities/[slug]/community-detail");
const { GroupTabs } = await import("@/components/groups/GroupTabs");
const { buildGroupMetadata } = await import("@/lib/og/group-metadata");

const group = (type: string) => ({
  id: 7, slug: "akash-hall", name: "Akash Hall", type, description: null,
  privacy: "open", chain_tag: "akash", collection_stats: null,
  card: { card_kind: "community", name: "Akash Hall", handle: "akash-hall", bio: "", stats: [], crest: { image_url: null }, community_dossier: { type, chain_tag: "akash" } },
});
const hall = (over: Record<string, unknown> = {}) => ({
  id: 7,
  slug: "akash-hall",
  name: "Akash Hall",
  chain: "akash",
  member_count: 3,
  chain_profile: null,
  viewer_membership: null,
  collections: [{ id: 1 }],
  collection_count: 1,
  validators: [],
  validator_count: 0,
  ...over,
});
const err = (status: number) => new BccApiError("bcc_x", "raw", status, null);

async function renderDetail(initialTab: "stream" | "about" | "members" = "stream") {
  const el = await CommunityDetail({ slug: "akash-hall", initialTab });
  return render(<>{el as ReactNode}</>);
}
const lastShell = () => shell.props.at(-1) ?? {};

beforeEach(() => {
  shell.props = [];
  api.getGroup.mockReset();
  api.getHall.mockReset();
  api.session = null;
});
afterEach(cleanup);

describe("1. a plain group renders as before", () => {
  it("no Hall read, the join strip (no actions), back to Communities", async () => {
    api.getGroup.mockResolvedValue(group("user"));
    await renderDetail();
    expect(api.getHall).not.toHaveBeenCalled();
    expect(lastShell()).toMatchObject({
      initialTab: "stream",
      urlBase: "/communities/akash-hall",
      backHref: "/communities",
      backLabel: "Communities",
    });
    expect(lastShell().actions).toBeUndefined();
    expect(lastShell().collectionsPanel).toBeUndefined();
    expect(lastShell().side).toBeUndefined();
  });

  // The groups BCC creates are on Explore (the owner, 2026-12-18): their
  // back link goes to the list they're in.
  it.each([
    ["nft", "/explore/creators", "NFT Collections"],
    ["validator", "/explore/validator-communities", "Validators Communities"],
    ["system", "/communities", "Communities"],
  ] as const)("a %s group goes back to %s", async (type, backHref, backLabel) => {
    api.getGroup.mockResolvedValue(group(type));
    await renderDetail();
    expect(lastShell()).toMatchObject({ backHref, backLabel });
  });
});

describe("2. a Hall at /communities/[slug]", () => {
  it("explains its membership controls in the side column (the controls sit in the header)", async () => {
    api.getGroup.mockResolvedValue(group("hall"));
    api.getHall.mockResolvedValue(hall());
    await renderDetail();
    cleanup();
    render(<>{lastShell().side}</>);
    const status = screen.getByRole("region", { name: "Your status here" });
    expect(status).toHaveTextContent(/Join a Hall to post, comment and react there\./);
    expect(status).toHaveTextContent(/Make one your primary Hall to show it on your card and get a notification/);
    // A Hall has no voting, and the home feed doesn't ask which Halls you are in.
    expect(status).not.toHaveTextContent(/vote|feed/i);
  });

  it("adds its controls, chain block and the non-empty chain tab; back to Chain Halls", async () => {
    api.getGroup.mockResolvedValue(group("hall"));
    api.getHall.mockResolvedValue(hall());
    await renderDetail();
    const p = lastShell();
    expect(p).toMatchObject({
      urlBase: "/communities/akash-hall",
      backHref: "/explore",
      backLabel: "Chain Halls",
    });
    expect(p.actions).toBeDefined();
    expect(p.aboutSupplement).toBeDefined();
    expect(p.collectionsPanel).toBeDefined();
    // Nothing indexed → no tab, not an empty room.
    expect(p.validatorsPanel).toBeUndefined();
  });

  it("gives the collections panel its way to the whole list: the Hall's chain, and how many it shows", async () => {
    api.getGroup.mockResolvedValue(group("hall"));
    api.getHall.mockResolvedValue(hall({ collections: [{ id: 1 }, { id: 2 }], collection_count: 28 }));
    await renderDetail();
    cleanup();
    render(<>{lastShell().collectionsPanel}</>);
    expect(screen.getByText("all-link akash 2")).toBeInTheDocument();
  });

  it("does the same on the /about and /members sub-routes", async () => {
    for (const tab of ["about", "members"] as const) {
      api.getGroup.mockResolvedValue(group("hall"));
      api.getHall.mockResolvedValue(hall());
      await renderDetail(tab);
      expect(lastShell()).toMatchObject({ initialTab: tab, backLabel: "Chain Halls" });
      expect(lastShell().actions).toBeDefined();
      cleanup();
    }
  });

  it("falls back to the plain view when only the Hall read fails", async () => {
    api.getGroup.mockResolvedValue(group("hall"));
    api.getHall.mockRejectedValue(err(503));
    await renderDetail();
    expect(lastShell()).toMatchObject({ backHref: "/explore", backLabel: "Chain Halls" });
    expect(lastShell().actions).toBeUndefined();
  });
});

describe("2b. the breadcrumb trail names the list the group is in", () => {
  const ENV = { ...process.env };
  beforeEach(() => {
    // StructuredData renders only on the indexable deployment.
    process.env["VERCEL_ENV"] = "production";
    process.env["NEXTAUTH_URL"] = "https://bluecollarcrypto.io";
  });
  afterEach(() => {
    process.env = { ...ENV };
  });

  it.each([
    ["hall", "Chain Halls", "/explore"],
    ["nft", "NFT Collections", "/explore/creators"],
    ["validator", "Validators Communities", "/explore/validator-communities"],
    ["user", "Communities", "/communities"],
    ["system", "Communities", "/communities"],
  ] as const)("a %s group: Home › %s › the group", async (type, name, path) => {
    api.getGroup.mockResolvedValue(group(type));
    api.getHall.mockResolvedValue(hall());
    const { container } = await renderDetail();
    const json = JSON.parse(container.querySelector('script[type="application/ld+json"]')?.textContent ?? "null") as {
      itemListElement: { name: string; item: string }[];
    };
    expect(json.itemListElement.map((c) => [c.name, new URL(c.item).pathname])).toEqual([
      ["Home", "/"],
      [name, path],
      ["Akash Hall", "/communities/akash-hall"],
    ]);
  });
});

describe("3. failure paths kept from the old Hall page", () => {
  it("group read down, Hall read up → the minimal Hall view, feed suppressed", async () => {
    api.getGroup.mockRejectedValue(err(503));
    api.getHall.mockResolvedValue(hall());
    await renderDetail();
    expect(shell.props).toHaveLength(0);
    expect(screen.getByRole("heading", { name: "Akash Hall" })).toBeInTheDocument();
    expect(screen.getByText("hall-controls")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/feed is briefly unavailable/i);
    expect(screen.getByRole("link", { name: "← CHAIN HALLS" })).toHaveAttribute("href", "/explore");
  });

  it("both 404 → notFound", async () => {
    api.getGroup.mockRejectedValue(err(404));
    api.getHall.mockRejectedValue(err(404));
    await expect(CommunityDetail({ slug: "nope", initialTab: "stream" })).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("group down and no such Hall → the group's error, not a 404", async () => {
    const down = err(503);
    api.getGroup.mockRejectedValue(down);
    api.getHall.mockRejectedValue(err(404));
    await expect(CommunityDetail({ slug: "x", initialTab: "stream" })).rejects.toBe(down);
  });
});

describe("4. stream vs sub-routes", () => {
  it("Share only on the stream", async () => {
    api.getGroup.mockResolvedValue(group("user"));
    await renderDetail("stream");
    expect(lastShell().sharePath).toBe("/communities/akash-hall");
    await renderDetail("about");
    expect(lastShell().sharePath).toBeUndefined();
  });

  const COPY = { revalidate: ANON_SSR_REVALIDATE_SECONDS };

  it.each(["stream", "about", "members"] as const)("%s, signed out: both reads ask for the shared copy", async (tab) => {
    api.getGroup.mockResolvedValue(group("hall"));
    api.getHall.mockResolvedValue(hall());
    await renderDetail(tab);
    expect(api.getGroup.mock.calls).toEqual([["akash-hall", null, COPY]]);
    expect(api.getHall.mock.calls).toEqual([["akash-hall", null, COPY]]);
  });

  it.each(["stream", "about", "members"] as const)("%s, signed in: neither read does", async (tab) => {
    api.session = { user: { handle: "me" } };
    api.getGroup.mockResolvedValue(group("hall"));
    api.getHall.mockResolvedValue(hall());
    await renderDetail(tab);
    expect(api.getGroup.mock.calls).toEqual([["akash-hall", "tok", undefined]]);
    expect(api.getHall.mock.calls).toEqual([["akash-hall", "tok", undefined]]);
  });

  it.each([
    ["signed out", null, null, COPY],
    ["signed in", { user: { handle: "me" } }, "tok", undefined],
  ])("the Hall read that stands in for a failed group read, %s", async (_who, session, token, copy) => {
    api.session = session;
    api.getGroup.mockRejectedValue(err(503));
    api.getHall.mockResolvedValue(hall());
    await renderDetail();
    expect(api.getHall.mock.calls).toEqual([["akash-hall", token, copy]]);
  });
});

describe("5. GroupTabs in URL mode", () => {
  beforeEach(() => {
    // TabRail reads reduced-motion; jsdom has no matchMedia.
    window.matchMedia = ((q: string) => ({
      matches: false,
      media: q,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
  });

  it("routes Stream / About / Members, keeps a Hall's chain tabs in-page", () => {
    nav.push.mockClear();
    render(
      <GroupTabs
        urlBase="/communities/akash-hall"
        streamPanel={<p>stream</p>}
        aboutPanel={<p>about</p>}
        membersPanel={<p>members</p>}
        collectionsPanel={<p>collections</p>}
        validatorsPanel={<p>validators</p>}
      />,
    );
    fireEvent.click(screen.getByRole("tab", { name: "NFT Collections" }));
    fireEvent.click(screen.getByRole("tab", { name: "Validators" }));
    expect(nav.push).not.toHaveBeenCalled();
    expect(screen.getByText("validators")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "About" }));
    expect(nav.push).toHaveBeenCalledWith("/communities/akash-hall/about");
  });
});

describe("6. metadata names a Hall a Hall", () => {
  it.each([
    ["hall", "Akash Hall: open community for Akash"],
    ["user", "Akash Hall"],
  ])("%s", async (type, title) => {
    api.getGroup.mockResolvedValue(group(type));
    const meta = await buildGroupMetadata({ slug: "akash-hall", pathPrefix: "/communities" });
    expect(meta.title).toBe(title);
    expect(meta.alternates?.canonical).toBe("/communities/akash-hall");
  });

  it("the canonical is the stored address, whatever spelling was opened", async () => {
    api.getGroup.mockResolvedValue({ ...group("user"), slug: "solana-%f0%9f%9a%80" });
    const meta = await buildGroupMetadata({ slug: "solana-%F0%9F%9A%80", pathPrefix: "/communities" });
    expect(meta.alternates?.canonical).toBe("/communities/solana-%f0%9f%9a%80");
    expect(meta.openGraph?.url).toBe("/communities/solana-%f0%9f%9a%80");
  });
});

describe("7. the network's logo, and who runs the Hall", () => {
  const RUNS = "Blue Collar Crypto runs this Hall, not Akash.";
  const OWNER = " The logo belongs to its owner.";
  const own = { crest: { image_url: "https://wp.example/own.png" } };
  /** The bottom of the About section, as the shell gets it. */
  const about = () => {
    cleanup();
    return render(<>{lastShell().aboutSupplement}</>).container.textContent;
  };

  it("the header and the chain facts have the logo, and the line says whose it is", async () => {
    api.getGroup.mockResolvedValue(group("hall"));
    api.getHall.mockResolvedValue(hall({ chain_profile: { icon_url: null } }));
    await renderDetail("about");
    expect(lastShell().group?.card.crest.image_url).toBe("/logo/akash.png");
    expect(about()).toBe(`chain-facts /logo/akash.png${RUNS}${OWNER}`);
  });

  it.each([
    ["the server has a picture and an icon", own, { icon_url: "https://wp.example/icon.png" }, `chain-facts /logo/akash.png${RUNS}`],
    ["the server has a picture, no icon", own, { icon_url: null }, `chain-facts /logo/akash.png${RUNS}${OWNER}`],
    ["the server has a picture, no chain facts", own, null, RUNS],
    ["the server has an icon, no picture", {}, { icon_url: "https://wp.example/icon.png" }, `chain-facts /logo/akash.png${RUNS}${OWNER}`],
  ])("%s: the owner is named only while our file shows somewhere", async (_when, card, chain_profile, expected) => {
    const received = group("hall");
    api.getGroup.mockResolvedValue({ ...received, card: { ...received.card, ...card } });
    api.getHall.mockResolvedValue(hall({ chain_profile }));
    await renderDetail("about");
    expect(about()).toBe(expected);
  });

  it("a Hall whose own read failed keeps the logo and the line", async () => {
    api.getGroup.mockResolvedValue(group("hall"));
    api.getHall.mockRejectedValue(err(503));
    await renderDetail("about");
    expect(lastShell().group?.card.crest.image_url).toBe("/logo/akash.png");
    expect(about()).toBe(`${RUNS}${OWNER}`);
  });

  it("the group's read failed: the line follows the chain facts there too", async () => {
    api.getGroup.mockRejectedValue(err(503));
    api.getHall.mockResolvedValue(hall({ chain_profile: { icon_url: null } }));
    const { container } = await renderDetail();
    expect(container.textContent).toContain(`chain-facts /logo/akash.png${RUNS}${OWNER}`);
  });

  it.each(["user", "validator", "nft", "system"])("a %s community has neither", async (type) => {
    api.getGroup.mockResolvedValue(group(type));
    await renderDetail("about");
    expect(lastShell().group?.card.crest.image_url).toBeNull();
    expect(lastShell().aboutSupplement).toBeUndefined();
  });
});
