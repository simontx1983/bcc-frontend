/**
 * /me/validator-pages: each row with a page links to that page's
 * team; a row with no page has no team link. The page's existing
 * behaviour (public link, discrepancy line, error state) is unchanged.
 * The page runs for real against a stubbed `getMeValidatorPages`.
 */

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { MeValidatorPageRow } from "@/lib/api/me-validator-pages-endpoints";

const getMeValidatorPages = vi.hoisted(() => vi.fn());
const getMyValidatorTeams = vi.hoisted(() => vi.fn());
const session = vi.hoisted(() => ({ value: { bccToken: "t" } as { bccToken: string } | null }));
const REDIRECT = vi.hoisted(() => new Error("NEXT_REDIRECT"));
const redirect = vi.hoisted(() =>
  vi.fn(() => {
    throw REDIRECT;
  }),
);

vi.mock("next-auth", () => ({ getServerSession: async () => session.value }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/api/me-validator-pages-endpoints", () => ({ getMeValidatorPages }));
vi.mock("@/lib/api/validator-team-endpoints", () => ({ getMyValidatorTeams }));
// The dashboard's description editor has its own tests; here it stays loading.
vi.mock("@/lib/api/me-operator-profile-endpoints", () => ({
  getMeOperatorProfileAsClient: () => new Promise(() => {}),
  updateMeOperatorBioAsClient: vi.fn(),
}));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("next/navigation", () => ({
  redirect,
  notFound: vi.fn(),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));

import ValidatorPagesDashboard from "./page";

beforeEach(() => getMyValidatorTeams.mockResolvedValue({ items: [], pagination: { next_cursor: null, has_more: false } }));

afterEach(() => {
  cleanup();
  getMeValidatorPages.mockReset();
  getMyValidatorTeams.mockReset();
  redirect.mockClear();
  session.value = { bccToken: "t" };
});

function row(over: Partial<MeValidatorPageRow> = {}): MeValidatorPageRow {
  return {
    claim_role: "operator",
    claim_status: "verified",
    page_id: 40,
    page_slug: "figment",
    chain: { slug: "cosmoshub", name: "Cosmos Hub", type: "cosmos" },
    validator: { id: 7, moniker: "Figment", operator_address: "cosmosvaloper1abc" },
    chain_reported_status: "active",
    ...over,
  };
}

async function renderPage() {
  const page = await ValidatorPagesDashboard();
  return render(<QueryClientProvider client={new QueryClient()}>{page}</QueryClientProvider>);
}

describe("/me/validator-pages — Team link", () => {
  it("lists active teams independently of owner claims and keeps invites reachable", async () => {
    getMeValidatorPages.mockResolvedValue({ items: [], total: 0 });
    getMyValidatorTeams.mockResolvedValue({ items: [{ membership_id: 99, page: { page_id: 42, title: "Member team", slug: "member-team" }, role: "representative" }], pagination: { next_cursor: null, has_more: false } });
    await renderPage();
    expect(screen.getByRole("heading", { name: "Owned validator pages" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Your active teams" })).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "View team for Member team" })).toHaveAttribute("href", "/me/validator-pages/42/team");
    expect(screen.getByRole("link", { name: "Team invites" })).toHaveAttribute("href", "/me/team-invites");
  });
  it("each row with a page links to /me/validator-pages/<page_id>/team, beside the public link", async () => {
    getMeValidatorPages.mockResolvedValue({
      items: [row(), row({ page_id: 41, page_slug: "chorus-one", validator: { id: 8, moniker: "Chorus One", operator_address: "cosmosvaloper1def" } })],
      total: 2,
    });
    await renderPage();

    expect(screen.getByRole("link", { name: "Team for Figment" })).toHaveAttribute(
      "href",
      "/me/validator-pages/40/team",
    );
    expect(screen.getByRole("link", { name: "Team for Chorus One" })).toHaveAttribute(
      "href",
      "/me/validator-pages/41/team",
    );
    // Existing behaviour kept.
    expect(screen.getAllByRole("link", { name: "VIEW PUBLIC PAGE" }).map((a) => a.getAttribute("href"))).toEqual([
      "/v/figment",
      "/v/chorus-one",
    ]);
  });

  it("a row with no page has no team link (and keeps its discrepancy line)", async () => {
    getMeValidatorPages.mockResolvedValue({ items: [row({ page_id: null, page_slug: null })], total: 1 });
    await renderPage();
    const item = screen.getByRole("listitem");
    expect(within(item).queryByRole("link", { name: /Team for/ })).toBeNull();
    expect(item.textContent).toContain("NO PUBLIC PAGE YET");
  });

  it("anonymous viewers still go through login", async () => {
    session.value = null;
    await expect(ValidatorPagesDashboard()).rejects.toBe(REDIRECT);
    expect(redirect).toHaveBeenCalledWith("/login?callbackUrl=/me/validator-pages");
  });
});
