/**
 * Communities' kind tabs (owner request, 2026-12-03): All · Halls ·
 * Gated NFTs · Delegators.
 *
 * - Gated NFTs is the discovery list with `kind=nft` (holder groups) and
 *   Delegators with `kind=validator` (delegator groups). Not `verified=1`:
 *   that set is holder AND delegator groups.
 * - Each kind tab has the chain dropdown, pagination and the active count,
 *   its own title and canonical, and plain empty-state copy.
 * - The Verified chip is gone (it became Gated NFTs); an old ?verified=1
 *   link redirects there with its chain and page. The All tab keeps All /
 *   My communities, drawn only signed in (a lone ALL chip is no choice).
 *
 * The page is a server component: it's awaited with its searchParams and
 * the tree rendered, with the session, the API and the heavy children
 * mocked.
 */

import { cleanup, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as null | { bccToken: string } }));
const nav = vi.hoisted(() => ({ redirect: vi.fn() }));
const discovery = vi.hoisted(() => ({ fn: vi.fn() }));

vi.mock("next-auth", () => ({ getServerSession: async () => session.value }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    nav.redirect(to);
    throw new Error(`NEXT_REDIRECT ${to}`);
  },
  usePathname: () => "/communities",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/form", () => ({
  default: ({ children, ...props }: { children: ReactNode; action: string; className?: string }) => (
    <form {...props}>{children}</form>
  ),
}));
vi.mock("@/lib/api/groups-discovery-endpoints", () => ({
  getGroupsDiscovery: (...args: unknown[]) => discovery.fn(...args),
}));
vi.mock("@/components/communities/CommunityCardGrid", () => ({
  CommunityCardGrid: ({ cards }: { cards: unknown[] }) => <div><p>{cards.length} cards</p><h3>Example community</h3></div>,
}));
vi.mock("@/components/communities/MyGroupInvitations", () => ({ MyGroupInvitations: () => null }));
vi.mock("@/components/communities/HallsTabPanel", () => ({
  HallsTabPanel: () => null,
  loadHalls: async () => ({ result: null, error: null }),
}));
vi.mock("@/components/layout/RouteRail", () => ({ RouteRail: () => null }));
// CLEAR's focus move is unit-tested in focus-on-click-link.test.tsx; here,
// only where it sends focus.
vi.mock("@/components/ui/FocusOnClickLink", () => ({
  FocusOnClickLink: ({ href, focusId, className, children }: { href: string; focusId: string; className?: string; children: ReactNode }) => (
    <a href={href} data-focus-id={focusId} className={className}>
      {children}
    </a>
  ),
}));

const { default: CommunitiesPage, generateMetadata } = await import("./page");
const kinds = await import("@/components/communities/community-kind-tabs");

function listPage(page: number, total: number, totalPages = 1, count = 0) {
  return {
    items: Array.from({ length: count }, (_, i) => ({ card: { id: i } })),
    pagination: { page, page_size: 24, total, total_pages: totalPages },
  };
}

beforeEach(() => {
  session.value = null;
  nav.redirect.mockReset();
  discovery.fn.mockReset();
  discovery.fn.mockResolvedValue(listPage(1, 0));
});
afterEach(cleanup);

async function show(params: Record<string, string>) {
  return render(await CommunitiesPage({ searchParams: Promise.resolve(params) }));
}

const tabsNav = () => screen.getByRole("navigation", { name: "Communities sections" });
const sentQuery = () => discovery.fn.mock.calls[0]?.[0] as Record<string, unknown>;
const CHIP = /^(ALL|VERIFIED|MY COMMUNITIES)$/;

it.each([{}, { tab: "gated" }, { tab: "delegators" }])("keeps a named results section through populated, empty and failed discovery: %j", async (params) => {
  discovery.fn.mockResolvedValue(listPage(1, 1, 1, 1));
  await show(params);
  const region = screen.getByRole("region", { name: "Community results" });
  expect(within(region).getAllByRole("heading").map((element) => element.tagName)).toEqual(["H2", "H3"]);
  for (const failed of [false, true]) {
    cleanup();
    if (failed) discovery.fn.mockRejectedValue(new Error("unavailable"));
    else discovery.fn.mockResolvedValue(listPage(1, 0));
    await show(params);
    expect(within(screen.getByRole("region", { name: "Community results" })).getByRole("heading", { level: 2, name: "Community results" })).toBeInTheDocument();
  }
});

