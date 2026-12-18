/**
 * The landing page leads to the validators and the Halls (owner's ruling,
 * 2026-12-16): four chains' lists, "Explore more" for the rest, and the four
 * Halls with the most recent activity, with no counts. It used to link to no
 * list at all.
 */

import { cleanup, render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const server = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));
vi.mock("@/lib/api/client", () => ({ bccFetch: server, bccFetchAsClient: vi.fn() }));

const { LandingHalls } = await import("@/components/landing/LandingHalls");
const { VALIDATOR_CHAIN_CATALOG } = await import("@/lib/validators/chain-catalog");

const hall = (id: number, slug: string, name: string) => ({
  group_id: id, slug, name, type: "hall", member_count: 7341, privacy: "open",
  activity: { posts_last_7d: 8652, active_members_7d: 9763, last_activity_at: null, heat: "cold", heat_label: "Quiet" },
});
const answer = (...items: unknown[]) => ({ items, pagination: { page: 1, page_size: 4, total: 21, total_pages: 6 } });

/** The HTML a reader without scripts gets. */
async function hallsHtml(): Promise<HTMLElement> {
  const root = document.createElement("div");
  root.innerHTML = renderToString(await LandingHalls());
  return root;
}
const links = (root: HTMLElement) => [...root.querySelectorAll("a")].map((a) => [a.textContent, a.getAttribute("href")]);

beforeEach(() => {
  server.mockReset();
  server.mockResolvedValue(answer(
    hall(1, "ethereum-hall", "Ethereum Hall"),
    hall(2, "cosmos-hub-hall", "Cosmos Hub Hall"),
    hall(3, "akash-hall", "Akash Hall"),
    hall(4, "thorchain-hall", "THORChain Hall"),
  ));
});
afterEach(() => {
  cleanup();
  vi.doUnmock("@/components/landing/LandingHalls");
});

const HOME_LINKS = [
  ["Cosmos Hub", "/explore/validators?chain=cosmos"],
  ["Solana", "/explore/validators?chain=solana"],
  ["Polkadot", "/explore/validators?chain=polkadot"],
  ["Injective", "/explore/validators?chain=injective"],
];
const pairs = (links: Element[]) => links.map((a) => [a.textContent, a.getAttribute("href")]);

it("links to four chains' lists, in the owner's order, and to the whole list", async () => {
  vi.resetModules();
  vi.doMock("@/components/landing/LandingHalls", () => ({ LandingHalls: () => null }));
  const { LandingFindValidator } = await import("@/components/landing/LandingFindValidator");
  render(<LandingFindValidator />);
  expect(screen.getByRole("heading", { level: 2, name: "Find a validator" })).toBeInTheDocument();
  const nav = screen.getByRole("navigation", { name: "Validators by chain" });
  expect(pairs(within(nav).getAllByRole("link"))).toEqual(HOME_LINKS);
  // The button is not one of the chain links, and its name says what it opens.
  const more = screen.getByRole("link", { name: "Explore more validators" });
  expect(more).toHaveAttribute("href", "/explore/validators");
  expect(more).toHaveTextContent("Explore more");
  expect(more).toHaveClass("bcc-btn", "bcc-btn-ghost");
  expect(nav).not.toContainElement(more);
});

it("puts the Halls in the server's HTML, in the server's order", async () => {
  expect(links(await hallsHtml())).toEqual([
    ["See all Halls →", "/explore"],
    ["Ethereum Hall", "/communities/ethereum-hall"],
    ["Cosmos Hub Hall", "/communities/cosmos-hub-hall"],
    ["Akash Hall", "/communities/akash-hall"],
    ["THORChain Hall", "/communities/thorchain-hall"],
  ]);
});

it("shows no count and no activity label", async () => {
  expect((await hallsHtml()).textContent).not.toMatch(/\d|quiet/i);
});

it("makes one token-less read of four Halls, cached for 60 s", async () => {
  await hallsHtml();
  expect(server.mock.calls).toEqual([["groups?kind=hall&page_size=4", { method: "GET", token: null, revalidate: 60 }]]);
});

it.each<[string, () => void]>([
  ["the read failed", () => server.mockRejectedValue(new Error("down"))],
  ["there is no Hall", () => server.mockResolvedValue(answer())],
  ["the answer is malformed", () => server.mockResolvedValue({})],
])("leaves the whole block out when %s", async (_name, arrange) => {
  arrange();
  expect((await hallsHtml()).innerHTML).toBe("");
});

it("the chain links and the button are in the server's HTML", async () => {
  vi.resetModules();
  vi.doMock("@/components/landing/LandingHalls", () => ({ LandingHalls: () => null }));
  const { LandingFindValidator } = await import("@/components/landing/LandingFindValidator");
  const root = document.createElement("div");
  root.innerHTML = renderToString(<LandingFindValidator />);
  expect(pairs([...root.querySelectorAll("nav a")])).toEqual(HOME_LINKS);
  expect(root.querySelector('a[href="/explore/validators"]')?.textContent).toBe("Explore more");
});

it("drops a chain that has left the catalog, such as one switched off on the server", async () => {
  vi.resetModules();
  vi.doMock("@/components/landing/LandingHalls", () => ({ LandingHalls: () => null }));
  vi.doMock("@/lib/validators/chain-catalog", () => ({
    VALIDATOR_CHAIN_CATALOG: VALIDATOR_CHAIN_CATALOG.filter(({ slug }) => slug !== "polkadot"),
  }));
  const { LandingFindValidator } = await import("@/components/landing/LandingFindValidator");
  const root = document.createElement("div");
  root.innerHTML = renderToString(<LandingFindValidator />);
  vi.doUnmock("@/lib/validators/chain-catalog");
  expect(pairs([...root.querySelectorAll("nav a")])).toEqual(HOME_LINKS.filter(([label]) => label !== "Polkadot"));
});

it("the chain buttons do not wait on the Halls read: the section is not async", async () => {
  const { LandingFindValidator } = await import("@/components/landing/LandingFindValidator");
  expect(LandingFindValidator.constructor.name).toBe("Function");
});

it("says nothing ranked or counted", async () => {
  vi.resetModules();
  vi.doMock("@/components/landing/LandingHalls", () => ({ LandingHalls: () => null }));
  const { LandingFindValidator } = await import("@/components/landing/LandingFindValidator");
  const root = document.createElement("div");
  root.innerHTML = renderToString(<LandingFindValidator />);
  expect(root.textContent).not.toMatch(/\d|\b(best|top|trusted|leading)\b/i);
});