describe("the kind-tab helper (community-kind-tabs.ts)", () => {
  it("spells each tab's URL once, with an optional chain and page", () => {
    expect(kinds.GATED_TAB_HREF).toBe("/communities?tab=gated");
    expect(kinds.DELEGATORS_TAB_HREF).toBe("/communities?tab=delegators");
    expect(kinds.kindTabHref("gated", { chain: "cosmos", page: 2 })).toBe("/communities?tab=gated&chain=cosmos&page=2");
    expect(kinds.kindTabHref("delegators", { chain: null, page: 1 })).toBe("/communities?tab=delegators");
  });

  it("maps Gated NFTs to holder groups and Delegators to delegator groups", () => {
    expect(kinds.COMMUNITY_KIND_TABS.gated).toEqual({ kind: "nft", label: "Gated NFTs" });
    expect(kinds.COMMUNITY_KIND_TABS.delegators).toEqual({ kind: "validator", label: "Delegators" });
  });

  it("knows only its own tabs", () => {
    expect(kinds.isCommunityKindTab("gated")).toBe(true);
    expect(kinds.isCommunityKindTab("delegators")).toBe(true);
    for (const other of ["halls", "all", "toString", "", undefined]) {
      expect(kinds.isCommunityKindTab(other)).toBe(false);
    }
  });
});

describe("the tabs", () => {
  it("reads All · Halls · Gated NFTs · Delegators, in that order", async () => {
    await show({});
    const links = within(tabsNav()).getAllByRole("link");
    expect(links.map((a) => a.textContent?.replace(/\d/g, ""))).toEqual(["All", "Halls", "Gated NFTs", "Delegators"]);
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "/communities",
      "/communities?tab=halls",
      "/communities?tab=gated",
      "/communities?tab=delegators",
    ]);
  });

  it.each([
    ["gated", "Gated NFTs"],
    ["delegators", "Delegators"],
  ])("?tab=%s marks %s current, with its list's count", async (tab, label) => {
    discovery.fn.mockResolvedValue(listPage(1, 33, 2, 24));
    await show({ tab });
    const current = within(tabsNav()).getByRole("link", { current: "page" });
    expect(current.textContent).toBe(`${label}33`);
  });
});

describe("a kind tab's list", () => {
  it("asks for holder groups on Gated NFTs, and delegator groups on Delegators (never verified=1)", async () => {
    await show({ tab: "gated" });
    expect(sentQuery()).toEqual({ kind: "nft", page: 1, page_size: 24 });
    discovery.fn.mockClear();
    cleanup();
    await show({ tab: "delegators", chain: "cosmos", page: "2" });
    expect(sentQuery()).toEqual({ kind: "validator", chain: "cosmos", page: 2, page_size: 24 });
  });

  it("opens with its lede and has no scope chips, even signed in", async () => {
    session.value = { bccToken: "t" };
    await show({ tab: "gated" });
    expect(screen.getByText(/^Holder groups for NFT collections\./)).toBeTruthy();
    expect(screen.queryAllByRole("link", { name: CHIP })).toHaveLength(0);
  });

  it("keeps the tab through the chain form, CLEAR and the pager", async () => {
    discovery.fn.mockResolvedValue(listPage(2, 60, 3, 24));
    const { container } = await show({ tab: "gated", chain: "cosmos", page: "2" });
    const form = container.querySelector('form[action="/communities"]');
    expect(form?.querySelector('input[type="hidden"][name="tab"]')?.getAttribute("value")).toBe("gated");
    expect(form?.querySelector('input[name="mine"]')).toBeNull();
    expect(screen.getByRole("link", { name: "CLEAR" }).getAttribute("href")).toBe("/communities?tab=gated");
    // CLEAR removes itself, so it leaves focus on the chain select.
    const focusId = screen.getByRole("link", { name: "CLEAR" }).getAttribute("data-focus-id");
    expect(focusId).not.toBeNull();
    expect(document.getElementById(focusId!)).toBe(screen.getByLabelText("CHAIN"));
    expect(screen.getByRole("link", { name: "← Previous" }).getAttribute("href")).toBe("/communities?tab=gated&chain=cosmos");
    expect(screen.getByRole("link", { name: "Next →" }).getAttribute("href")).toBe("/communities?tab=gated&chain=cosmos&page=3");
  });
});

describe("the All tab", () => {
  it("signed in: All / My communities, and no Verified chip", async () => {
    session.value = { bccToken: "t" };
    await show({});
    expect(screen.getAllByRole("link", { name: CHIP }).map((a) => a.textContent)).toEqual(["ALL", "MY COMMUNITIES"]);
    expect(sentQuery()).toEqual({ mine: false, page: 1, page_size: 24 });
  });

  it("signed out: no chip strip (ALL would be its only chip)", async () => {
    await show({});
    expect(screen.queryAllByRole("link", { name: CHIP })).toHaveLength(0);
    expect(sentQuery()).toEqual({ mine: false, page: 1, page_size: 24 });
  });

  it("My communities still works signed in, and keeps `mine` through the chain form", async () => {
    session.value = { bccToken: "t" };
    const { container } = await show({ mine: "1" });
    expect(screen.getByRole("link", { name: "MY COMMUNITIES" }).getAttribute("aria-current")).toBe("page");
    expect(sentQuery()).toEqual({ mine: true, page: 1, page_size: 24 });
    expect(container.querySelector('form input[name="mine"]')?.getAttribute("value")).toBe("1");
    expect(container.querySelector('form input[name="tab"]')).toBeNull();
  });
});

describe("old ?verified=1 links", () => {
  it("redirect to Gated NFTs, keeping the chain and page", async () => {
    await expect(show({ verified: "1", chain: "cosmos", page: "2" })).rejects.toThrow("NEXT_REDIRECT");
    expect(nav.redirect).toHaveBeenCalledWith("/communities?tab=gated&chain=cosmos&page=2");
    expect(discovery.fn).not.toHaveBeenCalled();
  });

  it("drop a chain the picker doesn't know, as the page does", async () => {
    await expect(show({ verified: "1", chain: "not-a-chain" })).rejects.toThrow("NEXT_REDIRECT");
    expect(nav.redirect).toHaveBeenCalledWith("/communities?tab=gated");
  });

  it("aren't redirected on Halls or a kind tab", async () => {
    await show({ tab: "halls", verified: "1" });
    await show({ tab: "delegators", verified: "1" });
    expect(nav.redirect).not.toHaveBeenCalled();
    expect(sentQuery()).toEqual({ kind: "validator", page: 1, page_size: 24 });
  });
});

describe("empty states say plainly what's missing", () => {
  it("Gated NFTs, with and without a chain", async () => {
    await show({ tab: "gated" });
    expect(screen.getByRole("heading", { name: "No NFT-gated groups." })).toBeTruthy();
    expect(screen.getByText(/opens here once the collection is approved\.$/)).toBeTruthy();
    cleanup();
    await show({ tab: "gated", chain: "cosmos" });
    expect(screen.getByRole("heading", { name: "No NFT-gated groups on Cosmos Hub." })).toBeTruthy();
  });

  it("Delegators: what a delegator group is and how one starts, signed out too (no sign-in gate)", async () => {
    await show({ tab: "delegators" });
    const heading = screen.getByRole("heading", { name: "No validator has opened a delegator group." });
    const panel = heading.closest(".bcc-panel") as HTMLElement;
    expect(within(panel).getByText(/^A validator's operator can create one from the validator's page and set the minimum delegation\./)).toBeTruthy();
    expect(within(panel).getByRole("link", { name: "BROWSE VALIDATORS →" }).getAttribute("href")).toBe("/explore");
    // The header's "Sign in to create" is outside the panel; the panel asks for no sign-in.
    expect(within(panel).queryByText(/sign in/i)).toBeNull();
  });

  it("Delegators on a chain", async () => {
    await show({ tab: "delegators", chain: "cosmos" });
    expect(screen.getByRole("heading", { name: "No delegator groups on Cosmos Hub." })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "BROWSE VALIDATORS →" })).toBeNull();
  });
});

describe("each kind tab has its own title and canonical", () => {
  it.each([
    ["gated", "Gated NFTs · Blue Collar Crypto", "/communities?tab=gated"],
    ["delegators", "Delegators · Blue Collar Crypto", "/communities?tab=delegators"],
  ])("?tab=%s", async (tab, title, canonical) => {
    const meta = await generateMetadata({ searchParams: Promise.resolve({ tab }) });
    expect(meta.title).toBe(title);
    expect(meta.alternates?.canonical).toBe(canonical);
  });

  it("an old ?verified=1 link keeps the All tab's (the page redirects it)", async () => {
    const meta = await generateMetadata({ searchParams: Promise.resolve({ verified: "1" }) });
    expect(meta.alternates?.canonical).toBe("/communities");
  });
});
